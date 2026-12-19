package com.caradvice.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

import java.io.InputStream;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Listan över bästa elbilarna: vad som stoppas, och att den incheckade filen är giltig.
 *
 * @author Robert Andersson Kopler
 */
class BastaElbilarServiceTest {

    private static final String RAD = """
            {"lista":"basta","klass":"Kompakt","bil":"Kia EV3 Long Range","visa":"Kia EV3","betyg":4.5,"kalla":"M3",
             "lank":"https://www.m3.se/a.html","testad":"2026-05","prisKr":508000,"text":"Vann jämförelsen av fem elbilar."}""";

    private final ObjectMapper json = new ObjectMapper();
    private final BastaElbilarService tjanst = new BastaElbilarService();

    BastaElbilarServiceTest() {
        tjanst.klocka = Clock.fixed(Instant.parse("2026-12-19T12:00:00Z"), ZoneOffset.UTC);
    }

    private int godkanda(JsonNode rad) {
        ObjectNode rot = json.createObjectNode();
        rot.putArray("bilar").add(rad);
        return tjanst.tolka(rot).bilar().size();
    }

    /** Faller när nattrutinen skrivit en rad som appen inte skulle visa. */
    @Test
    void verkligaFilenArGiltig() throws Exception {
        try (InputStream in = getClass().getResourceAsStream("/" + BastaElbilarService.RESURS)) {
            JsonNode rot = json.readTree(in);
            BastaElbilarService.Lista lista = new BastaElbilarService().tolka(rot);
            assertThat(lista.bilar()).hasSize(rot.path("bilar").size());
            assertThat(lista.uppdaterad()).matches("\\d{4}-\\d{2}-\\d{2}");
            BastaElbilarService.KLASSER.forEach((namn, klasser) -> assertThat(klasser)
                    .as("varje klass har minst en bil i %s", namn)
                    .allMatch(k -> lista.bilar().stream().anyMatch(b -> b.lista().equals(namn) && b.klass().equals(k))));
        }
    }

    @ParameterizedTest
    @CsvSource({"lista,bast", "klass,Minibil", "lank,http://www.m3.se/a", "testad,2027-01", "testad,2026", "text,kort",
            "text,Ett <b>fint</b> omdöme om bilen", "visa,''", "kalla,''"})
    void trasigRadVisasInte(String falt, String varde) {
        ObjectNode rad = (ObjectNode) json.readTree(RAD);
        assertThat(godkanda(rad)).isEqualTo(1);
        assertThat(godkanda(rad.put(falt, varde))).isZero();
    }

    @Test
    void betygOchPrisKraverLankOchTestmanad() {
        ObjectNode rad = (ObjectNode) json.readTree(RAD);
        rad.remove("lank");
        assertThat(godkanda(rad)).isZero();
        rad.remove("betyg");
        assertThat(godkanda(rad)).as("pris utan länk").isZero();
        rad.remove("prisKr");
        assertThat(godkanda(rad)).as("vald på siffrorna").isEqualTo(1);
    }
}
