package com.caradvice.scraper;

import com.caradvice.data.DataLoader;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * När nattsynken får skriva över ett sparat pris.
 *
 * @author Robert Andersson Kopler
 */
class EvDatabaseScraperServicePrisTest {

    @Test
    void varjeAndratFaltRedovisasForSig() {
        // 11-04 stod "uppdaterade: 95" utan att någon kunde se vad som ändrats.
        EvDatabaseScraperService.AndradeFalt andrade = new EvDatabaseScraperService.AndradeFalt();
        andrade.pris = 90;
        andrade.rackvidd = 4;
        andrade.ac = 1;
        assertThat(andrade.rad()).isEqualTo("varav pris: 90, räckvidd: 4, batteri: 0, dc: 0, ac: 1");
    }

    @Test
    void decimalenIAcEffektenFoljerMed() {
        assertThat(EvDatabaseScraperService.extractAc("Charge Power 7.4 kW AC Charge Time")).isEqualTo(7.4);
        assertThat(EvDatabaseScraperService.extractAc("Charge Power 6.6 kW AC")).isEqualTo(6.6);
        assertThat(EvDatabaseScraperService.extractAc("Charge Power 11 kW AC")).isEqualTo(11);
        assertThat(EvDatabaseScraperService.extractAc("Charge Power 11.0 kW AC")).isEqualTo(11);
        assertThat(EvDatabaseScraperService.extractAc("Charge Power 22 kW AC")).isEqualTo(22);
    }

    @Test
    void nyaMgHar11KwISverige() {
        assertThat(EvDatabaseScraperService.svenskAcKw("MG MGS5 EV 64 kWh", 6.6)).isEqualTo(11);
        assertThat(EvDatabaseScraperService.svenskAcKw("MG4 Premium Long Range", 6)).isEqualTo(11);
        assertThat(EvDatabaseScraperService.svenskAcKw("MG ZS EV 44.5 kWh", 6.6)).isEqualTo(6.6);
        assertThat(EvDatabaseScraperService.svenskAcKw("Dacia Spring Electric 70", 6.6)).isEqualTo(6.6);
    }

    @Test
    void tomtPrisFyllsI() {
        assertThat(EvDatabaseScraperService.prisBorUppdateras(null, 425_000)).isTrue();
        assertThat(EvDatabaseScraperService.prisBorUppdateras(0, 425_000)).isTrue();
    }

    @Test
    void enPrissankningSkrivsOver() {
        // Förut behöll en bil sitt lanseringspris för alltid.
        assertThat(EvDatabaseScraperService.prisBorUppdateras(499_000, 449_000)).isTrue();
        assertThat(EvDatabaseScraperService.prisBorUppdateras(449_000, 499_000)).isTrue();
    }

    @Test
    void avrundningsbrusSkrivsInte() {
        // Euro räknat till kronor och avrundat till tusental — några tusen hit eller dit är brus.
        assertThat(EvDatabaseScraperService.prisBorUppdateras(425_000, 428_000)).isFalse();
        assertThat(EvDatabaseScraperService.prisBorUppdateras(425_000, 425_000)).isFalse();
    }

    @Test
    void ettSaknatSkrapatPrisRaderAldrigEttSparat() {
        assertThat(EvDatabaseScraperService.prisBorUppdateras(425_000, 0)).isFalse();
    }

    @Test
    void svenskaListpriserAgsAvDataLoader() {
        // Natten skrev EUR x 11,5 över dem och bara nästa uppstart rättade tillbaka.
        assertThat(DataLoader.agerPris("Kia EV3 Long Range")).isTrue();
        assertThat(DataLoader.agerPris("Volvo EX60 P6")).isTrue();
        assertThat(DataLoader.agerPris("Volvo EX90 Twin Motor")).isTrue();
        assertThat(DataLoader.agerPris("Kia EV6 GT 77.4 kWh")).isTrue();
        assertThat(DataLoader.agerPris("MG4 Urban Standard Range")).isFalse();
    }

    @Test
    void utgangnaGenerationerRorsInteAvSynken() {
        assertThat(DataLoader.agerBatteri("Hyundai Kona Electric 64 kWh")).isTrue();
        assertThat(DataLoader.agerBatteri("MG4 Standard Range")).isTrue();
        assertThat(DataLoader.agerBatteri("MG5 Standard Range")).isTrue();
        assertThat(DataLoader.agerBatteri("Tesla Model S")).isTrue();
        assertThat(DataLoader.agerBatteri("Volkswagen ID.3")).isTrue();
        // Neo-raderna har ev-database som källa och ska synkas som förut.
        assertThat(DataLoader.agerBatteri("Volkswagen ID.3 Neo 79 kWh")).isFalse();
        assertThat(DataLoader.agerBatteri("Volvo EX60 P6")).isFalse();
    }

    @Test
    void volvosSingleMotorRaderAgsAvDataLoader() {
        // 2026-11-28: båda bar Extended Range-siffror (79 kWh/207 kW) från "… Single Motor ER".
        assertThat(DataLoader.agerBatteri("Volvo EX40 Single Motor")).isTrue();
        assertThat(DataLoader.agerBatteri("Volvo C40 Single Motor")).isTrue();
        // Dagens P-rader och Twin Motor har riktiga sidor och synkas som förut.
        assertThat(DataLoader.agerBatteri("Volvo EX40 P5 Long Range")).isFalse();
        assertThat(DataLoader.agerBatteri("Volvo EX40 Twin Motor")).isFalse();
        assertThat(DataLoader.agerBatteri("Volvo C40 Twin Motor")).isFalse();
    }
}
