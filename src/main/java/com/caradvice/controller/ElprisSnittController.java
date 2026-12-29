package com.caradvice.controller;

import com.caradvice.service.ElprisSnittService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.Locale;
import java.util.Map;

/**
 * Publik: elområdets årssnitt, samma fält som Bilresas {@code /api/electricity-price/snitt}.
 * 503 tills det har räknats, så att elbilsappen frågar Bilresa i stället.
 *
 * @author Robert Andersson Kopler
 */
@RestController
public class ElprisSnittController {

    private final ElprisSnittService service;

    public ElprisSnittController(ElprisSnittService service) {
        this.service = service;
    }

    @GetMapping("/api/elpris/snitt")
    public ResponseEntity<?> snitt(@RequestParam(defaultValue = "SE3") String zone) {
        String zon = zone.toUpperCase(Locale.ROOT);
        if (!ElprisSnittService.ZONER.contains(zon))
            return ResponseEntity.badRequest().body(Map.of("error", "Ogiltig zon, använd SE1, SE2, SE3 eller SE4"));
        ElprisSnittService.Snitt s = service.snitt(zon);
        if (s == null) return ResponseEntity.status(503).body(Map.of("error", "Årssnittet är inte räknat än"));
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(Duration.ofHours(6)).cachePublic()).body(s);
    }
}
