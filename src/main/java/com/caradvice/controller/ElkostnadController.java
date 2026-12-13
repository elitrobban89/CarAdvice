package com.caradvice.controller;

import com.caradvice.service.ElkostnadService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.Map;

/**
 * Publik: energiskatt och rörlig nätavgift som nattrutinen belagt, för elbilsappens hemmapris.
 * 503 när filen saknas eller avvisats, så att appen faller tillbaka på sina reservvärden.
 *
 * @author Robert Andersson Kopler
 */
@RestController
public class ElkostnadController {

    private final ElkostnadService elkostnadService;

    public ElkostnadController(ElkostnadService elkostnadService) {
        this.elkostnadService = elkostnadService;
    }

    @GetMapping("/api/elkostnad")
    public ResponseEntity<?> elkostnad() {
        Map<String, Object> ut = elkostnadService.elkostnad();
        if (ut.isEmpty())
            return ResponseEntity.status(503).body(Map.of("error", "Elkostnaden är inte belagd just nu"));
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofHours(1)).cachePublic())
                .body(ut);
    }
}
