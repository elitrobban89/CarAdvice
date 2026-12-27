package com.caradvice.service;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/** @author Robert Andersson Kopler */
class AnvandbartBatteriTest {

    @Test
    void helaBatterietBlirAnvandbart() {
        assertThat(AnvandbartBatteri.av("MG ZS EV", 72.6)).isEqualTo(68.3);
    }

    @Test
    void radSomRedanArAnvandbarDrasInteAvIgen() {
        assertThat(AnvandbartBatteri.av("MG ZS EV", 68.3)).isEqualTo(68.3);
        assertThat(AnvandbartBatteri.av("Volkswagen ID.4", 77.0)).isEqualTo(77.0);
        assertThat(AnvandbartBatteri.av(null, 50.0)).isEqualTo(50.0);
    }
}
