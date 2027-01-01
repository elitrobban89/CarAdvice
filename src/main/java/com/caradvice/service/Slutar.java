package com.caradvice.service;

import java.util.List;
import java.util.regex.Pattern;

/**
 * Året då en modell slutade tillverkas. Utan det visades "Volkswagen e-Golf (2023)", fast den sista byggdes 2020,
 * och priset kom från andra Golf-annonser.
 *
 * <p>Bara modeller vars slutår är kontrollerat mot källan på raden. En modell som saknas här går igenom.
 * Toyota Auris, Opel Insignia och Mazda 6 är utelämnade: källorna sa olika (2027-01-02).
 *
 * @author Robert Andersson Kopler
 */
final class Slutar {
    private Slutar() {}

    private record Modell(Pattern namn, int ar) {}
    private static Modell m(String namn, int ar) { return new Modell(Pattern.compile("(?i)^" + namn + "(?![\\w!-])"), ar); }

    private static final List<Modell> MODELLER = List.of(
            m("(Volkswagen|VW) e-Golf", 2020),                             // volkswagen-newsroom.com, 2020-12-23
            m("Hyundai Ioniq (Electric|EV|Hybrid|Plug-in|PHEV)", 2022),    // hyundai.news, juli 2022
            m("BMW i3s?", 2022),                                           // press.bmwgroup.com, juni 2022
            m("Renault Zoe", 2024),                                        // newmobility.news, 2024-03-30
            m("Ford Fiesta", 2023),                                        // autocar.co.uk, 2023-07-07
            m("Ford Focus", 2025),                                         // motor1.com, november 2025
            m("Ford Mondeo", 2022),                                        // motor1.com, april 2022
            m("Volvo V40", 2019),                                          // vibilagare.se, juli 2019
            m("Volvo V70", 2016),                                          // wikipedia.org, 2016-04-25
            m("Volvo V90", 2025),                                          // motor1.com, september 2025
            m("Honda e", 2024),                                            // caradvice.com.au, januari 2024
            m("Jaguar I-Pace", 2024),                                      // insideevs.com, december 2024
            m("(Skoda|Škoda) Citigo(-?e)?", 2020),                         // insideevs.com, september 2020
            m("(Volkswagen|VW) (e-)?up!?", 2023),                          // autocar.co.uk, fjärde kvartalet 2023
            m("Toyota Avensis", 2018));                                    // autocar.co.uk, sommaren 2018

    /** Året den sista byggdes, eller null när modellen säljs än eller inte är kontrollerad. */
    static Integer ar(String titel) {
        if (titel == null) return null;
        String namn = CarTitle.stripYear(titel).trim();
        return MODELLER.stream().filter(x -> x.namn().matcher(namn).find()).map(Modell::ar).findFirst().orElse(null);
    }

    /** Har årsmodellen funnits? Året efter den sista går an: en bil byggd i december kan vara nästa årsmodell. */
    static boolean finns(String titel) {
        Integer arsmodell = CarTitle.year(titel), slut = ar(titel), start = GroqService.launchYearFor(titel);
        if (arsmodell == null) return true;
        return (slut == null || arsmodell <= slut + 1) && (start == null || arsmodell >= start)
                && arsmodell <= java.time.Year.now().getValue() + 1;
    }
}
