package com.caradvice.service;

import tools.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * @author Robert Andersson Kopler
 */
class PlatsprisServiceTest {

    private static final LocalDate IDAG = LocalDate.of(2026, 12, 21);

    private static PlatsprisService med(String priser) {
        String fil = "{\"priser\":[" + priser + "]}";
        return new PlatsprisService(() -> new ByteArrayInputStream(fil.getBytes(StandardCharsets.UTF_8)), () -> IDAG);
    }

    private static String rad(String plats, String pris, String datum) {
        return "{\"plats\":\"" + plats + "\",\"ort\":\"Kungsbacka\",\"natverk\":\"ChargeNode\",\"pris\":\"" + pris
                + "\",\"kalla\":\"https://chargefinder.com/se/x\",\"kontrollerad\":\"" + datum + "\"}";
    }

    @Test
    void ettPlatsprisPubliceras() {
        var ut = med(rad("Sankt Gertrudsgatan", "~5,23 kr/kWh", "2026-12-21")).priser();
        assertThat(ut).hasSize(1);
        assertThat(ut.get(0)).containsEntry("plats", "sankt gertrudsgatan").containsEntry("pris", "~5,23 kr/kWh")
                .containsEntry("gammal", false);
    }

    @Test
    void ettPrisAldreAn30DagarMarksSomGammaltMenPubliceras() {
        var ut = med(rad("sankt gertrudsgatan", "~5,23 kr/kWh", "2026-09-01")).priser();
        assertThat(ut).hasSize(1);
        assertThat(ut.get(0)).containsEntry("gammal", true);
    }

    @Test
    void ogiltigaRaderPubliceras_inte() {
        assertThat(med(rad("p-hus", "~5,00 kr/kWh", "2026-12-21")).priser()).isEmpty();          // för kort plats
        assertThat(med(rad("sankt gertrudsgatan", "billigt", "2026-12-21")).priser()).isEmpty();
        assertThat(med(rad("sankt gertrudsgatan", "~5,23 kr/kWh", "igår")).priser()).isEmpty();
        assertThat(med(rad("sankt gertrudsgatan", "~5,23 kr/kWh", "2027-01-05")).priser()).isEmpty(); // framtiden
        assertThat(med(rad("<b>sankt gertrud", "~5,23 kr/kWh", "2026-12-21")).priser()).isEmpty();
    }

    @Test
    void verkligaFilenArGiltig() throws Exception {
        int iFilen;
        try (var in = new ClassPathResource(PlatsprisService.RESURS).getInputStream()) {
            iFilen = new ObjectMapper().readTree(in).path("priser").size();
        }
        assertThat(new PlatsprisService().priser()).hasSize(iFilen);
    }
}
