package com.caradvice.controller;

import com.caradvice.service.PlatsprisService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.Map;

/**
 * Publik: laddpriser för enskilda platser, inlagda för hand med datum. Elbilsladdning lägger dem
 * före nätverkspriserna och visar när de kontrollerades.
 *
 * @author Robert Andersson Kopler
 */
@RestController
public class PlatsprisController {

    private final PlatsprisService platsprisService;

    public PlatsprisController(PlatsprisService platsprisService) {
        this.platsprisService = platsprisService;
    }

    @GetMapping("/api/platspriser")
    public ResponseEntity<?> platspriser() {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofHours(1)).cachePublic())
                .body(Map.of("priser", platsprisService.priser(), "gammalEfterDagar", PlatsprisService.GAMMAL_EFTER_DAGAR));
    }
}
