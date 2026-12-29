package com.caradvice.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

/**
 * Elpriset per elområde i snitt de senaste tolv månaderna, för sig vinter (oktober till mars) och
 * sommar ({@code GET /api/elpris/snitt}). SEK per kWh exkl. moms, ur elprisetjustnu.se.
 *
 * <p>Räknades förut bara i Bilresa. Den tjänsten somnar på gratisnivån, så de 73 hämtningarna per
 * zon gjordes om efter varje uppvakning medan besökaren väntade. Här görs de i bakgrunden och
 * resultatet ligger i databasen. Bilresas endpoint finns kvar som reserv för sidan.
 *
 * @author Robert Andersson Kopler
 */
@Service
public class ElprisSnittService {

    private static final Logger log = LoggerFactory.getLogger(ElprisSnittService.class);

    public static final Set<String> ZONER = Set.of("SE1", "SE2", "SE3", "SE4");
    /** Ett årssnitt rör sig knappt från dag till dag. */
    private static final long RAKNA_OM_MS = 7 * 24 * 60 * 60 * 1000L;
    /** Äldre än så visas inte: då har en stor del av en säsong bytts ut. */
    private static final long VISAS_HOGST_MS = 45 * 24 * 60 * 60 * 1000L;
    /** Var femte dag räcker, och alla veckodagar kommer med lika ofta. */
    private static final int STEG = 5;
    /** Färre dagar än så kan sakna en hel årstid. */
    static final int MINST_DAGAR = 60;

    public record Snitt(String zone, double snitt, double vinter, double sommar, int dagar, long hamtadMs) {}

    /** Hämtar en URL som text. Utbytbar i proven. */
    interface Hamtare { String hamta(String url) throws Exception; }

    private final JdbcTemplate jdbc;
    private final Hamtare hamtare;
    private final ObjectMapper mapper = new ObjectMapper();

    @Autowired
    public ElprisSnittService(JdbcTemplate jdbc) {
        this(jdbc, overNatet());
    }

    ElprisSnittService(JdbcTemplate jdbc, Hamtare hamtare) {
        this.jdbc = jdbc;
        this.hamtare = hamtare;
    }

    private static Hamtare overNatet() {
        HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
        return url -> {
            HttpResponse<String> svar = http.send(HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofSeconds(12)).build(), HttpResponse.BodyHandlers.ofString());
            if (svar.statusCode() != 200) throw new IOException("HTTP " + svar.statusCode());
            return svar.body();
        };
    }

    public void ensureTable() {
        jdbc.execute("""
            CREATE TABLE IF NOT EXISTS elpris_snitt (
                zon VARCHAR(3) PRIMARY KEY,
                snitt DOUBLE PRECISION NOT NULL,
                vinter DOUBLE PRECISION NOT NULL,
                sommar DOUBLE PRECISION NOT NULL,
                dagar INTEGER NOT NULL,
                hamtad_ms BIGINT NOT NULL
            )
            """);
    }

    /** Zonens snitt ur databasen, eller null när det saknas eller är för gammalt. Hämtar aldrig själv. */
    public Snitt snitt(String zon) {
        Snitt s = sparat(zon);
        return s == null || System.currentTimeMillis() - s.hamtadMs() > VISAS_HOGST_MS ? null : s;
    }

    private Snitt sparat(String zon) {
        List<Snitt> rader = jdbc.query("SELECT zon, snitt, vinter, sommar, dagar, hamtad_ms FROM elpris_snitt WHERE zon = ?",
                (rs, i) -> new Snitt(rs.getString(1), rs.getDouble(2), rs.getDouble(3), rs.getDouble(4), rs.getInt(5), rs.getLong(6)), zon);
        return rader.isEmpty() ? null : rader.get(0);
    }

    /** Räknar om zonerna som saknas eller är äldre än en vecka. Ett fel provas igen nästa gång, det gamla värdet står kvar. */
    @Scheduled(initialDelay = 60_000, fixedDelay = 6 * 60 * 60 * 1000L)
    public void uppdatera() {
        for (String zon : ZONER.stream().sorted().toList()) {
            try {
                Snitt gammalt = sparat(zon);
                if (gammalt != null && System.currentTimeMillis() - gammalt.hamtadMs() < RAKNA_OM_MS) continue;
                Snitt nytt = rakna(zon, LocalDate.now(ZoneId.of("Europe/Stockholm")));
                spara(nytt);
                log.info("Elprissnitt {}: {} kr (vinter {}, sommar {}) ur {} dagar", zon, nytt.snitt(), nytt.vinter(), nytt.sommar(), nytt.dagar());
            } catch (Exception e) {
                log.warn("Elprissnittet för {} kunde inte räknas: {}", zon, e.getMessage());
            }
        }
    }

    private record Dag(boolean sommar, double pris) {}

    Snitt rakna(String zon, LocalDate idag) throws Exception {
        List<Callable<Dag>> jobb = new ArrayList<>();
        for (int i = 1; i <= 365; i += STEG) {
            LocalDate dag = idag.minusDays(i);
            jobb.add(() -> dagspris(zon, dag));
        }
        List<Dag> dagar = new ArrayList<>();
        try (ExecutorService pool = Executors.newFixedThreadPool(4)) {
            for (Future<Dag> f : pool.invokeAll(jobb)) {
                try {
                    if (f.get() != null) dagar.add(f.get());
                } catch (java.util.concurrent.ExecutionException ignored) {} // en saknad dag, räknas mot MINST_DAGAR
            }
        }
        List<Dag> sommar = dagar.stream().filter(Dag::sommar).toList(), vinter = dagar.stream().filter(d -> !d.sommar()).toList();
        if (dagar.size() < MINST_DAGAR || sommar.isEmpty() || vinter.isEmpty())
            throw new IOException("bara " + dagar.size() + " dagar kunde hämtas");
        return new Snitt(zon, medel(dagar), medel(vinter), medel(sommar), dagar.size(), System.currentTimeMillis());
    }

    private Dag dagspris(String zon, LocalDate dag) throws Exception {
        JsonNode rader = mapper.readTree(hamtare.hamta("https://www.elprisetjustnu.se/api/v1/prices/"
                + dag.format(DateTimeFormatter.ofPattern("yyyy/MM-dd")) + "_" + zon + ".json"));
        double summa = 0;
        int antal = 0;
        for (JsonNode r : rader) {
            if (!r.path("SEK_per_kWh").isNumber()) continue;
            summa += r.path("SEK_per_kWh").asDouble();
            antal++;
        }
        return antal == 0 ? null : new Dag(dag.getMonthValue() >= 4 && dag.getMonthValue() <= 9, summa / antal);
    }

    private static double medel(List<Dag> dagar) {
        return Math.round(dagar.stream().mapToDouble(Dag::pris).average().orElse(0) * 10_000) / 10_000.0;
    }

    private void spara(Snitt s) throws DataAccessException {
        if (skrivOver(s) > 0) return;
        try {
            jdbc.update("INSERT INTO elpris_snitt(snitt, vinter, sommar, dagar, hamtad_ms, zon) VALUES (?,?,?,?,?,?)",
                    s.snitt(), s.vinter(), s.sommar(), s.dagar(), s.hamtadMs(), s.zone());
        } catch (DuplicateKeyException e) {
            skrivOver(s); // två instanser under en deploy
        }
    }

    private int skrivOver(Snitt s) {
        return jdbc.update("UPDATE elpris_snitt SET snitt = ?, vinter = ?, sommar = ?, dagar = ?, hamtad_ms = ? WHERE zon = ?",
                s.snitt(), s.vinter(), s.sommar(), s.dagar(), s.hamtadMs(), s.zone());
    }
}
