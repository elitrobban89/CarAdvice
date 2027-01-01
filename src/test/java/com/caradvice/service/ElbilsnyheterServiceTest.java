package com.caradvice.service;

import com.caradvice.service.ElbilsnyheterService.Kalla;
import com.caradvice.service.ElbilsnyheterService.Nyhet;
import com.caradvice.service.ElbilsnyheterService.Post;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Elbilsnyheterna mot tidningarnas riktiga flöden från 2026-12-19 (artikeltexterna bortklippta).
 *
 * @author Robert Andersson Kopler
 */
class ElbilsnyheterServiceTest {

    private static final LocalDate IDAG = LocalDate.of(2026, 12, 19);
    private static final Kalla CARUP = ElbilsnyheterService.KALLOR.get(0);
    private static final Kalla AMS = ElbilsnyheterService.KALLOR.get(1);
    private static final Kalla M3 = ElbilsnyheterService.KALLOR.get(2);

    private static List<String> rubriker(Kalla k, String fil) throws Exception {
        String xml = Files.readString(Path.of("src/test/resources/nyheter-" + fil + "-2026-12-19.xml"));
        return ElbilsnyheterService.parse(k, xml, IDAG).stream().map(p -> p.nyhet().rubrik()).toList();
    }

    private static String post(String rubrik, String lank, String tid) {
        return "<rss><channel><item><title>" + rubrik + "</title><link>" + lank + "</link><pubDate>" + tid
                + "</pubDate><description>x</description></item></channel></rss>";
    }

    @Test
    void carUpGerElbilarnaMenInteBotnyheterna() throws Exception {
        assertThat(rubriker(CARUP, "carup"))
                .anyMatch(r -> r.startsWith("Volvos elbil på verkstad i 3 månader"))
                .anyMatch(r -> r.startsWith("Rattlös i Tesla"))
                .noneMatch(r -> r.contains("A-traktorer") || r.contains("Parkera gratis") || r.contains("Tappa inte"));
    }

    @Test
    void autoMotorSportGerElbilarnaMenInteMotorsporten() throws Exception {
        assertThat(rubriker(AMS, "ams"))
                .anyMatch(r -> r.startsWith("Bakslag för elbilarna"))
                .anyMatch(r -> r.startsWith("Nya Dacia Spring"))   // står bara i kategorin
                .noneMatch(r -> r.contains("Ferrari") || r.contains("Antonelli") || r.contains("Reflexväst"));
    }

    @Test
    void m3GerBaraBilar() throws Exception {
        assertThat(rubriker(M3, "m3"))
                .anyMatch(r -> r.startsWith("Elbilarna rusar"))
                .noneMatch(r -> r.contains("surfplattan") || r.contains("Oppo") || r.contains("Xbox"));
    }

    @Test
    void ettMarkeSomNamnsIForbigaendeRackerInte() {
        assertThat(ElbilsnyheterService.handlarOmElbil("Tappa inte nyckeln", "En Teslaägare får nya nyckelkort.", List.of()))
                .isFalse();
        assertThat(ElbilsnyheterService.handlarOmElbil("Nya beskedet", "Gäller alla elbilar från 2027.", List.of())).isTrue();
        assertThat(ElbilsnyheterService.handlarOmElbil("Test av IDE-kablar", "", List.of())).isFalse();
    }

    @Test
    void manuellVaxelladaArIngenElbilsnyhet() {
        String ingress = "Elbilarna tar över marknaden.";
        assertThat(ElbilsnyheterService.handlarOmElbil("Manuell växellåda snart ett minne blott", ingress, List.of("Elbilar"))).isFalse();
        assertThat(ElbilsnyheterService.handlarOmElbil("Manuella lådan dödsdömd", ingress, List.of())).isFalse();
        assertThat(ElbilsnyheterService.handlarOmElbil("Elbilen med manuell växellåda", "", List.of())).isTrue();
    }

    @Test
    void amnetSattsUrRubriken() {
        assertThat(ElbilsnyheterService.amne("Bakslag för elbilarna: EU röstar igenom mildare utsläppsmål")).isEqualTo("Regler");
        assertThat(ElbilsnyheterService.amne("34 nya snabbladdare i Östersund")).isEqualTo("Laddning");
        assertThat(ElbilsnyheterService.amne("Teslas prisbomb – privatleasa Model Y från 2 995 kr/mån")).isEqualTo("Pris & marknad");
        assertThat(ElbilsnyheterService.amne("Jeeps elektriska äventyrare gör entré i Europa")).isEqualTo("Nya bilar");
        assertThat(ElbilsnyheterService.amne("Sex små elbilar i krocktest")).isEqualTo("Tester");
        assertThat(ElbilsnyheterService.amne("Volvos elbil på verkstad i 3 månader – får helt ny bil")).isEqualTo("Övrigt");
        assertThat(ElbilsnyheterService.amne("Kinesisk elbil krossar Porsches rekord")).isEqualTo("Övrigt");
        assertThat(ElbilsnyheterService.amne("Hyllar Europas elbilar")).isEqualTo("Övrigt");
    }

    @Test
    void lankenSkaVaraHttpsOchGaTillTidningenSjalv() {
        String tid = "Fri, 18 Dec 2026 23:30:00 +0000";
        assertThat(ElbilsnyheterService.parse(CARUP, post("Ny elbil", "https://ond.se/carup.se/", tid), IDAG)).isEmpty();
        assertThat(ElbilsnyheterService.parse(CARUP, post("Ny elbil", "javascript:alert(1)", tid), IDAG)).isEmpty();
        Nyhet n = ElbilsnyheterService.parse(CARUP, post("Ny elbil &amp;#8211; här", "https://www.carup.se/a/?utm_source=rss", tid), IDAG)
                .get(0).nyhet();
        assertThat(n.lank()).isEqualTo("https://www.carup.se/a/");
        assertThat(n.rubrik()).isEqualTo("Ny elbil – här");
        assertThat(n.datum()).as("svensk tid").isEqualTo("2026-12-19");
    }

    @Test
    void gamlaNyheterFallerBortOchEnFelsidaArEttFel() {
        assertThat(ElbilsnyheterService.parse(CARUP,
                post("Ny elbil", "https://carup.se/a/", "Tue, 01 Dec 2026 08:00:00 +0000"), IDAG)).isEmpty();
        assertThatThrownBy(() -> ElbilsnyheterService.parse(CARUP, "<html>Underhåll</html>", IDAG))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void enKallaSomInteSvararBehallerSinListaOchDoldaForsvinner() {
        Map<String, List<Post>> per = Map.of(
                "CarUp", List.of(ny("CarUp", "https://carup.se/a/", 18), ny("CarUp", "https://carup.se/b/", 17)),
                "M3", List.of(ny("M3", "https://www.m3.se/c/", 19)));
        var ut = ElbilsnyheterService.sammanstall(per, Set.of("CarUp"), Set.of("carup.se/b"), IDAG, Instant.EPOCH);
        assertThat(ut.nyheter()).extracting(Nyhet::lank).containsExactly("https://www.m3.se/c/", "https://carup.se/a/");
        assertThat(ut.kallor()).extracting(k -> k.namn() + " " + k.svarar() + " " + k.antal())
                .containsExactly("CarUp true 1", "Auto Motor & Sport false 0", "M3 false 1");
    }

    @Test
    void enFlitigKallaFyllerInteHelaListan() {
        List<Post> manga = new ArrayList<>();
        for (int i = 0; i < 35; i++) manga.add(ny("CarUp", "https://carup.se/" + i + "/", 19));
        assertThat(ElbilsnyheterService.sammanstall(Map.of("CarUp", manga), Set.of(), Set.of(), IDAG, Instant.EPOCH).nyheter())
                .hasSize(ElbilsnyheterService.ANTAL_PER_KALLA);
    }

    @Test
    void enDoldNyhetKraverLankOchSkal() {
        String fil = "{\"dolda\":[{\"lank\":\"https://www.carup.se/a/\",\"skal\":\"reklam\"},"
                + "{\"lank\":\"https://carup.se/b/\"},{\"skal\":\"utan lank\"}]}";
        var s = new ElbilsnyheterService(() -> new ByteArrayInputStream(fil.getBytes(StandardCharsets.UTF_8)));
        assertThat(s.dolda()).containsExactly("carup.se/a");
    }

    @Test
    void verkligaFilenArGiltig() throws Exception {
        var rot = new tools.jackson.databind.ObjectMapper().readTree(
                Files.readString(Path.of("src/main/resources/" + ElbilsnyheterService.RESURS)));
        assertThat(new ElbilsnyheterService().dolda()).hasSize(rot.path("dolda").size());
    }

    private static Post ny(String kalla, String lank, int dag) {
        return new Post(new Nyhet("Elbil", kalla, lank, "2026-12-" + dag, "Övrigt"),
                Instant.parse("2026-12-" + dag + "T08:00:00Z"));
    }
}
