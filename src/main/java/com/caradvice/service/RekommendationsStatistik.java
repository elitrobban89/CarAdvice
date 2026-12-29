package com.caradvice.service;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.atomic.LongAdder;

/**
 * Hur ofta ett sparat rekommendationssvar räcker. Bara i minnet, så siffrorna gäller sedan
 * senaste omstarten. Läses av {@code GET /api/admin/cache-stats}.
 *
 * @author Robert Andersson Kopler
 */
class RekommendationsStatistik {

    /** Så gammalt fick ett svar vara innan tiden höjdes till tolv timmar. */
    private static final long GAMLA_TTL_MS = 4 * 60 * 60 * 1000L;

    private final Instant sedan = Instant.now();
    private final LongAdder minne = new LongAdder();
    private final LongAdder databas = new LongAdder();
    private final LongAdder overFyraTimmar = new LongAdder();
    private final LongAdder ai = new LongAdder();
    final LongAdder ihopslagna = new LongAdder();
    final LongAdder gamlaSomReserv = new LongAdder();
    final LongAdder prisuppdateringar = new LongAdder();

    void traff(boolean urMinnet, long alderMs) {
        (urMinnet ? minne : databas).increment();
        if (alderMs >= GAMLA_TTL_MS) overFyraTimmar.increment();
    }

    void ai() { ai.increment(); }

    Map<String, Object> rapport() {
        long traffar = minne.sum() + databas.sum(), alla = traffar + ai.sum();
        Map<String, Object> ut = new LinkedHashMap<>();
        ut.put("sedan", sedan.toString());
        ut.put("urMinnet", minne.sum());
        ut.put("urDatabasen", databas.sum());
        ut.put("tillAi", ai.sum());
        ut.put("traffProcent", alla == 0 ? 0 : Math.round(100.0 * traffar / alla));
        ut.put("traffarAldreAn4h", overFyraTimmar.sum()); // vinsten med tolv timmar i stället för fyra
        ut.put("ihopslagnaSokningar", ihopslagna.sum());
        ut.put("gamlaSvarSomReserv", gamlaSomReserv.sum());
        ut.put("prisuppdateringar", prisuppdateringar.sum());
        return ut;
    }
}
