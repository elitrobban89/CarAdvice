package com.caradvice.controller;

import com.caradvice.service.BastaElbilarService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;

/**
 * Publik: bästa elbilarna just nu, per storleksklass. Läses av elbilsappen.
 *
 * @author Robert Andersson Kopler
 */
@RestController
@RequestMapping("/api")
public class BastaElbilarController {

    private final BastaElbilarService service;

    public BastaElbilarController(BastaElbilarService service) {
        this.service = service;
    }

    @GetMapping("/basta-elbilar")
    public ResponseEntity<BastaElbilarService.Lista> lista() {
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(Duration.ofHours(1)).cachePublic()).body(service.lista());
    }
}
