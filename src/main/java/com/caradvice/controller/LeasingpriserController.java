package com.caradvice.controller;

import com.caradvice.service.LeasingPriceService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.time.LocalDate;

/**
 * Publik: privatleasingpriserna som nattrutinen belagt och som gäller i dag. Rutinen läser den
 * för att se att raderna den skrev verkligen visas.
 *
 * @author Robert Andersson Kopler
 */
@RestController
public class LeasingpriserController {

    private final LeasingPriceService leasingPriceService;

    public LeasingpriserController(LeasingPriceService leasingPriceService) {
        this.leasingPriceService = leasingPriceService;
    }

    @GetMapping("/api/leasingpriser")
    public ResponseEntity<?> leasingpriser() {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofHours(1)).cachePublic())
                .body(leasingPriceService.belagda(LocalDate.now()));
    }
}
