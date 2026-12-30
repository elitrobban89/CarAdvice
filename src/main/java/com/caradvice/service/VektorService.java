package com.caradvice.service;

import com.caradvice.model.CarPreferences;
import com.caradvice.model.InsightTaxonomy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Vektorsökning och fulltextsökning i den gemensamma Postgres-databasen, för CarAdvice,
 * Elbilsladdning och Bilresa. Alla tre bygger på samma bildata, så tabellen
 * {@code vektor_dokument} finns en gång och fylls härifrån av {@link VektorIndexerare}.
 *
 * <p><b>Två sökningar, ett svar.</b> Vektorn hittar samma betydelse ("tyst familjebil" mot
 * "låg ljudnivå, stort bagage"), men den är svag på exakta modellnamn: "EV6" och "EV9" ligger
 * nära varandra. Fulltexten ({@code to_tsvector('swedish', …)}) hittar exakta ord men inte
 * synonymer. Svaren slås ihop med Reciprocal Rank Fusion: varje rad får 1/(60 + plats) från
 * varje lista den finns i. Samma metod som Atlas hybridsökning i dokumentläsaren-webb.
 *
 * <p><b>Ordtäckning.</b> Fulltexten rangordnas på hur stor del av frågans ord texten innehåller,
 * där ovanliga ord väger tyngst ("rost" säger mer än "bil"). Täckningen följer med i svaret, för
 * likheten räcker inte som gräns: korta frågor får låg cosinuslikhet även när svaret är rätt.
 * "rost" gav 2026-12-30 rätt insikter med likheten 0,21, och de kastades av gränsen 0,5.
 *
 * <p><b>Inget HNSW-index, med flit.</b> Tabellen har några tusen rader. En exakt genomsökning
 * av dem tar millisekunder och missar ingen rad, medan ett HNSW-index med {@code WHERE kalla = ?}
 * filtrerar EFTER indexsökningen och kan ge färre träffar än {@code LIMIT}. Lägg till indexet
 * först om tabellen växer förbi ungefär 50 000 rader.
 *
 * <p><b>Avstängd utan nyckel eller utan Postgres.</b> Lokalt körs H2, som saknar pgvector, och
 * utan {@code VOYAGE_API_KEY} finns inga vektorer att söka med. Då svarar {@link #aktiv()} nej,
 * {@link #sok} ger en tom lista och anroparna använder sin gamla ordmatchning.
 *
 * @author Robert Andersson Kopler
 */
@Service
public class VektorService {

    private static final Logger log = LoggerFactory.getLogger(VektorService.class);

    /** Ett dokument att göra vektor av: en insikt eller en bilprofil. */
    public record Dokument(String kalla, String kallaId, String bil, String drivmedel, String text) {}

    /**
     * En träff. {@code likhet} är cosinuslikheten mot frågan (närmare 1 är mer likt) och
     * {@code poang} RRF-summan som träffarna sorteras på. {@code tackning} är hur stor del av
     * frågans ord som finns i texten, 0 till 1. Likheten är 0 när Voyage inte svarade.
     */
    public record Traff(String kalla, String kallaId, String bil, String drivmedel, String text,
                        double likhet, double poang, double tackning) {
        public Traff(String kalla, String kallaId, String bil, String drivmedel, String text, double likhet, double poang) {
            this(kalla, kallaId, bil, drivmedel, text, likhet, poang, 0);
        }

        /** Sant när texten liknar frågan tillräckligt, eller innehåller i stort sett alla dess ord. */
        public boolean racker(double minLikhet) {
            return likhet >= minLikhet || tackning >= HEL_TACKNING;
        }
    }

    public record SynkResultat(int dokument, int nyaVektorer, int borttagna, long millis) {}

    public static final String KALLA_INSIKT = "insikt";
    public static final String KALLA_BIL = "bil";

    /** RRF-konstanten. 60 är standardvärdet från artikeln och från Atlas. */
    static final int RRF_K = 60;
    /** Hur många kandidater varje lista bidrar med innan de slås ihop. */
    static final int KANDIDATER = 50;
    /** Från den här ordtäckningen räcker en träff även med låg likhet. Ett vanligt ord får saknas. */
    static final double HEL_TACKNING = 0.9;
    /** Lägre täckning än så är ett enstaka vanligt ord, och får inte ge poäng i sammanslagningen. */
    static final double MIN_TACKNING = 0.4;
    /** Så mycket av frågan används till ordsökningen. Varje ord är ett indexuppslag. */
    private static final int MAX_ORDFRAGA_TECKEN = 400;
    /** Artighetsord: "tack" finns i "tack vare" i ett trettiotal insikter och är ingen fråga. */
    private static final java.util.regex.Pattern SMAPRAT = java.util.regex.Pattern.compile(
            "(?iU)\\b(tack|tackar|hej|hejsan|hallå|ok|okej|snälla|ja|jo|nej|bra|fråga|hjälp|hjälpa)\\b");
    /** Ett sammansatt ord som är två behov. Insikterna skriver "87 % barnskydd i Euro NCAP". */
    private static final java.util.regex.Pattern BARNSAKERHET = java.util.regex.Pattern.compile(
            "(?iU)\\bbarn(?:krock)?säker\\w*");
    private static final int MAX_FRAGECACHE = 300;
    private static final int MAX_FRAGA_TECKEN = 2_000;

    private final JdbcTemplate jdbc;
    private final EmbeddingService embeddings;
    private volatile boolean tabellKlar;
    private volatile SynkResultat senasteSynk;
    private volatile Instant senasteSynkTid;
    private volatile String senasteFel;

    /**
     * Dokument per anrop till Voyage under synken. Varje omgång sparas direkt, så att ett avbrott
     * (omstart, 429) inte kastar bort det som redan är klart, och statusen visar hur långt den kommit.
     */
    static final int SYNK_OMGANG = 32;
    private volatile boolean synkPagar;
    private volatile int synkKlara;
    private volatile int synkAttGora;

    /**
     * Frågevektorer i minnet. Samma rekommendationsprofil och samma chattfråga återkommer ofta,
     * och varje träff här är ett Voyage-anrop mindre. Nyckeln är frågetexten.
     */
    private final Map<String, List<Double>> fragecache = java.util.Collections.synchronizedMap(
            new LinkedHashMap<>(64, 0.75f, true) {
                @Override
                protected boolean removeEldestEntry(Map.Entry<String, List<Double>> eldest) {
                    return size() > MAX_FRAGECACHE;
                }
            });

    public VektorService(JdbcTemplate jdbc, EmbeddingService embeddings) {
        this.jdbc = jdbc;
        this.embeddings = embeddings;
    }

    /**
     * Slår på pgvector och skapar tabellen. Körs av {@code DataLoader} vid start, som de andra
     * tabellerna: {@code ddl-auto=validate} skapar inga tabeller själv.
     *
     * <p>{@code CREATE EXTENSION IF NOT EXISTS vector} är det Render anger för pgvector. Den
     * rör inga befintliga tabeller.
     */
    public void ensureTable() {
        if (!embeddings.isConfigured()) {
            log.info("Vektorsökningen är avstängd: VOYAGE_API_KEY saknas");
            return;
        }
        if (!arPostgres()) {
            log.info("Vektorsökningen är avstängd: databasen är inte PostgreSQL (lokalt H2)");
            return;
        }
        try {
            jdbc.execute("CREATE EXTENSION IF NOT EXISTS vector");
            jdbc.execute("""
                CREATE TABLE IF NOT EXISTS vektor_dokument (
                    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
                    kalla VARCHAR(20) NOT NULL,
                    kalla_id VARCHAR(250) NOT NULL,
                    bil VARCHAR(250),
                    drivmedel VARCHAR(20),
                    text TEXT NOT NULL,
                    text_hash CHAR(64) NOT NULL,
                    embedding vector(%d) NOT NULL,
                    sokord tsvector GENERATED ALWAYS AS (to_tsvector('swedish', text)) STORED,
                    uppdaterad TIMESTAMP NOT NULL,
                    UNIQUE (kalla, kalla_id)
                )
                """.formatted(EmbeddingService.DIMENSIONS));
            jdbc.execute("CREATE INDEX IF NOT EXISTS vektor_dokument_sokord ON vektor_dokument USING GIN (sokord)");
            tabellKlar = true;
            log.info("Vektorsökningen är på (pgvector, modell {})", embeddings.model());
        } catch (DataAccessException e) {
            senasteFel = e.getMessage();
            log.warn("Vektorsökningen är avstängd: tabellen kunde inte skapas: {}", e.getMessage());
        }
    }

    private boolean arPostgres() {
        try {
            String produkt = jdbc.execute((java.sql.Connection c) -> c.getMetaData().getDatabaseProductName());
            return produkt != null && produkt.toLowerCase(java.util.Locale.ROOT).contains("postgres");
        } catch (DataAccessException e) {
            return false;
        }
    }

    /** Sant när tabellen finns och Voyage-nyckeln är satt. */
    public boolean aktiv() {
        return tabellKlar && embeddings.isConfigured();
    }

    /**
     * Gör vektorer av de dokument som är nya eller har ändrats, och tar bort dokument som inte
     * längre finns i sina källor. Oförändrade texter skickas aldrig till Voyage igen: varje rad
     * bär en SHA-256 av modell och text.
     *
     * @param dokument alla dokument från de källor som synkas, till exempel {@code insikt} och {@code bil}
     */
    public synchronized SynkResultat synka(List<Dokument> dokument) {
        if (!aktiv()) return new SynkResultat(dokument.size(), 0, 0, 0);
        long start = System.currentTimeMillis();

        Set<String> kallor = new HashSet<>();
        Map<String, Dokument> unika = new LinkedHashMap<>();
        for (Dokument d : dokument) {
            if (d.text() == null || d.text().isBlank()) continue;
            kallor.add(d.kalla());
            unika.put(nyckel(d.kalla(), d.kallaId()), d);
        }

        Map<String, String> befintliga = new HashMap<>();
        jdbc.query("SELECT kalla, kalla_id, text_hash FROM vektor_dokument",
                rs -> { befintliga.put(nyckel(rs.getString(1), rs.getString(2)), rs.getString(3)); });

        List<Dokument> attGora = new ArrayList<>();
        List<String> hashar = new ArrayList<>();
        for (Map.Entry<String, Dokument> e : unika.entrySet()) {
            String hash = hash(embeddings.model(), e.getValue().text());
            if (!hash.equals(befintliga.get(e.getKey()))) {
                attGora.add(e.getValue());
                hashar.add(hash);
            }
        }

        synkAttGora = attGora.size();
        synkKlara = 0;
        synkPagar = true;
        try {
            for (int fran = 0; fran < attGora.size(); fran += SYNK_OMGANG) {
                int till = Math.min(attGora.size(), fran + SYNK_OMGANG);
                List<Dokument> omgang = attGora.subList(fran, till);
                List<List<Double>> vektorer = embeddings.embedDocuments(omgang.stream().map(Dokument::text).toList());
                Timestamp nu = Timestamp.from(Instant.now());
                List<Object[]> rader = new ArrayList<>();
                for (int i = 0; i < omgang.size(); i++) {
                    Dokument d = omgang.get(i);
                    rader.add(new Object[]{d.kalla(), d.kallaId(), d.bil(), d.drivmedel(), d.text(),
                            hashar.get(fran + i), vektorLiteral(vektorer.get(i)), nu});
                }
                jdbc.batchUpdate("""
                    INSERT INTO vektor_dokument (kalla, kalla_id, bil, drivmedel, text, text_hash, embedding, uppdaterad)
                    VALUES (?, ?, ?, ?, ?, ?, ?::vector, ?)
                    ON CONFLICT (kalla, kalla_id) DO UPDATE SET
                        bil = EXCLUDED.bil, drivmedel = EXCLUDED.drivmedel, text = EXCLUDED.text,
                        text_hash = EXCLUDED.text_hash, embedding = EXCLUDED.embedding,
                        uppdaterad = EXCLUDED.uppdaterad
                    """, rader);
                synkKlara = till;
            }
        } finally {
            synkPagar = false;
        }

        // Bara källor som var med i den här synken rensas: en tom bilkälla får inte radera insikterna
        List<Object[]> bort = new ArrayList<>();
        for (String k : befintliga.keySet()) {
            String[] delar = k.split("\u0000", 2);
            if (kallor.contains(delar[0]) && !unika.containsKey(k)) bort.add(new Object[]{delar[0], delar[1]});
        }
        if (!bort.isEmpty()) {
            jdbc.batchUpdate("DELETE FROM vektor_dokument WHERE kalla = ? AND kalla_id = ?", bort);
        }

        SynkResultat resultat = new SynkResultat(unika.size(), attGora.size(), bort.size(),
                System.currentTimeMillis() - start);
        senasteSynk = resultat;
        senasteSynkTid = Instant.now();
        senasteFel = null;
        log.info("Vektorsynk: {} dokument, {} nya eller ändrade vektorer, {} borttagna, {} ms",
                resultat.dokument(), resultat.nyaVektorer(), resultat.borttagna(), resultat.millis());
        return resultat;
    }

    /** Sparar felet så att statusendpointen kan visa det. */
    public void registreraFel(String fel) {
        senasteFel = fel;
    }

    /**
     * Hybridsökning: vektor och fulltext, ihopslagna med RRF.
     *
     * @param fraga     det som söks, en chattfråga eller en rekommendationsprofil
     * @param kalla     {@link #KALLA_INSIKT} eller {@link #KALLA_BIL}
     * @param drivmedel tabellens stavning ({@code elbil}, {@code bensin} …), eller null för alla
     * @param antal     högst så många träffar
     * @return träffarna, bäst först; tom om sökningen är avstängd. Svarar inte Voyage kommer
     *         träffarna från ordsökningen ensam, med likheten 0
     */
    public List<Traff> sok(String fraga, String kalla, String drivmedel, int antal) {
        return sok(fraga, fraga, kalla, drivmedel, antal);
    }

    /** Rekommendationssökningen. Ordsökningen får bara behovet: "5", "budget" och "runt" säger inget om en bil. */
    public List<Traff> sokProfil(CarPreferences p, String kalla, int antal) {
        return sok(profil(p), profilord(p), kalla, drivmedelFilter(p), antal);
    }

    private List<Traff> sok(String fraga, String ordfraga, String kalla, String drivmedel, int antal) {
        if (!aktiv() || fraga == null || fraga.isBlank()) return List.of();
        String text = fraga.strip();
        if (text.length() > MAX_FRAGA_TECKEN) text = text.substring(0, MAX_FRAGA_TECKEN);
        String ord = sokord(ordfraga);

        List<Double> vektor = null;
        try {
            vektor = fragecache.get(text);
            if (vektor == null) {
                vektor = embeddings.embedQuery(text);
                fragecache.put(text, vektor);
            }
        } catch (RuntimeException e) {
            log.warn("Voyage svarade inte, söker bara på ord: {}", e.getMessage());
        }
        try {
            return vektor == null ? ordsok(ord, kalla, drivmedel, antal)
                    : hybridsok(vektorLiteral(vektor), ord, kalla, drivmedel, antal);
        } catch (DataAccessException e) {
            log.warn("Vektorsökningen i databasen misslyckades: {}", e.getMessage());
            return List.of();
        }
    }

    /** Frågan utan artighetsord, avkortad för ordsökningen. */
    static String sokord(String fraga) {
        String s = SMAPRAT.matcher(fraga == null ? "" : fraga).replaceAll(" ").strip();
        s = BARNSAKERHET.matcher(s).replaceAll("barn krocksäkerhet");
        return s.length() > MAX_ORDFRAGA_TECKEN ? s.substring(0, MAX_ORDFRAGA_TECKEN) : s;
    }

    /**
     * Fulltextdelen: {@code t} är varje rad som innehåller minst ett av orden, med sin täckning.
     *
     * <p>Orden stammas på svenska ("rostar" → "rost") och söks som början av ord, så att "släp"
     * hittar "släpvagn". Ord med siffror söks exakt: "EV6" ska inte ge "EV60". Vikten är
     * {@code ln(1 + rader / (1 + rader med ordet))}. Ett ord som inte finns någonstans får full
     * vikt, så att "kamrem Lada" inte räknas som besvarad av en insikt om kamremmar.
     *
     * <p>Krocksäkerhet, krocktest, krockskydd och NCAP är samma behov med olika ord, och räknas
     * som ett ord. Krockkuddar är något annat och ingår inte.
     *
     * <p>Sex parametrar: frågan, källan tre gånger och drivmedlet två gånger.
     */
    private static final String ORD_CTE = """
            ordlista AS (
                SELECT q::tsquery AS sokning FROM (
                    SELECT DISTINCT CASE WHEN ord ~ '^(krock$|krocks|krockt|ncap)'
                        THEN 'krocksäk:* | krocktest:* | krockskyd:* | ncap:*'
                        ELSE plainto_tsquery('simple', ord)::text
                            || CASE WHEN length(ord) >= 3 AND ord !~ '[0-9]' THEN ':*' ELSE '' END END AS q
                    FROM unnest(tsvector_to_array(to_tsvector('swedish', ?))) AS ord
                    WHERE plainto_tsquery('simple', ord)::text <> '') AS unika
            ),
            vikter AS (
                SELECT o.sokning, ln(1 + n.alla / (1.0 + (
                           SELECT COUNT(*) FROM vektor_dokument d WHERE d.kalla = n.kalla AND d.sokord @@ o.sokning))) AS vikt
                FROM ordlista o, (SELECT CAST(? AS VARCHAR) AS kalla,
                                         (SELECT COUNT(*) FROM vektor_dokument WHERE kalla = ?) AS alla) n
            ),
            t AS (
                SELECT d.id, SUM(o.vikt) / (SELECT SUM(vikt) FROM vikter) AS tackning
                FROM vikter o JOIN vektor_dokument d ON d.sokord @@ o.sokning
                WHERE d.kalla = ? AND (CAST(? AS VARCHAR) IS NULL OR d.drivmedel = ?)
                GROUP BY d.id
            )
            """;

    private static final org.springframework.jdbc.core.RowMapper<Traff> TRAFF = (rs, i) -> new Traff(
            rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4),
            rs.getString(5), rs.getDouble(6), rs.getDouble(7), rs.getDouble(8));

    /** Bara ordsökningen, när Voyage inte svarar. Nyast först när flera täcker lika mycket. */
    List<Traff> ordsok(String ord, String kalla, String drivmedel, int antal) {
        return jdbc.query("WITH " + ORD_CTE + """
            SELECT d.kalla, d.kalla_id, d.bil, d.drivmedel, d.text, 0, t.tackning, t.tackning
            FROM t JOIN vektor_dokument d ON d.id = t.id
            WHERE t.tackning >= ?
            ORDER BY t.tackning DESC, d.id DESC
            LIMIT ?
            """, TRAFF, ord, kalla, kalla, kalla, drivmedel, drivmedel, MIN_TACKNING, antal);
    }

    // Paketsynlig för integrationsprovet, som ger en färdig vektor och slipper Voyage
    List<Traff> hybridsok(String vektor, String ord, String kalla, String drivmedel, int antal) {
        // Lika täckning avgörs av vektorn: "rost" finns i många insikter, och den som handlar
        // mest om rost ska komma först.
        return jdbc.query("WITH " + ORD_CTE + """
            , v AS (
                SELECT id, ROW_NUMBER() OVER (ORDER BY embedding <=> ?::vector) AS plats
                FROM vektor_dokument
                WHERE kalla = ? AND (CAST(? AS VARCHAR) IS NULL OR drivmedel = ?)
                ORDER BY embedding <=> ?::vector
                LIMIT ?
            ),
            f AS (
                SELECT t.id, ROW_NUMBER() OVER (ORDER BY t.tackning DESC, d.embedding <=> ?::vector) AS plats
                FROM t JOIN vektor_dokument d ON d.id = t.id
                WHERE t.tackning >= ?
                ORDER BY plats
                LIMIT ?
            )
            SELECT d.kalla, d.kalla_id, d.bil, d.drivmedel, d.text,
                   1 - (d.embedding <=> ?::vector) AS likhet,
                   COALESCE(1.0 / (? + v.plats), 0) + COALESCE(1.0 / (? + f.plats), 0) AS poang,
                   COALESCE(t.tackning, 0) AS tackning
            FROM vektor_dokument d
            LEFT JOIN v ON v.id = d.id
            LEFT JOIN f ON f.id = d.id
            LEFT JOIN t ON t.id = d.id
            WHERE v.id IS NOT NULL OR f.id IS NOT NULL
            ORDER BY poang DESC, likhet DESC
            LIMIT ?
            """, TRAFF,
                ord, kalla, kalla, kalla, drivmedel, drivmedel,
                vektor, kalla, drivmedel, drivmedel, vektor, KANDIDATER,
                vektor, MIN_TACKNING, KANDIDATER,
                vektor, RRF_K, RRF_K, antal);
    }

    /**
     * Cosinuslikheten mellan frågan och vissa bestämda dokument, till exempel insikterna som
     * redan valts ut på kategori eller märke. Används för att ordna ett urval, inte för att
     * hitta nytt: ett dokument utan vektor saknas i svaret.
     *
     * @return kalla_id → likhet; tom om sökningen är avstängd eller Voyage inte svarar
     */
    public Map<String, Double> likhetFor(String fraga, String kalla, java.util.Collection<String> kallaIds) {
        if (!aktiv() || fraga == null || fraga.isBlank() || kallaIds.isEmpty()) return Map.of();
        String text = fraga.strip();
        if (text.length() > MAX_FRAGA_TECKEN) text = text.substring(0, MAX_FRAGA_TECKEN);
        try {
            List<Double> vektor = fragecache.get(text);
            if (vektor == null) {
                vektor = embeddings.embedQuery(text);
                fragecache.put(text, vektor);
            }
            return likhetForVektor(vektorLiteral(vektor), kalla, kallaIds);
        } catch (RuntimeException e) {
            log.warn("Vektorordningen föll tillbaka på slumpordning: {}", e.getMessage());
            return Map.of();
        }
    }

    // Paketsynlig för integrationsprovet
    Map<String, Double> likhetForVektor(String vektor, String kalla, java.util.Collection<String> kallaIds) {
        Map<String, Double> ut = new HashMap<>();
        jdbc.query(con -> {
            var ps = con.prepareStatement("""
                SELECT kalla_id, 1 - (embedding <=> ?::vector)
                FROM vektor_dokument WHERE kalla = ? AND kalla_id = ANY (?)
                """);
            ps.setString(1, vektor);
            ps.setString(2, kalla);
            ps.setArray(3, con.createArrayOf("varchar", kallaIds.toArray()));
            return ps;
        }, rs -> { ut.put(rs.getString(1), rs.getDouble(2)); });
        return ut;
    }

    /** Antal rader per källa, för statusendpointen. */
    public Map<String, Object> status() {
        Map<String, Object> s = new LinkedHashMap<>();
        s.put("aktiv", aktiv());
        s.put("nyckel", embeddings.isConfigured());
        s.put("modell", embeddings.model());
        s.put("tabell", tabellKlar);
        if (tabellKlar) {
            try {
                Map<String, Long> perKalla = new LinkedHashMap<>();
                jdbc.query("SELECT kalla, COUNT(*) FROM vektor_dokument GROUP BY kalla ORDER BY kalla",
                        rs -> { perKalla.put(rs.getString(1), rs.getLong(2)); });
                s.put("dokument", perKalla);
            } catch (DataAccessException e) {
                s.put("dokument", "kunde inte räknas: " + e.getMessage());
            }
        }
        s.put("synkPagar", synkPagar);
        if (synkPagar || synkKlara < synkAttGora) {
            s.put("synkKlara", synkKlara + " av " + synkAttGora); // står kvar efter ett avbrott
        }
        s.put("senasteSynk", senasteSynk);
        s.put("senasteSynkTid", senasteSynkTid == null ? null : senasteSynkTid.toString());
        s.put("senasteFel", senasteFel);
        s.put("fragecache", fragecache.size());
        return s;
    }

    /**
     * Rekommendationssökningen som text, så att den kan jämföras med insikter och bilprofiler.
     * Bara det som säger något om behovet tas med. Budgeten står med som ord ("budget runt
     * 300 000 kr") men är ingen spärr här: priset kontrolleras av vakterna i GroqService.
     */
    public static String profil(CarPreferences p) {
        List<String> delar = new ArrayList<>();
        String kategori = p.carCategory() == null ? "" : p.canonicalCategory();
        if (!kategori.isBlank() && !"spelar ingen roll".equals(kategori)) delar.add(kategori);
        String drivmedel = drivmedelFilter(p);
        if (drivmedel != null) delar.add(drivmedel);
        if (p.transmission() != null && !p.transmission().isBlank()
                && !"spelar ingen roll".equalsIgnoreCase(p.transmission())) delar.add(p.transmission());
        if (p.passengers() > 0) delar.add("plats för " + p.passengers() + " personer");
        if (p.minCargoLiters() != null && p.minCargoLiters() > 0)
            delar.add("minst " + p.minCargoLiters() + " liter bagage");
        if (p.kmPerYear() > 0) delar.add("kör " + (p.kmPerYear() / 10) + " mil per år");
        if (p.usage() != null && !p.usage().isBlank()) delar.add(p.usage());
        delar.add(p.hasCharger() ? "laddbox hemma" : "ingen laddbox hemma");
        if (p.newCar()) delar.add("ny bil");
        else if (p.maxAgeYears() != null && p.maxAgeYears() > 0) delar.add("högst " + p.maxAgeYears() + " år gammal");
        if (p.budget() > 0) {
            delar.add("leasing".equals(p.budgetType())
                    ? "leasing runt " + p.budget() + " kr i månaden"
                    : "budget runt " + p.budget() + " kr");
        }
        return "Söker bil: " + String.join(", ", delar);
    }

    /** Det ur sökningen som kan stå som ord i en bilprofil: "suv elbil pendling stort bagage". */
    static String profilord(CarPreferences p) {
        List<String> delar = new ArrayList<>();
        String kategori = p.carCategory() == null ? "" : p.canonicalCategory();
        if (!kategori.isBlank() && !"spelar ingen roll".equals(kategori)) delar.add(kategori);
        if (drivmedelFilter(p) != null) delar.add(drivmedelFilter(p));
        if (p.usage() != null) delar.add(p.usage());
        if (p.minCargoLiters() != null && p.minCargoLiters() > 0) delar.add("stort bagage");
        return String.join(" ", delar);
    }

    /** Drivmedlet i tabellens stavning, eller null när användaren inte valt något. */
    public static String drivmedelFilter(CarPreferences p) {
        String f = p.fuelType();
        if (f == null || f.isBlank() || "spelar ingen roll".equalsIgnoreCase(f.strip())) return null;
        return InsightTaxonomy.canonicalFuel(f);
    }

    /** pgvectors textform: {@code [0.1,0.2,…]}. {@code Double.toString} skriver alltid punkt. */
    static String vektorLiteral(List<Double> v) {
        StringBuilder sb = new StringBuilder(v.size() * 12).append('[');
        for (int i = 0; i < v.size(); i++) {
            if (i > 0) sb.append(',');
            sb.append(v.get(i));
        }
        return sb.append(']').toString();
    }

    static String hash(String modell, String text) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            md.update((modell == null ? "" : modell).getBytes(StandardCharsets.UTF_8));
            md.update((byte) 0);
            md.update(text.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(md.digest());
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 saknas", e);
        }
    }

    private static String nyckel(String kalla, String kallaId) {
        return kalla + "\u0000" + kallaId;
    }
}
