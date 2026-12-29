package com.caradvice.service;

import com.caradvice.model.CarRecommendation;
import com.caradvice.model.CargoSpecDto;
import com.caradvice.model.EvSpecDto;
import com.caradvice.model.FuelSpecDto;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.SimpleDriverDataSource;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** @author Robert Andersson Kopler */
class RekommendationsLagerTest {

    private static final long TIMME = 60 * 60 * 1000L;

    private final JdbcTemplate jdbc = new JdbcTemplate(new SimpleDriverDataSource(new org.h2.Driver(),
            "jdbc:h2:mem:lager_" + UUID.randomUUID() + ";DB_CLOSE_DELAY=-1", "sa", ""));
    private final RekommendationsLager lager = new RekommendationsLager(jdbc);

    private static RekommendationsLager.Sparat svar(String titel, long timmarSedan) {
        return new RekommendationsLager.Sparat(List.of(new CarRecommendation(titel, "1 kr", "därför", List.of("å", "ä"), "ö",
                "passar", "expert", "5 stjärnor",
                new EvSpecDto(500, 450, 350, 7, "var 7:e dag", 77.4, 233, 11, 500_000, "bra", "suv", "NMC"),
                new CargoSpecDto(490, 1300), new FuelSpecDto(0.6, "automat", 150, 1.5, "bensin"),
                "300 000 kr", 229, "motorer")), System.currentTimeMillis() - timmarSedan * TIMME, null);
    }

    @Test
    void helaSvaretKommerTillbakaOforandrat() {
        lager.ensureTable();
        var s = svar("Kia EV6", 11);
        lager.spara("sök", s);
        assertThat(lager.hamta("sök")).isEqualTo(s);
        assertThat(lager.hamta("annan")).isNull();
    }

    @Test
    void svarLiggerKvarSomReservISjuDagarOchRensasSedan() {
        lager.ensureTable();
        lager.spara("reserv", svar("Kia EV6", 6 * 24));
        assertThat(lager.hamta("reserv")).isNotNull();
        jdbc.update("DELETE FROM rekommendation_cache");
        lager.spara("gammal", svar("Kia EV6", 8 * 24));
        assertThat(lager.hamta("gammal")).isNull();
        lager.spara("ny", svar("Volvo EX30", 0));
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM rekommendation_cache", Integer.class)).isEqualTo(1);
    }

    @Test
    void sammaSokningSkriverOver() {
        lager.ensureTable();
        lager.spara("sök", svar("Kia EV6", 1));
        lager.spara("sök", svar("Volvo EX30", 0));
        assertThat(lager.hamta("sök").bilar().get(0).title()).isEqualTo("Volvo EX30");
    }

    @Test
    void utanTabellFallerIngenSokning() {
        lager.spara("sök", svar("Kia EV6", 0));
        assertThat(lager.hamta("sök")).isNull();
    }
}
