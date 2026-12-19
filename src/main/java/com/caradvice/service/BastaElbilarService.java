package com.caradvice.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.InputStream;
import java.time.Clock;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Bästa elbilarna just nu och bästa budgetelbilarna, per storleksklass.
 *
 * <p>Listan ligger i {@code morgonfix/basta-elbilar.json} och sköts av nattrutinen. Filen säger vilka
 * bilar och vem som testat dem. Räckvidd, laddeffekt och ungefärligt pris läser appen ur bildatabasen
 * på bilens namn, så de siffrorna kan inte bli gamla här.
 *
 * <p>Ett betyg kräver källa, länk och testmånad. En rad som inte klarar kraven visas aldrig.
 *
 * @author Robert Andersson Kopler
 */
@Service
public class BastaElbilarService {

    private static final Logger log = LoggerFactory.getLogger(BastaElbilarService.class);

    static final String RESURS = "morgonfix/basta-elbilar.json";
    static final int MAX_PER_LISTA = 14;
    static final Map<String, Set<String>> KLASSER = Map.of(
            "basta", Set.of("Småbil", "Kompakt", "Familjebil", "Stor suv"),
            "budget", Set.of("Minibil", "Småbil", "Halvkombi", "Familjebil"));

    /**
     * @param bil    namnet i bildatabasen (GET /api/cars)
     * @param visa   namnet på kortet
     * @param betyg  av 5, eller null när källan inte satt något
     * @param testad år-månad, eller null när bilen är vald på siffrorna
     * @param prisKr priset testet angav, eller null: då gäller bildatabasens
     */
    public record Bil(String lista, String klass, String bil, String visa, Double betyg, String kalla, String lank,
                      String testad, Integer prisKr, String text) {}

    public record Lista(String uppdaterad, List<Bil> bilar) {}

    Clock klocka = Clock.system(ZoneId.of("Europe/Stockholm"));
    private Lista sparad;

    public synchronized Lista lista() {
        if (sparad == null) sparad = las();
        return sparad;
    }

    private Lista las() {
        try (InputStream in = new ClassPathResource(RESURS).getInputStream()) {
            return tolka(new ObjectMapper().readTree(in));
        } catch (Exception e) {
            log.warn("{} kunde inte läsas: {}", RESURS, e.getMessage());
            return new Lista(null, List.of());
        }
    }

    Lista tolka(JsonNode rot) {
        List<Bil> bilar = new ArrayList<>();
        for (JsonNode n : rot.path("bilar")) {
            Bil b = new Bil(text(n, "lista"), text(n, "klass"), text(n, "bil"), text(n, "visa"),
                    n.path("betyg").isNumber() ? n.path("betyg").asDouble() : null, text(n, "kalla"), text(n, "lank"),
                    text(n, "testad"), n.path("prisKr").isNumber() ? n.path("prisKr").asInt() : null, text(n, "text"));
            String fel = fel(b);
            if (fel == null && bilar.stream().filter(x -> x.lista().equals(b.lista())).count() >= MAX_PER_LISTA) fel = "listan är full";
            if (fel == null) bilar.add(b);
            else log.warn("Bästa elbilarna: {} visas inte ({})", b.visa(), fel);
        }
        return new Lista(text(rot, "uppdaterad"), List.copyOf(bilar));
    }

    private static String text(JsonNode n, String falt) {
        String s = n.path(falt).asString("").trim();
        return s.isEmpty() ? null : s;
    }

    /** @return skälet till att raden inte godkänns, eller null */
    String fel(Bil b) {
        if (b.lista() == null || !KLASSER.containsKey(b.lista())) return "okänd lista";
        if (b.klass() == null || !KLASSER.get(b.lista()).contains(b.klass())) return "okänd klass";
        if (b.bil() == null || b.visa() == null || b.visa().length() > 40) return "namn";
        if (b.text() == null || b.text().length() < 20 || b.text().length() > 200) return "text";
        if (b.kalla() == null || b.kalla().length() > 40) return "källa";
        if ((b.bil() + b.visa() + b.text() + b.kalla()).matches(".*[<>].*")) return "HTML";
        if (b.lank() != null && !b.lank().matches("https://[^\\s<>\"]+")) return "länk";
        if (b.testad() != null) {
            if (!b.testad().matches("20\\d{2}-(0[1-9]|1[0-2])")) return "testmånad";
            if (YearMonth.parse(b.testad()).isAfter(YearMonth.now(klocka))) return "testmånad i framtiden";
        }
        if ((b.betyg() != null || b.prisKr() != null) && (b.lank() == null || b.testad() == null)) return "betyg eller pris utan länk och testmånad";
        if (b.betyg() != null && (b.betyg() < 1 || b.betyg() > 5)) return "betyg";
        if (b.prisKr() != null && (b.prisKr() < 100_000 || b.prisKr() > 2_500_000)) return "pris";
        return null;
    }
}
