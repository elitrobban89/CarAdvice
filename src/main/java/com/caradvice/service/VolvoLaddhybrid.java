package com.caradvice.service;

import com.caradvice.model.EvSpec;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Volvos laddhybrider per årsmodell. ev_spec har bara den nya generationen med 18,8 kWh, så en V60 T8 från
 * 2020 fick den nya bilens batteri, räckvidd och hästkrafter.
 *
 * <p>Räckvidderna är det lägsta blandade värdet i Volvos egna tabeller för 2019 och 2020. Effekten är
 * bensinmotorn plus elmotorn på 87 hk: 320, 303 eller 253 hk.
 *
 * @author Robert Andersson Kopler
 */
final class VolvoLaddhybrid {

    private VolvoLaddhybrid() {}

    private static final Pattern MODELL = Pattern.compile("(?i)^\\s*Volvo\\s+(S60|V60|V90|S90|XC60|XC90)\\b");
    private static final Pattern LADDBAR = Pattern.compile("(?i)\\b(Recharge|PHEV|Twin Engine|Plug-?\\s?in|laddhybrid)\\b");
    private static final Pattern T8 = Pattern.compile("(?i)\\bT8\\b"), T6 = Pattern.compile("(?i)\\bT6\\b");

    private static String modell(String titel) {
        Matcher m = titel == null ? null : MODELL.matcher(titel);
        return m != null && m.find() ? m.group(1).toUpperCase(java.util.Locale.ROOT) : null;
    }

    /** T6 utan annat ord var en vanlig bensinmotor på 310 hk till och med 2020. */
    static boolean arBensinT6(String titel) {
        Integer ar = modell(titel) == null ? null : CarTitle.year(titel);
        return ar != null && ar <= 2020 && T6.matcher(titel).find() && !LADDBAR.matcher(titel).find();
    }

    static boolean ar(String titel) {
        return modell(titel) != null && !arBensinT6(titel)
                && (LADDBAR.matcher(titel).find() || T8.matcher(titel).find() || T6.matcher(titel).find());
    }

    /** Effekten, eller null när titeln inte säger om det är T6 eller T8. */
    static Integer hk(String titel) {
        if (!ar(titel)) return null;
        Integer ar = CarTitle.year(titel);
        String modell = modell(titel);
        boolean ny = ar == null || ar >= 2022, t6 = T6.matcher(titel).find();
        // S60 och V60 före 2019 är en äldre bil med dieselmotor.
        if (!ny && ar < 2019 && modell.endsWith("60") && !modell.startsWith("X")) return null;
        if (!t6 && !T8.matcher(titel).find() && !modell.equals("XC90") && (ny || ar >= 2019)) return null;
        if (ny) return t6 ? 350 : 455;
        return ar <= 2018 ? 407 : t6 ? 340 : 390;
    }

    /** Motorerna som text till kortet. Null när bilen inte är en av Volvos laddhybrider. */
    static String motorer(String titel) {
        if (!ar(titel)) return null;
        Integer hk = hk(titel), ar = CarTitle.year(titel);
        if (hk != null) return (hk == 350 || hk == 340 ? "T6 " : "T8 ") + hk + " hk";
        if (ar != null && ar < 2019) return null;
        return ar == null || ar >= 2022 ? "T6 350 hk · T8 455 hk" : "T6 340 hk · T8 390 hk";
    }

    /** Raden med batteriet och räckvidden bilen hade när den byggdes. Andra rader lämnas orörda. */
    static EvSpec forArsmodell(String titel, EvSpec rad) {
        Integer ar = ar(titel) ? CarTitle.year(titel) : null;
        if (rad == null || ar == null || ar >= 2022 || !"PHEV".equals(rad.getCarType())) return rad;
        String modell = modell(titel);
        double kwh = ar >= 2020 ? 11.6 : modell.equals("XC90") && ar <= 2017 ? 9.2 : 10.4;
        int km = switch (modell) {
            case "V60" -> 50;
            case "S60" -> 49;
            case "XC60" -> ar >= 2020 ? 44 : 42;
            case "XC90" -> 37;
            default -> ar >= 2020 ? 47 : 44;
        };
        return new EvSpec(rad.getCarName(), 3.7, rad.getMaxDcKw(), kwh, km, rad.getPriceKr(), "PHEV");
    }
}
