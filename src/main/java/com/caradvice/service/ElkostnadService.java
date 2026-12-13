package com.caradvice.service;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import java.io.InputStream;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;

/**
 * Energiskatten och den rörliga nätavgiften för elbilsappens hemmapris
 * ({@code GET /api/elkostnad}).
 *
 * <p>Elprisremsan under Elbilsladdnings laddtidskalkylator räknar hemmapriset som spotpris +
 * energiskatt + rörlig nätavgift + moms. Spotpriset hämtas live, men skatten och nätavgiften
 * ändras med budgeten och nätbolagens prislistor. Därför kontrollerar nattrutinen dem varje
 * måndag och skriver dem i {@code morgonfix/elkostnad.json}, samma mönster som
 * {@link LaddprisService}. Appen har egna reservvärden och använder dem när filen saknas eller
 * avvisas här.
 *
 * @author Robert Andersson Kopler
 */
@Service
public class ElkostnadService {

    private static final Logger log = LoggerFactory.getLogger(ElkostnadService.class);
    static final String RESURS = "morgonfix/elkostnad.json";

    private final Supplier<InputStream> kalla;
    private final ObjectMapper json = new ObjectMapper();

    @org.springframework.beans.factory.annotation.Autowired
    public ElkostnadService() {
        this(ElkostnadService::lasResurs);
    }

    ElkostnadService(Supplier<InputStream> kalla) {
        this.kalla = kalla;
    }

    private static InputStream lasResurs() {
        try {
            ClassPathResource r = new ClassPathResource(RESURS);
            return r.exists() ? r.getInputStream() : null;
        } catch (Exception e) {
            return null;
        }
    }

    /** Den belagda elkostnaden, eller en tom karta när filen saknas eller är ogiltig. */
    public Map<String, Object> elkostnad() {
        try (InputStream in = kalla.get()) {
            if (in == null) return Map.of();
            JsonNode n = json.readTree(in);
            String fel = fel(n);
            if (fel != null) {
                log.warn("{} ogiltig ({}), publiceras inte", RESURS, fel);
                return Map.of();
            }
            List<String> elnatKallor = new ArrayList<>();
            for (JsonNode k : n.path("elnatKallor")) elnatKallor.add(k.asString("").trim());
            Map<String, Object> ut = new LinkedHashMap<>();
            ut.put("energiskattOre", n.path("energiskattOre").asDouble());
            ut.put("energiskattKalla", n.path("energiskattKalla").asString("").trim());
            ut.put("elnatRorligOre", n.path("elnatRorligOre").asDouble());
            ut.put("elnatKallor", elnatKallor);
            ut.put("kontrollerad", n.path("kontrollerad").asString(""));
            return ut;
        } catch (Exception e) {
            log.warn("{} kunde inte läsas: {}", RESURS, e.getMessage());
            return Map.of();
        }
    }

    /**
     * Vakterna. Energiskatten har legat mellan 36 och 45 öre exkl moms de senaste åren, och den
     * rörliga nätavgiften för en villa ligger sällan över 50 öre. Tal utanför spannen nedan är
     * skrivfel (kronor i stället för ören, eller moms inräknad två gånger), inte nya nivåer.
     *
     * @return skälet att inte publicera, eller null
     */
    static String fel(JsonNode n) {
        if (!n.path("energiskattOre").isNumber()) return "energiskattOre saknas";
        double skatt = n.path("energiskattOre").asDouble();
        if (skatt < 20 || skatt > 80) return "energiskattOre utanför 20-80 öre";
        if (!n.path("energiskattKalla").asString("").trim().startsWith("https://"))
            return "energiskattKalla ska vara https";

        if (!n.path("elnatRorligOre").isNumber()) return "elnatRorligOre saknas";
        double elnat = n.path("elnatRorligOre").asDouble();
        if (elnat < 5 || elnat > 100) return "elnatRorligOre utanför 5-100 öre";
        JsonNode kallor = n.path("elnatKallor");
        if (!kallor.isArray() || kallor.isEmpty()) return "elnatKallor saknas";
        for (JsonNode k : kallor)
            if (!k.asString("").trim().startsWith("https://")) return "elnatKallor ska vara https";

        try {
            LocalDate.parse(n.path("kontrollerad").asString(""));
        } catch (Exception e) {
            return "kontrollerad-datum";
        }
        return null;
    }
}
