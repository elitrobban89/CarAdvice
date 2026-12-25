package com.caradvice.controller;

import com.caradvice.service.BilvalService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.List;

/**
 * Publik: bilarna i väljaren till "Jämför bilar fritt", se {@link BilvalService}.
 *
 * @author Robert Andersson Kopler
 */
@RestController
public class BilvalController {

    private final BilvalService bilvalService;

    public BilvalController(BilvalService bilvalService) {
        this.bilvalService = bilvalService;
    }

    @GetMapping("/api/bilval")
    public ResponseEntity<List<BilvalService.Bilval>> bilval() {
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(Duration.ofMinutes(10)).cachePublic())
                .body(bilvalService.alla());
    }
}
