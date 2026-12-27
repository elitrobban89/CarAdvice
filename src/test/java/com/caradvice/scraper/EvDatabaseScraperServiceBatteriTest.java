package com.caradvice.scraper;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/** @author Robert Andersson Kopler */
class EvDatabaseScraperServiceBatteriTest {

    /** Rubriken bär hela batteriet, och sidan skriver en asterisk före "Useable" (uppmätt 2026-12-27). */
    @Test
    void anvandbartBatteriGarForeSiffranIRubriken() {
        assertThat(EvDatabaseScraperService.extractBattery(
                "Kia EV4 Hatchback 81.4 kWh Available since April 2026 78.0 kWh * Useable Battery 490 km"))
                .isEqualTo(78.0);
    }

    @Test
    void utanMarkeringGallerForstaKwhTalet() {
        assertThat(EvDatabaseScraperService.extractBattery("Någon bil 62.0 kWh batteri")).isEqualTo(62.0);
    }
}
