package com.caradvice.service;

import com.caradvice.model.EvSpec;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Laddhybrider som bytt batteri eller motor. ev_spec har en rad per modell, så utan listan fick en Superb iV
 * från 2023 den nya bilens 25,7 kWh. Volvo ligger i {@link VolvoLaddhybrid}.
 *
 * <p>Räckvidden är WLTP, det lägsta värdet där källorna anger ett spann. Finns bara det gamla NEDC-värdet är
 * den {@link #OKAND} och visas inte. Byttes bilen mitt i ett år gäller den äldre bilens värden det året.
 * Källor: tillverkarnas pressmeddelanden, ADAC, auto-data och ecomento, kontrollerade 2026-12-30.
 *
 * @author Robert Andersson Kopler
 */
final class Laddhybrid {

    private Laddhybrid() {}

    /** Radens eget värde stämmer. */
    private static final int RADENS = -1;
    private static final int OKAND = 0;
    /** Bilen såldes inte som laddhybrid det året, eller så är årets siffror inte belagda. */
    private static final double SAKNAS = -2;

    /**
     * {@code motorer} är "hk" eller "ord=hk", där ordet i titeln pekar ut motorn. Null: effekten i
     * ice_consumption stämmer. Tom: effekten är okänd och visas inte.
     */
    private record Rad(Pattern namn, int fran, int till, double kwh, int km, List<String> motorer) {}

    private static Rad rad(String namn, int fran, int till, double kwh, int km, String motorer) {
        return new Rad(Pattern.compile("(?i)" + namn), fran, till, kwh, km,
                motorer == null ? null : motorer.isEmpty() ? List.of() : List.of(motorer.split(" ")));
    }

    private static final Pattern LADDBAR = Pattern.compile(
            "(?i)\\b(PHEV|Plug-?\\s?in|laddhybrid|e-?hybrid|iV|TFSI e|GTE|A3.*e-tron|\\d+\\s?e)(?![-\\w])");

    private static final int NU = 9999;

    private static final List<Rad> RADER = List.of(
            rad("\\bA3\\b", 0, 2019, 8.8, OKAND, "204"),   // e-tron, den första
            rad("\\bA3\\b", 2020, 2024, RADENS, RADENS, "40=204 45=245"),
            rad("\\bA3\\b", 2025, NU, RADENS, RADENS, "40=204 45=272"),
            rad("\\bA5\\b", 0, 2024, SAKNAS, OKAND, ""),
            rad("\\bA5\\b", 2025, NU, RADENS, RADENS, "299 367"),
            rad("\\bQ5\\b", 0, 2018, SAKNAS, OKAND, ""),
            rad("\\bQ5\\b", 2019, 2021, 14.1, 40, "50=299 55=367"),
            rad("\\bQ5\\b", 2022, 2025, 17.9, 61, "50=299 55=367"),
            rad("\\bQ5\\b", 2026, NU, 25.9, 100, "299 367"),
            rad("\\b330e\\b", 0, 2018, 7.6, OKAND, "252"),
            rad("\\b330e\\b", 2025, NU, 19.5, 85, null),   // BMW anger bara den användbara delen
            rad("\\b530e\\b", 0, 2019, 9.2, OKAND, "252"),
            rad("\\b530e\\b", 2020, 2020, 12.0, RADENS, ""),   // 252 eller 292 hk
            rad("\\b530e\\b", 2024, NU, 22.1, 93, "299"),
            rad("\\bX5\\b", 0, 2018, SAKNAS, OKAND, ""),
            rad("Cupra.*\\bFormentor\\b", 0, 2024, 13.0, 52, "204 VZ=245"),
            rad("Cupra.*\\bFormentor\\b", 2025, NU, 25.7, 115, "204 VZ=272"),
            rad("Cupra.*\\bLeon\\b", 0, 2024, 13.0, 62, "204 VZ=245"),
            rad("Cupra.*\\bLeon\\b", 2025, NU, RADENS, RADENS, "204 VZ=272"),
            rad("\\bTerramar\\b", 0, 2023, SAKNAS, OKAND, ""),
            rad("\\bTerramar\\b.*\\bVZ\\b", 2024, NU, RADENS, RADENS, "272"),
            rad("\\bExplorer\\b", 0, 2019, SAKNAS, OKAND, ""),
            rad("\\bKuga\\b", 0, 2019, SAKNAS, OKAND, ""),
            rad("\\bKuga\\b", 2024, 2024, RADENS, RADENS, "225 243"),
            rad("\\bKuga\\b", 2025, NU, RADENS, RADENS, "243"),
            rad("\\bIoniq\\b", 0, NU, RADENS, RADENS, "141"),
            rad("\\bKona\\b", 0, NU, SAKNAS, OKAND, ""),   // Kona har aldrig sålts som laddhybrid
            rad("\\bTucson\\b", 0, 2019, SAKNAS, OKAND, ""),
            rad("\\bTucson\\b", 2024, 2024, RADENS, RADENS, "252 265"),
            rad("\\bTucson\\b", 2025, 2025, RADENS, 63, "252"),
            rad("\\bTucson\\b", 2026, NU, RADENS, 70, "288"),
            rad("\\bCeed\\b", 0, 2018, SAKNAS, OKAND, ""),
            rad("\\bCeed\\b", 2019, NU, RADENS, RADENS, "141"),
            rad("\\bNiro\\b", 0, 2022, 8.9, 49, "141"),
            rad("\\bNiro\\b", 2023, NU, 11.1, 60, null),
            rad("\\bSportage\\b", 0, 2020, SAKNAS, OKAND, ""),
            rad("\\bSportage\\b", 2026, NU, RADENS, RADENS, ""),   // fick starkare motor under året
            rad("\\bC[ -]?300\\s?e\\b", 0, 2021, 13.5, 54, "320"),
            rad("\\bE[ -]?300\\s?e\\b", 0, 2023, 13.5, RADENS, "320"),
            rad("\\bE[ -]?300\\s?e\\b", 2024, NU, 25.4, 95, null),
            rad("\\bGLC\\b", 0, 2022, 13.5, 39, "320"),
            rad("\\bOutlander\\b", 0, 2018, 12.0, OKAND, ""),
            rad("\\bOutlander\\b", 2019, 2024, 13.8, 45, "224"),
            rad("\\bOutlander\\b", 2025, NU, 22.7, 86, "302"),
            rad("\\b308\\b", 0, 2025, RADENS, RADENS, "180 225"),
            rad("\\b308\\b", 2026, NU, 17.2, 85, "195"),
            rad("\\bCaptur\\b", 0, 2019, SAKNAS, OKAND, ""),
            rad("Seat.*\\bLeon\\b", 2025, NU, 25.7, 131, null),
            rad("\\bKodiaq\\b", 0, 2023, SAKNAS, OKAND, ""),
            rad("\\bKodiaq\\b", 2026, NU, RADENS, RADENS, "204 RS=272"),
            rad("\\bOctavia\\b.*\\bRS\\b", 0, NU, RADENS, RADENS, ""),
            rad("\\bSuperb\\b", 0, 2024, 13.0, 55, "218"),
            rad("\\bSuperb\\b", 2025, 2025, RADENS, RADENS, "204"),
            rad("\\bSuperb\\b", 2026, NU, RADENS, RADENS, "204 272"),
            rad("\\bPrius\\b", 0, 2016, SAKNAS, OKAND, ""),
            rad("\\bPrius\\b", 2017, 2022, 8.8, 45, "122"),
            rad("\\bPrius\\b", 2023, NU, 13.6, 72, null),
            rad("\\bRAV4\\b", 2027, NU, 22.7, 121, ""),
            rad("\\bGolf\\b", 0, 2020, 8.7, OKAND, "204"),
            rad("\\bGolf\\b", 2021, 2024, 13.0, 64, "245"),
            rad("\\bGolf\\b", 2025, NU, 25.7, 131, "272"),
            rad("\\bPassat\\b", 0, 2019, 9.9, OKAND, "218"),
            rad("\\bPassat\\b", 2020, 2023, 13.0, 55, "218"),
            rad("\\bPassat\\b", 2024, NU, RADENS, RADENS, "204 272"),
            rad("\\bTiguan\\b", 0, 2023, 13.0, 50, "245"),
            rad("\\bTiguan\\b", 2024, NU, RADENS, RADENS, "204 272"));

    private static Rad radFor(String titel) {
        Integer ar = titel == null || !LADDBAR.matcher(titel).find() ? null : CarTitle.year(titel);
        if (ar == null) return null;
        for (Rad r : RADER) if (ar >= r.fran() && ar <= r.till() && r.namn().matcher(titel).find()) return r;
        return null;
    }

    static boolean ar(String titel) {
        return titel != null && LADDBAR.matcher(titel).find();
    }

    /** Årsmodellen har eget batteri i listan. */
    static boolean harEgetBatteri(String titel) {
        Rad r = radFor(titel);
        return r != null && r.kwh() > 0;
    }

    /** Laddhybriden såldes inte det året, så den får inte låna en annan årsmodells siffror. */
    static boolean saknas(String titel) {
        Rad r = radFor(titel);
        return r != null && r.kwh() == SAKNAS;
    }

    /** Listan bestämmer effekten, också när svaret är att den är okänd. */
    static boolean styrEffekten(String titel) {
        Rad r = radFor(titel);
        return r != null && r.motorer() != null;
    }

    /** Effekten, eller null när titeln inte säger vilken motor det är. */
    static Integer hk(String titel) {
        Rad r = radFor(titel);
        if (r == null || r.motorer() == null) return null;
        for (String m : r.motorer())
            if (m.contains("=") && Pattern.compile("(?i)\\b" + m.split("=")[0] + "\\b").matcher(titel).find()) return tal(m);
        return r.motorer().size() == 1 ? tal(r.motorer().get(0)) : null;
    }

    /** Raden med årsmodellens batteri och räckvidd. Laddeffekten följer inte med till ett annat batteri. */
    static EvSpec forArsmodell(String titel, EvSpec rad) {
        Rad r = rad == null || !"PHEV".equals(rad.getCarType()) ? null : radFor(titel);
        if (r == null) return rad;
        if (r.kwh() == SAKNAS) return null;
        boolean sammaBatteri = r.kwh() == RADENS || rad.getBatteryKwh() != null && rad.getBatteryKwh() == r.kwh();
        if (sammaBatteri && r.km() == RADENS) return rad;
        return new EvSpec(rad.getCarName(), sammaBatteri ? rad.getMaxAcKw() : null, sammaBatteri ? rad.getMaxDcKw() : null,
                sammaBatteri ? rad.getBatteryKwh() : Double.valueOf(r.kwh()), r.km() == RADENS ? rad.getRangeKm() : Integer.valueOf(r.km()),
                rad.getPriceKr(), "PHEV");
    }

    /** Motorerna och batteriet som text till kortet, null när listan inte har något att säga om bilen. */
    static String motorer(String titel, EvSpec rad) {
        Rad r = radFor(titel);
        if (r == null || rad == null || rad.getBatteryKwh() == null) return null;
        List<String> delar = new ArrayList<>();
        Integer hk = hk(titel);
        if (hk != null) delar.add(hk + " hk");
        else if (r.motorer() != null) for (String m : r.motorer()) delar.add(tal(m) + " hk");
        String kwh = String.valueOf(rad.getBatteryKwh()).replaceAll("\\.0$", "").replace('.', ',') + " kWh";
        Integer km = rad.getRangeKm();
        delar.add(km != null && km > 0 ? kwh + " (" + km + " km)" : kwh);
        return String.join(" · ", delar);
    }

    private static Integer tal(String motor) {
        return Integer.valueOf(motor.substring(motor.indexOf('=') + 1));
    }
}
