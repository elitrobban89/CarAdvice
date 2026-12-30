package com.caradvice.controller;

import com.caradvice.config.ClientIp;
import com.caradvice.service.UpcomingInsightService;
import com.caradvice.service.VektorService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Öppen vektorsökning för de andra apparna: Elbilsladdnings chatt hämtar expertinsikter som
 * liknar frågan, och bränslekalkylatorn (Bilresa) låter användaren beskriva bilen med egna ord.
 *
 * <p>Varje ny fråga kostar ett anrop till Voyage, så sökningen har två tak: per IP och minut,
 * och totalt per timme. Dolda insikter (kommande bilar och nattrutinens skräp) lämnas aldrig ut,
 * samma filter som CarAdvice egna prompter använder. Admin-sökningen med likheter och alla rader
 * ligger kvar under {@code /api/admin/vektor}.
 *
 * @author Robert Andersson Kopler
 */
@RestController
@RequestMapping("/api/vektor")
public class VektorSokController {

    static final int MAX_PER_MINUT = 20;
    static final int MAX_PER_TIMME = 1_500;
    static final int MAX_TRAFFAR = 8;
    static final int KANDIDATER_EXTRA = 25;
    static final int MAX_FRAGA = 300;
    private static final int MAX_IP_I_MINNET = 10_000;

    private final VektorService vektor;
    private final UpcomingInsightService kommande;

    /** IP → {minut, antal}. Rensas när den växt sig stor; ett tak per minut behöver inget minne längre bak. */
    private final Map<String, long[]> perIp = new ConcurrentHashMap<>();
    private long timme = -1;
    private int iTimmen;

    public VektorSokController(VektorService vektor, UpcomingInsightService kommande) {
        this.vektor = vektor;
        this.kommande = kommande;
    }

    @GetMapping("/sok")
    public ResponseEntity<?> sok(@RequestParam(defaultValue = "") String q,
                                 @RequestParam(defaultValue = VektorService.KALLA_INSIKT) String kalla,
                                 @RequestParam(required = false) String drivmedel,
                                 @RequestParam(defaultValue = "5") int k,
                                 @RequestParam(defaultValue = "0.5") double min,
                                 HttpServletRequest request) {
        String fraga = q.strip();
        if (fraga.length() < 2 || fraga.length() > MAX_FRAGA) {
            return ResponseEntity.badRequest().body(Map.of("error", "Frågan ska vara 2–" + MAX_FRAGA + " tecken"));
        }
        if (!VektorService.KALLA_INSIKT.equals(kalla) && !VektorService.KALLA_BIL.equals(kalla)) {
            return ResponseEntity.badRequest().body(Map.of("error", "kalla ska vara insikt eller bil"));
        }
        if (!slapperIgenom(ClientIp.of(request), System.currentTimeMillis())) {
            return ResponseEntity.status(429).body(Map.of("error", "För många sökningar, vänta en stund"));
        }
        if (!vektor.aktiv()) return ResponseEntity.ok(Map.of("aktiv", false, "traffar", List.of()));

        int antal = Math.max(1, Math.min(k, MAX_TRAFFAR));
        double grans = Math.max(0.3, Math.min(min, 0.95));
        String filter = drivmedel == null || drivmedel.isBlank() ? null : drivmedel.strip().toLowerCase();
        if ("el".equals(filter)) filter = "elbil"; // samma stavning som tabellen, som i InsightTaxonomy
        Set<Long> dolda = VektorService.KALLA_INSIKT.equals(kalla) ? dolda() : Set.of();

        List<Map<String, Object>> ut = new ArrayList<>();
        // Många kandidater, så att dolda rader och de som inte räcker inte lämnar listan kort.
        // En rad med alla ord ur frågan räcker även under gränsen: "MG5" hittar MG5 med likheten 0,4.
        for (VektorService.Traff t : vektor.sok(fraga, kalla, filter, antal + KANDIDATER_EXTRA)) {
            if (!t.racker(grans) || ardold(t, dolda)) continue;
            Map<String, Object> rad = new LinkedHashMap<>();
            rad.put("bil", t.bil());
            rad.put("drivmedel", t.drivmedel());
            rad.put("text", t.text());
            rad.put("likhet", Math.round(t.likhet() * 1000) / 1000.0);
            ut.add(rad);
            if (ut.size() >= antal) break;
        }
        return ResponseEntity.ok(Map.of("aktiv", true, "traffar", ut));
    }

    private Set<Long> dolda() {
        Set<Long> ut = new HashSet<>();
        Set<Long> a = kommande.hiddenIds(), b = kommande.doldaIds();
        if (a != null) ut.addAll(a);
        if (b != null) ut.addAll(b);
        return ut;
    }

    private static boolean ardold(VektorService.Traff t, Set<Long> dolda) {
        if (dolda.isEmpty()) return false;
        try {
            return dolda.contains(Long.parseLong(t.kallaId()));
        } catch (NumberFormatException e) {
            return true; // en insikt har alltid ett tal som id; något annat lämnas inte ut
        }
    }

    /** Tak per IP och minut och totalt per timme. Paketsynlig för testerna, som styr klockan. */
    synchronized boolean slapperIgenom(String ip, long nuMs) {
        long h = nuMs / 3_600_000L;
        if (h != timme) {
            timme = h;
            iTimmen = 0;
        }
        if (iTimmen >= MAX_PER_TIMME) return false;
        long minut = nuMs / 60_000L;
        if (perIp.size() > MAX_IP_I_MINNET) perIp.clear();
        long[] r = perIp.computeIfAbsent(ip == null ? "?" : ip, x -> new long[]{minut, 0});
        if (r[0] != minut) {
            r[0] = minut;
            r[1] = 0;
        }
        if (r[1] >= MAX_PER_MINUT) return false;
        r[1]++;
        iTimmen++;
        return true;
    }
}
