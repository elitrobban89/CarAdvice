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
    void laddhybriderRaknasPaAnvandbarDel() {
        assertThat(AnvandbartBatteri.av("Volvo XC60 T8", 18.8)).isEqualTo(14.7);
        assertThat(AnvandbartBatteri.av("Kia Niro PHEV", 8.9)).isCloseTo(7.12, org.assertj.core.data.Offset.offset(0.001));
        assertThat(AnvandbartBatteri.av("Audi Q5 PHEV", 14.4)).isEqualTo(14.4);
    }

    @Test
    void radSomRedanArAnvandbarDrasInteAvIgen() {
        assertThat(AnvandbartBatteri.av("MG ZS EV", 68.3)).isEqualTo(68.3);
        assertThat(AnvandbartBatteri.av("Volkswagen ID.4", 77.0)).isEqualTo(77.0);
        assertThat(AnvandbartBatteri.av(null, 50.0)).isEqualTo(50.0);
    }
}
