package com.caradvice.service;

import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import tools.jackson.databind.ObjectMapper;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Nattrutinens urval av bilvideor (2026-12-19). Texten är AI-formulerad och publik, så proven
 * låser främst vad som INTE får nå fram.
 *
 * @author Robert Andersson Kopler
 */
class BilvideoUrvalServiceTest {

    private static final String TEXT = "Kinesisk lyx-SUV med 5D-bio, på engelska.";

    private static BilvideoUrvalService med(String videor, String dolda) {
        String fil = "{\"videor\":[" + videor + "],\"dolda\":[" + dolda + "]}";
        BilvideoUrvalService s = new BilvideoUrvalService(
                () -> new ByteArrayInputStream(fil.getBytes(StandardCharsets.UTF_8)));
        s.klocka = Clock.fixed(Instant.parse("2026-12-19T10:00:00Z"), ZoneId.of("Europe/Stockholm"));
        return s;
    }

    private static String video(String id, String kanal, String datum, String text) {
        return "{\"id\":\"" + id + "\",\"titel\":\"Titel\",\"kanal\":\"" + kanal + "\",\"datum\":\"" + datum
                + "\",\"text\":\"" + text + "\"}";
    }

    @Test
    void enGiltigVideoVisasMedText() {
        assertThat(med(video("-xCzo-8sPpE", "Autogefühl", "2026-12-09", TEXT), "").aktuellt().videor())
                .singleElement().satisfies(v -> assertThat(v.text()).isEqualTo(TEXT));
    }

    @Test
    void ogiltigaRaderNarAldrigFram() {
        String fel = String.join(",",
                video("kort", "Autogefühl", "2026-12-09", TEXT),
                video("-xCzo-8sPpE", "Okänd kanal", "2026-12-09", TEXT),
                video("-xCzo-8sPpE", "Autogefühl", "9 december", TEXT),
                video("-xCzo-8sPpE", "Autogefühl", "2026-12-09", "kort"),
                video("-xCzo-8sPpE", "Autogefühl", "2026-12-09", TEXT + "<script>"),
                video("-xCzo-8sPpE", "Autogefühl", "2026-12-09", "x".repeat(301)));
        assertThat(med(fel, "").aktuellt().videor()).isEmpty();
    }

    @Test
    void enVideoFallerBortEfter45Dagar() {
        assertThat(med(video("-xCzo-8sPpE", "Autogefühl", "2026-11-04", TEXT), "").aktuellt().videor()).hasSize(1);
        assertThat(med(video("-xCzo-8sPpE", "Autogefühl", "2026-11-03", TEXT), "").aktuellt().videor()).isEmpty();
    }

    @Test
    void enDoldVideoKraverIdOchSkal() {
        assertThat(med("", "{\"id\":\"UdNmU7t2-2g\",\"skal\":\"ingen elbil\"},{\"id\":\"UdNmU7t2-2h\"},{\"id\":\"x\",\"skal\":\"y\"}")
                .aktuellt().dolda()).containsExactly("UdNmU7t2-2g");
    }

    @Test
    void trasigFilGerTomtUrval() {
        BilvideoUrvalService s = new BilvideoUrvalService(() -> new ByteArrayInputStream("{".getBytes()));
        assertThat(s.aktuellt().videor()).isEmpty();
        assertThat(s.aktuellt().dolda()).isEmpty();
    }

    @Test
    void verkligaFilenArGiltig() throws Exception {
        // en rad i den incheckade filen får aldrig falla tyst i drift - då fäller den bygget
        try (var in = new ClassPathResource(BilvideoUrvalService.RESURS).getInputStream()) {
            var rot = new ObjectMapper().readTree(in);
            var urval = new BilvideoUrvalService().giltigt();
            assertThat(urval.videor()).hasSize(rot.path("videor").size());
            assertThat(urval.dolda()).hasSize(rot.path("dolda").size());
        }
    }
}
