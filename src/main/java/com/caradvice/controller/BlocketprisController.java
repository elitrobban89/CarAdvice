package com.caradvice.controller;

import com.caradvice.repository.CargoSpecRepository;
import com.caradvice.repository.EvSpecRepository;
import com.caradvice.service.BilvalService;
import com.caradvice.service.BlocketPriceService;
import com.caradvice.service.EvSpecService;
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
 * <p>Har bilen bytt batteri genom åren gäller priset bara årsmodellerna med det valda batteriet.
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
    private final EvSpecService evSpecService;

    public BlocketprisController(BlocketPriceService blocketPriceService, CargoSpecRepository cargoSpecRepo,
                                 EvSpecRepository evSpecRepo, EvSpecService evSpecService) {
        this.blocketPriceService = blocketPriceService;
        this.cargoSpecRepo = cargoSpecRepo;
        this.evSpecRepo = evSpecRepo;
        this.evSpecService = evSpecService;
    }

    @GetMapping("/api/blocket-pris")
    public ResponseEntity<?> pris(@RequestParam String car) {
        String namn = car.trim();
        if (!kand(evSpecRepo.findAllCarNames(), namn) && !kand(cargoSpecRepo.findAllCarNames(), namn))
            return ResponseEntity.badRequest().body(Map.of("error", "Okänd bil"));
        var ar = evSpecService.arsmodeller(namn);
        // Renault Megane E-Tech säljs även som laddhybrid under samma namn och fick dess pris (2026-12-26).
        var pris = ar == null && arElbil(namn)
                ? blocketPriceService.fetchPriceRange(namn, new BlocketPriceService.AdFilter(java.util.Set.of("El"), null))
                : blocketPriceService.prisForArsmodeller(namn, ar);
        if (pris == null) return ResponseEntity.ok(Map.of());
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofMinutes(30)).cachePublic())
                .body(Map.of("minKr", pris.minKr(), "maxKr", pris.maxKr(), "annonser", pris.count(),
                        "ar", ar == null ? "" : ar.text()));
    }

    /** Tom drivlina är också en elbil: raderna från före laddhybriderna saknar värde i databasen. */
    private boolean arElbil(String namn) {
        String rad = BilvalService.tabellnamn(namn);
        return evSpecRepo.findAll().stream().anyMatch(e -> (e.getCarType() == null || "EV".equalsIgnoreCase(e.getCarType()))
                && (namn.equalsIgnoreCase(e.getCarName()) || rad.equalsIgnoreCase(e.getCarName())));
    }

    /** Väljaren kan ha lagt till batteristorleken eller versionen. */
    private static boolean kand(List<String> namnen, String namn) {
        String utanBatteri = BilvalService.tabellnamn(namn).replaceFirst("(?i)\\s+\\d+([.,]\\d+)?\\s*kWh$", "");
        return namnen != null && namnen.stream().anyMatch(n -> n.equalsIgnoreCase(namn) || n.equalsIgnoreCase(utanBatteri));
    }
}
