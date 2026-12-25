package com.caradvice.service;

import com.caradvice.model.EvSpec;
import com.caradvice.repository.CargoSpecRepository;
import com.caradvice.repository.EvSpecRepository;
import org.springframework.stereotype.Service;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Bilarna i "Jämför bilar fritt".
 *
 * <p>Elbilarna kommer ur {@code ev_spec}, samma tabell och samma namn som i Elbilsladdning
 * ({@code CarSpecService} där). Bensin, diesel och hybrid kommer ur CarAdvice egna tabeller.
 * Bagagetabellen har också elbilar, men med vaga namn: "MG4" bredvid "MG4 Long Range". De
 * tas bort när den riktiga versionen finns.
 *
 * <p>Tabellen läses direkt och inte via Elbilsladdnings adress, för den tjänsten sover ofta.
 *
 * @author Robert Andersson Kopler
 */
@Service
public class BilvalService {

    /** kwh och km är null för bilar utan batteri att ladda. km är WLTP. */
    public record Bilval(String namn, Double kwh, Integer km) {}

    /** Samma regel som {@code CarSpecService.VERSIONSNAMN} i Elbilsladdning. Ändra på båda ställena. */
    private record Versionsnamn(String namn, double minKwh, double maxKwh, String nyttNamn) {}
    private static final List<Versionsnamn> VERSIONSNAMN = List.of(
            new Versionsnamn("MG ZS EV", 65, 80, "MG ZS EV Long Range"));

    /**
     * Modeller som bara säljs som elbil, skrivna som {@link #delar} ger dem. Bara de får städas bort.
     * Att en elversion finns räcker inte: BMW X5, Audi A6 och Volvo V60 är också bensinbilar.
     */
    private static final Pattern BARA_EL = Pattern.compile("^(tesla|polestar|nio|xpeng|zeekr|smart #) .*"
            + "|^mg ([45]|zs ev|s [56]( ev)?|cyberster)( .*)?$|^volvo (ex|ec|es) \\d+$|^bmw (i|ix)( \\d+)?$|^volkswagen (id .*|e golf)$"
            + "|^kia (ev|pv) \\d+$|^mercedes eq.*|^skoda (enyaq|elroq|epiq|peaq).*|^cupra (tavascan|raval|born)$"
            + "|^(peugeot|citroen|audi) e .*|^audi .* e tron$|^renault .* e tech$|^hyundai (ioniq \\d+|inster)$");

    private final EvSpecRepository evSpecRepo;
    private final CargoSpecRepository cargoSpecRepo;

    public BilvalService(EvSpecRepository evSpecRepo, CargoSpecRepository cargoSpecRepo) {
        this.evSpecRepo = evSpecRepo;
        this.cargoSpecRepo = cargoSpecRepo;
    }

    public List<Bilval> alla() {
        return bygg(evSpecRepo.findAll(), cargoSpecRepo.findAllCarNames());
    }

    static List<Bilval> bygg(List<EvSpec> elrader, Collection<String> ovriga) {
        Set<String> allaNamn = new HashSet<>();
        for (EvSpec e : elrader) allaNamn.add(e.getCarName());

        // Står bilen två gånger vinner längst räckvidd, som i elbilsappen.
        Map<List<String>, Bilval> el = new LinkedHashMap<>();
        for (EvSpec e : elrader) {
            if (e.getCarName() == null || e.getCarName().isBlank()) continue;
            Bilval b = new Bilval(versionsnamn(e, allaNamn), e.getBatteryKwh(), e.getRangeKm());
            el.merge(delar(b.namn()), b, (x, y) -> (y.km() == null ? 0 : y.km()) > (x.km() == null ? 0 : x.km()) ? y : x);
        }

        Set<List<String>> vaga = new HashSet<>();
        for (List<String> d : el.keySet())
            for (int i = 2; i < d.size(); i++) vaga.add(List.copyOf(d.subList(0, i)));

        Set<String> elnamn = new HashSet<>();
        for (String n : allaNamn) if (n != null) elnamn.add(stavning(n));

        List<Bilval> ut = new ArrayList<>(el.values());
        for (String n : new java.util.TreeSet<>(ovriga)) {
            List<String> d = delar(n);
            boolean baraEl = BARA_EL.matcher(String.join(" ", d)).matches();
            // "Mercedes GLA200" är bensinbilen fast "Mercedes-Benz GLA 200" är en elbil, så där krävs samma stavning.
            if (elnamn.contains(stavning(n)) || (baraEl && (el.containsKey(d) || vaga.contains(d)))) continue;
            ut.add(new Bilval(n, null, null));
        }
        ut.sort(java.util.Comparator.comparing(Bilval::namn, String.CASE_INSENSITIVE_ORDER));
        return ut;
    }

    private static String versionsnamn(EvSpec e, Set<String> allaNamn) {
        for (Versionsnamn v : VERSIONSNAMN)
            if (v.namn().equals(e.getCarName()) && e.getBatteryKwh() != null && e.getBatteryKwh() >= v.minKwh()
                    && e.getBatteryKwh() <= v.maxKwh() && !allaNamn.contains(v.nyttNamn())) return v.nyttNamn();
        return e.getCarName();
    }

    /** Namnet i tabellen för ett namn ur väljaren. */
    public static String tabellnamn(String namn) {
        for (Versionsnamn v : VERSIONSNAMN) if (v.nyttNamn().equalsIgnoreCase(namn)) return v.namn();
        return namn;
    }

    private static String stavning(String namn) {
        return Normalizer.normalize(namn, Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT)
                .replaceFirst("^mg\\s+(?=mg)", "").trim();
    }

    /** Namnet i jämförbara delar: "Mercedes EQA250+" och "Mercedes-Benz EQA 250+" blir lika. */
    static List<String> delar(String namn) {
        String s = stavning(namn).replaceFirst("^mg(?=s\\d)", "mg ").replaceFirst("^mercedes(-benz)?\\b", "mercedes")
                .replaceAll("(?<=[a-z])(?=\\d)|(?<=\\d)(?=[a-z])", " ").trim();
        return List.of(s.split("[\\s\\-()]+"));
    }
}
