package com.caradvice.service;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/** @author Robert Andersson Kopler */
class SlutarTest {
    @Test
    void arsmodellEfterDenSistaBilenFinnsInte() {
        for (String t : new String[]{"Volkswagen e-Golf (2023)", "Hyundai Ioniq Electric (2024)", "BMW i3 (2024)", "Volvo V40 (2021)",
                "Kia EV3 (2022)", "Volkswagen e-up! (2025)", "Renault Zoe R135 (2026)"}) assertThat(Slutar.finns(t)).as(t).isFalse();
    }

    @Test
    void riktigaArsmodellerOchLiknandeNamnGarIgenom() {
        for (String t : new String[]{"Volkswagen e-Golf (2020)", "Volkswagen e-Golf (2021)", "Volkswagen Golf (2024)", "Hyundai Ioniq 5 (2025)",
                "Hyundai Ioniq 5 Electric (2025)", "Honda e:Ny1 (2025)", "Volvo V60 (2025)", "Ford Focus (2021)", "Volvo V90", "BMW iX3 (2024)"})
            assertThat(Slutar.finns(t)).as(t).isTrue();
    }
}
