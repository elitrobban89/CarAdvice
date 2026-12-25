package com.caradvice.controller;

import com.caradvice.repository.CargoSpecRepository;
import com.caradvice.repository.EvSpecRepository;
import com.caradvice.service.BilvalService;
import com.caradvice.service.BlocketPriceService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.List;
import java.util.Map;

/**
 * Publik: vad en bil kostar begagnad på Blocket just nu. "Jämför bilar fritt" visar det så fort
 * bilen är vald, i stället för listpriset som ny.
 *
 * <p>Bara bilar ur våra egna tabeller slås upp. Annars vore adressen en öppen sökning mot Blocket.
 * Tjänsten cachar varje bil i 30 minuter.
 *
 * @author Robert Andersson Kopler
 */
@RestController
public class BlocketprisController {

    private final BlocketPriceService blocketPriceService;
    private final CargoSpecRepository cargoSpecRepo;
    private final EvSpecRepository evSpecRepo;

    public BlocketprisController(BlocketPriceService blocketPriceService, CargoSpecRepository cargoSpecRepo,
                                 EvSpecRepository evSpecRepo) {
        this.blocketPriceService = blocketPriceService;
        this.cargoSpecRepo = cargoSpecRepo;
        this.evSpecRepo = evSpecRepo;
    }

    @GetMapping("/api/blocket-pris")
    public ResponseEntity<?> pris(@RequestParam String car) {
        String namn = car.trim();
        if (!kand(evSpecRepo.findAllCarNames(), namn) && !kand(cargoSpecRepo.findAllCarNames(), namn))
            return ResponseEntity.badRequest().body(Map.of("error", "Okänd bil"));
        var pris = blocketPriceService.fetchPriceRange(namn);
        if (pris == null) return ResponseEntity.ok(Map.of());
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofMinutes(30)).cachePublic())
                .body(Map.of("minKr", pris.minKr(), "maxKr", pris.maxKr(), "annonser", pris.count()));
    }

    /** Väljaren kan ha lagt till batteristorleken eller versionen. */
    private static boolean kand(List<String> namnen, String namn) {
        String utanBatteri = BilvalService.tabellnamn(namn).replaceFirst("(?i)\\s+\\d+([.,]\\d+)?\\s*kWh$", "");
        return namnen != null && namnen.stream().anyMatch(n -> n.equalsIgnoreCase(namn) || n.equalsIgnoreCase(utanBatteri));
    }
}
