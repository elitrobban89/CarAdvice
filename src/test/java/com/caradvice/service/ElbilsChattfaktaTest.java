package com.caradvice.service;

import com.caradvice.model.EvSpec;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** @author Robert Andersson Kopler */
class ElbilsChattfaktaTest {

    private static final List<EvSpec> BILAR = List.of(new EvSpec("Volvo EX30 Single Motor", 11.0, 100.0, 60.0, 400, 400000), new EvSpec("Renault Zoe", 22.0, 100.0, 60.0, 400, 270000),
            new EvSpec("Smart #1 Pro+", 22.0, 100.0, 60.0, 400, 450000), new EvSpec("Smart #1 Pure+", 7.4, 100.0, 60.0, 400, 400000), new EvSpec("BMW i7 60 xDrive", 22.0, 100.0, 60.0, 400, 1500000));

    @Test
    void listanInnehallerBaraBilarMedSaStorOmbordladdare() {
        String b = ElbilsChattfakta.acBlock("Finns det elbilar med 22 kW ombordladdare?", BILAR);
        assertThat(b).contains("3 modeller", "- Renault Zoe\n", "- Smart #1, bara versionerna Pro+\n", "- BMW i7\n").doesNotContain("- Volvo", "Pure+");
        assertThat(b.indexOf("Zoe")).isLessThan(b.indexOf("BMW"));
    }

    @Test
    void fraganMasteGallaVaxelstrom() {
        assertThat(ElbilsChattfakta.acKrav("Vilka bilar klarar 22kW?")).isEqualTo(22);
        assertThat(ElbilsChattfakta.acKrav("vilken elbil har snabbast ombordladdare")).isEqualTo(22);
        assertThat(ElbilsChattfakta.acKrav("laddbox på 11 kW hemma")).isEqualTo(11);
        for (String t : List.of("22 kWh batteri", "Snabbladdning med 50 kW", "Vilken bil är bäst i snö?")) assertThat(ElbilsChattfakta.acKrav(t)).as(t).isNull();
        assertThat(ElbilsChattfakta.acBlock("Vilken bil är bäst i snö?", BILAR)).isEmpty();
        assertThat(ElbilsChattfakta.acBlock("laddbox på 11 kW hemma", BILAR)).doesNotContain("Zoe");
    }

    @Test
    void namndaElbilarFarSiffrorUrTabellen() {
        assertThat(ElbilsChattfakta.namndaBlock("hur snabbt laddar en ex30?", BILAR)).contains("Volvo EX30 Single Motor", "ombordladdare 11.0 kW").doesNotContain("Zoe");
        assertThat(ElbilsChattfakta.namndaBlock("Smart #1 eller Zoe?", BILAR)).contains("Smart #1", "Renault Zoe").doesNotContain("Volvo");
        assertThat(ElbilsChattfakta.namndaBlock("vad kostar en Golf?", BILAR)).isEmpty();
    }
}
