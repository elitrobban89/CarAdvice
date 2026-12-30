package com.caradvice.service;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import java.net.URI;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Kör vektor- och fulltextsökningens SQL mot en riktig Postgres med pgvector. Hoppas över
 * utan {@code VEKTOR_PG_URL}, så CI (som bara har H2) påverkas inte. Lokalt:
 * <pre>
 * docker run -d --name vektorprov -e POSTGRES_PASSWORD=prov -p 55432:5432 pgvector/pgvector:pg17
 * VEKTOR_PG_URL=jdbc:postgresql://localhost:55432/postgres ./mvnw test -Dtest=VektorServicePgvectorIT
 * </pre>
 * Voyage ersätts av en låtsasmodell: varje ord läggs i en egen dimension, så texter med samma
 * ord blir lika. Det räcker för att pröva SQL:en, men säger inget om Voyages kvalitet.
 *
 * @author Robert Andersson Kopler
 */
@EnabledIfEnvironmentVariable(named = "VEKTOR_PG_URL", matches = ".+")
class VektorServicePgvectorIT {

    static JdbcTemplate jdbc;
    static VektorService vektor;

    /** Låtsasmodell: ordpåse, normerad till längd 1. */
    static class OrdModell extends EmbeddingService {
        int dokumentanrop;
        boolean nere;

        OrdModell() {
            super("prov", "ordpase", URI.create("http://localhost:1"), ms -> { });
        }

        static List<Double> vektor(String text) {
            double[] v = new double[DIMENSIONS];
            for (String ord : text.toLowerCase(Locale.ROOT).split("[^\\p{L}\\p{N}]+")) {
                if (ord.isBlank()) continue;
                v[Math.floorMod(ord.hashCode(), DIMENSIONS)] += 1;
            }
            double norm = 0;
            for (double d : v) norm += d * d;
            norm = Math.sqrt(norm == 0 ? 1 : norm);
            List<Double> ut = new ArrayList<>(DIMENSIONS);
            for (double d : v) ut.add(d / norm);
            if (norm == 1 && ut.stream().allMatch(d -> d == 0)) ut.set(0, 1.0);
            return ut;
        }

        @Override
        public List<List<Double>> embedDocuments(List<String> texts) {
            dokumentanrop += texts.size();
            return texts.stream().map(OrdModell::vektor).toList();
        }

        @Override
        public List<Double> embedQuery(String query) {
            if (nere) throw new IllegalStateException("Voyage nere");
            return vektor(query);
        }
    }

    static OrdModell modell;

    @BeforeAll
    static void upp() {
        DriverManagerDataSource ds = new DriverManagerDataSource(System.getenv("VEKTOR_PG_URL"), "postgres", "prov");
        jdbc = new JdbcTemplate(ds);
        jdbc.execute("DROP TABLE IF EXISTS vektor_dokument");
        modell = new OrdModell();
        vektor = new VektorService(jdbc, modell);
        vektor.ensureTable();
        assertTrue(vektor.aktiv(), "pgvector och tabellen ska finnas");
    }

    private static List<VektorService.Dokument> dokument(String vintertext) {
        return List.of(
                new VektorService.Dokument("insikt", "1", "Volvo EX30", "elbil", vintertext),
                new VektorService.Dokument("insikt", "2", "Kia EV6", "elbil",
                        "Kia EV6. Snabbladdning på 18 minuter och lång räckvidd för långresor."),
                new VektorService.Dokument("insikt", "3", null, "diesel",
                        "Diesel lönar sig vid körsträckor över 2 000 mil per år."),
                new VektorService.Dokument("bil", "ev:Kia EV9", "Kia EV9", "elbil",
                        "Kia EV9: elbil, suv, bagage 828 liter. stort bagage, rymlig familjebil."));
    }

    @Test
    void bilprofilernaLasesUrSpecTabellerna() {
        jdbc.execute("DROP TABLE IF EXISTS ev_spec, cargo_spec, ice_consumption");
        jdbc.execute("CREATE TABLE ev_spec (id BIGSERIAL, car_name VARCHAR(200), max_ac_kw FLOAT8, max_dc_kw FLOAT8,"
                + " battery_kwh FLOAT8, range_km INT, price_kr INT, car_type VARCHAR(50))");
        jdbc.execute("CREATE TABLE cargo_spec (id BIGSERIAL, car_name VARCHAR(200), cargo_liters INT, cargo_max_liters INT)");
        jdbc.execute("CREATE TABLE ice_consumption (brand VARCHAR(50), variant VARCHAR(150), fuel VARCHAR(20),"
                + " liter_per_mil NUMERIC(4,2))");
        jdbc.update("INSERT INTO ev_spec (car_name, max_ac_kw, max_dc_kw, battery_kwh, range_km, price_kr, car_type)"
                + " VALUES ('Kia EV9', 11, 210, 99.8, 505, 799000, 'SUV'), ('Fiat 500e', 11, 85, 42, NULL, NULL, NULL)");
        jdbc.update("INSERT INTO cargo_spec (car_name, cargo_liters) VALUES ('Kia EV9', 828)");
        jdbc.update("INSERT INTO ice_consumption VALUES ('Toyota', 'Corolla 1.8 Hybrid', 'hybrid', 0.45)");

        List<VektorService.Dokument> bilar = new VektorIndexerare(vektor, null, jdbc).bildokument();
        assertEquals(3, bilar.size(), bilar.toString());
        VektorService.Dokument ev9 = bilar.stream().filter(d -> d.kallaId().equals("ev:Kia EV9")).findFirst().orElseThrow();
        assertTrue(ev9.text().contains("bagage 828 liter"), ev9.text());
        assertEquals("elbil", ev9.drivmedel());
        VektorService.Dokument corolla = bilar.stream().filter(d -> d.kallaId().startsWith("ice:")).findFirst().orElseThrow();
        assertTrue(corolla.text().contains("förbrukning 0.45 liter per mil"), corolla.text());
        jdbc.execute("DROP TABLE ev_spec, cargo_spec, ice_consumption");
    }

    /** Insikterna skriver krocktest, krockskydd eller Euro NCAP. Den som söker krocksäkerhet menar alla. */
    @Test
    void krocksakerhetHittarNcapOchKrockskydd() {
        vektor.synka(List.of(
                new VektorService.Dokument("krockprov", "ncap", "Volvo EX30", "elbil",
                        "Volvo EX30 har fem stjärnor i Euro NCAP‑testet, med bra resultat för barn."),
                new VektorService.Dokument("krockprov", "skydd", "Kia EV2", "elbil", "Kia EV2 får 86 % i krockskydd."),
                new VektorService.Dokument("krockprov", "kudde", "KGM Musso", "elbil", "KGM Musso har åtta krockkuddar."),
                new VektorService.Dokument("krockprov", "vagn", "Kia Ceed", "bensin", "Kia Ceed rymmer en barnvagn.")));
        for (String fraga : List.of("krocksäkerhet för barn", "barnsäkerhet", "krocktest Euro NCAP barn")) {
            VektorService.Traff t = vektor.sok(fraga, "krockprov", null, 4).stream()
                    .filter(x -> x.kallaId().equals("ncap")).findFirst().orElseThrow();
            assertEquals(1.0, t.tackning(), 1e-9, fraga);
        }
        List<String> racker = vektor.sok("krocksäkerhet", "krockprov", null, 4).stream()
                .filter(t -> t.racker(0.99)).map(VektorService.Traff::kallaId).sorted().toList();
        assertEquals(List.of("ncap", "skydd"), racker);
    }

    @Test
    void synkSokOchRensning() {
        VektorService.SynkResultat forsta = vektor.synka(dokument("Volvo EX30. Kort räckvidd vintertid i kyla."));
        assertEquals(4, forsta.nyaVektorer());

        // Oförändrat: inga nya anrop till modellen
        int fore = modell.dokumentanrop;
        assertEquals(0, vektor.synka(dokument("Volvo EX30. Kort räckvidd vintertid i kyla.")).nyaVektorer());
        assertEquals(fore, modell.dokumentanrop);

        // Vektorsökning + fulltext: frågan delar ord med insikt 1
        List<VektorService.Traff> traffar = vektor.sok("räckvidd i kyla vintertid", "insikt", null, 3);
        assertFalse(traffar.isEmpty());
        assertEquals("1", traffar.getFirst().kallaId(), traffar.toString());
        assertTrue(traffar.getFirst().likhet() > 0.3, traffar.toString());

        // Fulltext hittar exakt modellnamn även när ordet är ovanligt
        assertEquals("2", vektor.sok("EV6", "insikt", null, 3).getFirst().kallaId());

        // Drivmedelsfiltret och källfiltret
        assertTrue(vektor.sok("körsträckor mil", "insikt", "elbil", 5).stream().noneMatch(t -> t.kallaId().equals("3")));
        assertEquals("ev:Kia EV9", vektor.sok("familjebil med stort bagage", "bil", "elbil", 3).getFirst().kallaId());

        // Täckningen: alla ord, ett av två, och början av ett sammansatt ord. Citattecken och operatorer är ofarliga
        assertEquals(1.0, vektor.sok("snabbladdning EV6", "insikt", null, 3).getFirst().tackning(), 1e-9);
        double halv = vektor.sok("EV6 kamrem", "insikt", null, 3).stream()
                .filter(t -> t.kallaId().equals("2")).findFirst().orElseThrow().tackning();
        assertTrue(halv > 0 && halv < VektorService.HEL_TACKNING, "kamrem finns ingenstans: " + halv);
        assertTrue(vektor.sok("familj", "bil", null, 1).getFirst().racker(0.99), "familj hittar familjebil");
        assertFalse(vektor.sok("O'Brien & (EV6 | !x):* \\ <-> e-5008", "insikt", null, 3).isEmpty());

        // Svarar inte Voyage söker vi på orden ensamma
        modell.nere = true;
        List<VektorService.Traff> bara = vektor.sok("långresor med EV6", "insikt", null, 3);
        assertEquals("2", bara.getFirst().kallaId(), bara.toString());
        assertEquals(0.0, bara.getFirst().likhet());
        assertTrue(bara.getFirst().racker(0.5), bara.toString());
        assertTrue(vektor.sok("tack", "insikt", null, 3).isEmpty());
        modell.nere = false;

        // Bara stoppord: fulltexten ger ingenting men vektorn svarar ändå
        assertFalse(vektor.sok("och i på", "insikt", null, 3).isEmpty());

        // likhetFor ordnar ett bestämt urval
        Map<String, Double> likhet = vektor.likhetFor("räckvidd vintertid", "insikt", List.of("1", "3"));
        assertTrue(likhet.get("1") > likhet.get("3"), likhet.toString());

        // Ändrad text ger en ny vektor; ett borttaget dokument försvinner, bara i sin egen källa
        List<VektorService.Dokument> farre = new ArrayList<>(dokument("Volvo EX30. Ny text om räckvidd."));
        farre.removeIf(d -> d.kallaId().equals("3"));
        VektorService.SynkResultat andra = vektor.synka(farre);
        assertEquals(1, andra.nyaVektorer());
        assertEquals(1, andra.borttagna());

        assertEquals(1, vektor.synka(List.of(
                new VektorService.Dokument("insikt", "1", "Volvo EX30", "elbil", "Volvo EX30. Ny text om räckvidd."))).borttagna(),
                "insikt 2 tas bort, bilprofilen rörs inte");
        assertEquals(1L, jdbc.queryForObject("SELECT COUNT(*) FROM vektor_dokument WHERE kalla = 'bil'", Long.class));
    }
}
