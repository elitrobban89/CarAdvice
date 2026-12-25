package com.caradvice.service;

import com.caradvice.model.EvSpec;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** @author Robert Andersson Kopler */
class BilvalServiceTest {

    private static EvSpec el(String namn, double kwh, int km) {
        return new EvSpec(namn, 11.0, 100.0, kwh, km, 0);
    }

    private static List<String> namn(List<EvSpec> el, List<String> ovriga) {
        return BilvalService.bygg(el, ovriga).stream().map(BilvalService.Bilval::namn).toList();
    }

    @Test
    void zsEvHeterSomIElbilsappenOchHarBatteriet() {
        var ut = BilvalService.bygg(List.of(el("MG ZS EV", 72.6, 440), el("MG ZS EV 44.5 kWh", 44.5, 263)),
                List.of("MG ZS", "MG ZS EV"));
        assertThat(ut).containsExactly(new BilvalService.Bilval("MG ZS", null, null),
                new BilvalService.Bilval("MG ZS EV 44.5 kWh", 44.5, 263),
                new BilvalService.Bilval("MG ZS EV Long Range", 72.6, 440));
        assertThat(BilvalService.tabellnamn("mg zs ev long range")).isEqualTo("MG ZS EV");
    }

    @Test
    void vagaElbilsnamnForsvinnerNarVersionenFinns() {
        assertThat(namn(List.of(el("MG4 Long Range", 64, 450), el("Mercedes-Benz EQA 250+", 70, 530), el("Volvo EX30 Single Motor", 51, 340)),
                List.of("MG4", "MG MG4 Long Range", "Mercedes EQA250+", "Volvo EX30", "Volvo V60")))
                .containsExactly("Mercedes-Benz EQA 250+", "MG4 Long Range", "Volvo EX30 Single Motor", "Volvo V60");
    }

    @Test
    void bensinMercedesMedSammaSiffraStarKvar() {
        assertThat(namn(List.of(el("Mercedes-Benz GLA 200", 58, 500), el("MG MGS5 EV 49 kWh", 49, 340)), List.of("Mercedes GLA200", "MG S5", "MG S5 EV")))
                .containsExactly("Mercedes GLA200", "Mercedes-Benz GLA 200", "MG MGS5 EV 49 kWh");
    }

    @Test
    void bensinbilenStarKvarBredvidElversionen() {
        assertThat(namn(List.of(el("Hyundai Kona Electric 64 kWh", 64, 484), el("Fiat 500e Hatchback", 42, 320), el("Ford Explorer Extended Range", 79, 600), el("Volvo V60 T6", 18.8, 88), el("Mini Cooper E", 40, 300)),
                List.of("Hyundai Kona", "Fiat 500", "Ford Explorer", "Volvo V60", "Mini Cooper")))
                .contains("Hyundai Kona", "Fiat 500", "Ford Explorer", "Volvo V60", "Mini Cooper");
    }
}
