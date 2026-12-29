package com.caradvice.service;

import com.caradvice.controller.ElprisSnittController;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.SimpleDriverDataSource;

import java.io.IOException;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

/** @author Robert Andersson Kopler */
class ElprisSnittServiceTest {

    private final JdbcTemplate jdbc = new JdbcTemplate(new SimpleDriverDataSource(new org.h2.Driver(),
            "jdbc:h2:mem:el_" + UUID.randomUUID() + ";DB_CLOSE_DELAY=-1", "sa", ""));
    private final AtomicInteger anrop = new AtomicInteger();

    private ElprisSnittService service(ElprisSnittService.Hamtare h) {
        ElprisSnittService s = new ElprisSnittService(jdbc, url -> { anrop.incrementAndGet(); return h.hamta(url); });
        s.ensureTable();
        return s;
    }

    private static String pris(String url) {
        assertThat(url).matches("https://www\\.elprisetjustnu\\.se/api/v1/prices/\\d{4}/\\d\\d-\\d\\d_SE[1-4]\\.json");
        return url.matches(".*/0[4-9]-\\d\\d_.*") ? "[{\"SEK_per_kWh\":0.2},{\"SEK_per_kWh\":0.4}]"
                : "[{\"SEK_per_kWh\":1},{\"SEK_per_kWh\":2}]";
    }

    @Test
    void vinterOchSommarRaknasForSigOchHamtasInteIgenSammaVecka() {
        ElprisSnittService s = service(ElprisSnittServiceTest::pris);
        assertThat(s.snitt("SE4")).isNull();
        s.uppdatera();
        ElprisSnittService.Snitt v = s.snitt("SE4");
        assertThat(v.vinter()).isEqualTo(1.5);
        assertThat(v.sommar()).isEqualTo(0.3);
        assertThat(v.snitt()).isBetween(0.8, 1.0);
        assertThat(v.dagar()).isEqualTo(73);
        s.uppdatera();
        assertThat(anrop).hasValue(4 * 73);
    }

    @Test
    void forFaDagarSkriverInteOverDetGamlaVardet() {
        service(ElprisSnittServiceTest::pris).uppdatera();
        jdbc.update("UPDATE elpris_snitt SET hamtad_ms = hamtad_ms - ?", 8 * 24 * 60 * 60 * 1000L);
        ElprisSnittService nere = service(url -> { throw new IOException("nere"); });
        nere.uppdatera();
        assertThat(nere.snitt("SE3").vinter()).isEqualTo(1.5);
        jdbc.update("UPDATE elpris_snitt SET hamtad_ms = hamtad_ms - ?", 40 * 24 * 60 * 60 * 1000L);
        assertThat(nere.snitt("SE3")).isNull(); // för gammalt för att visas
    }

    @Test
    void endpointenSvarar503TillsSnittetFinnsOchAvvisarOkandZon() {
        ElprisSnittService s = service(ElprisSnittServiceTest::pris);
        ElprisSnittController c = new ElprisSnittController(s);
        assertThat(c.snitt("SE3").getStatusCode().value()).isEqualTo(503);
        assertThat(c.snitt("SE9").getStatusCode().value()).isEqualTo(400);
        s.uppdatera();
        assertThat(c.snitt("se3").getStatusCode().value()).isEqualTo(200);
    }
}
