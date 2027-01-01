package com.caradvice.service;

import org.junit.jupiter.api.Test;

import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** @author Robert Andersson Kopler */
class TitelminneTest {
    @Test
    void sammaTitelSlasUppEnGangAvenNarBilenSaknas() {
        var minne = new Titelminne<String>();
        var antal = new AtomicInteger();
        for (int i = 0; i < 3; i++) {
            assertThat(minne.hamta("Volvo V60", () -> "svar" + antal.incrementAndGet())).isEqualTo("svar1");
            assertThat(minne.hamta("Okänd", () -> { antal.addAndGet(10); return null; })).isNull();
        }
        assertThat(antal.get()).isEqualTo(11);
    }

    @Test
    void ettFelMinnsInte() {
        var minne = new Titelminne<String>();
        assertThatThrownBy(() -> minne.hamta("Volvo V60", () -> { throw new IllegalStateException("databasen nere"); }))
                .isInstanceOf(IllegalStateException.class);
        assertThat(minne.hamta("Volvo V60", () -> "430 l")).isEqualTo("430 l");
    }
}
