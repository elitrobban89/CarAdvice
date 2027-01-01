package com.caradvice.service;

import org.jsoup.Jsoup;
import org.jsoup.nodes.Element;
import org.jsoup.parser.Parser;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.Supplier;
import java.util.regex.Pattern;

/**
 * Dagens elbilsnyheter till fliken "Nyheter &amp; siffror" i elbilsappen (2026-12-19).
 *
 * <p>Vrooms pressrum ger två till fyra nyheter i månaden, så fliken stod still i veckor. Här läses
 * motorpressens öppna RSS-flöden i stället. <b>Bara rubrik, källa, dag och länk</b> lämnar tjänsten:
 * texten är tidningens, och läsaren ska dit för att läsa den.
 *
 * <p><b>Varför här och inte i Elbilsladdning.</b> Den tjänsten sover mellan besöken. CarAdvice är
 * vaken, når redan samma tre tidningar i nattens skrapning, och nattrutinen kan dölja en rad i
 * {@code morgonfix/elbilsnyheter.json} på samma sätt som {@link BilvideoUrvalService} döljer videor.
 *
 * <p>Allt om Elbil har flest elbilsnyheter men spärrar Renders adresser (2026-11-25), och Vi
 * Bilägares flöde saknar datum. Ingen av dem går att använda här.
 *
 * @author Robert Andersson Kopler
 */
@Service
public class ElbilsnyheterService {

    private static final Logger log = LoggerFactory.getLogger(ElbilsnyheterService.class);

    static final String RESURS = "morgonfix/elbilsnyheter.json";
    static final int ANTAL_TOTALT = 40;
    static final int ANTAL_PER_KALLA = 20;
    static final int MAX_DAGAR = 14;

    private static final Duration CACHE_TTL = Duration.ofHours(1);
    private static final Duration RESERV_TTL = Duration.ofMinutes(10);
    private static final ZoneId SVERIGE = ZoneId.of("Europe/Stockholm");
    private static final String USER_AGENT =
            "Mozilla/5.0 (compatible; CarAdviceBot/1.0; +https://caradvice.onrender.com)";

    /**
     * @param vard    länkar till andra värdar släpps inte igenom
     * @param kategori flödet täcker mer än bilar: posten måste bära den här kategorin, annars null
     */
    record Kalla(String namn, String vard, String kategori, List<String> floden) {}

    static final List<Kalla> KALLOR = List.of(
            // Sökflödet når längre bak: det vanliga flödet är 20 poster, alltså drygt ett dygn.
            new Kalla("CarUp", "carup.se", null,
                    List.of("https://www.carup.se/feed/", "https://www.carup.se/feed/?s=elbil")),
            new Kalla("Auto Motor & Sport", "automotorsport.se", null,
                    List.of("https://www.automotorsport.se/feed/", "https://www.automotorsport.se/feed/?paged=2")),
            new Kalla("M3", "m3.se", "Cars", List.of("https://www.m3.se/feed/")));

    private static final int SKIFTLAGE = Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE;

    /** Rubriker som handlar om elbilar, laddning eller elpris. */
    static final Pattern ELBIL = Pattern.compile(
            "elbil|elsuv|el-suv|elkombi|eldriv|elektrisk|\\bladd|snabbladd|hemmaladd|laddbox|laddhybrid|räckvidd|batteri"
            + "|elpris|elskatt|solid.?state|robotaxi|\\bV2[GHL]\\b|\\bkWh\\b|supercharger|\\bTeslas?\\b|polestar|xpeng|zeekr"
            + "|\\bnio\\b|\\bBYD\\b|leapmotor|li auto|ionity|\\bEX\\d0\\b|\\bES90\\b|\\bEV\\d\\b|\\bID\\. ?\\p{L}+|\\biX\\d?\\b"
            + "|\\bioniq\\b|\\be-tron\\b|\\bEQ[A-Z]?\\b", SKIFTLAGE);
    /** I ingressen krävs själva ordet: ett märke kan nämnas i förbigående ("en Teslaägare får nyckelkort"). */
    static final Pattern ELBIL_I_INGRESS = Pattern.compile("\\belbil|\\beldriv|\\bhelelektrisk", SKIFTLAGE);
    private static final Pattern INTE = Pattern.compile("diesel|formel 1|motorsport|\\bF1\\b|\\bquiz\\b|annons", SKIFTLAGE);
    /** Ämnet hör till bensinbilen och läckte in via ingressen tre nätter i rad (2026-12-28 till 30). En rubrik om elbilar går före. */
    private static final Pattern MANUELL_LADA = Pattern.compile("\\bmanuell\\w*\\s+(?:växel)?låd", SKIFTLAGE);

    /** Ämnet som appen filtrerar på, första träffen vinner. EU är versalt, annars träffar "eu" i ord. */
    private static final Map<String, Pattern> AMNEN = new LinkedHashMap<>();
    static {
        AMNEN.put("Regler", Pattern.compile("\\bregel|regler|lagen\\b|lagkrav|förbud|förbjud|skatt|premie|bidrag|transportstyrelsen"
                + "|trafikverket|regering|polis|böter|utsläppsmål|godkännande|återkall|(?-i:\\bEU\\b)", SKIFTLAGE));
        AMNEN.put("Laddning", Pattern.compile("\\bladd(?!hybrid)|snabbladd|hemmaladd|batteri|räckvidd|supercharger|V2[GHL]\\b|\\bkWh\\b|elpris",
                SKIFTLAGE));
        AMNEN.put("Tester", Pattern.compile("\\btest|provkör|krocktest|jämför|föregångaren|\\bbäst|betyg", SKIFTLAGE));
        AMNEN.put("Pris & marknad", Pattern.compile("\\bpris|\\d kr\\b|\\bkr/mån|kronor|leas|försälj|sålda|sälj|marknad|fabrik|lager"
                + "|kris|lönsam|miljard|miljon|billig|rea\\b|prisbomb", SKIFTLAGE));
        AMNEN.put("Nya bilar", Pattern.compile("^ny(?:a|tt)?\\b|\\bny(?:a|tt)? (?:el|modell|version|motor|suv|kombi)|premiär|släpper|avslöj|lanser|visar|entré|modell|hästkrafter|hästar",
                SKIFTLAGE));
    }
    static final String OVRIGT = "Övrigt";

    /** @param datum publiceringsdag i svensk tid */
    public record Nyhet(String rubrik, String kalla, String lank, String datum, String amne) {}

    /** @param senast senaste elbilsnyhetens dag, eller null när källan inte gett någon */
    public record Kallstatus(String namn, boolean svarar, int antal, String senast) {}

    public record Nyheter(String hamtad, List<Kallstatus> kallor, List<Nyhet> nyheter) {}

    record Post(Nyhet nyhet, Instant nar) {}

    private final HttpClient http = HttpClient.newBuilder()
            .followRedirects(HttpClient.Redirect.NORMAL)
            .connectTimeout(Duration.ofSeconds(10))
            .build();
    private final ObjectMapper json = new ObjectMapper();
    private final Supplier<InputStream> doldaFil;
    Clock klocka = Clock.system(SVERIGE);

    /** Senaste lyckade läsningen per källa. Svarar en källa inte står dess förra lista kvar. */
    private final Map<String, List<Post>> senastLasta = new LinkedHashMap<>();
    private volatile Nyheter cache;
    private volatile Instant farskTill = Instant.MIN;
    private final AtomicBoolean uppdaterar = new AtomicBoolean();

    @Autowired
    public ElbilsnyheterService() {
        this(ElbilsnyheterService::lasResurs);
    }

    ElbilsnyheterService(Supplier<InputStream> doldaFil) {
        this.doldaFil = doldaFil;
    }

    private static InputStream lasResurs() {
        try {
            ClassPathResource r = new ClassPathResource(RESURS);
            return r.exists() ? r.getInputStream() : null;
        } catch (Exception e) {
            return null;
        }
    }

    /**
     * Nyheterna nyast först. Den första läsningen får besökaren vänta på; därefter visas den gamla
     * listan medan en ny hämtas i bakgrunden.
     */
    public Nyheter senaste() {
        if (cache == null) {
            synchronized (this) {
                if (cache == null) uppdatera();
            }
        } else if (klocka.instant().isAfter(farskTill) && uppdaterar.compareAndSet(false, true)) {
            Thread.ofVirtual().name("elbilsnyheter").start(() -> {
                try {
                    synchronized (this) { uppdatera(); }
                } finally {
                    uppdaterar.set(false);
                }
            });
        }
        return cache;
    }

    private void uppdatera() {
        Map<Kalla, Future<List<Post>>> svar = new LinkedHashMap<>();
        Set<String> svarade = new HashSet<>();
        LocalDate idag = LocalDate.now(klocka);
        try (var tradar = Executors.newVirtualThreadPerTaskExecutor()) {
            for (Kalla k : KALLOR) {
                Callable<List<Post>> jobb = () -> las(k, idag);
                svar.put(k, tradar.submit(jobb));
            }
            for (var e : svar.entrySet()) {
                String namn = e.getKey().namn();
                try {
                    senastLasta.put(namn, e.getValue().get());
                    svarade.add(namn);
                } catch (Exception fel) {
                    log.warn("Elbilsnyheterna: {} svarar inte: {}", namn,
                            String.valueOf(fel.getCause() != null ? fel.getCause() : fel));
                }
            }
        }
        cache = sammanstall(senastLasta, svarade, dolda(), idag, klocka.instant());
        boolean alla = svarade.size() == KALLOR.size();
        farskTill = klocka.instant().plus(alla ? CACHE_TTL : RESERV_TTL);
    }

    static Nyheter sammanstall(Map<String, List<Post>> perKalla, Set<String> svarade, Set<String> dolda,
                               LocalDate idag, Instant nu) {
        String grans = idag.minusDays(MAX_DAGAR).toString();
        List<Post> alla = new ArrayList<>();
        List<Kallstatus> status = new ArrayList<>();
        for (Kalla k : KALLOR) {
            List<Post> egna = perKalla.getOrDefault(k.namn(), List.of()).stream()
                    .filter(p -> p.nyhet().datum().compareTo(grans) >= 0 && !dolda.contains(nyckel(p.nyhet().lank())))
                    .sorted(Comparator.comparing(Post::nar).reversed())
                    .limit(ANTAL_PER_KALLA).toList();
            alla.addAll(egna);
            status.add(new Kallstatus(k.namn(), svarade.contains(k.namn()), egna.size(),
                    egna.isEmpty() ? null : egna.get(0).nyhet().datum()));
        }
        return new Nyheter(nu.toString(), status, alla.stream()
                .sorted(Comparator.comparing(Post::nar).reversed()).limit(ANTAL_TOTALT).map(Post::nyhet).toList());
    }

    /** Källans alla flöden, utan dubbletter. Det räcker att ett av dem svarar. */
    private List<Post> las(Kalla k, LocalDate idag) throws Exception {
        Map<String, Post> ut = new LinkedHashMap<>();
        Exception fel = null;
        int svarade = 0;
        for (String url : k.floden()) {
            try {
                for (Post p : parse(k, hamta(url), idag)) ut.putIfAbsent(nyckel(p.nyhet().lank()), p);
                svarade++;
            } catch (Exception e) {
                fel = e;
            }
        }
        if (svarade == 0 && fel != null) throw fel;
        return new ArrayList<>(ut.values());
    }

    String hamta(String url) throws Exception {
        HttpRequest req = HttpRequest.newBuilder().uri(URI.create(url))
                .header("User-Agent", USER_AGENT)
                .header("Accept", "application/rss+xml, application/xml")
                .timeout(Duration.ofSeconds(15)).GET().build();
        HttpResponse<String> svar = http.send(req, HttpResponse.BodyHandlers.ofString());
        if (svar.statusCode() != 200) throw new IllegalStateException("HTTP " + svar.statusCode());
        return svar.body();
    }

    /** @throws IllegalStateException när svaret inte är ett flöde med poster */
    static List<Post> parse(Kalla k, String xml, LocalDate idag) {
        var poster = Jsoup.parse(xml, "", Parser.xmlParser()).select("item");
        if (poster.isEmpty()) throw new IllegalStateException("flödet är tomt");
        String grans = idag.minusDays(MAX_DAGAR).toString();
        List<Post> ut = new ArrayList<>();
        for (Element item : poster) {
            // Rubriken kan vara dubbelkodad ("&amp;#8211;"): tolka den en gång till som text.
            String rubrik = renText(item.selectFirst("title"));
            String lank = lank(item.selectFirst("link"), k.vard());
            ZonedDateTime nar = tid(item.selectFirst("pubDate"));
            if (rubrik.isEmpty() || lank == null || nar == null) continue;
            List<String> kategorier = item.select("category").eachText();
            if (k.kategori() != null && kategorier.stream().noneMatch(c -> c.contains(k.kategori()))) continue;
            String datum = nar.withZoneSameInstant(SVERIGE).toLocalDate().toString();
            if (datum.compareTo(grans) < 0) continue;
            if (!handlarOmElbil(rubrik, renText(item.selectFirst("description")), kategorier)) continue;
            ut.add(new Post(new Nyhet(rubrik, k.namn(), lank, datum, amne(rubrik)), nar.toInstant()));
        }
        return ut;
    }

    static boolean handlarOmElbil(String rubrik, String ingress, List<String> kategorier) {
        if (INTE.matcher(rubrik + " " + String.join(" ", kategorier)).find()) return false;
        if (ELBIL.matcher(rubrik).find()) return true;
        if (MANUELL_LADA.matcher(rubrik).find()) return false;
        return ELBIL_I_INGRESS.matcher(ingress).find()
                || kategorier.stream().anyMatch(c -> c.equalsIgnoreCase("Elbilar"));
    }

    static String amne(String rubrik) {
        return AMNEN.entrySet().stream().filter(e -> e.getValue().matcher(rubrik).find())
                .map(Map.Entry::getKey).findFirst().orElse(OVRIGT);
    }

    private static String renText(Element el) {
        return el == null ? "" : Jsoup.parse(el.text()).text().trim();
    }

    /** Länken utan spårning, bara https och bara till källans egen sajt. */
    private static String lank(Element el, String vard) {
        if (el == null) return null;
        try {
            URI u = URI.create(el.text().trim());
            String h = String.valueOf(u.getHost()).toLowerCase(Locale.ROOT);
            if (!"https".equals(u.getScheme()) || !(h.equals(vard) || h.endsWith("." + vard))) return null;
            return "https://" + h + u.getRawPath();
        } catch (Exception e) {
            return null;
        }
    }

    private static ZonedDateTime tid(Element el) {
        try {
            return ZonedDateTime.parse(el.text().trim(), DateTimeFormatter.RFC_1123_DATE_TIME);
        } catch (Exception e) {
            return null;
        }
    }

    /** Samma artikel med och utan www eller avslutande snedstreck är samma rad. */
    static String nyckel(String lank) {
        return lank.replaceFirst("^https://(www\\.)?", "").replaceFirst("/+$", "");
    }

    /** Artiklar som nattrutinen dolt. En rad utan länk eller skäl räknas inte. */
    Set<String> dolda() {
        Set<String> ut = new HashSet<>();
        try (InputStream in = doldaFil.get()) {
            if (in == null) return ut;
            for (JsonNode n : json.readTree(in).path("dolda")) {
                String lank = n.path("lank").asString("");
                if (lank.startsWith("https://") && !n.path("skal").asString("").isBlank()) ut.add(nyckel(lank));
                else log.warn("Dold elbilsnyhet utan länk eller skäl: {}", n);
            }
        } catch (Exception e) {
            log.warn("{} kunde inte läsas: {}", RESURS, e.getMessage());
        }
        return ut;
    }
}
