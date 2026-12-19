package com.caradvice.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.InputStream;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Supplier;

/**
 * Nattrutinens urval till Bilvideor i elbilsappen (2026-12-19).
 *
 * <p>Elbilsladdning hämtar själv de senaste klippen ur kanalernas flöden. Vilka som är viktigast för
 * en elbilsägare går inte alltid att läsa ur titeln, så rutinen går igenom kanalerna varje natt och
 * skriver i {@code morgonfix/bilvideor.json} vad som ska lyftas fram, med en egen textrad, och vad
 * som ska döljas. Samma väg som {@link LaddtipsService}: data på grenen, inte frontend.
 *
 * <p>Texten är AI-formulerad och visas publikt: ingen HTML, bara kända kanaler, och en rad
 * äldre än {@value #MAX_ALDER_DAGAR} dagar visas inte.
 *
 * @author Robert Andersson Kopler
 */
@Service
public class BilvideoUrvalService {

    private static final Logger log = LoggerFactory.getLogger(BilvideoUrvalService.class);

    static final String RESURS = "morgonfix/bilvideor.json";
    static final int MAX_ALDER_DAGAR = 45;
    static final int MAX_TECKEN = 300;
    /** Samma namn som {@code BilvideoService.KANALER} i Elbilsladdning. */
    static final Set<String> KANALER = Set.of("Alriks Bilar", "Studio Esse", "Elbilsmagasinet",
            "BilTV med Perstad", "Blocket", "Allt om Elbil", "CarExplorers", "Autogefühl");

    public record Video(String id, String titel, String kanal, String datum, String text) {}

    /**
     * @param dolda  video-id:n som inte ska visas
     * @param titlar video-id till svensk titel. Sajten är på svenska, så en engelsk titel visas aldrig:
     *               appen döljer Autogefühls klipp tills de står här
     */
    public record Urval(List<Video> videor, List<String> dolda, Map<String, String> titlar) {}

    private final Supplier<InputStream> kalla;
    private final ObjectMapper json = new ObjectMapper();
    Clock klocka = Clock.system(ZoneId.of("Europe/Stockholm"));

    @Autowired
    public BilvideoUrvalService() {
        this(BilvideoUrvalService::lasResurs);
    }

    BilvideoUrvalService(Supplier<InputStream> kalla) {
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

    /** Filens giltiga rader som inte är för gamla. */
    public Urval aktuellt() {
        String grans = LocalDate.now(klocka).minusDays(MAX_ALDER_DAGAR).toString();
        Urval alla = giltigt();
        return new Urval(alla.videor().stream().filter(v -> v.datum().compareTo(grans) >= 0).toList(), alla.dolda(), alla.titlar());
    }

    /** Filens rader som klarar kraven. Ogiltiga hoppas över och loggas. */
    Urval giltigt() {
        try (InputStream in = kalla.get()) {
            if (in == null) return new Urval(List.of(), List.of(), Map.of());
            JsonNode rot = json.readTree(in);
            List<Video> videor = new ArrayList<>();
            for (JsonNode n : rot.path("videor")) {
                String fel = fel(n);
                if (fel != null) {
                    log.warn("Bilvideo ogiltig ({}), visas inte: {}", fel, n);
                    continue;
                }
                videor.add(new Video(n.path("id").asString(""), n.path("titel").asString("").trim(),
                        n.path("kanal").asString(""), n.path("datum").asString(""), n.path("text").asString("").trim()));
            }
            List<String> dolda = new ArrayList<>();
            for (JsonNode n : rot.path("dolda")) {
                String id = n.path("id").asString("");
                if (giltigtId(id) && !n.path("skal").asString("").isBlank()) dolda.add(id);
                else log.warn("Dold bilvideo utan giltigt id eller skäl: {}", n);
            }
            Map<String, String> titlar = new LinkedHashMap<>();
            for (JsonNode n : rot.path("titlar")) {
                String id = n.path("id").asString("");
                String titel = n.path("titel").asString("").trim();
                if (giltigtId(id) && titel.length() >= 10 && titel.length() <= 140 && !titel.matches(".*[<>].*")) titlar.put(id, titel);
                else log.warn("Svensk videotitel ogiltig: {}", n);
            }
            return new Urval(videor, dolda, titlar);
        } catch (Exception e) {
            log.warn("{} kunde inte läsas: {}", RESURS, e.getMessage());
            return new Urval(List.of(), List.of(), Map.of());
        }
    }

    private static boolean giltigtId(String id) {
        return id.matches("[A-Za-z0-9_-]{11}");
    }

    /** @return skälet till att videon inte godkänns, eller null */
    static String fel(JsonNode n) {
        String titel = n.path("titel").asString("").trim();
        String text = n.path("text").asString("").trim();
        if (!giltigtId(n.path("id").asString(""))) return "id";
        if (titel.isEmpty()) return "titel saknas";
        if (!KANALER.contains(n.path("kanal").asString(""))) return "kanal";
        try { LocalDate.parse(n.path("datum").asString("")); } catch (Exception e) { return "datum"; }
        if (text.length() < 20) return "text för kort";
        if (text.length() > MAX_TECKEN) return "text över " + MAX_TECKEN + " tecken";
        if ((titel + text).matches("(?s).*[<>].*")) return "HTML";
        return null;
    }
}
