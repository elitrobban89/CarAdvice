package com.caradvice.service;

import com.caradvice.model.CargoSpec;
import com.caradvice.model.CargoSpecDto;
import com.caradvice.repository.CargoSpecRepository;
import org.springframework.stereotype.Service;

import org.springframework.transaction.annotation.Transactional;

import java.text.Normalizer;
import java.util.*;
import java.util.stream.Collectors;

/** @author Robert Andersson Kopler */
@Service
public class CargoSpecService {

    private static final org.slf4j.Logger log =
            org.slf4j.LoggerFactory.getLogger(CargoSpecService.class);

    private final CargoSpecRepository repo;

    /**
     * Årsmodellen bor i en EGEN tabell, inte som kolumn på {@code cargo_spec}.
     *
     * <p>Skälet är {@code ddl-auto=validate}: ett nytt fält på entiteten valideras när
     * EntityManagerFactory startar, alltså INNAN någon {@code @PostConstruct} hinner köra sitt
     * {@code ALTER TABLE} — appen hade fallit i uppstarten på den kolumn den själv skulle skapa.
     * Samma grepp som {@code ice_generation}, {@code car_video} och {@code ev_power}: en liten
     * sidotabell som koden skapar själv, kopplad på bilnamnet.
     */
    private final org.springframework.jdbc.core.JdbcTemplate jdbc;

    /** Cachead årsmodellkarta — tabellen är liten men läses en gång per bilkort. */
    private volatile Map<String, Integer> arsmodellCache = Map.of();
    private volatile long arsmodellCacheTid = 0L;
    private volatile Map<String, String> drivmedelCache = Map.of();
    private volatile long drivmedelCacheTid = 0L;
    private static final long ARSMODELL_TTL_MS = 10 * 60 * 1000L;

    /**
     * Hur länge ett känt nej får hindra ett nytt försök. Samma 30 dagar som
     * {@code IceGenerationService.MISS_GILTIG_DAGAR}, och av samma skäl: en död parser hade
     * annars frusit arbetslistan permanent.
     */
    static final int MISS_GILTIG_DAGAR = 30;

    /** Enda orsaken bagageuppslaget kan skilja på: sidan svarade, men gav ingen volym. */
    public static final String ORSAK_EJ_HITTAD = "ej-hittad";

    /** Missarna i minnet — tabellen är liten och läses bara av nattjobbet. */
    private volatile Map<String, Integer> missCache = null;

    /**
     * Kurerad generationsmarkör: ordet i RADENS namn som pekar ut den generation en modell säljs
     * som ny från ett visst år, för de fall där vår egen data inte kan skilja generationerna åt.
     *
     * <p><b>Varför MG4 inte går att härleda</b> (mätt 2026-09-05 mot ev-databases egna bilsidor):
     * MG säljer 2026 två MG4 sida vid sida — {@code MG MG4 XPOWER} på 4 287 mm med 388 l och
     * {@code MG MG4 Urban Standard Range} på 4 395 mm med 577 l, alltså två olika karosser. BÅDA
     * sidorna har rubriken "(MY26)" och BÅDA säger "Available since February 2026", så varken
     * årsmodellen i {@code cargo_spec_year} eller tillgänglighetsdatumet skiljer dem åt. Steg (4)
     * i {@link #valjBastaRad}, kortast namn, gav därför "MG MG4 XPOWER" (tre ord) före
     * "MG MG4 Urban Standard Range" (fem) — förra karossens volym på ett kort för den nya bilen.
     *
     * <p>Att den längre karossen är den nyare generationen är EXTERN kunskap; den står inte på
     * sidorna. Den bor därför i en kurerad rad här i stället för i en härledd regel som "störst
     * kaross vinner" — den regeln hade valt {@code Enyaq Coupé} framför {@code Enyaq} för varje
     * generiskt Enyaq-kort, alltså bytt ett fel mot ett större.
     *
     * <p>Nyckeln är modellordet så som det står i KORTETS titel. Regeln kräver ett årtal i titeln
     * (ett odaterat kort ska fortsatt få basraden) och lämnar kandidatlistan orörd när ingen
     * användbar rad bär markören — en titel som själv namnger en variant ("MG4 XPOWER (2026)")
     * har redan filtrerat bort de andra raderna och påverkas därför inte.
     */
    private static final Map<String, Generationsmarkor> NYA_GENERATIONEN = Map.of(
            "mg4", new Generationsmarkor("urban", 2026));

    /** Ordet som märker ut den nya generationens rader, och första årsmodell det gäller. */
    private record Generationsmarkor(String markorord, int franAr) {}


    public CargoSpecService(CargoSpecRepository repo, org.springframework.jdbc.core.JdbcTemplate jdbc) {
        this.repo = repo;
        this.jdbc = jdbc;
        skapaArsmodellTabell();
    }

    private void skapaArsmodellTabell() {
        if (jdbc == null) return;
        try {
            jdbc.execute("CREATE TABLE IF NOT EXISTS cargo_spec_year ("
                    + "car_name VARCHAR(200) PRIMARY KEY, from_year INT NOT NULL)");
        } catch (Exception e) {
            log.warn("cargo_spec_year kunde inte skapas: {}", e.getMessage());
        }
        try {
            jdbc.execute("CREATE TABLE IF NOT EXISTS cargo_spec_fuel ("
                    + "car_name VARCHAR(200) PRIMARY KEY, fuel VARCHAR(16) NOT NULL)");
            // Kolumnen kom till 2026-09-06, efter att tabellen redan stod i drift med 385 rader.
            // CREATE TABLE IF NOT EXISTS ror inte en befintlig tabell, sa den maste ALTRAS - och
            // det gar bra just har: cargo_spec_fuel ar ingen JPA-entitet, sa ddl-auto=validate
            // har ingen asikt om den. Befintliga rader far 'skrapad', vilket ar sant om dem.
            jdbc.execute("ALTER TABLE cargo_spec_fuel ADD COLUMN IF NOT EXISTS "
                    + "source VARCHAR(16) NOT NULL DEFAULT 'skrapad'");
        } catch (Exception e) {
            log.warn("cargo_spec_fuel kunde inte skapas: {}", e.getMessage());
        }
        try {
            jdbc.execute("CREATE TABLE IF NOT EXISTS cargo_spec_miss ("
                    + "car_name VARCHAR(200) PRIMARY KEY, visningsnamn VARCHAR(200), "
                    + "forsokt_dag INT NOT NULL, orsak VARCHAR(40))");
        } catch (Exception e) {
            log.warn("cargo_spec_miss kunde inte skapas: {}", e.getMessage());
        }
    }

    /**
     * Drivmedel per rad — {@code "el"} eller {@code "ice"}, saknas när ingen källa sagt något.
     *
     * <p><b>Varför en sidotabell och inte en kolumn:</b> {@code ddl-auto=validate} validerar
     * entitetens fält när EntityManagerFactory startar, alltså INNAN någon {@code @PostConstruct}
     * hinner köra sitt {@code ALTER TABLE}. Samma grepp som {@code cargo_spec_year}.
     *
     * <p><b>Varför den behövs.</b> Bagagelistan sållades på NAMN mot {@code ev_spec}, och namnet
     * kan inte skilja en modell som säljs både som elbil och förbränningsbil: {@code Audi A6},
     * {@code Volvo XC40}, {@code Porsche Macan}, {@code Toyota Hilux} och {@code Opel Astra} kom
     * med i en elbilslista på sina EV-syskons namn (uppmätt 2026-09-05).
     *
     * <p><b>Värdet skrivs av den KÄLLA som fyllde raden</b>, inte av en gissning i efterhand:
     * ev-database beskriver bara elbilar, och auto-data-ifyllningen arbetar från
     * {@code ice_consumption} som per definition är bensin, diesel och hybrid. En rad som ingen
     * källa har rört förblir okänd — och okänt är inte samma sak som "ej elbil".
     */
    public Map<String, String> drivmedel() {
        if (jdbc == null) return Map.of();
        long nu = System.currentTimeMillis();
        if (nu - drivmedelCacheTid < ARSMODELL_TTL_MS) return drivmedelCache;
        try {
            Map<String, String> ny = new HashMap<>();
            for (Map<String, Object> rad : jdbc.queryForList("SELECT car_name, fuel FROM cargo_spec_fuel")) {
                Object namn = rad.get("car_name");
                Object f = rad.get("fuel");
                if (namn != null && f != null) ny.put(normalize(namn.toString()), f.toString());
            }
            drivmedelCache = ny;
            drivmedelCacheTid = nu;
        } catch (Exception e) {
            log.warn("cargo_spec_fuel kunde inte läsas: {}", e.getMessage());
        }
        return drivmedelCache;
    }

    /**
     * Namnen som satts FÖR HAND, normaliserade.
     *
     * <p>Instrumentet till provenienssregeln: utan den här listan gick det inte att se att
     * nattjobbet hade skrivit över en handrättelse — räknaren visade bara total/el/ice, och
     * 385/382/3 såg ut som ren framgång medan två kurerade rader tyst hade flippat.
     */
    public List<String> manuellaDrivmedel() {
        if (jdbc == null) return List.of();
        try {
            return jdbc.queryForList("SELECT car_name FROM cargo_spec_fuel WHERE source = ?",
                    String.class, KALLA_MANUELL);
        } catch (Exception e) {
            log.warn("manuella drivmedel kunde inte läsas: {}", e.getMessage());
            return List.of();
        }
    }

    /**
     * Sätter drivmedel för flera rader ur CSV ({@code namn,el} per rad).
     *
     * <p>Finns av två skäl. Dels är {@code sattDrivmedel} annars bara nåbar från nattens
     * körningar, och dess {@code ON CONFLICT}-sats går inte att prova mot något annat än en
     * riktig Postgres — den fail-softar i en {@code catch}, så ett SQL-fel hade visat sig som
     * en tabell som helt enkelt aldrig fylldes. Dels behövs en handrättelse för rader som ingen
     * källa rör.
     *
     * @return antal rader som skrevs
     */
    @Transactional
    public int sattDrivmedelCsv(String csv) {
        if (csv == null || csv.isBlank()) return 0;
        int antal = 0;
        for (String rad : csv.split("\\R")) {
            String[] delar = rad.trim().split(",", 2);
            if (delar.length < 2) continue;
            String namn = delar[0].trim().replaceAll("^\"|\"$", "");
            String fuel = delar[1].trim().toLowerCase();
            if (namn.isBlank() || (!"el".equals(fuel) && !"ice".equals(fuel))) continue;
            sattDrivmedel(namn, fuel, KALLA_MANUELL);
            antal++;
        }
        return antal;
    }

    /**
     * Drivmedlet för ett bilnamn: {@code "el"}, {@code "ice"} eller {@code null} när det är okänt.
     *
     * <p>Slår upp på RADENS namn, inte på en titel — anroparen har redan en rad att fråga om.
     */
    public String drivmedelFor(String carName) {
        if (carName == null || carName.isBlank()) return null;
        return drivmedel().get(normalize(carName));
    }

    /**
     * Skriver drivmedlet för EN rad. Idempotent.
     *
     * <p>Till skillnad från årsmodellen skrivs det ÄVEN på en rad som matchats under ett kortare
     * namn: "Kia EV6" är en elbil oavsett vilken variantsida som fyllde raden. Årtalet varierar
     * mellan generationer, drivmedlet gör det inte.
     *
     * <p><b>PROVENIENS avgör, inte värdet.</b> Regeln var först "el vinner över ice", och den
     * <b>raderade handrättelser natten efter att de gjorts</b> (uppmätt 2026-09-06): ev-database
     * matchade våra rader {@code Porsche Macan} och {@code Opel Astra} under deras korta namn,
     * skrev {@code el}, och företrädet gjorde att skrivningen stod sig — fast cargo-raden ÄR
     * förbränningsbilen. Felet upprepades varje natt och syntes inte i räknaren, som bara visade
     * 385/382/3 och såg ut som ren framgång.
     *
     * <p>En rad satt för hand ({@code source = manuell}) skrivs därför aldrig över av en skrapad.
     * Motiveringen för det gamla företrädet ("hellre en tveksam bil än missa en riktig") höll inte:
     * en människa som uttryckligen satt {@code ice} på raden bär mer information än en namnmatchning.
     */
    /** Kallan som skrev en rad. En HANDSATT rad skrivs aldrig over av en skrapad. */
    static final String KALLA_MANUELL = "manuell";
    static final String KALLA_SKRAPAD = "skrapad";

    void sattDrivmedel(String carName, String fuel) {
        sattDrivmedel(carName, fuel, KALLA_SKRAPAD);
    }

    void sattDrivmedel(String carName, String fuel, String kalla) {
        if (jdbc == null || carName == null || carName.isBlank()) return;
        if (!"el".equals(fuel) && !"ice".equals(fuel)) return;
        boolean manuell = KALLA_MANUELL.equals(kalla);
        try {
            jdbc.update("INSERT INTO cargo_spec_fuel (car_name, fuel, source) VALUES (?, ?, ?) "
                    + "ON CONFLICT (car_name) DO UPDATE SET fuel = EXCLUDED.fuel, "
                    + "source = EXCLUDED.source "
                    + "WHERE cargo_spec_fuel.source <> '" + KALLA_MANUELL + "' "
                    + "OR EXCLUDED.source = '" + KALLA_MANUELL + "'",
                    carName, fuel, manuell ? KALLA_MANUELL : KALLA_SKRAPAD);
            drivmedelCacheTid = 0L;
        } catch (Exception e) {
            log.warn("Drivmedel {} för {} kunde inte skrivas: {}", fuel, carName, e.getMessage());
        }
    }

    /**
     * Årsmodellen per rad, tom map när tabellen saknas eller är tom.
     *
     * <p>En tom map betyder "ingen rad är daterad" och ger exakt det beteende matchningen hade
     * före 2026-09-04 — det är med flit: ett DB-fel ska inte kunna göra bagagevolymer OSYNLIGA,
     * bara odaterade.
     */
    Map<String, Integer> arsmodeller() {
        if (jdbc == null) return Map.of();
        long nu = System.currentTimeMillis();
        if (nu - arsmodellCacheTid < ARSMODELL_TTL_MS) return arsmodellCache;
        try {
            Map<String, Integer> ny = new HashMap<>();
            for (Map<String, Object> rad : jdbc.queryForList("SELECT car_name, from_year FROM cargo_spec_year")) {
                Object namn = rad.get("car_name");
                Object ar = rad.get("from_year");
                if (namn != null && ar instanceof Number n) ny.put(normalize(namn.toString()), n.intValue());
            }
            arsmodellCache = ny;
            arsmodellCacheTid = nu;
        } catch (Exception e) {
            log.warn("cargo_spec_year kunde inte läsas: {}", e.getMessage());
        }
        return arsmodellCache;
    }

    /** Skriver årsmodellen för EN rad. Idempotent; nyare värde vinner. */
    void sattArsmodell(String carName, int year) {
        if (jdbc == null || carName == null || carName.isBlank() || year < 1990 || year > 2100) return;
        try {
            jdbc.update("INSERT INTO cargo_spec_year (car_name, from_year) VALUES (?, ?) "
                    + "ON CONFLICT (car_name) DO UPDATE SET from_year = EXCLUDED.from_year",
                    carName, year);
            arsmodellCacheTid = 0L;   // tvinga omläsning
        } catch (Exception e) {
            log.warn("Årsmodell {} för {} kunde inte skrivas: {}", year, carName, e.getMessage());
        }
    }

    /** Alla kända bilnamn i cargo_spec — används av GroqServices modellhallucinationsvakt. */
    public List<String> findAllCarNames() {
        return repo.findAllCarNames();
    }

    /** Arbetslistan för auto-data-ifyllningen: bilnamn som ännu saknar bagagevolym. */
    public List<String> namnUtanVolym() {
        return repo.findNamesWithoutVolume();
    }

    /**
     * Alla rader som har en volym, som {@code {carName, cargoLiters, cargoMaxLiters}}.
     *
     * <p>Räknaren i {@link #coverage()} säger hur MÅNGA rader som är fyllda, aldrig vilka tal de
     * bär. Det räckte inte 2026-08-14: täckningen stod på 602/602/0 medan parsern var död, och
     * en täckning på 100 % kan inte röra sig och larmar därför aldrig. Samma instrument som
     * {@code GET /api/admin/ice-generations} är för årtalen.
     */
    public List<Map<String, Object>> allaMedVolym() {
        return repo.findAllWithVolume().stream()
                .map(c -> {
                    Map<String, Object> rad = new LinkedHashMap<>();
                    rad.put("carName", c.getCarName());
                    rad.put("cargoLiters", c.getCargoLiters());
                    rad.put("cargoMaxLiters", c.getCargoMaxLiters());
                    return rad;
                })
                .toList();
    }

    /**
     * Raderar namngivna rader som ännu saknar volym — städvägen efter ett parserhaveri.
     *
     * <p><b>Varför den behövs.</b> Natten till 2026-09-17 la Bilweb till filter- och stadslänkar
     * på varje märkessida, och namnsynken tog dem för modeller: <b>3551</b> rader som
     * {@code Volvo Ystad} och {@code XPENG 2024} på en körning. Tabellen hade ingen raderingsväg
     * alls, så skräpet hade blivit kvar i {@code /api/cars}, i {@code /api/stats} (models
     * 2116 → 5667) och främst i arbetslistan {@link #namnUtanVolym()}, där det la sig först i
     * bokstavsordningen och åt hela nattbudgeten för bagagevolymerna.
     *
     * <p><b>Rader med volym rörs aldrig.</b> En uppmätt siffra är det enda i tabellen som inte
     * går att skapa om ur källan, och en städlista skriven för hand är precis det tillfälle då
     * ett namn kan slinka med av misstag. Sådana rader räknas som {@code skyddade} i stället,
     * så att ett felskrivet namn syns i svaret i stället för att tyst radera data.
     *
     * @param dryRun true = räkna och redovisa, rör ingenting
     */
    @Transactional
    public Map<String, Object> raderaUtanVolym(String namnLista, boolean dryRun) {
        Map<String, List<CargoSpec>> byNorm = new HashMap<>();
        for (CargoSpec cs : repo.findAll()) {
            byNorm.computeIfAbsent(normalize(cs.getCarName()), k -> new ArrayList<>()).add(cs);
        }

        List<CargoSpec> attRadera = new ArrayList<>();
        List<String> skyddade = new ArrayList<>(), okanda = new ArrayList<>();
        for (String rad : namnLista.split("\\R")) {
            String namn = rad.trim().replaceAll("^\"|\"$", "");
            if (namn.isBlank() || namn.startsWith("#")) continue;
            List<CargoSpec> rader = byNorm.get(normalize(namn));
            if (rader == null || rader.isEmpty()) { okanda.add(namn); continue; }
            for (CargoSpec cs : rader) {
                if (cs.getCargoLiters() != null && cs.getCargoLiters() > 0) skyddade.add(cs.getCarName());
                else attRadera.add(cs);
            }
        }

        if (!dryRun && !attRadera.isEmpty()) {
            repo.deleteAll(attRadera);
            log.info("cargo_spec: raderade {} rader utan volym ({} skyddade, {} okända namn)",
                    attRadera.size(), skyddade.size(), okanda.size());
        }
        Map<String, Object> ut = new LinkedHashMap<>();
        ut.put("dryRun", dryRun);
        ut.put("raderade", attRadera.size());
        ut.put("skyddade", skyddade.size());
        ut.put("skyddadeRader", skyddade);
        ut.put("okanda", okanda.size());
        ut.put("okandaRader", okanda.size() > 50 ? okanda.subList(0, 50) : okanda);
        // Efter deleteAll speglar count() redan raderingen; i dryRun är talet en prognos.
        ut.put("kvar", dryRun ? repo.count() - attRadera.size() : repo.count());
        return ut;
    }

    /**
     * Hur stor del av tabellen som faktiskt har en uppmätt volym.
     *
     * <p>Finns för att täckningen annars inte går att mäta: admin-API:t hade `import` och
     * `upsert` för bagagedata men inget som läser, så enda sättet att se om nattens ifyllning
     * gjort något var att läsa Render-loggen. Siffran styr dessutom en designfråga —
     * bagagevaktens {@code requireCargoCapacity} faller bara på positivt bevis just för att
     * täckningen är låg, och när den närmar sig 100 % för elbilar går den regeln att skärpa.
     *
     * <p><b>Läs {@code total} rätt:</b> det är antalet rader i cargo_spec (243 den 2026-08-10),
     * INTE antalet bilar appen känner till. {@code /api/cars} svarade 697 och användes först
     * som nämnare här, men den är unionen av cargo_spec och ev_spec — misstaget dolde att
     * {@code utanVolym} redan var 0 och att nattens ifyllning därför inte kunde göra något.
     *
     * @return {@code total} = alla kända bilnamn, {@code medVolym} = de med siffra
     */
    public Map<String, Long> coverage() {
        long total = repo.count();
        long medVolym = repo.countWithVolume();
        return new LinkedHashMap<>(Map.of(
                "total", total,
                "medVolym", medVolym,
                "utanVolym", total - medVolym));
    }

    /**
     * Antecknar att bilen prövats mot auto-data utan att ge en volym, så att nattens försök går
     * till bilar vi inte testat i stället för till kända nej.
     *
     * <p><b>Varför det behövdes — mätt i drift 2026-09-21.</b> Arbetslistan
     * ({@code AutoDataCargoFillService.arbetslista}) sorteras {@code ORDER BY car_name} och betas
     * uppifrån med ett tak på 150 <i>försök</i> per natt. En bil som missade lämnade inget spår,
     * låg kvar på sin plats i alfabetet och åt ett försök varje natt — för alltid. Huvudet är
     * dessutom fullt av bilar auto-data omöjligt kan ha: AC Cobra, Alpina B5, Aston Martin DB9,
     * Austin Mini, Bentley S2, BMW 1502, BMW 2002, Chrysler Royal. De 150 försöken räckte den
     * 2026-09-21 från {@code Abarth 124 Spider} till ungefär {@code Citroen C1}, och
     * <b>826 av de 976 namnen hade aldrig prövats en enda gång</b>. Kurvan bakåt visar
     * kvävningen: +25, +2, +1, +1, 0 fyllda per natt.
     *
     * <p>Exakt samma fel, samma orsak och samma fix som {@code IceGenerationService.noteraMiss}
     * fick 2026-08-16 — lärdomen drogs då för generationsåren men aldrig för bagaget.
     *
     * <p><b>Bara ett svar vi förstått parkeras.</b> Ett undantag är ett nätverksfel eller en
     * tillfälligt trasig sida och antecknas aldrig; se catch-grenen i
     * {@code AutoDataCargoFillService.fyllSaknadeVolymer}.
     */
    public void noteraMiss(String carName, String orsak) {
        if (carName == null || carName.isBlank() || jdbc == null) return;
        try {
            long dag = java.time.LocalDate.now().toEpochDay();
            String nyckel = normalize(carName);
            jdbc.update("DELETE FROM cargo_spec_miss WHERE car_name = ?", nyckel);
            jdbc.update("INSERT INTO cargo_spec_miss(car_name, visningsnamn, forsokt_dag, orsak) "
                    + "VALUES (?, ?, ?, ?)", nyckel, carName, (int) dag, orsak);
            missCache = null;
        } catch (Exception e) {
            log.warn("cargo_spec_miss: kunde inte skriva {}: {}", carName, e.getMessage());
        }
    }

    /**
     * Sant när bilen prövats utan träff inom fönstret — arbetslistan hoppar över den.
     *
     * <p>Fail-open vid läsfel: hellre ett bortkastat försök än en bil som aldrig prövas.
     */
    public boolean harFarskMiss(String carName) {
        Integer dag = missDag(carName);
        if (dag == null) return false;
        return java.time.LocalDate.now().toEpochDay() - dag < MISS_GILTIG_DAGAR;
    }

    /**
     * Sant när bilen HAR ett nej men fönstret gått ut — den står i arbetslistan som en omprövning,
     * inte som en ny bil.
     *
     * <p><b>Varför det behövs — natten mot 2026-11-23.</b> Nattrutinen slog LARM två nätter i rad:
     * "0 av 150 kvar" med både medVolym och bagageMissar stilla. Men missarna SKREVS: 146, 143, 148
     * och 150 rader fick dagens datum 11-20 till 11-23. Det var svepets 150-satser från 10-20 till
     * 10-26 som gick ut efter 30 dagar och missade igen. {@link #noteraMiss} skriver om samma rad
     * (DELETE + INSERT), så räknaren står still fast jobbet arbetar fullt. Utan att veta hur många
     * av listan som är omprövningar går det läget inte att skilja från en död källa.
     */
    public boolean harUtgangenMiss(String carName) {
        Integer dag = missDag(carName);
        if (dag == null) return false;
        return java.time.LocalDate.now().toEpochDay() - dag >= MISS_GILTIG_DAGAR;
    }

    private Integer missDag(String carName) {
        if (carName == null || carName.isBlank()) return null;
        Map<String, Integer> m = missCache;
        if (m == null) {
            m = new HashMap<>();
            if (jdbc != null) {
                try {
                    for (Map<String, Object> r : jdbc.queryForList(
                            "SELECT car_name, forsokt_dag FROM cargo_spec_miss")) {
                        m.put((String) r.get("car_name"), ((Number) r.get("forsokt_dag")).intValue());
                    }
                } catch (Exception e) {
                    log.warn("cargo_spec_miss: kunde inte läsas: {}", e.getMessage());
                }
            }
            missCache = m;
        }
        return m.get(normalize(carName));
    }

    /**
     * Glömmer EN bils miss, så nattjobbet prövar om just den.
     *
     * <p>Anropas när volymen väl kommit in: träffen är färskare än anteckningen, och en
     * kvarglömd rad hade räknats i {@link #antalMissar} utan att betyda något. Samma skäl som
     * {@code IceGenerationService.spara} rensar sin miss.
     */
    public void rensaMiss(String carName) {
        if (carName == null || carName.isBlank() || jdbc == null) return;
        try {
            jdbc.update("DELETE FROM cargo_spec_miss WHERE car_name = ?", normalize(carName));
            missCache = null;
        } catch (Exception e) {
            log.warn("cargo_spec_miss: kunde inte rensas för {}: {}", carName, e.getMessage());
        }
    }

    /**
     * Glömmer alla parkerade missar så nattjobbet prövar om dem redan i natt.
     *
     * <p>Hör ihop med varje rättning i uppslaget: en miss är ett nej på frågan vi ställde, och
     * rättar vi frågan är gamla nej inte längre svar utan obesvarade. Utan den här överlever ett
     * felaktigt nej sin rättning i upp till {@link #MISS_GILTIG_DAGAR} dagar — precis det som
     * hände generationsåren i augusti, där 139 rader låg parkerade genom hela rättningen.
     */
    public int rensaMissar() {
        if (jdbc == null) return 0;
        try {
            int n = jdbc.update("DELETE FROM cargo_spec_miss");
            missCache = null;
            return n;
        } catch (Exception e) {
            log.warn("cargo_spec_miss: kunde inte tömmas: {}", e.getMessage());
            return 0;
        }
    }

    /**
     * Antal bilar som ligger som känt nej just nu.
     *
     * <p>Talet står i {@code GET /api/admin/cargo-coverage} och inte bara i loggen, av samma skäl
     * som {@code iceGenerations} gör det: nattkontrollrutinerna kan inte läsa Render-loggen, och
     * en siffra som bara finns där går aldrig att bevaka. Det är dessutom den <b>andra halvan</b>
     * av bagagelarmet: står {@code medVolym} still ska det här talet ha vuxit. Rör sig ingetdera
     * har jobbet slutat nå källan — en vakt som bara larmar åt ett håll är halv.
     */
    public long antalMissar() {
        if (jdbc == null) return 0;
        try {
            Long n = jdbc.queryForObject("SELECT COUNT(*) FROM cargo_spec_miss", Long.class);
            return n == null ? 0 : n;
        } catch (Exception e) {
            return 0;
        }
    }

    /** Antal parkerade missar per orsak — i dag bara {@code ej-hittad}, men formen är densamma. */
    public Map<String, Long> missarPerOrsak() {
        Map<String, Long> ut = new LinkedHashMap<>();
        if (jdbc == null) return ut;
        try {
            for (Map<String, Object> r : jdbc.queryForList(
                    "SELECT COALESCE(orsak, 'okand') AS orsak, COUNT(*) AS antal "
                            + "FROM cargo_spec_miss GROUP BY COALESCE(orsak, 'okand') ORDER BY 2 DESC")) {
                ut.put((String) r.get("orsak"), ((Number) r.get("antal")).longValue());
            }
        } catch (Exception e) {
            log.warn("cargo_spec_miss: kunde inte räknas per orsak: {}", e.getMessage());
        }
        return ut;
    }

    /**
     * De parkerade bilarna, äldsta försöket först — underlaget för
     * {@code GET /api/admin/cargo-specs/missar}.
     *
     * <p>Räknaren säger hur MÅNGA som är parkerade, aldrig VILKA. Just den skillnaden avgör om
     * listan är frisk: ligger Volvo XC60 och Volkswagen Golf som nej är det uppslaget som är
     * trasigt, medan AC Cobra och Bentley S2 är precis vad auto-data ska sakna.
     */
    public List<Map<String, Object>> listaMissar() {
        if (jdbc == null) return List.of();
        try {
            return jdbc.queryForList("SELECT car_name, visningsnamn, forsokt_dag, orsak "
                            + "FROM cargo_spec_miss ORDER BY forsokt_dag, car_name")
                    .stream()
                    .map(r -> {
                        Map<String, Object> rad = new LinkedHashMap<String, Object>();
                        String visning = (String) r.get("visningsnamn");
                        rad.put("bil", visning != null ? visning : r.get("car_name"));
                        rad.put("provadDag", java.time.LocalDate.ofEpochDay(
                                ((Number) r.get("forsokt_dag")).longValue()).toString());
                        rad.put("orsak", r.get("orsak"));
                        return rad;
                    })
                    .toList();
        } catch (Exception e) {
            log.warn("cargo_spec_miss: kunde inte listas: {}", e.getMessage());
            return List.of();
        }
    }

    /**
     * Fyller en tom bagagevolym med en uppmätt siffra från nattens EV-synk.
     *
     * <p>Luckan är bilar som <b>saknar rad</b>, inte rader som saknar siffra: {@code cargo_spec}
     * har 243 rader och samtliga bär volym, medan {@code ev_spec} har 518 elbilsvarianter.
     * Första versionen fyllde bara rader där volymen var {@code null} och vägrade skapa nya —
     * den kunde alltså aldrig fylla någonting, vilket syntes först när
     * {@code /api/admin/cargo-coverage} svarade {@code utanVolym: 0} efter en 12-minuterskörning
     * som rört noll rader. Motivet till spärren ("nya rader per variant skräpar ned
     * autocomplete") höll inte heller: {@code /api/cars} är unionen av cargo_spec och ev_spec,
     * så namnen ligger redan där.
     *
     * <p>ev-database bär både "Cargo Volume" och "Cargo Volume Max" på de bilsidor EV-synken
     * ändå besöker varje natt, så volymen kostar inget extra anrop — men den täcker bara elbilar.
     *
     * <p>Tre regler:
     * <ul>
     *   <li><b>Befintlig volym skrivs aldrig över.</b> DataLoaders seedade volymer är
     *       handkontrollerade och vinner alltid över en skrapad siffra.</li>
     *   <li><b>Mest specifika namnet vinner</b> när flera rader matchar, samma regel som
     *       {@link #formatForTitle}: "Kia EV6 GT" före "Kia EV6" för en GT-sida.</li>
     *   <li><b>Saknas raden helt skapas den</b>, under ev-databases variantnamn. Uppslaget tar
     *       ändå längsta matchande namn, så en GT-rad vid sidan av basmodellen gör lookupen mer
     *       exakt och inte sämre.</li>
     * </ul>
     *
     * @return true om en rad fylldes eller skapades
     */
    @Transactional
    public boolean fillFromScrape(String scrapedName, int liters, int maxLiters) {
        return fillFromScrape(scrapedName, liters, maxLiters, 0);
    }

    /**
     * Som ovan, men med sidans årsmodell.
     *
     * <p><b>Årtalet skrivs BARA på en rad som är sidans egen bil</b> — den som skapades här, eller
     * en vars namn är exakt det skrapade. En rad som matchades under ett KORTARE namn (skrapad
     * "Kia EV6 Long Range 2WD" fyller raden "Kia EV6") får förbli odaterad: daterade vi den med
     * 2026 hade ett EV6-kort från 2022 stängts ute från sin egen bagagevolym. Generalisten ska
     * gälla alla år; bara varianten bär sitt årtal.
     */
    @Transactional
    public boolean fillFromScrape(String scrapedName, int liters, int maxLiters, int modelYear) {
        return fillFromScrape(scrapedName, liters, maxLiters, modelYear, null);
    }

    /**
     * Som ovan, men med kallans drivmedel ({@code "el"} eller {@code "ice"}).
     *
     * <p>Skrivs pa raden som fylldes ELLER matchades - aven under ett kortare namn, till skillnad
     * fran arsmodellen. Drivmedlet varierar inte mellan generationer.
     */
    @Transactional
    public boolean fillFromScrape(String scrapedName, int liters, int maxLiters, int modelYear,
                                  String drivmedel) {
        if (scrapedName == null || scrapedName.isBlank() || liters <= 0) return false;
        Set<String> scrapedWords = new HashSet<>(Arrays.asList(normalize(scrapedName).split("\\s+")));

        // Sök bland ALLA rader, inte bara de tomma: en rad som redan bär volym betyder att bilen
        // är täckt, och då ska ingen ny rad skapas för samma bil under ett variantnamn.
        CargoSpec match = repo.findAll().stream()
                .filter(cs -> {
                    String[] nameWords = normalize(cs.getCarName()).split("\\s+");
                    if (nameWords.length < 2) return false;   // "Volvo" ensamt matchar allt
                    for (String w : nameWords) if (!scrapedWords.contains(w)) return false;
                    return true;
                })
                .max(Comparator.comparingInt(cs -> normalize(cs.getCarName()).split("\\s+").length))
                .orElse(null);

        if (match == null) {
            repo.save(new CargoSpec(scrapedName, liters, maxLiters > 0 ? maxLiters : null));
            if (modelYear > 0) sattArsmodell(scrapedName, modelYear);
            sattDrivmedel(scrapedName, drivmedel);
            return true;
        }
        // Årtalet skrivs FÖRE den tidiga returen nedan: en rad som redan bär volym ska ändå bli
        // daterad, annars hade backfyllningen krävt att tabellen tömdes först.
        if (modelYear > 0 && normalize(match.getCarName()).equals(normalize(scrapedName)))
            sattArsmodell(match.getCarName(), modelYear);
        // Drivmedlet skrivs OCKSÅ på en rad som matchats under ett kortare namn, och även när
        // raden redan bär volym: "Kia EV6" är en elbil oavsett vilken variantsida som fyllde den,
        // och backfyllningen hade annars krävt en tom tabell.
        sattDrivmedel(match.getCarName(), drivmedel);
        if (match.getCargoLiters() != null && match.getCargoLiters() > 0) return false;

        match.setCargoLiters(liters);
        if (maxLiters > 0) match.setCargoMaxLiters(maxLiters);
        repo.save(match);
        return true;
    }

    /** Elbilar vars bagage skiljer sig från raden namnet annars träffar: bensinsyskonet, en annan marknad eller nästa generation. */
    private record Elbagage(java.util.regex.Pattern namn, int tillAr, int liter, int max) {}
    private static Elbagage el(String namn, int tillAr, int liter, int max) {
        return new Elbagage(java.util.regex.Pattern.compile("(?i)^" + namn), tillAr, liter, max);
    }
    private static final List<Elbagage> ELBAGAGE = List.of(   // ev-database 2026-12-30
            el("Honda e(?![:\\w])", 9999, 171, 861), el("Kia e-Soul\\b", 9999, 315, 1339), el("Kia Soul EV\\b", 9999, 281, 891),
            el("Audi e-tron(?! GT)\\b", 9999, 660, 1725), el("Volvo XC40 (Recharge|P8|Pure)(?!.*\\bT[45]\\b)", 9999, 419, 1295),
            el("Jaguar I-Pace\\b", 9999, 505, 1163), el("Lexus UX 300e\\b", 9999, 316, 1231), el("Lexus RZ\\b", 9999, 522, 1515),
            el("Mercedes(-Benz)? EQE SUV\\b", 9999, 520, 1675), el("Hyundai Kona (Electric|EV)\\b", 2023, 332, 1114),
            // Raden "Opel Zafira" är Zafira Life (2019-, skåpbil). De äldre är familjebussar; talen gäller femsitsigt läge.
            // B och Tourer såldes samtidigt 2012-2014, så utan "Tourer" i titeln gäller B:s lägre tal.
            el("Opel Zafira Tourer\\b", 9999, 710, 1860), el("Opel Zafira Life\\b", 9999, 603, 3968),
            el("Opel Zafira(?! Electric|[ -]e\\b)", 2005, 640, 1700), el("Opel Zafira(?! Electric|[ -]e\\b)", 2018, 645, 1820));

    /**
     * Motornamn till modellrad: "BMW 320d" och "Mercedes GLC220" når annars aldrig "BMW 3-serien" och
     * "Mercedes GLC". Åren är de där radens volym gäller generationen (eller är lägre än den), så en titel
     * utan år eller utanför spannet får inget svar. Används bara när den vanliga matchningen är tom.
     */
    private record Motornamn(java.util.regex.Pattern namn, String rad, int franAr, int tillAr) {}
    private static Motornamn mb(String klass, String nummer, String rad, int franAr, int tillAr) {
        return new Motornamn(java.util.regex.Pattern.compile("(?i)^Mercedes(-Benz)? " + klass + "[ -]?" + nummer
                + "(?![\\d+])"), rad, franAr, tillAr);
    }
    private static Motornamn bmw(String nummer, String rad, int franAr) {
        return new Motornamn(java.util.regex.Pattern.compile("(?i)^BMW " + nummer + "(?!\\d)"), rad, franAr, 9999);
    }
    // C400, GLC400, GLA/GLB350 och "250+" är utelämnade: de är också elbilar med eget bagage.
    private static final List<Motornamn> MOTORNAMN = List.of(
            mb("A", "(160|180|200|220|250)", "Mercedes A-Klass", 2019, 9999),
            mb("B", "(160|180|200|220|250)", "Mercedes B-klass", 2012, 2018),
            mb("C", "(160|180|200|220|250|300)", "Mercedes C-klass", 2014, 9999),
            mb("E", "(200|220|250|300|350|400|450)", "Mercedes E-klass", 2016, 9999),
            mb("S", "(350|400|450|500|580)", "Mercedes S-klass", 2021, 9999),
            mb("GLA", "(180|200|220|250)", "Mercedes GLA", 2014, 9999),
            mb("GLB", "(180|200|220|250)", "Mercedes GLB", 2020, 9999),
            mb("GLC", "(200|220|300)", "Mercedes GLC", 2023, 9999),
            mb("GLE", "(300|350|400|450|580)", "Mercedes GLE", 2019, 9999),
            bmw("1(16|18|20|28)", "BMW 1-serie", 2020), bmw("3(16|18|20|25|28|30|35|40)", "BMW 3-serien", 2012),
            bmw("4(18|20|25|28|30|35|40)", "BMW 4-serie", 2014), bmw("5(18|20|23|25|28|30|35|40|50)", "BMW 5-serien", 2010));

    /** Laddhybrider ("330e", "GLC300de") och andra karosser har mindre bagage än modellraden. */
    private static final java.util.regex.Pattern ANNAT_BAGAGE = java.util.regex.Pattern.compile(
            "(?i)\\d\\s?[dx]?e\\b|hybrid|phev|plug|elektri|electric|\\bEQ\\b|coup|cab|convertible|gran |\\bGT\\b");

    private CargoSpec modellradForMotornamn(String namn, Integer ar) {
        if (ar == null || ANNAT_BAGAGE.matcher(namn).find()) return null;
        for (Motornamn m : MOTORNAMN) {
            if (ar < m.franAr() || ar > m.tillAr() || !m.namn().matcher(namn).find()) continue;
            String rad = normalize(m.rad());
            return repo.findAll().stream().filter(c -> rad.equals(normalize(c.getCarName()))).findFirst().orElse(null);
        }
        return null;
    }

    /**
     * Motornamnets volym per generation, där modellraden gäller en annan generation: "Mercedes GLC 220d (2018)"
     * fick den nya bilens 620 liter i stället för 550. Överlappar två generationer samma år gäller det lägre talet,
     * och det gör det också när sedan och kombi skiljer sig. {@code max} 0 = okänd.
     * Källor, lästa 2027-01-01: autosize.org (BMW och Mercedes per generation) och carbuyer.co.uk (1-serie F20, GLC X253).
     * CLK, G-klass och 6-serie har olika kaross under samma namn: cabrioleten och Gran Turismo pekas ut av titeln,
     * annars gäller kupén, och G-klass gäller den långa. SLK-talen är med taket uppe.
     * CLS 2004-2010, GL, GLK, R, SLC och V har modellradens tal: där finns en generation, eller raden är lägst.
     */
    private record Generationsvolym(java.util.regex.Pattern namn, int franAr, int tillAr, int liter, int max) {}
    private static Generationsvolym gen(String namn, int franAr, int tillAr, int liter, int max) {
        return new Generationsvolym(java.util.regex.Pattern.compile("(?i)^" + namn + "(?![\\d+])"), franAr, tillAr, liter, max);
    }
    private static final String MB = "Mercedes(-Benz)? ", TRE = "[ -]?\\d{3}";
    private static final List<Generationsvolym> GENERATIONSVOLYM = List.of(
            gen("BMW M?1[1-4]\\d", 2004, 2011, 330, 1150), gen("BMW M?1[1-4]\\d", 2012, 2019, 360, 1200),
            gen("BMW M?2[1-4]\\d", 2014, 9999, 390, 0), gen("BMW 3[1-4]\\d", 2005, 2011, 450, 0),
            gen("BMW 5[2-5]\\d", 2004, 2009, 500, 0), gen("BMW M?7[2-6]\\d", 2009, 2015, 500, 0),
            gen("BMW M?7[2-6]\\d", 2016, 2022, 515, 0), gen("BMW M?7[2-6]\\d", 2023, 9999, 500, 0),
            gen("BMW M?8[4-5]0", 2018, 9999, 350, 0),
            gen("BMW 6[2-5]\\d", 2004, 2010, 450, 0), gen("BMW 6[2-5]\\d", 2011, 2018, 460, 0),
            gen(MB + "CLK" + TRE, 1997, 2002, 420, 0), gen(MB + "CLK" + TRE, 2003, 2009, 435, 0),
            gen(MB + "SLK" + TRE, 1996, 2003, 348, 0), gen(MB + "SLK" + TRE, 2004, 2010, 300, 0), gen(MB + "SLK" + TRE, 2011, 2016, 335, 0),
            gen(MB + "G" + TRE, 1990, 2017, 480, 2250), gen(MB + "G" + TRE, 2018, 9999, 454, 0),
            gen(MB + "A" + TRE, 2005, 2012, 435, 1370), gen(MB + "A" + TRE, 2013, 2018, 341, 1157),
            gen(MB + "B" + TRE, 2005, 2011, 544, 2245), gen(MB + "C" + TRE, 2008, 2013, 475, 0),
            gen(MB + "E" + TRE, 2006, 2015, 540, 0), gen(MB + "S" + TRE, 2006, 2012, 560, 0), gen(MB + "S" + TRE, 2013, 2020, 510, 0),
            gen(MB + "GLC(" + TRE + "| ?(43|63))?", 2015, 2022, 550, 1600),
            gen(MB + "ML" + TRE, 2005, 2011, 551, 2050), gen(MB + "ML" + TRE, 2012, 2015, 690, 2010),
            gen(MB + "GLE" + TRE, 2015, 2018, 690, 2010), gen(MB + "GLK" + TRE, 2008, 2015, 450, 1550),
            gen(MB + "GL" + TRE, 2013, 2015, 680, 2300), gen(MB + "GLS" + TRE, 2016, 9999, 680, 2300),
            gen(MB + "CLA" + TRE, 2013, 2018, 470, 0), gen(MB + "CLA" + TRE, 2019, 2024, 460, 0),
            gen(MB + "CLS" + TRE, 2004, 2010, 505, 0), gen(MB + "CLS" + TRE, 2011, 2017, 475, 0), gen(MB + "CLS" + TRE, 2018, 2023, 490, 0),
            gen(MB + "R" + TRE, 2006, 2013, 869, 0), gen(MB + "SLC" + TRE, 2016, 2020, 335, 0), gen(MB + "V" + TRE, 2014, 9999, 610, 0),
            gen(MB + "EQA" + TRE, 0, 9999, 340, 1320), gen(MB + "EQB" + TRE, 0, 9999, 495, 1710), gen(MB + "EQC" + TRE, 0, 9999, 500, 1460),
            gen(MB + "EQE(?!.*SUV)[ -]?\\d{2,3}", 0, 9999, 430, 0), gen(MB + "EQS(?!.*SUV)[ -]?\\d{2,3}", 0, 9999, 610, 1770));

    /** Karosser som {@link #ANNAT_BAGAGE} annars stoppar, men som har ett eget belagt tal. */
    private static final String OPPEN = "\\b.*\\b(cab\\w*|convertible)\\b.*", GT = "\\b.*(gran turismo|\\bGT\\b).*";
    private static final List<Generationsvolym> KAROSSVOLYM = List.of(
            gen("BMW 6[2-5]\\d\\w*" + OPPEN, 2004, 2018, 300, 0), gen("BMW 6[2-4]\\d\\w*" + GT, 2017, 2023, 600, 1800),
            gen("BMW 6[2-5]\\d\\w*\\b.*\\b(gran )?coup\\S*.*", 2011, 2018, 460, 0), gen("BMW 6[2-5]\\d\\w*\\b.*\\bcoup\\S*.*", 2004, 2010, 450, 0),
            gen(MB + "CLK" + TRE + OPPEN, 1998, 2002, 237, 0), gen(MB + "CLK" + TRE + OPPEN, 2003, 2010, 276, 0),
            gen(MB + "CLK" + TRE + "\\b.*\\bcoup\\S*.*", 1997, 2002, 420, 0), gen(MB + "CLK" + TRE + "\\b.*\\bcoup\\S*.*", 2003, 2009, 435, 0));

    private static CargoSpecDto generationsvolym(String namn, Integer ar) {
        CargoSpecDto kaross = volymUr(KAROSSVOLYM, namn, ar);
        return kaross != null || ANNAT_BAGAGE.matcher(namn).find() ? kaross : volymUr(GENERATIONSVOLYM, namn, ar);
    }

    private static CargoSpecDto volymUr(List<Generationsvolym> lista, String namn, Integer ar) {
        for (Generationsvolym g : lista)
            if ((ar == null ? g.franAr() == 0 : ar >= g.franAr() && ar <= g.tillAr()) && g.namn().matcher(namn).find())
                return new CargoSpecDto(g.liter(), g.max());
        return null;
    }

    /**
     * Vanliga bilars volym per generation, ur {@code bagage-generationer.csv} med källa per rad. Tabellen har en rad
     * per modell, så "Nissan Qashqai (2012)" fick 2021 års bil (504 liter i stället för 410). {@code liter} 0 = inget
     * pålitligt tal, då visar kortet inget hellre än fel generation; -1 = raden lämnar över till tabellen.
     */
    record Generationsrad(java.util.regex.Pattern namn, String kaross, int franAr, int tillAr, int liter, int max, String kalla) {}
    static final List<Generationsrad> GENERATIONSRADER = lasGenerationsrader();

    private static List<Generationsrad> lasGenerationsrader() {
        try (var in = CargoSpecService.class.getClassLoader().getResourceAsStream("bagage-generationer.csv")) {
            return new String(in.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8).lines()
                    .filter(r -> !r.isBlank() && !r.startsWith("#")).map(r -> r.split(";", -1))
                    .map(f -> new Generationsrad(
                            java.util.regex.Pattern.compile("(?i)^" + f[0].replace(" ", "[ -]?") + "(?![\\p{L}\\d+])"), f[1],
                            Integer.parseInt(f[2]), Integer.parseInt(f[3]), f[4].equals("-") ? -1 : Integer.parseInt(f[4]),
                            f[5].isBlank() ? 0 : Integer.parseInt(f[5]), f[6])).toList();
        } catch (java.io.IOException e) {
            throw new java.io.UncheckedIOException(e);
        }
    }

    /** Laddhybrider, elbilar, gasbilar och syskonmodeller har annat bagage än modellens vanliga bil. */
    private static final java.util.regex.Pattern ANNAN_BIL = java.util.regex.Pattern.compile(
            "(?i)plug|phev|laddhybrid|elektri|electric|recharge|twin engine|\\bEV\\b|\\be-?(hybrid|tech|tron|tense|power)|\\be:|4xe|\\bT8\\b"
            + "|\\bGTE\\b|\\bTGI\\b|G-?TEC|\\bCNG\\b|\\d\\s?[dx]?e\\b|TFSI e\\b|coup|cab|convertible|cross(?! ?country)|verso|sportsvan"
            + "|\\bplus\\b|\\+|picasso|cactus|tourer van|allspace|allroad|countryman|clubman|paceman|aceman|roadster|^ ?X\\b|type r\\b");
    private static final java.util.regex.Pattern KOMBI = java.util.regex.Pattern.compile(
            "(?i)kombi|combi|variant|avant|estate|wagon|touring sports|\\btourer|sports? ?tourer|grandtour|turnier|alltrack|\\b(sw|cw)\\b");
    private static final java.util.regex.Pattern SEDAN = java.util.regex.Pattern.compile("(?i)sedan|saloon|limousine");

    private static Generationsrad generationsrad(String namn, Integer ar) {
        if (ar == null) return null;
        String n = Normalizer.normalize(namn, Normalizer.Form.NFD).replaceAll("\\p{M}", "").trim();
        boolean kombi = KOMBI.matcher(n).find() || n.matches("(?i)seat .*\\bST\\b.*");
        String kaross = kombi ? "kombi" : SEDAN.matcher(n).find() ? "sedan" : "";
        Generationsrad utanKaross = null;
        for (Generationsrad g : GENERATIONSRADER) {
            var m = g.namn().matcher(n);
            if (ar < g.franAr() || ar > g.tillAr() || !m.find()) continue;
            String rest = n.substring(m.end());
            if (g.liter() < 0 || ANNAN_BIL.matcher(rest).find()
                    || (rest.toLowerCase(Locale.ROOT).contains("hybrid") && !n.matches("(?i)(toyota|lexus|kia niro|suzuki).*"))) return null;
            if (g.kaross().equals(kaross)) return g;
            if (g.kaross().isEmpty() && utanKaross == null) utanKaross = g;
        }
        return kombi ? null : utanKaross;   // en kombi utan egen rad får inte halvkombins tal
    }

    /** Av utan Spring, så att enhetsproven alltid läser tabellen. */
    @org.springframework.beans.factory.annotation.Value("${caradvice.titelminne:true}")
    boolean minnsTitlar;
    private final Titelminne<CargoSpecDto> titelminne = new Titelminne<>();

    public CargoSpecDto formatForTitle(String title) {
        return minnsTitlar && title != null ? titelminne.hamta(title, () -> slaUppTitel(title)) : slaUppTitel(title);
    }

    private CargoSpecDto slaUppTitel(String title) {
        String namn = title == null ? "" : CarTitle.stripYear(title);
        Integer ar = CarTitle.year(title);
        for (Elbagage e : ELBAGAGE)
            if (e.namn().matcher(namn).find() && (e.tillAr() == 9999 || (ar != null && ar <= e.tillAr())))
                return new CargoSpecDto(e.liter(), e.max());
        CargoSpecDto gen = generationsvolym(namn, ar);
        if (gen != null) return gen;
        Generationsrad rad = generationsrad(namn, ar);
        if (rad != null) return rad.liter() == 0 ? null : new CargoSpecDto(rad.liter(), rad.max());
        CargoSpec match = matchForTitle(title);
        if (match == null || match.getCargoLiters() == null) match = modellradForMotornamn(namn, ar);
        if (match == null || match.getCargoLiters() == null) return null;
        return new CargoSpecDto(match.getCargoLiters(),
                match.getCargoMaxLiters() != null ? match.getCargoMaxLiters() : 0);
    }

    /**
     * Vilken rad en korttitel FAKTISKT landar på, och vilka andra rader som var möjliga.
     *
     * <p>Finns sedan 2026-09-04 av samma skäl som listan över hela tabellen: ett fel som sitter i
     * VALET mellan rader syns inte i värdena. MG4 har tre volymer i tabellen — 363 l (första
     * generationen, 4 287 mm), 388 l (samma kaross enligt ev-database) och 577 l (MY26-bilen som
     * ev-database kallar "MG4 Urban", 4 395 mm och en helt annan bil) — och frågan "vilken av dem
     * får ett MG4-kort?" gick inte att svara på utan att läsa Render-loggen.
     */
    public Map<String, Object> traffForTitle(String title) {
        Map<String, Object> ut = new LinkedHashMap<>();
        ut.put("titel", title);
        CargoSpec match = matchForTitle(title);
        Map<String, Integer> ar = arsmodeller();
        ut.put("titelAr", CarTitle.year(title));
        ut.put("matchadRad", match == null ? null : match.getCarName());
        ut.put("liter", match == null ? null : match.getCargoLiters());
        ut.put("maxLiter", match == null ? null : match.getCargoMaxLiters());
        // Det kortet visar. "liter" ovan är bara tabellraden: motornamn som BMW 320d får sin volym i formatForTitle
        CargoSpecDto kort = slaUppTitel(title);
        ut.put("kortetsLiter", kort == null ? null : kort.cargoLiters());
        ut.put("kortetsMaxLiter", kort == null ? null : kort.cargoMaxLiters());
        ut.put("matchadArsmodell", match == null ? null : ar.get(normalize(match.getCarName())));
        String cleaned = normalize(CarTitle.stripYear(title == null ? "" : title));
        String forstaOrdet = cleaned.isBlank() ? "" : cleaned.split("\\s+")[0];
        List<Map<String, Object>> kandidater = new ArrayList<>();
        // Rader UTAN volym listas med (cargoLiters null) sedan 2026-09-05. De filtrerades bort
        // förut, och just därför gick Enyaq-skuggningen inte att se: den tomma raden
        // "Skoda Enyaq" VANN valet men syntes varken i kandidatlistan eller i tabellistningen.
        // Ett instrument som döljer de rader som kan vinna svarar på fel fråga.
        for (CargoSpec cs : repo.findAll()) {
            if (forstaOrdet.isBlank() || !normalize(cs.getCarName()).contains(forstaOrdet)) continue;
            Map<String, Object> rad = new LinkedHashMap<>();
            rad.put("carName", cs.getCarName());
            rad.put("cargoLiters", cs.getCargoLiters());
            rad.put("cargoMaxLiters", cs.getCargoMaxLiters());
            rad.put("arsmodell", ar.get(normalize(cs.getCarName())));
            kandidater.add(rad);
        }
        ut.put("kandidater", kandidater);
        return ut;
    }

    private CargoSpec matchForTitle(String title) {
        if (title == null) return null;
        // Elbilens eget bagage: "Mokka Electric" föll på bensinbilens 350 liter i stället för 310
        title = title.replaceAll("(?i)\\b(Mokka|Corsa) Electric\\b", "$1-e").replaceAll("(?i)\\bMG[ -]?([45])( EV)?\\b", "MG$1");
        String cleaned = normalize(CarTitle.stripYear(title));
        String[] titleWords = cleaned.split("\\s+");
        Set<String> titleSet = new HashSet<>(Arrays.asList(titleWords));

        List<CargoSpec> all = repo.findAll();
        Integer titelAr = CarTitle.year(title);
        Map<String, Integer> ar = arsmodeller();

        // Pass 1: varje ord i titeln måste vara ett ORD i radens namn.
        //
        // Var SUBSTRÄNG till 2026-09-05, och det gav fel bil åt både kort och chatt: "x3" finns i
        // "ix3", "tt" i "quattro", "cross" i "across", "a" i "a klass". Uppmätt i drift innan
        // bytet: Mercedes C-, E- och S-klass fick alla A-Klass 370 l, Tesla Model S fick Model 3:s
        // 594, BMW X3 fick iX3:ans 510, Audi Q7 fick SQ7:ans 428, Volvo C70 fick XC70:ans 408,
        // Suzuki S-Cross fick Suzuki Across 446 och Hyundai H-1 (skåpbil) fick i10:ans 252.
        //
        // Bytet mättes mot alla 1 837 bilnamn i /api/cars: 23 titlar bytte till RÄTT rad, 9 fick
        // en volym de saknade, och 22 tappade sin — men 20 av de 22 var fel bil (silence är rätt
        // svar där). De två äkta förlusterna var stavningsvarianter, "Fiat 500 X" mot "Fiat 500X"
        // och "Kia Cee´d" mot "Kia Ceed", och lagades som data. De 52 verkligt renderade
        // korttitlarna i car_video ändrades i ETT fall: Kia Niro EV fick sin egen 475 l i stället
        // för Niro PHEV:s 349. Titlar med trimord ("Volvo XC60 B4 AWD") går via pass 2 och rörs
        // inte av regeln.
        List<CargoSpec> kandidater = all.stream()
                .filter(cs -> {
                    Set<String> namnOrd = new HashSet<>(
                            Arrays.asList(normalize(cs.getCarName()).split("\\s+")));
                    for (String w : titleWords) if (!namnOrd.contains(w)) return false;
                    return true;
                })
                .toList();
        CargoSpec match = valjBastaRad(kandidater, cleaned, titelAr, ar);

        // Pass 2: all stored-name words are exact words in title (longest match wins)
        if (match == null) {
            match = all.stream()
                    .filter(cs -> {
                        String[] nameWords = normalize(cs.getCarName()).split("\\s+");
                        for (String w : nameWords) if (!titleSet.contains(w)) return false;
                        return true;
                    })
                    .max(Comparator.comparingInt(cs ->
                            normalize(cs.getCarName()).split("\\s+").length))
                    .orElse(null);
        }

        return match;
    }

    /**
     * Vilken av flera matchande rader som gäller för titeln.
     *
     * <p><b>Felet regeln lagar</b> (uppmätt 2026-09-04). Pass 1 tog {@code findFirst()} ur
     * {@code repo.findAll()} — alltså tabellordningen — och MG4 har rader från TVÅ generationer:
     * {@code MG4} 363 l (4 287 mm), {@code MG4 Premium/XPOWER} 388 l (samma kaross enligt
     * ev-database) och {@code MG4 Urban} 577 l, som är MY26-bilen på 4 395 mm. Ett kort för
     * "MG4 (2026)" fick förra generationens 363 l, och vilken rad som vann var en slump i
     * radordningen snarare än ett val.
     *
     * <p>Ordningen är: <b>(0)</b> {@link #generationsfilter} när modellen har en kurerad
     * generationsmarkör — två generationer kan bära SAMMA årsmodell och skiljs då inte av något
     * annat steg; <b>(1)</b> en rad vars årsmodell ligger EFTER kortets år får aldrig
     * användas — en kommande generation beskriver inte en äldre bil; <b>(2)</b> högsta årsmodell
     * som ryms i kortets år vinner; <b>(3)</b> odaterade rader vinner när titeln saknar år, så
     * "MG4" utan årtal fortsätter ge basraden; <b>(4)</b> kortast namn (närmast titeln); och
     * <b>(5)</b> vid kvarstående lika: MINSTA volymen. Sista steget är medvetet konservativt —
     * hellre lova för lite bagage än för mycket.
     *
     * <p><b>EN TOM RAD FÅR VINNA, och det är med flit.</b> Tabellen bär både en tom rad
     * {@code Skoda Enyaq} och en ifylld {@code Škoda Enyaq iV} (585 l); den tomma vinner på steg
     * (4) och {@link #formatForTitle} svarar {@code null}. Ett steg som lät ifyllda rader gå före
     * tomma provades 2026-09-05 och <b>backades efter skarp mätning</b>: av tabellens 998 tomma
     * rader kunde 123 nå en ifylld rad, men matchningen är substrängbaserad och raden bredvid är
     * ofta EN ANNAN BIL. Uppmätt i drift innan backningen: {@code Audi TT} → e-tron GT quattro
     * 405 l ("tt" är en substräng av "quattro"), {@code Ford Mustang} → Mustang Mach-E 402 l,
     * {@code Fiat Panda} → Grande Panda 361 l, {@code Citroen C5} → C5 Aircross 580 l,
     * {@code BMW X3 M} → iX3 510 l, {@code Audi e-tron} → A6 e-tron 502 l.
     *
     * <p>Namnen räcker alltså inte för att avgöra om grannraden är samma bil, och regeln bytte
     * TYSTNAD mot FEL TAL på ett kort — precis det som bagagearbetet 09-04 handlade om att få
     * bort. Skuggningen är därför ett DATAFEL (en dubblettrad utan siffra), inte ett fel i
     * rangordningen, och lagas rad för rad med {@code POST /api/admin/upsert/cargospecs}.
     */
    private CargoSpec valjBastaRad(List<CargoSpec> kandidater, String rentTitel,
                                   Integer titelAr, Map<String, Integer> ar) {
        kandidater = generationsfilter(kandidater, rentTitel, titelAr, ar);
        CargoSpec bast = null;
        int bastAr = -1, bastOrd = Integer.MAX_VALUE, bastLiter = Integer.MAX_VALUE;
        for (CargoSpec cs : kandidater) {
            Integer radAr = ar.get(normalize(cs.getCarName()));
            if (titelAr != null && radAr != null && radAr > titelAr) continue;   // framtida generation
            int arPoang = radAr == null ? (titelAr == null ? Integer.MAX_VALUE : -1) : radAr;
            int ord = normalize(cs.getCarName()).split("\\s+").length;
            int liter = cs.getCargoLiters() == null ? Integer.MAX_VALUE : cs.getCargoLiters();
            if (bast == null
                    || arPoang > bastAr
                    || (arPoang == bastAr && ord < bastOrd)
                    || (arPoang == bastAr && ord == bastOrd && liter < bastLiter)) {
                bast = cs; bastAr = arPoang; bastOrd = ord; bastLiter = liter;
            }
        }
        return bast;
    }

    /**
     * Kandidaterna som hör till den nya generationen, när modellen har en kurerad markör i
     * {@link #NYA_GENERATIONEN} och kortets år ligger på eller efter markörens första årsmodell.
     *
     * <p>Filtret är en INSKRÄNKNING och aldrig ett tillägg: hittar det ingen användbar rad med
     * markörordet lämnas listan orörd, och de vanliga stegen avgör som förut. Därför påverkas
     * varken "MG4 XPOWER (2026)" (som redan filtrerat bort Urban-raderna i pass 1) eller ett
     * odaterat "MG4" (som saknar årtal och alltså aldrig når hit).
     *
     * <p>Raden måste vara <b>användbar</b> för titelns år för att räknas — annars kunde filtret
     * lämna kvar bara rader som steg (1) sedan kastar, och matchningen hade tappat en volym den
     * hade före regeln. Ett filter som gör en bil OSYNLIG är värre än ett som väljer fel rad.
     */
    private List<CargoSpec> generationsfilter(List<CargoSpec> kandidater, String rentTitel,
                                              Integer titelAr, Map<String, Integer> ar) {
        if (titelAr == null || rentTitel == null || rentTitel.isBlank() || kandidater.size() < 2)
            return kandidater;
        for (String titelord : rentTitel.split("\\s+")) {
            Generationsmarkor markor = NYA_GENERATIONEN.get(titelord);
            if (markor == null || titelAr < markor.franAr()) continue;
            List<CargoSpec> traffar = kandidater.stream()
                    .filter(cs -> {
                        String namn = normalize(cs.getCarName());
                        if (!Arrays.asList(namn.split("\\s+")).contains(markor.markorord())) return false;
                        Integer radAr = ar.get(namn);
                        return radAr == null || radAr <= titelAr;
                    })
                    .toList();
            if (!traffar.isEmpty()) return traffar;
        }
        return kandidater;
    }

    // Updates existing entries that have null cargo_liters; inserts new entries
    @Transactional
    public int upsertCsv(String csv) {
        List<CargoSpec> all = repo.findAll();
        Map<String, CargoSpec> byNorm = new HashMap<>();
        for (CargoSpec cs : all) byNorm.put(normalize(cs.getCarName()), cs);

        int count = 0;
        for (String line : csv.split("\\R")) {
            line = line.trim();
            if (line.isBlank() || line.startsWith("#") || line.toLowerCase().startsWith("car_name")) continue;
            String[] parts = line.split(",", 3);
            String name = parts[0].trim().replaceAll("^\"|\"$", "");
            if (name.isBlank() || parts.length < 2) continue;
            Integer liters = null, maxLiters = null;
            try { liters = Integer.parseInt(parts[1].trim()); } catch (NumberFormatException ignored) {}
            if (parts.length > 2) { try { maxLiters = Integer.parseInt(parts[2].trim()); } catch (NumberFormatException ignored) {} }
            if (liters == null) continue;

            String normName = normalize(name);
            CargoSpec existing = byNorm.get(normName);
            if (existing != null && existing.getCargoLiters() == null) {
                existing.setCargoLiters(liters);
                if (maxLiters != null) existing.setCargoMaxLiters(maxLiters);
                repo.save(existing);
                count++;
            } else if (existing == null) {
                CargoSpec newEntry = new CargoSpec(name, liters, maxLiters);
                repo.save(newEntry);
                byNorm.put(normName, newEntry);
                count++;
            }
        }
        return count;
    }

    // CSV format: car_name,cargo_liters,cargo_max_liters (header row optional, cargo cols optional)
    public int importCsv(String csv) {
        Set<String> existing = repo.findAllCarNames().stream()
                .map(CargoSpecService::normalize)
                .collect(Collectors.toSet());
        int count = 0;
        for (String line : csv.split("\\R")) {
            line = line.trim();
            if (line.isBlank() || line.startsWith("#") || line.toLowerCase().startsWith("car_name")) continue;
            String[] parts = line.split(",", 3);
            String name = parts[0].trim().replaceAll("^\"|\"$", "");
            if (name.isBlank()) continue;
            Integer liters = null, maxLiters = null;
            if (parts.length > 1) { try { liters = Integer.parseInt(parts[1].trim()); } catch (NumberFormatException ignored) {} }
            if (parts.length > 2) { try { maxLiters = Integer.parseInt(parts[2].trim()); } catch (NumberFormatException ignored) {} }
            if (!existing.contains(normalize(name))) {
                repo.save(new CargoSpec(name, liters, maxLiters));
                existing.add(normalize(name));
                count++;
            }
        }
        return count;
    }

    // Rear legroom in mm — verified from evspecifications.com; estimates marked with ~
    private static final Map<String, Integer> LEGROOM_MM = new java.util.HashMap<>(Map.ofEntries(
        // Volvo
        Map.entry("Volvo EX30",              821),
        Map.entry("Volvo EX40",              917),
        Map.entry("Volvo C40",               917),
        Map.entry("Volvo XC40",              917),
        Map.entry("Volvo EX60",              950),
        Map.entry("Volvo EX90",              926),
        Map.entry("Volvo ES90",              980),  // ~
        Map.entry("Volvo XC60",              975),  // ~
        Map.entry("Volvo XC90",             1000),  // ~
        Map.entry("Volvo S60",               940),  // ~
        Map.entry("Volvo V60",               940),  // ~
        // Tesla
        Map.entry("Tesla Model 3",           894),
        Map.entry("Tesla Model Y",          1029),
        Map.entry("Tesla Model S",           975),
        // Volkswagen
        Map.entry("Volkswagen ID.3",         879),
        Map.entry("Volkswagen ID.4",         954),
        Map.entry("Volkswagen ID.5",         950),
        Map.entry("Volkswagen ID.7",        1000),
        Map.entry("Volkswagen ID.Buzz",     1100),
        // Hyundai
        Map.entry("Hyundai IONIQ 5",        1001),
        Map.entry("Hyundai IONIQ 6",         985),
        Map.entry("Hyundai IONIQ 9",        1100),  // ~
        Map.entry("Hyundai INSTER",          700),  // ~
        Map.entry("Hyundai Kona",            820),
        Map.entry("Hyundai Kona Electric",   820),
        // Kia
        Map.entry("Kia EV6",               1006),
        Map.entry("Kia EV3",                820),
        Map.entry("Kia EV9",               1087),
        Map.entry("Kia Niro EV",             937),
        Map.entry("Kia Niro",               937),
        // Polestar
        Map.entry("Polestar 2",             862),
        Map.entry("Polestar 3",             950),
        Map.entry("Polestar 4",             910),
        // BMW
        Map.entry("BMW i4",                 944),
        Map.entry("BMW i5",                 980),
        Map.entry("BMW i7",               1040),  // ~
        Map.entry("BMW iX1",                910),
        Map.entry("BMW iX2",                885),  // ~
        Map.entry("BMW iX3",                920),
        Map.entry("BMW iX",                 988),
        // Audi
        Map.entry("Audi Q4 e-tron",         984),
        Map.entry("Audi Q6 e-tron",         990),
        Map.entry("Audi Q8 e-tron",         960),
        Map.entry("Audi A6 e-tron",         990),  // ~
        Map.entry("Audi e-tron GT",         875),  // ~
        // Mercedes
        Map.entry("Mercedes EQA",           693),
        Map.entry("Mercedes EQB",           968),
        Map.entry("Mercedes EQC",           880),
        Map.entry("Mercedes EQE",          1050),
        Map.entry("Mercedes EQS",          1050),
        Map.entry("Mercedes CLA",           870),  // ~
        Map.entry("Mercedes G 580",         900),  // ~
        // Skoda
        Map.entry("Skoda Enyaq",            945),
        Map.entry("Skoda Elroq",            900),
        Map.entry("Skoda Epiq",             820),  // ~
        // Cupra / Seat
        Map.entry("Cupra Born",             879),
        Map.entry("Cupra Tavascan",         900),  // ~
        Map.entry("Cupra Raval",            720),  // ~
        // MG
        Map.entry("MG4",                    870),
        Map.entry("MG ZS EV",              920),
        Map.entry("MG ZS",                  920),
        Map.entry("MG5",                    870),
        // BYD
        Map.entry("BYD Atto 3",             880),
        Map.entry("BYD ATTO 2",             760),  // ~
        Map.entry("BYD Dolphin",            810),
        Map.entry("BYD Seal",               900),  // ~
        Map.entry("BYD TANG",              1000),  // ~
        // Dacia
        Map.entry("Dacia Spring",           843),
        // Fiat
        Map.entry("Fiat 500e",              702),
        Map.entry("Fiat 600e",              780),  // ~
        Map.entry("Fiat Grande Panda",      800),  // ~
        // Abarth
        Map.entry("Abarth 500e",            702),  // same as Fiat 500e
        Map.entry("Abarth 600e",            780),  // same as Fiat 600e
        // Renault
        Map.entry("Renault Zoe",            740),
        Map.entry("Renault Megane E-Tech",  835),
        Map.entry("Renault 5 E-Tech",       770),  // ~
        Map.entry("Renault 4 E-Tech",       850),  // ~
        Map.entry("Renault Scenic E-Tech",  950),  // ~
        Map.entry("Renault Twingo E-Tech",  650),  // ~
        // Nissan
        Map.entry("Nissan Leaf",            808),
        Map.entry("Nissan Ariya",           940),
        Map.entry("Nissan Micra",           750),  // ~
        // Toyota / Subaru
        Map.entry("Toyota bZ4X",            897),
        Map.entry("Toyota C-HR",            870),  // ~
        Map.entry("Toyota Urban Cruiser",   870),  // ~ (same platform as Suzuki e VITARA)
        Map.entry("Subaru Solterra",        942),  // ~ (same platform as bZ4X)
        // Ford
        Map.entry("Ford Mustang Mach-E",    975),
        Map.entry("Ford Capri",             940),  // ~
        Map.entry("Ford Explorer",         1000),  // ~
        Map.entry("Ford Puma Gen-E",        820),  // ~
        // Peugeot
        Map.entry("Peugeot e-208",          762),  // ~
        Map.entry("Peugeot e-2008",         820),  // ~
        Map.entry("Peugeot e-308",          870),  // ~
        Map.entry("Peugeot e-3008",         905),  // ~
        Map.entry("Peugeot e-5008",         960),  // ~
        // Opel
        Map.entry("Opel Corsa Electric",    780),  // ~
        Map.entry("Opel Mokka Electric",    800),  // ~
        Map.entry("Opel Astra Electric",    866),  // ~
        Map.entry("Opel Frontera Electric", 850),  // ~
        Map.entry("Opel Grandland Electric",940),  // ~
        // Citroën
        Map.entry("Citroen e-C3",           750),  // ~
        Map.entry("Citroen e-C4",           867),  // ~
        // DS
        Map.entry("DS 3 E-Tense",           790),  // ~
        Map.entry("DS 4 E-Tense",           880),  // ~
        Map.entry("DS 7 E-Tense",           950),  // ~
        // Mini
        Map.entry("Mini Cooper E",          720),  // ~
        Map.entry("Mini Cooper SE",         720),  // ~
        Map.entry("Mini Aceman",            780),  // ~
        Map.entry("Mini Countryman E",      900),  // ~
        // Porsche
        Map.entry("Porsche Taycan",         875),  // ~
        Map.entry("Porsche Macan Electric", 900),  // ~
        Map.entry("Porsche Cayenne Electric",980), // ~
        // Genesis
        Map.entry("Genesis GV60",           950),  // ~
        Map.entry("Genesis GV70",           960),  // ~
        Map.entry("Genesis G80",           1000),  // ~
        // Smart
        Map.entry("Smart 1",                875),  // ~
        Map.entry("Smart 3",                820),  // ~
        Map.entry("Smart 5",                940),  // ~
        // Alfa Romeo / Lancia
        Map.entry("Alfa Romeo Junior",      850),  // ~
        Map.entry("Lancia Ypsilon",         750),  // ~
        // Jeep
        Map.entry("Jeep Avenger Electric",  800),  // ~
        // Honda
        Map.entry("Honda eNy1",             880),  // ~
        // Lexus
        Map.entry("Lexus RZ",               950),  // ~
        // Leapmotor
        Map.entry("Leapmotor C10",          920),  // ~
        // NIO
        Map.entry("NIO ET5",                910),  // ~
        Map.entry("NIO EL6",                950),  // ~
        // Zeekr
        Map.entry("Zeekr 001",             1000),  // ~
        Map.entry("Zeekr 7X",              960),   // ~
        // Alpine
        Map.entry("Alpine A290",            730),  // ~
        // Mazda
        Map.entry("Mazda 6e",               970),  // ~
        // Xpeng
        Map.entry("Xpeng G6",              950),
        Map.entry("Xpeng G9",              960)    // ~
    ));

    public Integer getLegroom(String title) {
        if (title == null) return null;
        String cleaned = normalize(CarTitle.stripYear(title));
        String[] cleanedWords = cleaned.split("\\s+");
        Set<String> cleanedSet = new HashSet<>(Arrays.asList(cleanedWords));

        // Pass 1: all map-key words are present in title
        return LEGROOM_MM.entrySet().stream()
                .filter(e -> {
                    String[] keyWords = normalize(e.getKey()).split("\\s+");
                    for (String w : keyWords) if (!cleanedSet.contains(w)) return false;
                    return true;
                })
                .max(Comparator.comparingInt(e -> normalize(e.getKey()).split("\\s+").length))
                .map(Map.Entry::getValue)
                .orElse(null);
    }

    private static String normalize(String s) {
        return Normalizer.normalize(s, Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}", "")
                .toLowerCase()
                .replaceAll("[^a-z0-9\\s]", " ")
                .replaceAll("\\s+", " ")
                .trim();
    }
}
