package com.caradvice.data;

import com.caradvice.repository.CargoSpecRepository;
import com.caradvice.repository.EvSpecRepository;
import com.caradvice.repository.ExpertInsightRepository;
import com.caradvice.repository.SafetyRatingRepository;
import com.caradvice.scraper.EvDatabaseScraperService;
import com.caradvice.scraper.WebInsightScraperService;
import com.caradvice.service.FeedbackService;
import com.caradvice.service.IceConsumptionService;
import com.caradvice.service.NewCarPriceService;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.springframework.jdbc.core.JdbcTemplate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

/** @author Robert Andersson Kopler */
class DataLoaderDedupeTest {

    private final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    private final EvSpecRepository evSpecRepo = mock(EvSpecRepository.class);

    private final CargoSpecRepository cargoRepo = mock(CargoSpecRepository.class);

    private DataLoader loader() {
        return new DataLoader(jdbc,
                mock(ExpertInsightRepository.class), mock(SafetyRatingRepository.class),
                evSpecRepo, cargoRepo,
                mock(NewCarPriceService.class), mock(FeedbackService.class),
                mock(WebInsightScraperService.class), mock(IceConsumptionService.class),
                mock(com.caradvice.service.CarVideoService.class),
                mock(com.caradvice.service.IceGenerationService.class),
                mock(com.caradvice.service.EvPowerService.class));
    }

    @Test
    @SuppressWarnings("unchecked")
    void aliasraderRaderasMenRiktigaVarianterBehalls() {
        // ev-databases P3/P5/P8 är samma EX30-varianter som våra egna rader, med netto- i
        // stället för bruttokapacitet. De var osynliga så länge närliggande batterier slogs
        // ihop; med en rad per variant blev bilen nio rader för fyra bilar.
        com.caradvice.model.EvSpec p3 = new com.caradvice.model.EvSpec("Volvo EX30 P3", 11.0, 153.0, 49.0, 339, 0);
        com.caradvice.model.EvSpec p5lr = new com.caradvice.model.EvSpec("Volvo EX30 P5 Long Range", 11.0, 153.0, 65.0, 476, 0);
        com.caradvice.model.EvSpec riktig = new com.caradvice.model.EvSpec("Volvo EX30 Single Motor", 11.0, 153.0, 51.0, 344, 0);
        org.mockito.Mockito.when(evSpecRepo.findAll()).thenReturn(java.util.List.of(p3, p5lr, riktig));

        loader().dedupeEvSpecs();

        ArgumentCaptor<Iterable<com.caradvice.model.EvSpec>> raderade = ArgumentCaptor.forClass(Iterable.class);
        verify(evSpecRepo).deleteAll(raderade.capture());
        assertThat(raderade.getValue()).containsExactly(p3, p5lr);
    }

    @Test
    void behallerNyasteRadenPerBilnamn() {
        loader().dedupeEvSpecs();

        ArgumentCaptor<String> sql = ArgumentCaptor.forClass(String.class);
        verify(jdbc).update(sql.capture());

        // MAX(id) — inte MIN: den högsta id:n är den kopia nattsynkens nameMap får sist ur
        // findAll() och därmed den enda som faktiskt hållits uppdaterad. MIN hade bevarat
        // en frusen rad och kastat den färska.
        assertThat(sql.getValue()).contains("DELETE FROM ev_spec")
                .contains("MAX(id)").contains("GROUP BY car_name")
                .doesNotContain("MIN(id)");
    }

    @Test
    void stadarForeIndexetSkapas() {
        loader().dedupeEvSpecs();

        // Ordningen är inte kosmetisk: CREATE UNIQUE INDEX misslyckas mot en tabell som
        // fortfarande har dubbletter, och då hade skyddet aldrig kommit på plats.
        InOrder order = inOrder(jdbc);
        order.verify(jdbc).update(org.mockito.ArgumentMatchers.anyString());
        order.verify(jdbc).execute(org.mockito.ArgumentMatchers.anyString());
    }

    @Test
    void uteslutnaMarkenRaderasEfterIndexet() {
        loader().dedupeEvSpecs();

        ArgumentCaptor<String> sql = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<Object> arg = ArgumentCaptor.forClass(Object.class);
        // dubblettstädningen är update(String) utan argument — den här överlagringen
        // (update med parameter) träffas bara av märkesraderingarna, två per märke
        // (ev_spec och cargo_spec)
        verify(jdbc, org.mockito.Mockito.times(2 * EvDatabaseScraperService.EXCLUDED_BRANDS.size()))
                .update(sql.capture(), arg.capture());

        assertThat(arg.getAllValues()).contains("TOGG%", "Changan%", "Elaris%", "MG IM%");
        assertThat(EvDatabaseScraperService.isExcludedBrand("MG IM5 Long Range")).isTrue();
        assertThat(EvDatabaseScraperService.isExcludedBrand("MG MG4 XPOWER")).isFalse();
        assertThat(DataLoader.MG4_GEN1.get("MG4 Long Range")[2]).isEqualTo(142);
        // Jaecoo säljs i Sverige sedan september 2026 — dess rader får inte raderas längre
        assertThat(arg.getAllValues()).doesNotContain("Jaecoo%");
        // Elaris BEO 86 kWh låg i båda tabellerna (2026-10-28) — cargo-raden ska med, men bara
        // via ev_spec-namnet: Jaecoo J7 i cargo_spec säljs i Sverige och får inte följa med
        assertThat(sql.getAllValues()).filteredOn(s -> s.contains("DELETE FROM cargo_spec"))
                .hasSize(EvDatabaseScraperService.EXCLUDED_BRANDS.size())
                .allMatch(s -> s.contains("SELECT car_name FROM ev_spec"));
        // ILIKE finns bara i Postgres — portabiliteten är avsiktlig
        assertThat(sql.getAllValues()).noneMatch(s -> s.contains("ILIKE"));
    }

    @Test
    void ev6PriserTackerAllaSexVarianter() {
        // Raderna lades in med pris 0 i tron att nattsynken skulle fylla dem, men findMatch
        // matchar bara kortare DB-namn än det skrapade — "84 kWh"-suffixet gjorde träff omöjlig
        assertThat(DataLoader.EV6_PRISER).hasSize(6);
        assertThat(DataLoader.EV6_PRISER.keySet())
                .allMatch(n -> n.startsWith("Kia EV6 "));
        assertThat(DataLoader.EV6_PRISER.values()).allMatch(p -> p > 50_000);
        // AWD ska kosta mer än 2WD i samma generation, GT mest av allt
        assertThat(DataLoader.EV6_PRISER.get("Kia EV6 Long Range AWD 84 kWh"))
                .isGreaterThan(DataLoader.EV6_PRISER.get("Kia EV6 Long Range 2WD 84 kWh"));
        assertThat(DataLoader.EV6_PRISER.get("Kia EV6 GT 77.4 kWh"))
                .isGreaterThan(DataLoader.EV6_PRISER.get("Kia EV6 Long Range AWD 77.4 kWh"));
    }

    @Test
    void indexetArUnikOchIdempotent() {
        loader().dedupeEvSpecs();

        ArgumentCaptor<String> ddl = ArgumentCaptor.forClass(String.class);
        verify(jdbc).execute(ddl.capture());

        // IF NOT EXISTS: DataLoader kör vid varje uppstart, inte bara första gången
        assertThat(ddl.getValue()).contains("CREATE UNIQUE INDEX IF NOT EXISTS")
                .contains("ev_spec").contains("car_name");
    }

    @Test
    @SuppressWarnings("unchecked")
    void tomBagageradFyllsBaraForUtpekadeBilar() {
        var maxus = new com.caradvice.model.CargoSpec("Maxus Euniq 6", null, null);
        var tomd = new com.caradvice.model.CargoSpec("MG Marvel R", null, null);
        org.mockito.Mockito.when(cargoRepo.findAll()).thenReturn(java.util.List.of(maxus, tomd));

        loader().seedCargoSpecs();

        ArgumentCaptor<Iterable<com.caradvice.model.CargoSpec>> sparade = ArgumentCaptor.forClass(Iterable.class);
        verify(cargoRepo).saveAll(sparade.capture());
        assertThat(sparade.getValue()).contains(maxus).doesNotContain(tomd);
        assertThat(maxus.getCargoLiters()).isEqualTo(754);
        assertThat(maxus.getCargoMaxLiters()).isEqualTo(1388);
        assertThat(tomd.getCargoLiters()).isNull();
    }

    @Test
    void bagageradernaHarKallaOchStarBaraEnGang() {
        assertThat(DataLoader.BAGAGE_MED_KALLA).allSatisfy(b -> {
            assertThat(b.kalla()).as(b.namn()).startsWith("https://");
            assertThat(b.liter()).as(b.namn()).isBetween(100, 1000);
            assertThat(b.max() == 0 || b.max() > b.liter()).as(b.namn()).isTrue();
        });
        assertThat(DataLoader.BAGAGE_MED_KALLA).extracting(DataLoader.Bagagerad::namn)
                .doesNotHaveDuplicates().doesNotContainAnyElementsOf(DataLoader.FYLL_TOM_BAGAGERAD);
    }

    @Test
    @SuppressWarnings("unchecked")
    void tomBagageradFyllsMenBefintligVolymStarKvar() {
        var tom = new com.caradvice.model.CargoSpec("Saab 9000", null, null);
        var ifylld = new com.caradvice.model.CargoSpec("Audi TT", 305, 712);
        org.mockito.Mockito.when(cargoRepo.findAll()).thenReturn(java.util.List.of(tom, ifylld));

        loader().seedCargoSpecs();

        ArgumentCaptor<Iterable<com.caradvice.model.CargoSpec>> sparade = ArgumentCaptor.forClass(Iterable.class);
        verify(cargoRepo).saveAll(sparade.capture());
        assertThat(sparade.getValue()).contains(tom).doesNotContain(ifylld);
        assertThat(tom.getCargoLiters()).isEqualTo(487);
        assertThat(ifylld.getCargoLiters()).isEqualTo(305);
    }

    @Test
    void bagagefilenArGiltig() throws Exception {
        try (var in = getClass().getClassLoader().getResourceAsStream(DataLoader.BAGAGE_RESURS)) {
            var rot = new tools.jackson.databind.ObjectMapper().readTree(in);
            assertThat(DataLoader.bagageUrFil()).hasSize(rot.path("rader").size()).isNotEmpty();
            for (var r : rot.path("rader")) java.time.LocalDate.parse(r.path("kontrollerad").asString(""));
            for (var r : rot.path("ejHittade")) {
                assertThat(r.path("bil").asString("")).isNotBlank();
                java.time.LocalDate.parse(r.path("datum").asString(""));
            }
        }
        assertThat(DataLoader.bagageUrFil()).extracting(DataLoader.Bagagerad::namn).doesNotHaveDuplicates()
                .doesNotContainAnyElementsOf(DataLoader.BAGAGE_MED_KALLA.stream().map(DataLoader.Bagagerad::namn).toList());
    }

    @Test
    void orimligBagageradAvvisas() {
        assertThat(DataLoader.bagagefel(new DataLoader.Bagagerad("Volvo 945", 992, 0, "https://x.se/a"))).isNull();
        assertThat(DataLoader.bagagefel(new DataLoader.Bagagerad("Volvo 945", 9920, 0, "https://x.se/a"))).isNotNull();
        assertThat(DataLoader.bagagefel(new DataLoader.Bagagerad("Volvo 945", 992, 500, "https://x.se/a"))).isNotNull();
        assertThat(DataLoader.bagagefel(new DataLoader.Bagagerad("Volvo 945", 992, 0, ""))).isNotNull();
        assertThat(DataLoader.bagagefel(new DataLoader.Bagagerad("Volvo 945", 992, 0, "https://www.parkers.co.uk/a"))).isNotNull();
    }

    @Test
    @SuppressWarnings("unchecked")
    void bagagefilenFyllerBaraTommaRaderOchSkaparInga() {
        var tom = new com.caradvice.model.CargoSpec("Volvo 945", null, null);
        var ifylld = new com.caradvice.model.CargoSpec("Volvo 944", 480, 0);
        org.mockito.Mockito.when(cargoRepo.findAll()).thenReturn(java.util.List.of(tom, ifylld));

        loader().seedCargoSpecs();

        ArgumentCaptor<Iterable<com.caradvice.model.CargoSpec>> sparade = ArgumentCaptor.forClass(Iterable.class);
        verify(cargoRepo).saveAll(sparade.capture());
        assertThat(sparade.getValue()).contains(tom).doesNotContain(ifylld)
                .noneMatch(c -> "Suzuki Kizashi".equals(c.getCarName()));
        assertThat(tom.getCargoLiters()).isEqualTo(992);
        assertThat(ifylld.getCargoLiters()).isEqualTo(480);
    }

    @Test
    void rattadVolymBytsBaraNarDetGamlaTaletStarKvar() {
        var fel = new com.caradvice.model.CargoSpec("Nissan Patrol", 308, 0);
        org.mockito.Mockito.when(cargoRepo.findAll()).thenReturn(java.util.List.of(fel));
        loader().seedCargoSpecs();
        assertThat(fel.getCargoLiters()).isEqualTo(668);

        var annan = new com.caradvice.model.CargoSpec("Nissan Patrol", 550, 0);
        org.mockito.Mockito.when(cargoRepo.findAll()).thenReturn(java.util.List.of(annan));
        loader().seedCargoSpecs();
        assertThat(annan.getCargoLiters()).isEqualTo(550);
    }

    @Test
    void uteslutnaBilarRaderasOchStarInteIBagagefilen() {
        var urus = new com.caradvice.model.CargoSpec("Lamborghini Urus", 574, 1596);
        var volvo = new com.caradvice.model.CargoSpec("Volvo 945", 992, 0);
        org.mockito.Mockito.when(cargoRepo.findAll()).thenReturn(java.util.List.of(urus, volvo));

        loader().seedCargoSpecs();

        verify(cargoRepo).deleteAll(java.util.List.of(urus));
        assertThat(DataLoader.bagageUrFil()).extracting(DataLoader.Bagagerad::namn)
                .noneMatch(com.caradvice.scraper.CargoSpecSyncService::arUteslutet);
        assertThat(com.caradvice.scraper.CargoSpecSyncService.arUteslutet("Aston Martin DB9")).isTrue();
        assertThat(com.caradvice.scraper.CargoSpecSyncService.arUteslutet("GMC Hummer EV")).isFalse();
        assertThat(com.caradvice.scraper.CargoSpecSyncService.arUteslutet("Chevrolet Corvette")).isTrue();
        assertThat(com.caradvice.scraper.CargoSpecSyncService.arUteslutet("Lotus emira")).isTrue();
        assertThat(com.caradvice.scraper.CargoSpecSyncService.arUteslutet("Chevrolet Camaro")).isFalse();
    }
}
