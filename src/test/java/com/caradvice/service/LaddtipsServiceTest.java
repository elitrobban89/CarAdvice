package com.caradvice.service;

import tools.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.Set;
import com.caradvice.scraper.MobilityStatsSyncService;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Laddtipsen som nattrutinen skriver till elbilsassistentens karusell (2026-09-27). Texten är
 * AI-formulerad och visas publikt, så proven låser främst vad som INTE får nå fram.
 *
 * @author Robert Andersson Kopler
 */
class LaddtipsServiceTest {

    private final ExpertInsightService insikter = mock(ExpertInsightService.class);
    private final UpcomingInsightService kon = mock(UpcomingInsightService.class);

    @BeforeEach
    void setUp() {
        when(insikter.exists(anyLong())).thenReturn(true);
    }

    private LaddtipsService med(String... tips) {
        String fil = "{\"tips\":[" + String.join(",", tips) + "]}";
        LaddtipsService s = new LaddtipsService(insikter, kon,
                () -> new ByteArrayInputStream(fil.getBytes(StandardCharsets.UTF_8)));
        s.klocka = Clock.fixed(Instant.parse("2026-09-27T10:00:00Z"), ZoneId.of("Europe/Stockholm"));
        return s;
    }

    private static String tips(String datum, String text, long... ids) {
        StringBuilder id = new StringBuilder();
        for (long i : ids) id.append(id.length() == 0 ? "" : ",").append(i);
        return "{\"datum\":\"" + datum + "\",\"ikon\":\"⚡\",\"text\":\"" + text
                + "\",\"kalla\":\"Teknikens Värld\",\"insikter\":[" + id + "]}";
    }

    private static final String BRA = "Laddkurvan säger mer än toppeffekten: **MG4 Urban** håller nära full effekt till 70 procent.";

    @Test
    void ettGiltigtTipsVisasMedKalla() {
        var ut = med(tips("2026-09-20", BRA, 1510)).aktuella();
        assertThat(ut).hasSize(1);
        assertThat(ut.get(0)).containsEntry("kalla", "Teknikens Värld").containsEntry("text", BRA);
    }

    @Test
    void htmlITextenNarAldrigFram() {
        // AI-text ur skrapad press visas publikt - en tagg är en injektion, inte formatering
        assertThat(med(tips("2026-09-20", BRA + " <img src=x onerror=alert(1)>", 1)).aktuella()).isEmpty();
    }

    @Test
    void internaTabellnamnNarAldrigBesokaren() {
        // "matchar ev_spec exakt" stod publikt på tre tips: kontrollen hör till rapporten, inte texten
        assertThat(med(tips("2026-09-20", BRA + " Siffrorna matchar ev_spec exakt.", 1)).aktuella()).isEmpty();
    }

    @Test
    void ettTipsUtanKallaVisasInte() {
        String utanKalla = "{\"datum\":\"2026-09-20\",\"ikon\":\"⚡\",\"text\":\"" + BRA + "\",\"kalla\":\"\"}";
        assertThat(med(utanKalla).aktuella()).isEmpty();
    }

    @Test
    void ettKunskapstipsMastePekaPaEnGodkandKalla() {
        String mall = "{\"typ\":\"kunskap\",\"datum\":\"2026-09-20\",\"ikon\":\"❄️\",\"text\":\"" + BRA
                + "\",\"kalla\":\"Energimyndigheten\",\"insikter\":[],\"lank\":\"%s\"}";
        assertThat(med(mall.formatted("https://www.energimyndigheten.se/laddning")).aktuella())
                .singleElement().satisfies(m -> assertThat(m.get("lank")).isEqualTo("https://www.energimyndigheten.se/laddning"));
        assertThat(med(mall.formatted("")).aktuella()).isEmpty();
        assertThat(med(mall.formatted("https://energimyndigheten.se.ond.com/")).aktuella()).isEmpty();
        assertThat(med(mall.formatted("http://www.energimyndigheten.se/")).aktuella()).isEmpty();
    }

    @Test
    void ettVideotipsMastePekaPaEnYouTubeVideo() {
        String mall = "{\"typ\":\"video\",\"datum\":\"2026-09-20\",\"ikon\":\"🎬\",\"text\":\"" + BRA
                + "\",\"kalla\":\"Elbilsmagasinet\",\"insikter\":[],\"lank\":\"%s\"}";
        assertThat(med(mall.formatted("https://www.youtube.com/watch?v=FTq3NMq26WI&t=88s")).aktuella()).hasSize(1);
        assertThat(med(mall.formatted("https://www.youtube.com/@elbilsmagasinet")).aktuella()).isEmpty();
        assertThat(med(mall.formatted("")).aktuella()).isEmpty();
    }

    @Test
    void diagrammetFarBaraVisaTalSomStarITexten() {
        String mall = "{\"datum\":\"2026-09-20\",\"ikon\":\"⚡\",\"text\":\"" + BRA + " Räckvidden är 26 mil och 1 250 bilar har sålts.\","
                + "\"kalla\":\"M3\",\"insikter\":[],\"stapel\":{\"enhet\":\"%s\",\"rader\":[{\"namn\":\"A\",\"varde\":%s},{\"namn\":\"B\",\"varde\":%s}]}}";
        assertThat(med(mall.formatted("km", "260", "70")).aktuella()).singleElement().satisfies(m -> assertThat(m).containsKey("stapel"));
        assertThat(med(mall.formatted("bilar", "1250", "26")).aktuella()).hasSize(1);
        assertThat(med(mall.formatted("kW", "260", "70")).aktuella()).as("26 mil är inte 260 kW").isEmpty();
        assertThat(med(mall.formatted("km", "260", "999")).aktuella()).isEmpty();
    }

    @Test
    void gamlaTipsFallerBort() {
        assertThat(med(tips("2026-01-01", BRA, 1)).aktuella()).isEmpty();
        assertThat(med(tips("2026-06-01", BRA, 1)).aktuella()).hasSize(1);
    }

    @Test
    void ettTipsFallerNarDessInsiktUnderkants() {
        // vilar tipset på en rad rutinen sedan dolt eller parkerat är tipset inte längre belagt
        when(kon.doldaIds()).thenReturn(Set.of(7L));
        when(kon.hiddenIds()).thenReturn(Set.of(8L));
        when(insikter.exists(9L)).thenReturn(false);
        var s = med(tips("2026-09-20", BRA, 7), tips("2026-09-21", BRA, 8), tips("2026-09-22", BRA, 9),
                tips("2026-09-23", BRA, 10));
        assertThat(s.aktuella()).extracting(m -> m.get("datum")).containsExactly("2026-09-23");
    }

    @Test
    void nyastForstOchTak() {
        String[] alla = new String[LaddtipsService.MAX_VISADE + 3];
        for (int i = 0; i < alla.length; i++) alla[i] = tips(String.format("2026-09-%02d", i + 1), BRA, i + 1);
        var ut = med(alla).aktuella();
        assertThat(ut).hasSize(LaddtipsService.MAX_VISADE);
        assertThat(ut.get(0)).containsEntry("datum", String.format("2026-09-%02d", alla.length));
    }

    // ── Månadens elbilsandel ur Mobility Swedens rapport (2026-11-10) ──

    private static final MobilityStatsSyncService.Drivmedelslage OKTOBER = new MobilityStatsSyncService.Drivmedelslage(
            "oktober 2026", 12594, 5376, 24660, 8707, 24078, 103450, 236446);

    private LaddtipsService medLage(java.util.function.Supplier<LaddtipsService.Tips> lage, String... tips) {
        String fil = "{\"tips\":[" + String.join(",", tips) + "]}";
        LaddtipsService s = new LaddtipsService(insikter, kon,
                () -> new ByteArrayInputStream(fil.getBytes(StandardCharsets.UTF_8)), lage);
        s.klocka = Clock.fixed(Instant.parse("2026-11-10T10:00:00Z"), ZoneId.of("Europe/Stockholm"));
        return s;
    }

    @Test
    void manadensElbilsandelVisasSomMarknadsradSorteradPaDatum() {
        var ut = medLage(() -> LaddtipsService.manadslageTips(OKTOBER),
                tips("2026-11-07", BRA, 1), tips("2026-10-20", BRA, 2)).aktuella();

        assertThat(ut).hasSize(3);
        assertThat(ut.get(0)).containsEntry("datum", "2026-11-07");
        assertThat(ut.get(1)).containsEntry("datum", "2026-11-01").containsEntry("ikon", "⚡")
                .containsEntry("kalla", "Mobility Sweden");
        assertThat((String) ut.get(1).get("text")).startsWith("I oktober 2026 var **51 %**");
    }

    @Test
    void elbilsandelenTrangsInteUtAvTaketDetArDeAldstaTipsenSomGarUt() {
        // Läget 2026-12-04: tolv laddtips nyare än 11-01 trängde ut oktoberandelen helt.
        String[] alla = new String[LaddtipsService.MAX_VISADE + 2];
        for (int i = 0; i < alla.length; i++) alla[i] = tips(String.format("2026-11-%02d", i + 2), BRA, i + 1);
        var ut = medLage(() -> LaddtipsService.manadslageTips(OKTOBER), alla).aktuella();

        assertThat(ut).hasSize(LaddtipsService.MAX_VISADE);
        assertThat(ut).anySatisfy(m -> assertThat(m).containsEntry("kalla", "Mobility Sweden"));
        assertThat(ut.getLast()).containsEntry("datum", "2026-11-01");
        // Tre äldsta laddtipsen (11-02, 11-03, 11-04) gav plats: elva av fjorton ryms bredvid andelen.
        assertThat(ut).noneSatisfy(m -> assertThat(m.get("datum")).isIn("2026-11-02", "2026-11-03", "2026-11-04"));
        assertThat(ut.getFirst()).containsEntry("datum", String.format("2026-11-%02d", alla.length + 1));
    }

    @Test
    void utanHamtadRapportVisasBaraFilensRader() {
        var ut = medLage(() -> null, tips("2026-11-07", BRA, 1)).aktuella();
        assertThat(ut).hasSize(1);
    }

    @Test
    void ettFelIRapportenFallerInteKarusellen() {
        var ut = medLage(() -> { throw new IllegalStateException("trasig rapport"); },
                tips("2026-11-07", BRA, 1)).aktuella();
        assertThat(ut).hasSize(1);
    }

    @Test
    void enManadsradSomInteKlararKravenVisasInte() {
        // Ett tomt drivmedelsläge ger en kort text som filens krav (minst 40 tecken) ändå klarar,
        // så kontrollen görs med en rad som bär HTML - samma lås som för filens rader.
        var ut = medLage(() -> new LaddtipsService.Tips("2026-11-01", "⚡",
                "<b>Elbilsandelen</b> i oktober 2026 var 51 procent av alla nya personbilar.", "Mobility Sweden",
                java.util.List.of())).aktuella();
        assertThat(ut).isEmpty();
    }

    @Test
    void manadsradenKlararFilensKrav() {
        assertThat(LaddtipsService.fel(new ObjectMapper().valueToTree(LaddtipsService.manadslageTips(OKTOBER))))
                .isNull();
        assertThat(LaddtipsService.manadslageTips(null)).isNull();
    }

    @Test
    void verkligaFilenArGiltig() throws Exception {
        // den incheckade filen får aldrig ha ett tips som tyst faller i drift - då fäller det bygget
        var s = new LaddtipsService(insikter, kon, mock(com.caradvice.scraper.MobilityStatsSyncService.class));
        int iFilen;
        try (var in = new ClassPathResource(LaddtipsService.RESURS).getInputStream()) {
            iFilen = new ObjectMapper().readTree(in).path("tips").size();
        }
        assertThat(s.giltiga()).hasSize(iFilen);
    }
}
