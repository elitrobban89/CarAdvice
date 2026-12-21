package com.caradvice.service;

import com.caradvice.model.ExpertInsight;
import com.caradvice.model.InsightTaxonomy;
import com.caradvice.repository.ExpertInsightRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Fyller {@code vektor_dokument} med två sorters texter:
 * <ul>
 *   <li><b>insikt</b>: varje expertinsikt, med märke och modell först så att vektorn vet vilken
 *       bil den handlar om. Chatten och rekommendationen hämtar insikter härifrån.</li>
 *   <li><b>bil</b>: en profil per bil. Elbilar ur {@code ev_spec} med bagage ur {@code cargo_spec},
 *       och förbränningsmotorer och hybrider ur {@code ice_consumption}. Siffrorna översätts också
 *       till ord ("stort bagage", "snabbladdning"), för en vektor jämför betydelse och inte tal:
 *       "familjebil med stort bagage" ligger nära orden, inte nära "620 liter".</li>
 * </ul>
 *
 * <p>Körs en gång efter start (i bakgrunden, så att uppstarten inte väntar på Voyage) och varje
 * natt 00:30 UTC, efter nattkedjan som börjar 23:00 och brukar ta 40 minuter. Bara nya och
 * ändrade texter skickas till Voyage; se {@link VektorService#synka}.
 *
 * @author Robert Andersson Kopler
 */
@Component
public class VektorIndexerare {

    private static final Logger log = LoggerFactory.getLogger(VektorIndexerare.class);

    private final VektorService vektor;
    private final ExpertInsightRepository insikter;
    private final JdbcTemplate jdbc;
    private final AtomicBoolean pagar = new AtomicBoolean();

    public VektorIndexerare(VektorService vektor, ExpertInsightRepository insikter, JdbcTemplate jdbc) {
        this.vektor = vektor;
        this.insikter = insikter;
        this.jdbc = jdbc;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void efterStart() {
        if (!vektor.aktiv()) return;
        Thread.ofVirtual().name("vektorsynk-start").start(this::synkaTyst);
    }

    @Scheduled(cron = "0 30 0 * * *", zone = "UTC")
    public void varjeNatt() {
        synkaTyst();
    }

    private void synkaTyst() {
        try {
            synka();
        } catch (RuntimeException e) {
            vektor.registreraFel(e.getMessage());
            log.error("Vektorsynken misslyckades: {}", e.getMessage(), e);
        }
    }

    /** Synkar nu. Returnerar null om sökningen är avstängd eller en synk redan pågår. */
    public VektorService.SynkResultat synka() {
        if (!vektor.aktiv()) return null;
        if (!pagar.compareAndSet(false, true)) {
            log.info("Vektorsynken pågår redan");
            return null;
        }
        try {
            List<VektorService.Dokument> dokument = new ArrayList<>(insiktsdokument());
            dokument.addAll(bildokument());
            return vektor.synka(dokument);
        } finally {
            pagar.set(false);
        }
    }

    List<VektorService.Dokument> insiktsdokument() {
        List<VektorService.Dokument> ut = new ArrayList<>();
        for (ExpertInsight i : insikter.findAll()) {
            if (i.getId() == null || i.getInsight() == null || i.getInsight().isBlank()) continue;
            ut.add(new VektorService.Dokument(VektorService.KALLA_INSIKT, String.valueOf(i.getId()),
                    bilnamn(i.getCarMake(), i.getCarModel()),
                    drivmedel(i.getFuelType()), insiktstext(i)));
        }
        return ut;
    }

    static String insiktstext(ExpertInsight i) {
        StringBuilder sb = new StringBuilder();
        String bil = bilnamn(i.getCarMake(), i.getCarModel());
        if (bil != null) sb.append(bil).append(". ");
        List<String> etiketter = new ArrayList<>();
        if (i.getFuelType() != null && !i.getFuelType().isBlank()) etiketter.add(i.getFuelType());
        // För elbilar är kategorin ofta samma ord som drivmedlet: "(elbil)", inte "(elbil, elbil)"
        if (i.getCategory() != null && !i.getCategory().isBlank()
                && !i.getCategory().equalsIgnoreCase(i.getFuelType())) etiketter.add(i.getCategory());
        if (!etiketter.isEmpty()) sb.append('(').append(String.join(", ", etiketter)).append(") ");
        return sb.append(i.getInsight().strip()).toString();
    }

    List<VektorService.Dokument> bildokument() {
        List<VektorService.Dokument> ut = new ArrayList<>();
        Map<String, Integer> bagage = new HashMap<>();
        try {
            jdbc.query("SELECT car_name, cargo_liters FROM cargo_spec WHERE cargo_liters IS NOT NULL",
                    rs -> { bagage.putIfAbsent(rs.getString(1).toLowerCase(Locale.ROOT), rs.getInt(2)); });
        } catch (DataAccessException e) {
            log.warn("Vektorsynk: cargo_spec kunde inte läsas: {}", e.getMessage());
        }
        try {
            jdbc.query("""
                SELECT car_name, car_type, battery_kwh, range_km, max_dc_kw, max_ac_kw, price_kr
                FROM ev_spec WHERE car_name IS NOT NULL
                """, rs -> {
                String namn = rs.getString(1);
                ut.add(new VektorService.Dokument(VektorService.KALLA_BIL, "ev:" + namn, namn, "elbil",
                        elbilsprofil(namn, rs.getString(2), decimal(rs.getObject(3)), heltal(rs.getObject(4)),
                                decimal(rs.getObject(5)), decimal(rs.getObject(6)), heltal(rs.getObject(7)),
                                bagage.get(namn.toLowerCase(Locale.ROOT)))));
            });
        } catch (DataAccessException e) {
            log.warn("Vektorsynk: ev_spec kunde inte läsas: {}", e.getMessage());
        }
        try {
            jdbc.query("SELECT brand, variant, fuel, liter_per_mil FROM ice_consumption", rs -> {
                String namn = rs.getString(1) + " " + rs.getString(2);
                String fuel = drivmedel(rs.getString(3));
                ut.add(new VektorService.Dokument(VektorService.KALLA_BIL, "ice:" + namn, namn, fuel,
                        motorprofil(namn, fuel, rs.getBigDecimal(4) == null ? null : rs.getBigDecimal(4).doubleValue(),
                                bagage.get(namn.toLowerCase(Locale.ROOT)))));
            });
        } catch (DataAccessException e) {
            log.warn("Vektorsynk: ice_consumption kunde inte läsas: {}", e.getMessage());
        }
        return ut;
    }

    // Tål alla taltyper (int4, float8, numeric): en oväntad kolumntyp får inte stoppa synken
    private static Integer heltal(Object o) {
        return o instanceof Number n ? Integer.valueOf(n.intValue()) : null;
    }

    private static Double decimal(Object o) {
        return o instanceof Number n ? Double.valueOf(n.doubleValue()) : null;
    }

    static String elbilsprofil(String namn, String typ, Double batteriKwh, Integer rackviddKm, Double dcKw,
                               Double acKw, Integer prisKr, Integer bagageLiter) {
        List<String> fakta = new ArrayList<>();
        fakta.add("elbil");
        if (typ != null && !typ.isBlank()) fakta.add(typ.strip().toLowerCase(Locale.ROOT));
        if (batteriKwh != null) fakta.add("batteri " + avrunda(batteriKwh) + " kWh");
        if (rackviddKm != null) fakta.add("räckvidd " + rackviddKm + " km");
        if (dcKw != null) fakta.add("snabbladdar med upp till " + avrunda(dcKw) + " kW");
        if (acKw != null) fakta.add("laddbox upp till " + avrunda(acKw) + " kW");
        if (bagageLiter != null) fakta.add("bagage " + bagageLiter + " liter");
        if (prisKr != null) fakta.add("nypris runt " + prisKr + " kr");

        List<String> ord = new ArrayList<>();
        if (rackviddKm != null) {
            if (rackviddKm >= 500) ord.add("lång räckvidd för långresor");
            else if (rackviddKm < 300) ord.add("kort räckvidd, passar stadskörning och pendling");
        }
        if (dcKw != null) {
            if (dcKw >= 150) ord.add("snabbladdning");
            else if (dcKw < 60) ord.add("långsam snabbladdning");
        }
        lagBagageord(bagageLiter, ord);
        return namn + ": " + String.join(", ", fakta) + (ord.isEmpty() ? "." : ". " + String.join(", ", ord) + ".");
    }

    static String motorprofil(String namn, String drivmedel, Double literPerMil, Integer bagageLiter) {
        List<String> fakta = new ArrayList<>();
        if (drivmedel != null) fakta.add(drivmedel);
        if (literPerMil != null) fakta.add("förbrukning " + avrunda(literPerMil) + " liter per mil");
        if (bagageLiter != null) fakta.add("bagage " + bagageLiter + " liter");

        List<String> ord = new ArrayList<>();
        if (literPerMil != null) {
            if (literPerMil <= 0.5) ord.add("snål och billig i drift");
            else if (literPerMil >= 0.9) ord.add("törstig, dyr i drift");
        }
        lagBagageord(bagageLiter, ord);
        return namn + ": " + String.join(", ", fakta) + (ord.isEmpty() ? "." : ". " + String.join(", ", ord) + ".");
    }

    private static void lagBagageord(Integer bagageLiter, List<String> ord) {
        if (bagageLiter == null) return;
        if (bagageLiter >= 550) ord.add("stort bagage, rymlig familjebil");
        else if (bagageLiter < 300) ord.add("litet bagage");
    }

    /** Högst två decimaler utan avslutande nollor: 99.8, 0.45, 150. Förbrukningen behöver båda decimalerna. */
    private static String avrunda(double v) {
        return java.math.BigDecimal.valueOf(v).setScale(2, java.math.RoundingMode.HALF_UP)
                .stripTrailingZeros().toPlainString();
    }

    private static String bilnamn(String marke, String modell) {
        String m = marke == null ? "" : marke.strip();
        String mo = modell == null ? "" : modell.strip();
        String namn = (m + " " + mo).strip();
        return namn.isEmpty() ? null : namn;
    }

    private static String drivmedel(String raw) {
        if (raw == null || raw.isBlank()) return null;
        return InsightTaxonomy.canonicalFuel(raw);
    }
}
