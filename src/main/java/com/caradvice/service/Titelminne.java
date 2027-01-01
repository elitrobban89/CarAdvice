package com.caradvice.service;

import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;

/**
 * Minns svaret per biltitel i tio minuter. En sökning frågar om samma bilar gång på gång, och varje fråga
 * läste hela tabellen. Bara för det som visas: nattjobben som skriver i tabellerna läser dem som förut.
 *
 * @author Robert Andersson Kopler
 */
class Titelminne<V> {
    private static final long TTL_MS = 10 * 60 * 1_000L;
    private static final int MAX_RADER = 5_000;

    private record Rad<V>(Optional<V> svar, long tid) {}
    private final Map<String, Rad<V>> rader = new ConcurrentHashMap<>();

    /** Svaret för nyckeln. Även "finns inte" (null) minns vi, men aldrig ett fel. */
    V hamta(String nyckel, Supplier<V> uppslag) {
        long nu = System.currentTimeMillis();
        Rad<V> rad = rader.get(nyckel);
        if (rad != null && nu - rad.tid() < TTL_MS) return rad.svar().orElse(null);
        V svar = uppslag.get();
        if (rader.size() >= MAX_RADER) rader.clear();
        rader.put(nyckel, new Rad<>(Optional.ofNullable(svar), nu));
        return svar;
    }
}
