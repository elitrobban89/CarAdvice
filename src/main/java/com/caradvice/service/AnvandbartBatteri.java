package com.caradvice.service;

import java.util.Map;

/**
 * Användbar batterikapacitet för de rader i {@code ev_spec} som bär hela batteriet.
 *
 * <p>Räckvidden mäts på den del av batteriet bilen får använda, så förbrukningen måste räknas på
 * samma del. Nattsynken hämtar redan den användbara kapaciteten. De här raderna äger DataLoader,
 * och de visar tillverkarens siffra (72,6 kWh) på bilkorten. Den ska stå kvar där.
 *
 * <p>Källa: ev-database.org, avläst 2026-12-27.
 *
 * @author Robert Andersson Kopler
 */
public final class AnvandbartBatteri {

    private record Par(double hela, double anvandbart) {}

    private static final Map<String, Par> RADER = Map.ofEntries(
            Map.entry("MG ZS EV", new Par(72.6, 68.3)),
            Map.entry("MG ZS EV 44.5 kWh", new Par(44.5, 42.5)),
            Map.entry("MG5 Long Range", new Par(61.1, 57.4)),
            Map.entry("MG5 Standard Range", new Par(50.3, 46.0)),
            Map.entry("MG4 Standard Range", new Par(51.0, 50.8)),
            Map.entry("MG4 Long Range", new Par(64.0, 61.7)),
            Map.entry("MG4 Extended Range", new Par(77.0, 74.4)),
            Map.entry("Nissan Leaf 24 kWh", new Par(24.0, 22.0)),
            Map.entry("Nissan Leaf 30 kWh", new Par(30.0, 28.0)),
            Map.entry("Nissan Leaf 40 kWh", new Par(40.0, 39.0)),
            Map.entry("Nissan Leaf e+ 62 kWh", new Par(62.0, 59.0)),
            Map.entry("Volkswagen e-Golf 24.2 kWh", new Par(24.2, 20.5)),
            Map.entry("Volkswagen e-Golf 35.8 kWh", new Par(35.8, 32.0)),
            Map.entry("Tesla Model 3 Standard Range Plus 55 kWh", new Par(55.4, 52.5)),
            Map.entry("Tesla Model 3 Long Range 82 kWh", new Par(82.0, 76.0)),
            Map.entry("Kia EV4", new Par(58.3, 55.0)),
            Map.entry("Kia EV4 Long Range", new Par(81.4, 78.0)),
            Map.entry("Kia EV6 Standard Range 63 kWh", new Par(63.0, 60.0)),
            Map.entry("Kia EV6 Long Range 2WD 84 kWh", new Par(84.0, 80.0)),
            Map.entry("Kia EV6 Long Range AWD 84 kWh", new Par(84.0, 80.0)),
            Map.entry("Kia EV6 Long Range 2WD 77.4 kWh", new Par(77.4, 74.0)),
            Map.entry("Kia EV6 Long Range AWD 77.4 kWh", new Par(77.4, 74.0)),
            Map.entry("Kia EV6 GT 77.4 kWh", new Par(77.4, 74.0)),
            Map.entry("Kia EV9", new Par(99.8, 96.0)),
            Map.entry("Hyundai IONIQ 5", new Par(84.0, 80.0)),
            Map.entry("Hyundai IONIQ 6", new Par(84.0, 80.0)),
            Map.entry("Škoda Enyaq iV 80", new Par(82.0, 77.0)),
            Map.entry("Škoda Enyaq iV 85", new Par(82.0, 77.0)),
            Map.entry("Volvo EX30 Single Motor", new Par(51.0, 49.0)),
            Map.entry("Volvo EX30 Single Motor Extended Range", new Par(69.0, 65.0)),
            Map.entry("Volvo EX30 Twin Motor Performance", new Par(69.0, 65.0)),
            Map.entry("Volvo EX30 Cross Country", new Par(69.0, 65.0)));

    private AnvandbartBatteri() {}

    /**
     * Den användbara kapaciteten, eller {@code batteryKwh} oförändrad. Raden måste fortfarande bära
     * hela batteriet: skriver synken in en annan siffra är den redan rätt.
     */
    public static double av(String bil, double batteryKwh) {
        Par par = bil == null ? null : RADER.get(bil);
        return par != null && Math.abs(par.hela() - batteryKwh) < 0.05 ? par.anvandbart() : batteryKwh;
    }
}
