package com.caradvice.scraper;

import com.caradvice.model.ExpertInsight;
import com.caradvice.service.ExpertInsightService;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.io.ByteArrayInputStream;
import java.net.URI;
import java.net.URLDecoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Hämtar Mobility Swedens månadsrapport (xlsx-bilagan i månadspressmeddelandet) och
 * uppdaterar registreringsstatistik-insikterna. Själva statistikdatabasen på
 * mobilitysweden.se är en Power BI-embed (oskrapbar), men pressmeddelandena har en
 * "Månadsrapport Nyregistreringar <månad> <år>.xlsx" med arken "PB - Rankinglista"
 * (alla personbilar) och "Elbil ranking" — YTD-sorterade modelltopplistor.
 *
 * Insikterna skrivs under ett eget källnamn och ERSÄTTS varje körning — de årsvisa
 * kuraterade raderna under "Mobility Sweden" rörs aldrig.
 *
 * @author Robert Andersson Kopler
 */
@Service
public class MobilityStatsSyncService {

    private static final Logger log = LoggerFactory.getLogger(MobilityStatsSyncService.class);

    /** Eget källnamn så månadsraderna kan ersättas utan att röra de kuraterade årsraderna */
    static final String EXPERT_NAME = "Mobility Sweden månadsläget";

    private static final String USER_AGENT =
            "Mozilla/5.0 (compatible; CarAdviceBot/1.0; +https://caradvice.onrender.com)";
    private static final String SITE = "https://mobilitysweden.se";
    private static final String LISTING_URL_PREFIX =
            SITE + "/statistik/Nyregistreringar_per_manad_1/nyregistreringar-";

    private static final String SHEET_TOTAL = "PB - Rankinglista";
    private static final String SHEET_EV = "Elbil ranking";
    private static final int COL_MODEL = 3;   // D — modellnamn (versalt)
    private static final int COL_MONTH = 5;   // F — antal aktuell månad
    private static final int COL_YTD = 12;    // M — ackumulerat i år
    private static final int MAX_DATA_ROWS = 25;

    private static final List<String> MONTHS = List.of(
            "januari", "februari", "mars", "april", "maj", "juni",
            "juli", "augusti", "september", "oktober", "november", "december");

    /** Rapportens gruppnamn → modellnamn som matchar bilkortens titlar */
    private static final Map<String, String> MODEL_GROUP_MAP = Map.of(
            "EX/XC40", "EX40",
            "ID.7/ID.7 TOURER", "ID.7");

    private static final Map<String, String> MAKE_MAP = Map.of(
            "VW", "Volkswagen",
            "MERCEDES-BENZ", "Mercedes",
            "BMW", "BMW");

    private final ExpertInsightService insightService;
    private final JobStatusService jobStatus;
    private final HttpClient http = HttpClient.newBuilder()
            .followRedirects(HttpClient.Redirect.NORMAL)
            .connectTimeout(Duration.ofSeconds(15))
            .build();

    public MobilityStatsSyncService(ExpertInsightService insightService, JobStatusService jobStatus) {
        this.insightService = insightService;
        this.jobStatus = jobStatus;
    }

    /**
     * Hämtar senaste rapporten och ersätter månadsinsikterna. Returnerar körsammanfattning.
     * Körstatusen skrivs här (inte i schemaläggaren) så även manuella triggers registreras.
     */
    public Map<String, Object> syncNow() {
        jobStatus.markStarted(JobStatusService.JOB_MOBILITY_STATS);
        Map<String, Object> result = runSync();
        if ("OK".equals(result.get("status"))) {
            jobStatus.markFinished(JobStatusService.JOB_MOBILITY_STATS,
                    (Integer) result.get("imported"), String.valueOf(result.get("source")));
        } else {
            jobStatus.markFailed(JobStatusService.JOB_MOBILITY_STATS, String.valueOf(result.get("error")));
        }
        return result;
    }

    private Map<String, Object> runSync() {
        try {
            String xlsxUrl = findLatestReportUrl();
            if (xlsxUrl == null) return Map.of("status", "ERROR", "error", "Hittade ingen xlsx-rapport");

            byte[] xlsx = download(xlsxUrl);
            List<ExpertInsight> insights = parseReport(xlsx);
            if (insights.isEmpty()) return Map.of("status", "ERROR", "error", "Inga rader kunde tolkas ur " + xlsxUrl);
            Elbilsranking ranking = parseElbilsranking(xlsx);
            if (ranking != null) cachaRanking(ranking);
            Drivmedelslage lage = parseDrivmedel(xlsx);
            if (lage != null) drivmedelCache = lage;

            insightService.deleteByExpert(EXPERT_NAME);
            insights.forEach(insightService::save);

            Map<String, Object> result = new LinkedHashMap<>();
            result.put("status", "OK");
            result.put("imported", insights.size());
            result.put("source", xlsxUrl);
            result.put("insights", insights.stream()
                    .map(i -> i.getCarMake() + " " + i.getCarModel() + ": " + i.getInsight()).toList());
            log.info("Mobility stats sync: {} insikter ur {}", insights.size(), xlsxUrl);
            return result;
        } catch (Exception e) {
            log.error("Mobility stats sync misslyckades: {}", e.getMessage(), e);
            return Map.of("status", "ERROR", "error", String.valueOf(e.getMessage()));
        }
    }

    // ── Upptäckt ──────────────────────────────────────────────────────────────

    /**
     * Översiktssidan över alla år. Den listar nyast först och fick novemberrapporten 2026
     * (publicerad 12-01) — årssidan hade den inte ens 12-04, så jobbet den 4:e läste oktober en
     * gång till och karusellens elbilsandel och ranking stod kvar på oktober.
     */
    private static final String OVERSIKT_URL = SITE + "/statistik/Nyregistreringar_per_manad_1";

    /**
     * Senaste månadsrapporten. Kandidaterna är de tre första artiklarna på översiktssidan (nyast
     * först) och de tre sista på årssidan (äldst först), och den vars xlsx-namn säger den senaste
     * månaden vinner — ingen av sidorna får ensam avgöra vad som är nyast. I januari kan årets
     * sidor sakna rapporter (decemberrapporten släpps i januari under fjolåret).
     */
    String findLatestReportUrl() throws Exception {
        int year = LocalDate.now(ZoneId.of("Europe/Stockholm")).getYear();
        String oversikt = null;
        try {
            oversikt = fetchHtml(OVERSIKT_URL);
        } catch (Exception e) {
            log.warn("Mobility Swedens översiktssida gick inte att läsa, bara årssidan provas: {}", e.toString());
        }
        for (int y : new int[]{year, year - 1}) {
            LinkedHashSet<String> kandidater = new LinkedHashSet<>();
            if (oversikt != null) kandidater.addAll(extractArticleUrls(oversikt, y).stream().limit(3).toList());
            List<String> articles = extractArticleUrls(fetchHtml(LISTING_URL_PREFIX + y), y);
            for (int i = articles.size() - 1; i >= 0 && i >= articles.size() - 3; i--) kandidater.add(articles.get(i));

            String basta = null;
            int bastaManad = Integer.MIN_VALUE;
            for (String artikel : kandidater) {
                String xlsx = extractXlsxUrl(fetchHtml(artikel));
                if (xlsx == null) continue;
                int manad = rapportManad(xlsx);
                if (basta == null || manad > bastaManad) {
                    basta = xlsx;
                    bastaManad = manad;
                }
            }
            if (basta != null) return basta;
        }
        return null;
    }

    private static final Pattern FILNAMNETS_MANAD = Pattern.compile(
            "(jan|feb|mar|apr|maj|jun|jul|aug|sep|okt|nov|dec)\\p{L}*\\.?\\s+(20\\d{2})\\.xlsx$");
    private static final List<String> MANADSFORKORTNINGAR = List.of(
            "jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec");

    /**
     * "Månadsrapport Nyregistreringar nov 2026.xlsx" → 2026*12 + 10. Okänt namn ger
     * {@link Integer#MIN_VALUE}, så att en läsbar period alltid vinner över en oläsbar.
     */
    static int rapportManad(String xlsxUrl) {
        String namn = URLDecoder.decode(xlsxUrl, StandardCharsets.UTF_8).toLowerCase();
        Matcher m = FILNAMNETS_MANAD.matcher(namn);
        if (!m.find()) return Integer.MIN_VALUE;
        return Integer.parseInt(m.group(2)) * 12 + MANADSFORKORTNINGAR.indexOf(m.group(1));
    }

    static List<String> extractArticleUrls(String listingHtml, int year) {
        Document doc = Jsoup.parse(listingHtml, SITE);
        LinkedHashSet<String> urls = new LinkedHashSet<>();
        for (Element a : doc.select("a[href*=/nyregistreringar-" + year + "/]")) {
            urls.add(a.absUrl("href"));
        }
        return new ArrayList<>(urls);
    }

    static String extractXlsxUrl(String articleHtml) {
        Document doc = Jsoup.parse(articleHtml, SITE);
        for (Element a : doc.select("a[href$=.xlsx]")) {
            String decoded = URLDecoder.decode(a.attr("href"), StandardCharsets.UTF_8).toLowerCase();
            if (decoded.contains("nadsrapport") || decoded.contains("nyregistreringar")) return a.absUrl("href");
        }
        return null;
    }

    // ── Parsning ──────────────────────────────────────────────────────────────

    /** En modellrad ur rankingarket */
    record RankRow(String rawName, int monthCount, int ytd) {}

    List<ExpertInsight> parseReport(byte[] xlsx) throws Exception {
        try (XSSFWorkbook wb = new XSSFWorkbook(new ByteArrayInputStream(xlsx))) {
            Sheet total = wb.getSheet(SHEET_TOTAL);
            Sheet ev = wb.getSheet(SHEET_EV);
            if (total == null || ev == null) return List.of();

            String period = findPeriod(total);                     // "juni 2026"
            String range = periodRange(period);                    // "januari–juni 2026"
            List<RankRow> totalTop = dataRows(total);
            List<RankRow> evTop = dataRows(ev);
            if (totalTop.isEmpty() || evTop.isEmpty() || period == null) return List.of();

            List<ExpertInsight> out = new ArrayList<>();

            RankRow leader = totalTop.get(0);
            String[] lm = normalizeName(leader.rawName());
            out.add(medKategori(new ExpertInsight(EXPERT_NAME, lm[0], lm[1], null, null,
                    "Sveriges mest registrerade bil " + range + ": " + fmt(leader.ytd())
                            + " nyregistreringar (Mobility Swedens månadsrapport).", null)));

            RankRow evLeader = evTop.get(0);
            String[] em = normalizeName(evLeader.rawName());
            String runnerUp = evTop.size() > 1 ? displayName(evTop.get(1).rawName()) : null;
            out.add(medKategori(new ExpertInsight(EXPERT_NAME, em[0], em[1], "elbil", null,
                    "Sveriges mest registrerade elbil " + range + ": " + fmt(evLeader.ytd())
                            + " nyregistreringar" + (runnerUp != null ? ", före " + runnerUp : "") + ".", null)));

            // Månadens etta (kan skilja sig från YTD-ettan) — hoppa över om samma bil
            RankRow monthLeader = totalTop.stream()
                    .max((a, b) -> Integer.compare(a.monthCount(), b.monthCount())).orElse(leader);
            if (!monthLeader.rawName().equals(leader.rawName())) {
                String[] mm = normalizeName(monthLeader.rawName());
                out.add(medKategori(new ExpertInsight(EXPERT_NAME, mm[0], mm[1], null, null,
                        "Månadens mest registrerade bil i Sverige (" + period + "): "
                                + fmt(monthLeader.monthCount()) + " nyregistreringar.", null)));
            }
            return out;
        }
    }

    /**
     * Rapporten namnger bilen men inte hyllan — kategorin lånas av tabellens övriga rader för
     * samma modell. Utan den bär total- och månadsettans rader varken kategori eller drivmedel,
     * och då når de aldrig rekommendationsprompten (mätt 2026-09-04: id 1416 Volvo XC60 var en av
     * fem sådana rader i hela tabellen). En handrättelse hade inte hjälpt: jobbet raderar och
     * skriver om sina EGNA rader varje månad, så kategorin måste sättas här, vid skrivningen.
     *
     * <p>Egna rader räknas inte med i uppslaget — annars hade en felaktig kategori kunnat
     * ärva sig själv månad efter månad.
     */
    private ExpertInsight medKategori(ExpertInsight rad) {
        rad.setCategory(insightService.kategoriForModell(rad.getCarMake(), rad.getCarModel(), EXPERT_NAME));
        return rad;
    }

    /** Datarader = sträng i modellkolumnen + tal i YTD-kolumnen (hoppar rubrikrader) */
    static List<RankRow> dataRows(Sheet sheet) {
        List<RankRow> rows = new ArrayList<>();
        for (Row row : sheet) {
            if (rows.size() >= MAX_DATA_ROWS) break;
            String name = stringAt(row, COL_MODEL);
            Integer ytd = intAt(row, COL_YTD);
            if (name == null || ytd == null || name.contains("Modell")) continue;
            Integer month = intAt(row, COL_MONTH);
            rows.add(new RankRow(name, month == null ? 0 : month, ytd));
        }
        return rows;
    }

    /** Letar "Nyregistreringar <månad> <år>" i arkets översta rader */
    static String findPeriod(Sheet sheet) {
        Pattern p = Pattern.compile("Nyregistreringar\\s+(\\p{L}+)\\s+(\\d{4})");
        for (Row row : sheet) {
            if (row.getRowNum() > 8) break;
            for (Cell c : row) {
                if (c.getCellType() == CellType.STRING) {
                    Matcher m = p.matcher(c.getStringCellValue());
                    if (m.find()) return m.group(1).toLowerCase() + " " + m.group(2);
                }
            }
        }
        return null;
    }

    /** "juni 2026" → "januari–juni 2026" (bara "januari 2026" i januari) */
    static String periodRange(String period) {
        if (period == null) return null;
        String month = period.split(" ")[0];
        return MONTHS.indexOf(month) <= 0 ? period : "januari–" + period;
    }

    // ── Elbilsrankingen till elbilsassistenten ────────────────────────────────

    /** En rad i elbilsrankingen: "Volvo EX40" med nyregistreringar hittills i år. */
    public record RankingRad(int plats, String modell, int antal) {}

    /** @param period "januari–september 2026" — hela året hittills, inte bara senaste månaden */
    public record Elbilsranking(String period, String kalla, List<RankingRad> rader) {}

    static final int RANKING_ANTAL = 10;
    private static final Duration RANKING_TTL = Duration.ofHours(12);

    private volatile Elbilsranking rankingCache;
    private volatile long rankingCachadVid;

    /**
     * Topp tio ur rapportens elbilsark, hittills i år. Elbilsassistentens försäljningstopp
     * läste förut elbilsvaruhuset.se, som slutade uppdatera sin lista efter juni 2026 — men
     * samma Mobility Sweden-siffror låg redan här varje månad, bara utan att någon frågade.
     *
     * <p>Cachas i tolv timmar. Ett misslyckande cachas aldrig; då lämnas den senaste lyckade
     * listan, eller {@code null} om det aldrig lyckats sedan omstart.
     */
    public synchronized Elbilsranking elbilsranking() {
        Elbilsranking cachad = rankingCache;
        if (cachad != null && System.currentTimeMillis() - rankingCachadVid < RANKING_TTL.toMillis()) return cachad;
        try {
            String xlsxUrl = findLatestReportUrl();
            byte[] xlsx = xlsxUrl == null ? null : download(xlsxUrl);
            Elbilsranking ny = xlsx == null ? null : parseElbilsranking(xlsx);
            if (xlsx != null) {
                // Samma fil bär drivmedelsarket: en nedladdning räcker för båda.
                Drivmedelslage lage = parseDrivmedel(xlsx);
                if (lage != null) drivmedelCache = lage;
            }
            if (ny != null) {
                cachaRanking(ny);
                return ny;
            }
            log.warn("Elbilsrankingen: ingen läsbar rapport hittades");
        } catch (Exception e) {
            log.warn("Elbilsrankingen gick inte att hämta: {}", e.toString());
        }
        return cachad;
    }

    private void cachaRanking(Elbilsranking ranking) {
        rankingCache = ranking;
        rankingCachadVid = System.currentTimeMillis();
    }

    static Elbilsranking parseElbilsranking(byte[] xlsx) throws Exception {
        try (XSSFWorkbook wb = new XSSFWorkbook(new ByteArrayInputStream(xlsx))) {
            Sheet ev = wb.getSheet(SHEET_EV);
            if (ev == null) return null;
            Sheet total = wb.getSheet(SHEET_TOTAL);
            String period = findPeriod(total != null ? total : ev);
            List<RankRow> rader = dataRows(ev);
            if (period == null || rader.isEmpty()) return null;

            List<RankingRad> ut = new ArrayList<>();
            for (RankRow r : rader.subList(0, Math.min(RANKING_ANTAL, rader.size()))) {
                ut.add(new RankingRad(ut.size() + 1, displayName(r.rawName()), r.ytd()));
            }
            return new Elbilsranking(periodRange(period), "Mobility Sweden", List.copyOf(ut));
        }
    }

    // ── Elbilsandelen till elbilsassistentens karusell (2026-11-10) ───────────

    /**
     * Månadens drivmedelsfördelning ur arket "PB - Drivmedel": antal elbilar, laddhybrider och
     * alla personbilar för månaden, samma månad i fjol och hittills i år.
     *
     * <p>Andelarna räknas här ur antalen i stället för att läsas ur rapportens procentceller:
     * antalen är det rapporten faktiskt mäter, och 12 594 / 24 660 går att stämma av för hand
     * mot pressmeddelandets "51 procent" (oktober 2026).
     *
     * @param period "oktober 2026"
     */
    public record Drivmedelslage(String period, int el, int laddhybrid, int totalt,
                                 int elIFjol, int totaltIFjol, int elHittills, int totaltHittills) {

        static int procent(int del, int helhet) {
            return helhet <= 0 ? 0 : (int) Math.round(100.0 * del / helhet);
        }

        /** "I oktober 2026 var **51 %** av Sveriges nya personbilar elbilar, upp från 36 % …" */
        public String text() {
            int nu = procent(el, totalt), fjol = procent(elIFjol, totaltIFjol);
            String jamfort = nu > fjol ? "upp från " + fjol + " %" : nu < fjol ? "ned från " + fjol + " %" : "samma som";
            return "I " + period + " var **" + nu + " %** av Sveriges nya personbilar elbilar, " + jamfort
                    + " ett år tidigare, medan laddhybriderna låg på " + procent(laddhybrid, totalt) + " %. "
                    + "Hittills i år ligger elbilsandelen på **" + procent(elHittills, totaltHittills) + " %**.";
        }

        /** Rapporten släpps i början av månaden efter: oktober 2026 → 2026-11-01. */
        public LocalDate datum() {
            String[] d = period.split(" ");
            return LocalDate.of(Integer.parseInt(d[1]), MONTHS.indexOf(d[0]) + 1, 1).plusMonths(1);
        }
    }

    static final String SHEET_DRIVMEDEL = "PB - Drivmedel";

    private volatile Drivmedelslage drivmedelCache;
    private final java.util.concurrent.atomic.AtomicBoolean drivmedelHamtas = new java.util.concurrent.atomic.AtomicBoolean();

    /**
     * Senast lästa drivmedelsläget, eller {@code null}. Blockerar aldrig: är det inte hämtat,
     * eller äldre än tolv timmar, hämtas rapporten i bakgrunden och nästa anrop får svaret.
     * Laddtipsen anropar den för varje besök, och de får inte vänta på en 600 kB-fil från
     * Mobility Sweden.
     */
    public Drivmedelslage drivmedelslage() {
        Drivmedelslage lage = drivmedelCache;
        if (lage == null || System.currentTimeMillis() - rankingCachadVid >= RANKING_TTL.toMillis()) hamtaIBakgrunden();
        return lage;
    }

    /**
     * Fyller cachen direkt vid uppstart, så att karusellen inte står utan raden efter en deploy.
     * Bara på Render (env RENDER, samma vakt som NattkedjanVakt): lokalt och i proven ska en
     * uppstart inte gå ut mot mobilitysweden.se.
     */
    @org.springframework.context.event.EventListener(org.springframework.boot.context.event.ApplicationReadyEvent.class)
    void hamtaVidUppstart() {
        if (System.getenv("RENDER") != null) hamtaIBakgrunden();
    }

    private void hamtaIBakgrunden() {
        if (!drivmedelHamtas.compareAndSet(false, true)) return;
        Thread.ofVirtual().name("mobility-drivmedel").start(() -> {
            try {
                elbilsranking();   // laddar ner rapporten och fyller båda cacharna
            } finally {
                drivmedelHamtas.set(false);
            }
        });
    }

    /**
     * Läser "PB - Drivmedel". Kolumnerna letas upp på rubrikraden ("Antal", "SPLY", "YTD", den
     * första av varje - samma rubriker upprepas längre till höger för andelarna) och raderna på
     * etiketterna "EL", "Laddhybrid" och "Totalt". Saknas något: {@code null}, aldrig en gissning.
     */
    static Drivmedelslage parseDrivmedel(byte[] xlsx) throws Exception {
        try (XSSFWorkbook wb = new XSSFWorkbook(new ByteArrayInputStream(xlsx))) {
            Sheet s = wb.getSheet(SHEET_DRIVMEDEL);
            if (s == null) return null;
            String period = findPeriod(s);
            Integer colAntal = null, colSply = null, colYtd = null;
            Row el = null, laddhybrid = null, totalt = null;
            for (Row row : s) {
                for (Cell c : row) {
                    if (c.getCellType() != CellType.STRING) continue;
                    String v = c.getStringCellValue().trim();
                    if (colAntal == null && v.equals("Antal")) colAntal = c.getColumnIndex();
                    else if (colSply == null && v.equals("SPLY")) colSply = c.getColumnIndex();
                    else if (colYtd == null && v.equals("YTD")) colYtd = c.getColumnIndex();
                    else if (el == null && v.equalsIgnoreCase("EL")) el = row;
                    else if (laddhybrid == null && v.equalsIgnoreCase("Laddhybrid")) laddhybrid = row;
                    else if (totalt == null && v.equalsIgnoreCase("Totalt")) totalt = row;
                }
                if (totalt != null) break;   // under totalraden börjar månadstabellerna
            }
            if (period == null || colAntal == null || colSply == null || colYtd == null
                    || el == null || laddhybrid == null || totalt == null) return null;
            Integer[] t = {intAt(el, colAntal), intAt(laddhybrid, colAntal), intAt(totalt, colAntal),
                    intAt(el, colSply), intAt(totalt, colSply), intAt(el, colYtd), intAt(totalt, colYtd)};
            if (Arrays.stream(t).anyMatch(java.util.Objects::isNull) || t[2] <= 0 || t[6] <= 0) return null;
            return new Drivmedelslage(period, t[0], t[1], t[2], t[3], t[4], t[5], t[6]);
        }
    }

    // ── Namnnormalisering ─────────────────────────────────────────────────────

    /** "VOLVO EX/XC40" → {"Volvo", "EX40"}; "VW ID.7/ID.7 TOURER" → {"Volkswagen", "ID.7"} */
    static String[] normalizeName(String raw) {
        String s = raw.trim();
        int sp = s.indexOf(' ');
        if (sp < 0) return new String[]{titleCase(s), null};
        String make = s.substring(0, sp);
        String model = s.substring(sp + 1).trim();
        make = MAKE_MAP.getOrDefault(make, titleCase(make));
        model = MODEL_GROUP_MAP.getOrDefault(model,
                model.contains("/") ? model.substring(0, model.indexOf('/')).trim() : model);
        // Rena ordtokens ("MODEL", "TOURER") får versalgemener; korta modellkoder (CLA, EQS)
        // och tokens med siffror/punkt (XC60, ID.7, BZ4X) behålls som de är
        model = Arrays.stream(model.split("\\s+"))
                .map(t -> t.matches("[A-ZÅÄÖ]{4,}") ? titleCase(t) : t)
                .collect(Collectors.joining(" "));
        // BMW:s elbilar stavas med gement i (iX3, i4, iX) — rapporten skriver allt versalt
        // och elbilsrankingen visade "BMW IX3" (2026-10-30). ID.7 och liknande rörs inte.
        if ("BMW".equals(make) && model.matches("I(X\\d?|\\d)\\b.*")) model = "i" + model.substring(1);
        return new String[]{make, model};
    }

    static String displayName(String raw) {
        String[] parts = normalizeName(raw);
        return parts[1] == null ? parts[0] : parts[0] + " " + parts[1];
    }

    private static String titleCase(String s) {
        return s.isEmpty() ? s : s.charAt(0) + s.substring(1).toLowerCase();
    }

    /** 7594 → "7 594" (vanligt mellanslag, inte NBSP) */
    private static String fmt(int n) {
        return String.format(java.util.Locale.US, "%,d", n).replace(',', ' ').replace(' ', ' ');
    }

    private static String stringAt(Row row, int col) {
        Cell c = row.getCell(col);
        if (c == null || c.getCellType() != CellType.STRING) return null;
        String v = c.getStringCellValue().trim();
        return v.isEmpty() ? null : v;
    }

    private static Integer intAt(Row row, int col) {
        Cell c = row.getCell(col);
        if (c == null || c.getCellType() != CellType.NUMERIC) return null;
        return (int) Math.round(c.getNumericCellValue());
    }

    // ── Hämtning (paketprivat så tester kan stubba) ───────────────────────────

    String fetchHtml(String url) throws Exception {
        return Jsoup.connect(url)
                .userAgent(USER_AGENT)
                .header("Accept-Language", "sv-SE,sv;q=0.9")
                .timeout(20_000)
                .execute().body();
    }

    byte[] download(String url) throws Exception {
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .header("User-Agent", USER_AGENT)
                .timeout(Duration.ofSeconds(60))
                .build();
        HttpResponse<byte[]> resp = http.send(req, HttpResponse.BodyHandlers.ofByteArray());
        if (resp.statusCode() != 200) throw new IllegalStateException("HTTP " + resp.statusCode() + " för " + url);
        return resp.body();
    }
}
