package com.caradvice.service;

import com.caradvice.model.CarRecommendation;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import tools.jackson.core.JacksonException;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.io.InputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;

/**
 * Färdiga rekommendationssvar i databasen, så att de överlever en omstart. Minnescachen i
 * {@link GroqService} ligger kvar framför; hit går uppslaget bara när minnet saknar svaret.
 *
 * <p>Sökningen sparas bara som hash, eftersom den innehåller användarens fritext. Hashen bär också
 * {@link #KODVERSION}: ändras rekommendationskoden slutar de gamla svaren att hittas, annars hade
 * en rättad vakt fortsatt visa fel bilar i upp till tolv timmar.
 *
 * <p>Inget fel härifrån får fälla en sökning. Utan databas arbetar appen som med bara minnescachen.
 *
 * @author Robert Andersson Kopler
 */
@Service
public class RekommendationsLager {

    /** Så länge gäller ett svar, både här och i minnet. */
    static final long TTL_MS = 12 * 60 * 60 * 1000L;
    /** Så länge ligger det kvar som reserv, för sökningar när AI-tjänsten är full eller nere. */
    static final long BEHALL_MS = 7 * 24 * 60 * 60 * 1000L;

    private static final Logger log = LoggerFactory.getLogger(RekommendationsLager.class);
    private static final TypeReference<List<CarRecommendation>> BILAR = new TypeReference<>() {};

    /** Klasserna som avgör vilka bilar som visas och vad som står på korten. */
    private static final String KODVERSION = kodversion(GroqService.class, EvSpecService.class,
            CargoSpecService.class, IceConsumptionService.class, BlocketPriceService.class,
            CarTitle.class, CarRecommendation.class);

    public record Sparat(List<CarRecommendation> bilar, long skapad, Integer budgetShortfallFromKr) {}

    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper = new ObjectMapper();

    public RekommendationsLager(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void ensureTable() {
        try {
            jdbc.execute("""
                CREATE TABLE IF NOT EXISTS rekommendation_cache (
                    nyckel CHAR(64) PRIMARY KEY,
                    svar TEXT NOT NULL,
                    budget_shortfall_kr INTEGER,
                    skapad_ms BIGINT NOT NULL
                )
                """);
        } catch (DataAccessException e) {
            log.warn("Rekommendationssvar sparas bara i minnet, tabellen kunde inte skapas: {}", e.getMessage());
        }
    }

    /** Svaret om det finns och är yngre än {@link #BEHALL_MS}, annars null. Anroparen avgör om det är färskt. */
    public Sparat hamta(String sokning) {
        try {
            List<Sparat> rader = jdbc.query("""
                    SELECT svar, budget_shortfall_kr, skapad_ms FROM rekommendation_cache
                    WHERE nyckel = ? AND skapad_ms > ?
                    """,
                    (rs, i) -> new Sparat(mapper.readValue(rs.getString(1), BILAR), rs.getLong(3),
                            rs.getObject(2) == null ? null : rs.getInt(2)),
                    nyckel(sokning), System.currentTimeMillis() - BEHALL_MS);
            return rader.isEmpty() ? null : rader.get(0);
        } catch (DataAccessException | JacksonException e) {
            log.warn("Sparat rekommendationssvar kunde inte läsas: {}", e.getMessage());
            return null;
        }
    }

    /** Sparar eller skriver över svaret, och tar bort alla äldre än {@link #BEHALL_MS}. */
    public void spara(String sokning, Sparat s) {
        try {
            String nyckel = nyckel(sokning);
            String json = mapper.writeValueAsString(s.bilar());
            jdbc.update("DELETE FROM rekommendation_cache WHERE skapad_ms <= ?", System.currentTimeMillis() - BEHALL_MS);
            // UPDATE och sedan INSERT i stället för ON CONFLICT, som H2 inte kan
            if (skrivOver(nyckel, json, s) > 0) return;
            try {
                jdbc.update("INSERT INTO rekommendation_cache(svar, budget_shortfall_kr, skapad_ms, nyckel) VALUES (?,?,?,?)",
                        json, s.budgetShortfallFromKr(), s.skapad(), nyckel);
            } catch (DuplicateKeyException e) {
                skrivOver(nyckel, json, s); // samma sökning blev klar samtidigt i en annan tråd
            }
        } catch (DataAccessException | JacksonException e) {
            log.warn("Rekommendationssvaret kunde inte sparas i databasen: {}", e.getMessage());
        }
    }

    private int skrivOver(String nyckel, String json, Sparat s) {
        return jdbc.update("UPDATE rekommendation_cache SET svar = ?, budget_shortfall_kr = ?, skapad_ms = ? WHERE nyckel = ?",
                json, s.budgetShortfallFromKr(), s.skapad(), nyckel);
    }

    static String nyckel(String sokning) {
        return VektorService.hash(KODVERSION, sokning);
    }

    private static String kodversion(Class<?>... klasser) {
        try {
            MessageDigest sha = MessageDigest.getInstance("SHA-256");
            for (Class<?> k : klasser) {
                try (InputStream in = k.getResourceAsStream(k.getSimpleName() + ".class")) {
                    if (in != null) sha.update(in.readAllBytes());
                }
            }
            return HexFormat.of().formatHex(sha.digest());
        } catch (IOException | NoSuchAlgorithmException e) {
            // Hellre en tom cache efter varje omstart än svar från gammal kod
            return "start-" + System.currentTimeMillis();
        }
    }
}
