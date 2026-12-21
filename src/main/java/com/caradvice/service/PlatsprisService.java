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
 * Laddpriser för enskilda platser, för elbilsappen ({@code GET /api/platspriser}).
 *
 * <p>Vissa nätverk har inget gemensamt pris. Hos ChargeNode sätter varje platsägare sitt eget
 * kWh-pris, och priserna finns bara i appen och på jämförelsesajter, som vi inte får hämta från.
 * Robert läser av priset och det skrivs för hand i {@code morgonfix/platspriser.json}, med datum.
 * Elbilsladdning visar datumet bredvid priset och säger till när uppgiften blivit gammal, så att
 * ett pris inte står kvar obemärkt i månader som Circle K:s 5,89 gjorde (2026-12-21).
 *
 * <p>{@code plats} är en bit av stationens namn i gemener, som "sankt gertrudsgatan".
 * Nattrutinen kan inte kontrollera de här priserna; den listar dem som är äldre än
 * {@value #GAMMAL_EFTER_DAGAR} dagar så att Robert ser dem.
 *
 * @author Robert Andersson Kopler
 */
@Service
public class PlatsprisService {

    private static final Logger log = LoggerFactory.getLogger(PlatsprisService.class);
    static final String RESURS = "morgonfix/platspriser.json";
    public static final int GAMMAL_EFTER_DAGAR = 30;

    private final Supplier<InputStream> kalla;
    private final Supplier<LocalDate> idag;
    private final ObjectMapper json = new ObjectMapper();

    @org.springframework.beans.factory.annotation.Autowired
    public PlatsprisService() {
        this(PlatsprisService::lasResurs, LocalDate::now);
    }

    PlatsprisService(Supplier<InputStream> kalla, Supplier<LocalDate> idag) {
        this.kalla = kalla;
        this.idag = idag;
    }

    private static InputStream lasResurs() {
        try {
            ClassPathResource r = new ClassPathResource(RESURS);
            return r.exists() ? r.getInputStream() : null;
        } catch (Exception e) {
            return null;
        }
    }

    /** Giltiga platspriser i filens ordning, var och en med {@code gammal}. Ogiltiga loggas. */
    public List<Map<String, Object>> priser() {
        try (InputStream in = kalla.get()) {
            if (in == null) return List.of();
            List<Map<String, Object>> ut = new ArrayList<>();
            for (JsonNode n : json.readTree(in).path("priser")) {
                String fel = fel(n);
                if (fel != null) {
                    log.warn("Platspris ogiltigt ({}), publiceras inte: {}", fel, n);
                    continue;
                }
                LocalDate datum = LocalDate.parse(n.path("kontrollerad").asString(""));
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("plats", n.path("plats").asString("").trim().toLowerCase());
                m.put("ort", n.path("ort").asString("").trim());
                m.put("natverk", n.path("natverk").asString("").trim());
                m.put("pris", n.path("pris").asString("").trim());
                m.put("kalla", n.path("kalla").asString("").trim());
                m.put("kontrollerad", datum.toString());
                m.put("gammal", datum.plusDays(GAMMAL_EFTER_DAGAR).isBefore(idag.get()));
                ut.add(m);
            }
            return ut;
        } catch (Exception e) {
            log.warn("{} kunde inte läsas: {}", RESURS, e.getMessage());
            return List.of();
        }
    }

    /** @return skälet att inte publicera platspriset, eller null */
    String fel(JsonNode n) {
        String plats = n.path("plats").asString("").trim();
        String pris = n.path("pris").asString("").trim();
        String kalla = n.path("kalla").asString("").trim();
        if (plats.length() < 6) return "plats (minst 6 tecken, annars träffar den fel stationer)";
        if (plats.contains("<") || n.path("natverk").asString("").contains("<")) return "html";
        if (!pris.matches("~?\\d{1,2}([,.]\\d{1,2})? kr/kWh")) return "inte ett pris i kr/kWh";
        if (!kalla.startsWith("https://")) return "källa (https)";
        try {
            LocalDate d = LocalDate.parse(n.path("kontrollerad").asString(""));
            if (d.isAfter(idag.get())) return "kontrollerad i framtiden";
        } catch (Exception e) {
            return "kontrollerad-datum";
        }
        return null;
    }
}
