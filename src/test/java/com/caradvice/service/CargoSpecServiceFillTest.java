package com.caradvice.service;

import com.caradvice.model.CargoSpec;
import com.caradvice.repository.CargoSpecRepository;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Ifyllningen av bagagevolym från nattens EV-synk. Luckan är bilar som SAKNAR rad, inte rader
 * som saknar siffra: cargo_spec hade 243 rader den 2026-08-10 och samtliga bar volym, medan
 * ev_spec hade 518 elbilsvarianter. Bagagefiltrets vakt kan därför bara fälla på positivt bevis.
 * ev-database bär siffran på sidor som ändå besöks varje natt.
 *
 * <p>Siffran 679 som stod här tidigare kom från {@code /api/cars}, som är UNIONEN av cargo_spec
 * och ev_spec — misstaget dolde att {@code utanVolym} redan var 0.
 *
 * @author Robert Andersson Kopler
 */
class CargoSpecServiceFillTest {

    private final CargoSpecRepository repo = mock(CargoSpecRepository.class);
    private final CargoSpecService service = new CargoSpecService(repo, null);   // null = ingen arsmodellstabell i enhetsprovet

    @Test
    void tomRadFyllsMedSkrapadVolym() {
        CargoSpec tom = new CargoSpec("Kia EV6", null, null);
        when(repo.findAll()).thenReturn(List.of(tom));

        assertThat(service.fillFromScrape("Kia EV6 Long Range 2WD", 490, 1300)).isTrue();
        assertThat(tom.getCargoLiters()).isEqualTo(490);
        assertThat(tom.getCargoMaxLiters()).isEqualTo(1300);
        verify(repo).save(tom);
    }

    @Test
    void kurateradVolymSkrivsAldrigOver() {
        // DataLoaders seedade volymer är handkontrollerade och vinner alltid över en skrapad
        CargoSpec seedad = new CargoSpec("Volvo EX30", 318, 904);
        when(repo.findAll()).thenReturn(List.of(seedad));

        assertThat(service.fillFromScrape("Volvo EX30 Single Motor", 400, 1000)).isFalse();
        assertThat(seedad.getCargoLiters()).isEqualTo(318);
        verify(repo, never()).save(any());
    }

    @Test
    void mestSpecifikaNamnetVinner() {
        // En GT-sida ska fylla GT-raden, inte basmodellens
        CargoSpec bas = new CargoSpec("Kia EV6", null, null);
        CargoSpec gt = new CargoSpec("Kia EV6 GT", null, null);
        when(repo.findAll()).thenReturn(List.of(bas, gt));

        assertThat(service.fillFromScrape("Kia EV6 GT", 480, 1260)).isTrue();
        assertThat(gt.getCargoLiters()).isEqualTo(480);
        assertThat(bas.getCargoLiters()).isNull();
    }

    @Test
    void bilUtanRadFarEnNy() {
        // Luckan är bilar som SAKNAR rad, inte rader som saknar siffra: cargo_spec har 243 rader
        // och alla bär volym, medan ev_spec har 518 elbilsvarianter. Första versionen vägrade
        // skapa rader och kunde därför aldrig fylla någonting — det syntes först när
        // /api/admin/cargo-coverage svarade utanVolym: 0 efter en 12-minuterskörning.
        when(repo.findAll()).thenReturn(List.of(new CargoSpec("Volvo EX30", 318, 904)));

        assertThat(service.fillFromScrape("Tesla Model Y Long Range", 854, 2158)).isTrue();
        ArgumentCaptor<CargoSpec> sparad = ArgumentCaptor.forClass(CargoSpec.class);
        verify(repo).save(sparad.capture());
        assertThat(sparad.getValue().getCarName()).isEqualTo("Tesla Model Y Long Range");
        assertThat(sparad.getValue().getCargoLiters()).isEqualTo(854);
        assertThat(sparad.getValue().getCargoMaxLiters()).isEqualTo(2158);
    }

    @Test
    void taktBilFarIngenDubblettUnderVariantnamn() {
        // Matchningen söker bland ALLA rader, inte bara de tomma — annars hade varje variantsida
        // skapat en ny rad för en bil som redan har volym
        when(repo.findAll()).thenReturn(List.of(new CargoSpec("Kia EV6", 490, 1300)));

        assertThat(service.fillFromScrape("Kia EV6 Long Range 2WD", 480, 1280)).isFalse();
        verify(repo, never()).save(any());
    }

    @Test
    void enordsradMatcharAldrig() {
        // "Volvo" ensamt ligger inne som namn och hade annars fått första bästa Volvos volym.
        // Ingen match betyder numera att raden skapas — men under den skrapade bilens namn.
        when(repo.findAll()).thenReturn(List.of(new CargoSpec("Volvo", null, null)));

        assertThat(service.fillFromScrape("Volvo EX90 Twin Motor", 655, 1915)).isTrue();
        ArgumentCaptor<CargoSpec> sparad = ArgumentCaptor.forClass(CargoSpec.class);
        verify(repo).save(sparad.capture());
        assertThat(sparad.getValue().getCarName()).isEqualTo("Volvo EX90 Twin Motor");
    }

    @Test
    void motornamnFarModellradensVolymBaraNarGenerationenArSaker() {
        when(repo.findAll()).thenReturn(List.of(
                new CargoSpec("Mercedes GLC220", null, null), new CargoSpec("Mercedes GLC", 620, 1640),
                new CargoSpec("Mercedes 200", null, null), new CargoSpec("Mercedes C-klass", 455, 1510),
                new CargoSpec("BMW 3-serien", 480, 1510), new CargoSpec("BMW 330e", 375, 0)));

        assertThat(service.formatForTitle("Mercedes GLC220 (2023)").cargoLiters()).isEqualTo(620);
        assertThat(service.formatForTitle("Mercedes C 200 (2018)").cargoLiters()).isEqualTo(455);
        assertThat(service.formatForTitle("BMW 320d Touring (2020)").cargoLiters()).isEqualTo(480);
        assertThat(service.formatForTitle("BMW 330e (2020)").cargoLiters()).isEqualTo(375);

        assertThat(service.formatForTitle("Mercedes GLC220 (2018)").cargoLiters()).isEqualTo(550);   // förra generationen
        assertThat(service.formatForTitle("Mercedes-Benz GLC 220d (2020)").cargoLiters()).isEqualTo(550);
        assertThat(service.formatForTitle("Mercedes GLC220")).isNull();             // okänd generation
        assertThat(service.formatForTitle("BMW 320d (2008)").cargoLiters()).isEqualTo(450);
        assertThat(service.formatForTitle("BMW 320d (1998)")).isNull();
        assertThat(service.formatForTitle("Mercedes C300e (2020)")).isNull();       // laddhybrid
        assertThat(service.formatForTitle("Mercedes C 300 de (2020)")).isNull();
        assertThat(service.formatForTitle("Mercedes C200 Coupé (2018)")).isNull();
    }

    @Test
    void aldreGenerationerFarSinEgenVolymOchAdminvynVisarSammaTalSomKortet() {
        when(repo.findAll()).thenReturn(List.of(new CargoSpec("BMW 118", null, null), new CargoSpec("Mercedes EQE SUV", 520, 1675)));

        assertThat(service.formatForTitle("BMW 118i (2009)").cargoLiters()).isEqualTo(330);
        assertThat(service.formatForTitle("BMW 118d (2015)").cargoLiters()).isEqualTo(360);
        assertThat(service.formatForTitle("BMW 730d xDrive (2018)").cargoLiters()).isEqualTo(515);
        assertThat(service.formatForTitle("Mercedes A 180 (2015)").cargoLiters()).isEqualTo(341);
        assertThat(service.formatForTitle("Mercedes CLA 200 (2016)").cargoLiters()).isEqualTo(470);
        assertThat(service.formatForTitle("Mercedes EQB300").cargoLiters()).isEqualTo(495);          // bara en generation
        assertThat(service.formatForTitle("Mercedes-Benz EQE 350 SUV (2024)")).isNotEqualTo(new com.caradvice.model.CargoSpecDto(430, 0));

        assertThat(service.formatForTitle("BMW 118i")).isNull();                                     // okänd generation
        assertThat(service.formatForTitle("BMW 1502 (1976)")).isNull();
        assertThat(service.formatForTitle("BMW 225xe (2018)")).isNull();                             // laddhybrid
        assertThat(service.formatForTitle("BMW 220i Cabriolet (2017)")).isNull();

        assertThat(service.traffForTitle("BMW 118d (2015)")).containsEntry("liter", null).containsEntry("kortetsLiter", 360);
    }

    private static CargoSpec spec(String namn, int liter, int max) {
        return new CargoSpec(namn, liter, max);
    }

    @Test
    void vanligaBilarFarVolymEfterGenerationOchKaross() {
        when(repo.findAll()).thenReturn(List.of(spec("Nissan Qashqai", 504, 1585), spec("Volvo V60", 529, 1441), spec("Kia Ceed", 395, 1301),
                spec("Toyota Auris", 926, 0), spec("Volkswagen Passat GTE", 586, 1769), spec("Mini Countryman", 450, 1390), spec("Peugeot 208", 311, 1106)));
        java.util.Map.ofEntries(
                java.util.Map.entry("Nissan Qashqai (2012)", 410), java.util.Map.entry("Nissan Qashqai 1.3 DIG-T (2019)", 430), java.util.Map.entry("Volvo V60 D4 (2014)", 430),
                java.util.Map.entry("Volvo V60 (2021)", 529), java.util.Map.entry("Volvo V60 Cross Country (2016)", 430), java.util.Map.entry("Volkswagen Golf Variant (2016)", 605),
                java.util.Map.entry("Volkswagen Golf TSI (2010)", 350), java.util.Map.entry("Škoda Octavia Combi (2017)", 610), java.util.Map.entry("Toyota Auris Hybrid (2015)", 360),
                java.util.Map.entry("Toyota Auris Touring Sports Hybrid (2016)", 530), java.util.Map.entry("Mazda3 Sedan (2015)", 419), java.util.Map.entry("Kia Cee'd (2014)", 380),
                java.util.Map.entry("Renault Mégane Grandtour (2012)", 524), java.util.Map.entry("Audi A3 Sportback (2016)", 380), java.util.Map.entry("Seat Leon ST (2016)", 587),
                java.util.Map.entry("BMW 3-serie Touring (2008)", 450), java.util.Map.entry("Mercedes-Benz B 180 (2021)", 445), java.util.Map.entry("BMW X1 xDrive20d (2014)", 420),
                java.util.Map.entry("Volkswagen Passat GTE (2012)", 586), java.util.Map.entry("Peugeot 208 (2021)", 311)
        ).forEach((titel, liter) -> assertThat(service.formatForTitle(titel)).as(titel).isNotNull()
                .extracting(com.caradvice.model.CargoSpecDto::cargoLiters).isEqualTo(liter));

        assertThat(service.formatForTitle("Kia Ceed (2009)")).as("inget pålitligt tal, och inte den nya bilens").isNull();
        for (String annan : List.of("Audi Q5 Sportback (2014)", "Toyota Yaris Cross (2022)", "Volkswagen Tiguan Allspace (2014)", "Peugeot e-208 (2018)",
                "Renault Clio E-Tech (2018)", "Mini Cooper Countryman (2012)", "BMW X1 xDrive25e (2021)", "Seat Ibiza Kombi (2005)"))
            assertThat(service.formatForTitle(annan)).as(annan).isNotIn(new com.caradvice.model.CargoSpecDto(540, 1560),
                    new com.caradvice.model.CargoSpecDto(286, 947), new com.caradvice.model.CargoSpecDto(470, 1510), new com.caradvice.model.CargoSpecDto(285, 1076),
                    new com.caradvice.model.CargoSpecDto(300, 1146), new com.caradvice.model.CargoSpecDto(160, 680), new com.caradvice.model.CargoSpecDto(505, 1550),
                    new com.caradvice.model.CargoSpecDto(267, 960));
    }

    /** Varje tal har källa och rimligt värde, och två rader för samma bil och kaross överlappar inte i år. */
    @Test
    void generationsradernaHarKallaOchOverlapparInte() {
        var rader = CargoSpecService.GENERATIONSRADER;
        assertThat(rader).hasSizeGreaterThan(200);
        for (var r : rader) {
            assertThat(r.franAr()).as(r.toString()).isLessThanOrEqualTo(r.tillAr());
            if (r.liter() <= 0) continue;
            assertThat(r.kalla()).as(r.toString()).startsWith("https://").doesNotContain("parkers", "cararac");
            assertThat(r.liter()).as(r.toString()).isBetween(130, 1000);
            assertThat(r.max() == 0 || r.max() > r.liter()).as(r.toString()).isTrue();
            assertThat(rader).as(r.toString()).noneMatch(a -> a != r && a.namn().pattern().equals(r.namn().pattern()) && a.kaross().equals(r.kaross())
                    && a.franAr() <= r.tillAr() && r.franAr() <= a.tillAr());
        }
    }

    @Test
    void clkSlkGklassOch6serieFarVolymEfterGenerationOchKaross() {
        when(repo.findAll()).thenReturn(List.of());
        java.util.Map.ofEntries(
                java.util.Map.entry("Mercedes CLK 200 (2000)", 420), java.util.Map.entry("Mercedes CLK 320 Coupé (2005)", 435),
                java.util.Map.entry("Mercedes CLK200 Cabriolet (2001)", 237), java.util.Map.entry("Mercedes-Benz CLK 280 Cab (2007)", 276),
                java.util.Map.entry("Mercedes SLK 200 (1999)", 348), java.util.Map.entry("Mercedes SLK350 (2006)", 300), java.util.Map.entry("Mercedes SLK 250 (2013)", 335),
                java.util.Map.entry("Mercedes G 350 d (2015)", 480), java.util.Map.entry("Mercedes G500 (2021)", 454),
                java.util.Map.entry("BMW 645Ci (2005)", 450), java.util.Map.entry("BMW 640i Cabriolet (2013)", 300), java.util.Map.entry("BMW 650i Coupé (2012)", 460),
                java.util.Map.entry("BMW 640d Gran Coupé (2014)", 460), java.util.Map.entry("BMW 630d Gran Turismo (2019)", 600), java.util.Map.entry("BMW 630i GT xDrive (2018)", 600)
        ).forEach((titel, liter) -> assertThat(service.formatForTitle(titel)).as(titel).isNotNull()
                .extracting(com.caradvice.model.CargoSpecDto::cargoLiters).isEqualTo(liter));

        for (String utan : List.of("Mercedes CLK200", "Mercedes G 580 with EQ Technology (2025)", "BMW 420i Cabriolet (2016)", "BMW 633 CSi (1980)"))
            assertThat(service.formatForTitle(utan)).as(utan).isNull();
    }

    @Test
    void zafiraFarSinGenerationsVolymOchInteSkapbilens() {
        when(repo.findAll()).thenReturn(List.of(
                new CargoSpec("Opel Zafira", 603, 3968), new CargoSpec("Opel Zafira Life", null, null)));

        assertThat(service.formatForTitle("Opel Zafira (2003)").cargoLiters()).isEqualTo(640);
        assertThat(service.formatForTitle("Opel Zafira (2008)").cargoLiters()).isEqualTo(645);
        assertThat(service.formatForTitle("Opel Zafira (2013)").cargoMaxLiters()).isEqualTo(1820);
        assertThat(service.formatForTitle("Opel Zafira Tourer (2015)").cargoLiters()).isEqualTo(710);
        assertThat(service.formatForTitle("Opel Zafira Life (2021)").cargoLiters()).isEqualTo(603);
        assertThat(service.formatForTitle("Opel Zafira (2022)").cargoLiters()).isEqualTo(603);
    }

    @Test
    void volymNollFyllerInget() {
        // Sidan saknade siffran — då ska varken rad fyllas eller skapas, annars ser en omätt
        // bil ut som en bil utan bagage och fälls av vakten
        // (findAll behövs inte: metoden returnerar innan uppslaget)

        assertThat(service.fillFromScrape("Kia EV6 GT", 0, 0)).isFalse();
        verify(repo, never()).save(any());
    }
}
