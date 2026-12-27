package com.caradvice.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

/**
 * Vad elbilar brukar kosta begagnade, ur Elbilsladdnings mätning på Blocket.
 *
 * <p>Elbilsappen mäter varje version för sig ("MG5 Long Range", median av 18 annonser). Med den listan
 * vet vi vilka elbilar som kostar ungefär det användaren vill lägga, utan att fråga Blocket om alla.
 *
 * <p>Elbilsladdning ligger på gratisnivån och somnar, så listan hämtas i bakgrunden några gånger om
 * dygnet och aldrig medan någon väntar på en sökning. Den senaste lyckade hämtningen gäller tills nästa.
 *
 * @author Robert Andersson Kopler
 */
@Service
public class PrisklassService {

    private static final Logger log = LoggerFactory.getLogger(PrisklassService.class);

    /** Färre annonser än så säger för lite om vad bilen brukar kosta. */
    static final int MINST_ANNONSER = 5;

    /** @param medianKr mittenpriset bland annonserna, högst 15 000 mil */
    public record Elbil(String namn, int medianKr, int antal, int arsFran, int arsTill) {}

    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
    private final ObjectMapper mapper = new ObjectMapper();

    @Value("${elbilsladdning.url:https://elbilsladdning.onrender.com}")
    private String elbilsladdningUrl;

    private volatile List<Elbil> elbilar = List.of();

    /** Elbilarna med uppmätt pris. Tom tills första hämtningen lyckats. */
    public List<Elbil> elbilar() {
        return elbilar;
    }

    /** Bara på Render: prov och lokala körningar ska inte gå ut på nätet. */
    @Scheduled(initialDelay = 15_000, fixedDelay = 6 * 60 * 60 * 1000L)
    void hamtaIBakgrunden() {
        if (System.getenv("RENDER") == null) return;
        // Första anropet väcker tjänsten och kan ta en minut, så ett andra försök behövs ibland.
        for (int forsok = 0; forsok < 3; forsok++) if (hamta()) return;
    }

    boolean hamta() {
        try {
            HttpRequest req = HttpRequest.newBuilder(URI.create(elbilsladdningUrl + "/api/car-market/begagnat"))
                    .header("Accept", "application/json").timeout(Duration.ofSeconds(90)).GET().build();
            HttpResponse<String> svar = http.send(req, HttpResponse.BodyHandlers.ofString());
            List<Elbil> nya = svar.statusCode() == 200 ? tolka(mapper.readTree(svar.body())) : List.of();
            if (nya.isEmpty()) {
                log.info("Prisklasser: Elbilsladdning svarade {} utan bilar", svar.statusCode());
                return false;
            }
            elbilar = nya;
            log.info("Prisklasser: {} elbilar med begagnatpris", nya.size());
            return true;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return true;
        } catch (Exception e) {
            log.info("Prisklasser: kunde inte hämtas ({})", e.toString());
            return false;
        }
    }

    /** Bara priser mätta på just den versionen. Nivån "modell" är hela modellens pris och säger inget om versionen. */
    static List<Elbil> tolka(JsonNode rot) {
        List<Elbil> ut = new ArrayList<>();
        for (var e : rot.path("bilar").properties()) {
            JsonNode n = e.getValue();
            Elbil bil = new Elbil(e.getKey(), n.path("medianKr").asInt(0), n.path("antal").asInt(0),
                    n.path("arsFran").asInt(0), n.path("arsTill").asInt(0));
            if ("version".equals(n.path("niva").asString("")) && bil.medianKr() > 0 && bil.antal() >= MINST_ANNONSER
                    && bil.arsFran() > 2000 && bil.arsTill() >= bil.arsFran()) ut.add(bil);
        }
        return List.copyOf(ut);
    }
}
