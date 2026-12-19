package com.caradvice.controller;

import com.caradvice.service.BilvideoUrvalService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;

/**
 * Publik: nattrutinens urval av bilvideor. Läses av Elbilsladdnings {@code BilvideoService}.
 *
 * @author Robert Andersson Kopler
 */
@RestController
@RequestMapping("/api")
public class BilvideoUrvalController {

    private final BilvideoUrvalService service;

    public BilvideoUrvalController(BilvideoUrvalService service) {
        this.service = service;
    }

    @GetMapping("/bilvideo-urval")
    public ResponseEntity<BilvideoUrvalService.Urval> urval() {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofHours(1)).cachePublic())
                .body(service.aktuellt());
    }
}
