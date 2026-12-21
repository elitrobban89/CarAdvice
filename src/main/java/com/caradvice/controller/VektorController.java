package com.caradvice.controller;

import com.caradvice.service.VektorIndexerare;
import com.caradvice.service.VektorService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Map;

/**
 * Admin-endpoints för vektorsökningen: status, en provsökning som visar likheten för varje
 * träff (för att ställa in {@code vektor.chat.min-likhet}) och en manuell synk.
 *
 * <p>Alla kräver {@code X-Admin-Key}, som övriga admin-endpoints. Varje sökning kostar ett
 * Voyage-anrop, så en öppen sökendpoint för Elbilsladdning och Bilresa kommer i ett eget steg,
 * med hastighetsbegränsning.
 *
 * @author Robert Andersson Kopler
 */
@RestController
@RequestMapping("/api/admin/vektor")
public class VektorController {

    private final VektorService vektor;
    private final VektorIndexerare indexerare;

    @Value("${admin.key}")
    private String adminKey;

    public VektorController(VektorService vektor, VektorIndexerare indexerare) {
        this.vektor = vektor;
        this.indexerare = indexerare;
    }

    @GetMapping("/status")
    public ResponseEntity<?> status(@RequestHeader(value = "X-Admin-Key", required = false) String key) {
        if (obehorig(key)) return ResponseEntity.status(403).body(Map.of("error", "Unauthorized"));
        return ResponseEntity.ok(vektor.status());
    }

    @GetMapping("/sok")
    public ResponseEntity<?> sok(@RequestHeader(value = "X-Admin-Key", required = false) String key,
                                 @RequestParam String q,
                                 @RequestParam(defaultValue = VektorService.KALLA_INSIKT) String kalla,
                                 @RequestParam(required = false) String drivmedel,
                                 @RequestParam(defaultValue = "10") int k) {
        if (obehorig(key)) return ResponseEntity.status(403).body(Map.of("error", "Unauthorized"));
        if (!vektor.aktiv()) return ResponseEntity.status(503).body(Map.of("error", "Vektorsökningen är avstängd"));
        int antal = Math.max(1, Math.min(k, 50));
        return ResponseEntity.ok(Map.of("fraga", q, "kalla", kalla,
                "traffar", vektor.sok(q, kalla, drivmedel == null || drivmedel.isBlank() ? null : drivmedel, antal)));
    }

    @PostMapping("/synka")
    public ResponseEntity<?> synka(@RequestHeader(value = "X-Admin-Key", required = false) String key) {
        if (obehorig(key)) return ResponseEntity.status(403).body(Map.of("error", "Unauthorized"));
        if (!vektor.aktiv()) return ResponseEntity.status(503).body(Map.of("error", "Vektorsökningen är avstängd"));
        Thread.ofVirtual().name("vektorsynk-admin").start(() -> {
            try {
                indexerare.synka();
            } catch (RuntimeException e) {
                vektor.registreraFel(e.getMessage());
            }
        });
        return ResponseEntity.accepted().body(Map.of("status", "synk startad — se /api/admin/vektor/status"));
    }

    private boolean obehorig(String key) {
        if (key == null || adminKey == null || adminKey.isEmpty()) return true;
        return !MessageDigest.isEqual(adminKey.getBytes(StandardCharsets.UTF_8), key.getBytes(StandardCharsets.UTF_8));
    }
}
