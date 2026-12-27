package com.caradvice.service;

import java.util.Map;

/**
 * Användbar batterikapacitet för de rader i {@code ev_spec} som bär hela batteriet.
 *
 * <p>Räckvidden mäts på den del av batteriet bilen får använda, så förbrukningen måste räknas på
 * samma del. Nattsynken hämtar redan den användbara kapaciteten. De här raderna äger DataLoader,
 * och de visar tillverkarens siffra (72,6 kWh) på bilkorten. Den ska stå kvar där.
 *
 * <p>Källa för elbilarna: ev-database.org. För laddhybriderna: DEKRA:s testlista, Volkswagens och
 * Audis pressmaterial, Mercedes tekniska tabell och biltester. Avläst 2026-12-27.
 *
 * @author Robert Andersson Kopler
 */
public final class AnvandbartBatteri {

    private record Par(double hela, double anvandbart) {}

    /** Paketen med känd siffra ligger på 74–83 procent (BMW högre). */
    private static final double LADDHYBRID_ANDEL = 0.8;

    private static Par uppskattad(double hela) {
        return new Par(hela, hela * LADDHYBRID_ANDEL);
    }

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
            Map.entry("Volvo EX30 Cross Country", new Par(69.0, 65.0)),
            // Laddhybrider. Audi Q5 PHEV saknas med flit: radens 14,4 kWh är redan användbart (17,9 helt).
            Map.entry("Audi A3 PHEV", new Par(13.0, 10.4)),
            Map.entry("Cupra Formentor e-Hybrid", new Par(13.0, 10.4)),
            Map.entry("Seat Leon PHEV", new Par(13.0, 10.4)),
            Map.entry("Skoda Octavia iV", new Par(13.0, 10.4)),
            Map.entry("Volkswagen Golf GTE", new Par(13.0, 10.4)),
            Map.entry("Volkswagen Passat GTE", new Par(13.0, 10.4)),
            Map.entry("Volkswagen Tiguan PHEV", new Par(13.0, 10.4)),
            Map.entry("Audi A3 e-hybrid", new Par(25.7, 19.7)),
            Map.entry("Cupra Leon e-Hybrid", new Par(25.7, 19.7)),
            Map.entry("Cupra Terramar e-Hybrid", new Par(25.7, 19.7)),
            Map.entry("Skoda Kodiaq iV", new Par(25.7, 19.7)),
            Map.entry("Skoda Superb iV", new Par(25.7, 19.7)),
            Map.entry("Volkswagen Passat eHybrid", new Par(25.7, 19.7)),
            Map.entry("Volkswagen Tiguan eHybrid", new Par(25.7, 19.7)),
            Map.entry("Audi A5 e-hybrid", new Par(25.9, 20.7)),
            Map.entry("BMW 330e", new Par(12.0, 11.2)),
            Map.entry("BMW 530e", new Par(12.0, 11.2)),
            Map.entry("BMW X5 45e", new Par(24.5, 21.6)),
            Map.entry("Mercedes C 300e", new Par(25.4, 19.5)),
            Map.entry("Mercedes GLC 300e", new Par(31.2, 24.8)),
            Map.entry("Mercedes E 300e", new Par(13.5, 9.3)),
            Map.entry("Volvo S60 PHEV", new Par(18.8, 14.7)),
            Map.entry("Volvo S60 T8", new Par(18.8, 14.7)),
            Map.entry("Volvo V60 PHEV", new Par(18.8, 14.7)),
            Map.entry("Volvo V60 T6", new Par(18.8, 14.7)),
            Map.entry("Volvo V90 PHEV", new Par(18.8, 14.7)),
            Map.entry("Volvo V90 T8", new Par(18.8, 14.7)),
            Map.entry("Volvo XC60 PHEV", new Par(18.8, 14.7)),
            Map.entry("Volvo XC60 T8", new Par(18.8, 14.7)),
            Map.entry("Volvo XC90 PHEV", new Par(18.8, 14.7)),
            Map.entry("Volvo XC90 T8", new Par(18.8, 14.7)),
            Map.entry("Ford Kuga PHEV", new Par(14.4, 10.7)),
            Map.entry("Toyota RAV4 PHEV", new Par(18.1, 15.0)),
            Map.entry("Toyota RAV4 Plug-in", new Par(18.1, 15.0)),
            Map.entry("Peugeot 308 PHEV", new Par(12.4, 10.0)),
            Map.entry("Renault Captur PHEV", new Par(9.8, 7.5)),
            // Laddhybrider där ingen källa anger den användbara delen
            Map.entry("Hyundai Ioniq PHEV", uppskattad(8.9)),
            Map.entry("Hyundai Kona PHEV", uppskattad(8.9)),
            Map.entry("Kia Ceed PHEV", uppskattad(8.9)),
            Map.entry("Kia Ceed SW PHEV", uppskattad(8.9)),
            Map.entry("Kia Ceed Sportswagon PHEV", uppskattad(8.9)),
            Map.entry("Kia Niro PHEV", uppskattad(8.9)),
            Map.entry("Hyundai Tucson PHEV", uppskattad(13.8)),
            Map.entry("Kia Sportage PHEV", uppskattad(13.8)),
            Map.entry("Toyota Prius PHEV", uppskattad(8.8)),
            Map.entry("Toyota Prius Plug-in", uppskattad(8.8)),
            Map.entry("Mitsubishi Outlander PHEV", uppskattad(20.0)),
            Map.entry("Ford Explorer PHEV", uppskattad(13.6)));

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
