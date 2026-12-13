package com.caradvice.service;

import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Energiskatten och nätavgiften som nattrutinen belägger för elbilsappens hemmapris (2026-12-13).
 *
 * @author Robert Andersson Kopler
 */
class ElkostnadServiceTest {

    private static final String KALLOR = "\"energiskattKalla\":\"https://www.skatteverket.se/skatt\","
            + "\"elnatKallor\":[\"https://vattenfalleldistribution.se/avgift\"],\"kontrollerad\":\"2026-12-13\"";

    private static ElkostnadService med(String fil) {
        return new ElkostnadService(() -> new ByteArrayInputStream(fil.getBytes(StandardCharsets.UTF_8)));
    }

    @Test
    void enBelagdFilPubliceras() {
        var ut = med("{\"energiskattOre\":36.0,\"elnatRorligOre\":28.0," + KALLOR + "}").elkostnad();
        assertThat(ut).containsEntry("energiskattOre", 36.0).containsEntry("elnatRorligOre", 28.0)
                .containsEntry("kontrollerad", "2026-12-13");
    }

    @Test
    void kronorIStalletForOrenAvvisas() {
        assertThat(med("{\"energiskattOre\":0.36,\"elnatRorligOre\":28.0," + KALLOR + "}").elkostnad()).isEmpty();
        assertThat(med("{\"energiskattOre\":36.0,\"elnatRorligOre\":0.28," + KALLOR + "}").elkostnad()).isEmpty();
    }

    @Test
    void utanHttpsKallaEllerDatumAvvisas() {
        assertThat(med("{\"energiskattOre\":36.0,\"elnatRorligOre\":28.0,\"energiskattKalla\":\"skatteverket\","
                + "\"elnatKallor\":[\"https://a.se\"],\"kontrollerad\":\"2026-12-13\"}").elkostnad()).isEmpty();
        assertThat(med("{\"energiskattOre\":36.0,\"elnatRorligOre\":28.0,\"energiskattKalla\":\"https://a.se\","
                + "\"elnatKallor\":[],\"kontrollerad\":\"2026-12-13\"}").elkostnad()).isEmpty();
        assertThat(med("{\"energiskattOre\":36.0,\"elnatRorligOre\":28.0,\"energiskattKalla\":\"https://a.se\","
                + "\"elnatKallor\":[\"https://a.se\"],\"kontrollerad\":\"i måndags\"}").elkostnad()).isEmpty();
    }

    @Test
    void verkligaFilenArGiltig() {
        assertThat(new ElkostnadService().elkostnad()).containsKeys("energiskattOre", "elnatRorligOre");
    }
}
