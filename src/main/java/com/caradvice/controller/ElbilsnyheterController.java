package com.caradvice.controller;

import com.caradvice.service.ElbilsnyheterService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;

/**
 * Publik: motorpressens senaste elbilsnyheter, rubrik och länk. Läses av elbilsappen.
 *
 * @author Robert Andersson Kopler
 */
@RestController
@RequestMapping("/api")
public class ElbilsnyheterController {

    private final ElbilsnyheterService service;

    public ElbilsnyheterController(ElbilsnyheterService service) {
        this.service = service;
    }

    @GetMapping("/elbilsnyheter")
    public ResponseEntity<ElbilsnyheterService.Nyheter> nyheter() {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofMinutes(15)).cachePublic())
                .body(service.senaste());
    }
}
