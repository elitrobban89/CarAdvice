package com.caradvice.service;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.SimpleDriverDataSource;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * Tester mot riktig H2 in-memory-databas — verifierar att seeden från
 * ice-consumption.csv (Bilresa-datat) laddas och att titelmatchningen
 * hittar rätt variant. Seeden görs en gång för hela klassen (957 rader).
 *
 * @author Robert Andersson Kopler
 */
class IceConsumptionServiceTest {

    private static IceConsumptionService service;

    @BeforeAll
    static void seed() {
        SimpleDriverDataSource ds = new SimpleDriverDataSource(new org.h2.Driver(),
                "jdbc:h2:mem:ice_" + UUID.randomUUID() + ";DB_CLOSE_DELAY=-1", "sa", "");
        service = new IceConsumptionService(new JdbcTemplate(ds));
        service.ensureTableAndSeed();
    }

@Test
    void laddbarBadgeFarAldrigStamplasSomBensinbil() {
        /*
         * Skarpt 2026-09-17: ett laddhybridssok gav "Skoda Kodiaq iV" drivmedlet BENSIN och
         * bensinbilens forbrukning, markt som VERIFIERAT. Tabellen har sju Kodiaq-rader och
         * ingen ar iV, sa drivmedelsfiltret gav tom lista och foll tillbaka pa hela
         * kandidatlistan - alltsa bensinraden. Fel drivmedel raknas vidare till kronor i
         * agandekostnaden, precis som 2026-08-14.
         *
         * Hellre ingen siffra an en verifierad-markt fel siffra: uppslaget ska AVSTA.
         */
        // Karoq har sju rader i tabellen och INGEN laddhybrid - modellen saljs inte som iV.
        // Uppslaget ska avsta helt i stallet for att lamna ifran sig bensinraden.
        assertThat(service.consumptionForTitle("Skoda Karoq iV (2022)", 204, "laddhybrid")).isNull();
        assertThat(service.consumptionForTitle("Skoda Karoq iV (2022)", 204, null)).isNull();
        // Utan badge ar bensinraden fortfarande ratt svar for en vanlig Karoq.
        assertThat(service.consumptionForTitle("Skoda Karoq (2022)", 150, "bensin")).isNotNull();

        // KODIAQ iV FINNS numera i tabellen (tillagd 2026-09-17, efter att drift visade att
        // kortet stod utan verifierad siffra). Da ska uppslaget INTE avsta - det ska svara med
        // laddhybridsraden, aldrig med bensinens.
        IceConsumptionService.Variant kodiaq =
                service.consumptionForTitle("Skoda Kodiaq iV (2022)", 204, "laddhybrid");
        assertThat(kodiaq).isNotNull();
        assertThat(kodiaq.fuel()).isEqualTo("laddhybrid");
        assertThat(kodiaq.literPerMil()).isEqualTo(0.55);
    }

    @Test
    void badgenKravsPaRATT_marke_ochRomerskaFyrorArInteLaddbara() {
        /*
         * "iV" ar tva bokstaver och matchar romerska fyror. "Golf IV" och "Passat IV" ar
         * riktiga modellnamn - utan markesvillkoret hade en fjarde generations Golf blivit
         * laddbar och tappat sin forbrukning.
         */
        assertThat(IceConsumptionService.barElektrifieringsbadge("Skoda Kodiaq iV (2022)")).isTrue();
        assertThat(IceConsumptionService.barElektrifieringsbadge("Škoda Superb iV (2021)")).isTrue();
        assertThat(IceConsumptionService.barElektrifieringsbadge("Volkswagen Golf IV (2003)")).isFalse();
        assertThat(IceConsumptionService.barElektrifieringsbadge("Volkswagen Passat IV (1999)")).isFalse();

        // Markesbadges som INTE sager vilken sort: Recharge sitter pa bade XC60 T8 och EX40.
        assertThat(IceConsumptionService.barElektrifieringsbadge("Volvo XC60 Recharge (2022)")).isTrue();
        assertThat(IceConsumptionService.barElektrifieringsbadge("Jeep Compass 4xe (2021)")).isTrue();
        assertThat(IceConsumptionService.barElektrifieringsbadge("Volvo XC60 (2021)")).isFalse();
        assertThat(IceConsumptionService.barElektrifieringsbadge(null)).isFalse();
    }

    @Test
    void badgeMedLaddhybridsradValjerDENradenOchInteBensinens() {
        /*
         * Motsatsen till provet ovan: har FINNS raden, och da ska den valjas. XC60 ligger i
         * tabellen som B5, B6, D4, D5, T6 PHEV och T8 PHEV - en "Recharge"-titel far aldrig
         * landa pa B5:an bara for att hastkrafterna rakar ligga narmare.
         */
        IceConsumptionService.Variant v =
                service.consumptionForTitle("Volvo XC60 Recharge (2022)", 350, "laddhybrid");
        assertThat(v).isNotNull();
        assertThat(v.fuel()).isEqualTo("laddhybrid");
    }

@Test
    void karosskolumnenLasesForDeModellerDenAngerOchArNullForResten() {
        /*
         * Femte kolumnen (2026-09-13). Tom betyder OKAND och maste ge null - inte en gissning -
         * for det ar tomheten som far bagageuppslaget att behalla det gamla, forsiktiga
         * beteendet. Kolumnen fylldes bara dar auto-datas modellsida visar EN kaross i dagens
         * generation; 445 av 957 rader har ett varde.
         */
        assertThat(service.karossForModell("Volkswagen tiguan")).isEqualTo("suv");
        assertThat(service.karossForModell("Suzuki swift")).isEqualTo("halvkombi");

        // BMW:s rader ar tvetydiga (sedan eller Touring) och SKA vara tomma.
        assertThat(service.karossForModell("BMW 320d")).isNull();
        // Okant modellnamn ar ocksa null, inte ett undantag.
        assertThat(service.karossForModell("Saab 9000")).isNull();
        assertThat(service.karossForModell(null)).isNull();
    }

    @Test
    void seedenLaddarHundratalsVarianter() {
        assertThat(service.findAll().size()).isGreaterThan(900);
    }

    @Test
    void apiListanHarRattFaltOchEnheter() {
        List<Map<String, Object>> list = service.listForApi();
        assertThat(list).isNotEmpty();
        Map<String, Object> row = list.get(0);
        assertThat(row).containsKeys("carName", "fuel", "literPerMil");
        list.forEach(r -> assertThat(((Number) r.get("literPerMil")).doubleValue())
                .isBetween(0.1, 3.0));
    }

    @Test
    void titelMedArtalMatcharModell() {
        IceConsumptionService.Variant v = service.consumptionForTitle("Volkswagen Golf (2019)", null, "bensin");
        assertThat(v).isNotNull();
        assertThat(v.brand()).isEqualTo("Volkswagen");
        assertThat(v.variant()).startsWith("Golf");
        assertThat(v.fuel()).isEqualTo("bensin");
    }

    @Test
    void hastkrafterValjerNarmasteVariant() {
        // Audi A4 finns med 150/204/265 hk bensin — 210 hk ska ge 204-varianten
        IceConsumptionService.Variant v = service.consumptionForTitle("Audi A4 (2020)", 210, "bensin");
        assertThat(v).isNotNull();
        assertThat(v.variant()).contains("204 hk");
    }

    @Test
    void dieselPreferensFiltrerar() {
        IceConsumptionService.Variant v = service.consumptionForTitle("Audi A4 (2020)", null, "diesel");
        assertThat(v).isNotNull();
        assertThat(v.fuel()).isEqualTo("diesel");
    }

    @Test
    void okandBilGerNull() {
        assertThat(service.consumptionForTitle("Koenigsegg Jesko (2023)", null, null)).isNull();
        assertThat(service.consumptionSummaryForTitle("Koenigsegg Jesko (2023)")).isNull();
    }

    @Test
    void jamforelsesammanfattningArILiterPer100km() {
        // Prompten ska tala AI:ns enhet (l/100km) — inte tabellens l/mil
        String s = service.consumptionSummaryForTitle("Audi A4 (2020)");
        assertThat(s).startsWith("förbrukning ca").contains("(bensin)").contains("(diesel)").contains("l/100km");
    }

    @Test
    void hkParsasUrVariantnamn() {
        assertThat(IceConsumptionService.parseHp("Golf 1.5 TSI 150 hk")).isEqualTo(150);
        assertThat(IceConsumptionService.parseHp("Golf 1.5 TSI")).isNull();
    }

    // --- Modellord som upprepar märkesnamnet ("Mazda 3 2.0 ...") ska inte matcha andra modeller ---

    @Test
    void mazdaCx5MatcharInteMazda3sMotor() {
        // Skarpt fall: CX-5 fick Mazda 3:ans Skyactiv-X-motor innan modelWord() hoppade över
        // den upprepade märkesprefixen i variant-strängen ("Mazda 3 2.0 Skyactiv-X 186 hk")
        IceConsumptionService.Variant v = service.consumptionForTitle("Mazda CX-5 (2023)", null, "bensin");
        assertThat(v).isNotNull();
        assertThat(v.variant()).startsWith("CX-5");
        assertThat(v.variant()).doesNotContain("Skyactiv-X");
    }

    @Test
    void mazda3MatcharFortfarandeSigSjalv() {
        IceConsumptionService.Variant v = service.consumptionForTitle("Mazda 3 (2022)", null, "bensin");
        assertThat(v).isNotNull();
        assertThat(v.variant()).startsWith("Mazda 3");
    }

    @Test
    void dsFyraMatcharInteDsTre() {
        // Alla DS-rader har märket upprepat i variant-strängen ("DS 3 1.2 PureTech ...")
        IceConsumptionService.Variant v = service.consumptionForTitle("DS 4 (2021)", null, "bensin");
        assertThat(v).isNotNull();
        assertThat(v.variant()).startsWith("DS 4");
    }

    @Test
    void mazdaCx30MatcharInteMazda3sMotor() {
        // "3" (modellordet for Mazda 3-raderna) ar en substrang av "cx-30" — utan ordgrans-
        // matchning skulle en CX-30-titel kunna fa Mazda 3:ans motorvarianter
        IceConsumptionService.Variant v = service.consumptionForTitle("Mazda CX-30 (2022)", null, "bensin");
        assertThat(v).isNotNull();
        assertThat(v.variant()).startsWith("CX-30");
    }

    @Test
    void mazdaCx60MatcharInteMazda6sMotor() {
        // Samma fallgrop: "6" ar en substrang av "cx-60"
        IceConsumptionService.Variant v = service.consumptionForTitle("Mazda CX-60 (2023)", null, "diesel");
        assertThat(v).isNotNull();
        assertThat(v.variant()).startsWith("CX-60");
    }

    @Test
    void modellnamnListanHopparOverMarkesupprepning() {
        // allModelNames() normaliserar (gemener) modellordet, precis som innan denna fix
        assertThat(service.allModelNames()).contains("Mazda 3", "Mazda cx-5", "DS 4");
        assertThat(service.allModelNames()).doesNotContain("Mazda mazda", "DS ds");
    }

    // --- titelns drivlineord slår sökningens drivmedelsval ---

    @Test
    void hybridITitelnSlarSokningensBensinval() {
        /*
         * Skarpt fall 2026-08-14: bensinsök på SUV gav kortet "Kia Sportage Hybrid (2020)" med
         * 9,2 l/100 km och verifierat drivmedel "bensin". fuelPref="bensin" filtrerade bort
         * modellens hybridrader, och hästkraftsvalet tog den bensinrad som råkade ha samma
         * effekt: 1.6 T-GDI 230 hk 4x4 (0,92) i stället för 1.6 T-GDI HEV 230 hk (0,68).
         * Titeln säger vilken bil kortet visar — sökningen säger bara vad användaren letar efter.
         */
        IceConsumptionService.Variant v =
                service.consumptionForTitle("Kia Sportage Hybrid (2020)", 230, "bensin");
        assertThat(v).isNotNull();
        assertThat(v.fuel()).isEqualTo("hybrid");
        assertThat(v.variant()).contains("HEV");
        assertThat(v.literPerMil()).isEqualTo(0.68);
    }

    @Test
    void hybridITitelnGallerAvenNarVariantenStavarUtOrdet() {
        // Hyundai skriver "Hybrid" där Kia skriver "HEV" — regeln får inte hänga på stavningen
        IceConsumptionService.Variant v =
                service.consumptionForTitle("Hyundai Tucson Hybrid (2020)", 265, "bensin");
        assertThat(v).isNotNull();
        assertThat(v.fuel()).isEqualTo("hybrid");
        assertThat(v.variant()).doesNotContain("2.0 T-GDI 265");
    }

    @Test
    void laddhybridITitelnProvasForeHybrid() {
        // "Plug-in Hybrid" bär BÅDA orden — utan ordningen hade den dömts som självladdande
        for (String titel : new String[]{"Kia Sportage PHEV (2023)",
                                         "Kia Sportage Plug-in Hybrid (2023)"}) {
            IceConsumptionService.Variant v = service.consumptionForTitle(titel, 265, "bensin");
            assertThat(v).as(titel).isNotNull();
            assertThat(v.fuel()).as(titel).isEqualTo("laddhybrid");
        }
    }

    @Test
    void utanDrivlineordITitelnStyrFuelPrefSomForut() {
        // Gränsen åt andra hållet: de allra flesta titlar säger inget om drivlinan, och då
        // ska sökningens val fortsätta gälla precis som innan
        IceConsumptionService.Variant v =
                service.consumptionForTitle("Kia Sportage (2023)", null, "diesel");
        assertThat(v).isNotNull();
        assertThat(v.fuel()).isEqualTo("diesel");
    }

    @Test
    void titelnsDrivlinaUtanRaderFallerTillbakaPaFuelPref() {
        // En titel kan inte trolla fram rader vi saknar — Giulia finns bara som bensin/diesel.
        // Fallbacken måste vara fuelPref, inte null: annars tappar kortet sin siffra helt.
        IceConsumptionService.Variant v =
                service.consumptionForTitle("Alfa Romeo Giulia Hybrid (2020)", null, "diesel");
        assertThat(v).isNotNull();
        assertThat(v.fuel()).isEqualTo("diesel");
    }

    // --- engineDescriptor (motorbeteckning utan modellnamn, för engineOptions-kortet) ---

    @Test
    void engineDescriptorStripparModellord() {
        var v = new IceConsumptionService.Variant("Mazda", "CX-5 2.0 Skyactiv-G 165 hk", "bensin", 0.8);
        assertThat(IceConsumptionService.engineDescriptor(v)).isEqualTo("2.0 Skyactiv-G 165 hk");
    }

    @Test
    void engineDescriptorStripparAvenUpprepatMarke() {
        var v = new IceConsumptionService.Variant("Mazda", "Mazda 3 2.0 Skyactiv-X 186 hk", "bensin", 0.68);
        assertThat(IceConsumptionService.engineDescriptor(v)).isEqualTo("2.0 Skyactiv-X 186 hk");
    }

    // --- generationsvakten: listan är EN generation, inte alla ---

    @Test
    void aldreArsmodellFarIngenMotorlistaAlls() {
        /*
         * Uppmätt 2026-08-13: tabellen bär EN generations motorer per modell. Samtliga tretton
         * Golf-rader är Golf VIII (2020-2024) — 1.0 eTSI Mild Hybrid, eHybrid PHEV, GTI
         * Clubsport — och Golf VII har noll rader hos oss. Ett kort för "Golf (2018)" fick
         * alltså 2020 års motorutbud. Det gällde 202 av 310 namnplåtar.
         *
         * Rätt svar är att AVSTÅ, inte att gissa: de äldre raderna finns inte, och att hämta
         * dem okurerat från auto-data hade gett 46 Golf VII-varianter varav flera (1.5 TGI,
         * 1.4 TGI — fordonsgas) aldrig sålts i Sverige. Anroparen faller tillbaka på AI:ns
         * egen motortext, precis som för en modell vi saknar helt.
         */
        // Nyckeln är samma form som allModelNames() bygger, alltså märket som det står plus
        // modellordet NORMALISERAT till gemener: "Volkswagen golf". Formen är inte snygg men
        // den måste vara identisk i uppslaget och i ifyllningen, annars matchar de aldrig.
        IceGenerationService gen = mock(IceGenerationService.class);
        when(gen.franArFor("Volkswagen golf")).thenReturn(2020);
        service.setIceGenerations(gen);
        try {
            // Årsmodellen skickas SEPARAT — enargsvarianten betyder "inget år att gå på" och
            // visar listan som förut. GroqService plockar året ur titeln med CarTitle.year.
            assertThat(service.engineOptionsForTitle("Volkswagen Golf (2018)", 2018)).isNull();
            assertThat(service.engineOptionsForTitle("Volkswagen Golf (2022)", 2022)).isNotNull();
            assertThat(service.engineOptionsForTitle("Volkswagen Golf (2018)")).isNotNull();
        } finally {
            service.setIceGenerations(null);
        }
    }

    @Test
    void volvosNyareMotorerVisasInteForAldreArsmodeller() {
        assertThat(service.engineOptionsForTitle("Volvo V60 (2018)", 2018)).contains("D4 190 hk", "T5 250 hk", "T6 AWD 310 hk").doesNotContain("B4", "455");
        assertThat(service.consumptionForTitle("Volvo V60 (2018)", null, "diesel", 2018).literPerMil()).isBetween(0.55, 0.62);
        assertThat(service.engineOptionsForTitle("Volvo V60 (2021)", 2021)).doesNotContain("T5", "D3");
        assertThat(service.engineOptionsForTitle("Volvo V90 (2017)", 2017)).contains("D5 AWD 235 hk").doesNotContain("310");
        assertThat(service.engineOptionsForTitle("Volvo V60 (2021)", 2021)).contains("B4").doesNotContain("455");
        assertThat(service.engineOptionsForTitle("Volvo V60 (2022)", 2022)).contains("B4", "455");
        assertThat(service.engineOptionsForTitle("Volvo XC60 (2019)", 2019)).contains("D4").doesNotContain("B5");
        assertThat(service.engineOptionsForTitle("Volvo XC60 (2020)", 2020)).contains("B5").doesNotContain("B4");
    }

    @Test
    void toyotaCHrFarMotornSomSaldesDaBilenByggdes() {
        assertThat(service.engineOptionsForTitle("Toyota C-HR (2018)", 2018)).isEqualTo("1.8 Hybrid 122 hk");
        assertThat(service.engineOptionsForTitle("Toyota C-HR (2021)", 2021)).contains("122", "184").doesNotContain("197");
        assertThat(service.engineOptionsForTitle("Toyota C-HR (2024)", 2024)).isEqualTo("1.8 Hybrid 140 hk · 2.0 Hybrid 197 hk");
    }

    @Test
    void aldreNiroOchIoniqHybridFarSinaEgnaRader() {
        IceGenerationService gen = mock(IceGenerationService.class);
        when(gen.franArFor("Kia niro")).thenReturn(2022);
        service.setIceGenerations(gen);
        try {
            assertThat(service.engineOptionsForTitle("Kia Niro Hybrid (2020)", 2020)).isEqualTo("1.6 GDI HEV DCT 141 hk");
            assertThat(service.engineOptionsForTitle("Kia Niro Hybrid (2023)", 2023)).isEqualTo("1.6 GDI HEV 141 hk");
        } finally { service.setIceGenerations(null); }
        assertThat(service.consumptionForTitle("Hyundai Ioniq Hybrid (2021)", null, "hybrid", 2021).literPerMil()).isEqualTo(0.46);
        for (String t : List.of("Hyundai Ioniq 5 (2022)", "Hyundai Ioniq Electric (2020)", "Hyundai Ioniq Plug-in Hybrid (2020)", "Hyundai Ioniq PHEV (2020)"))
            assertThat(service.consumptionForTitle(t, null, null)).as(t).isNull();
        assertThat(service.allModelNames()).doesNotContain("Hyundai ioniq");
        assertThat(service.engineOptionsForTitle("Volvo XC90 (2017)", 2017)).contains("D4 AWD 190 hk");
    }

    @Test
    void uppstartenRattarAndradeVardenUtanAttTaBort() {
        JdbcTemplate jdbc = new JdbcTemplate(new SimpleDriverDataSource(new org.h2.Driver(),
                "jdbc:h2:mem:ratta_" + UUID.randomUUID() + ";DB_CLOSE_DELAY=-1", "sa", ""));
        IceConsumptionService s = new IceConsumptionService(jdbc);
        s.ensureTableAndSeed();
        jdbc.update("UPDATE ice_consumption SET liter_per_mil = 0.68 WHERE variant = 'C-HR 2.0 Hybrid 197 hk'");
        jdbc.update("INSERT INTO ice_consumption(brand, variant, fuel, liter_per_mil) VALUES ('Egen', 'Rad 1.0 100 hk', 'bensin', 0.5)");
        s.ensureTableAndSeed();
        assertThat(jdbc.queryForObject("SELECT liter_per_mil FROM ice_consumption WHERE variant = 'C-HR 2.0 Hybrid 197 hk'", Double.class)).isEqualTo(0.49);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM ice_consumption WHERE brand = 'Egen'", Integer.class)).isEqualTo(1);
    }

    @Test
    void saknarDrivmedelNarTabellenBaraHarAndraMotorer() {
        for (String t : java.util.List.of("Skoda Karoq (2021)", "Volkswagen T-Roc (2021)", "Volvo V60 (2021)"))
            assertThat(service.saknarDrivmedel(t, "hybrid", 2021)).as(t).isTrue();
        for (String t : java.util.List.of("Toyota Corolla (2021)", "Hyundai Tucson (2022)", "Nissan Qashqai (2023)", "Kia Niro Hybrid (2020)", "Okänd Bil (2021)"))
            assertThat(service.saknarDrivmedel(t, "hybrid", 2021)).as(t).isFalse();
        assertThat(service.saknarDrivmedel("Kia Ceed SW (2021)", "diesel", 2021)).isTrue();
        assertThat(service.saknarDrivmedel("Skoda Octavia (2021)", "diesel", 2021)).isFalse();
        assertThat(service.consumptionForTitle("Kia Ceed (2021)", null, "diesel", 2021)).isNull();
        assertThat(service.consumptionForTitle("Kia Ceed (2021)", null, "spelar ingen roll", 2021)).isNotNull();
    }

    @Test
    void aldreArsmodellFarIngenForbrukningssiffraHeller() {
        /*
         * Skarpt fall 2026-08-14: vakten satt bara på motorlistan, så en Kia Sportage (2020)
         * fick INGEN lista (rätt) men behöll gen 5:ans förbrukning, drivmedel och hk från
         * samma generationsblinda rad — märkt som verifierad och omräknad till kronor i
         * ägandekostnaden. Siffran måste falla med listan.
         */
        IceGenerationService gen = mock(IceGenerationService.class);
        when(gen.franArFor("Kia sportage")).thenReturn(2022);
        service.setIceGenerations(gen);
        try {
            assertThat(service.consumptionForTitle("Kia Sportage (2020)", 230, "bensin", 2020)).isNull();
            assertThat(service.consumptionSummaryForTitle("Kia Sportage (2020)", 2020)).isNull();

            // Gränsen åt andra hållet: generationens egna år får sina siffror som förut
            assertThat(service.consumptionForTitle("Kia Sportage (2023)", 230, "bensin", 2023)).isNotNull();
            assertThat(service.consumptionSummaryForTitle("Kia Sportage (2023)", 2023)).isNotNull();
        } finally {
            service.setIceGenerations(null);
        }
    }

    @Test
    void effekterForModellGerModellensEgnaHastkrafter() {
        // Generationsifyllningen jämför de här siffrorna med auto-datas lista: delar de ingen
        // enda effekt beskriver de olika generationer, och då sparas inget årtal. Mazda CX-5 är
        // det uppmätta fallet — vår CSV bär CX-5 II (150-230 hk), auto-datas nyaste är CX-5 III
        // (2025) med en enda 141 hk-motor.
        var hk = service.effekterForModell("Mazda cx-5");

        assertThat(hk).contains(165, 194, 230, 150, 184).doesNotContain(141);
        // Nyckeln är allModelNames-formen; fel skiftläge eller fel modellord ger tom mängd
        assertThat(service.effekterForModell("Mazda CX-5")).isEqualTo(hk);   // skiftlägesokänslig
        assertThat(service.effekterForModell("Mazda cx-3000")).isEmpty();
        assertThat(service.effekterForModell(null)).isEmpty();
    }

    @Test
    void existensprovningenPaverkasInteAvGenerationen() {
        /*
         * Treargsvarianten används som EXISTENSPRÖVNING av isKnownEv, isNonEv och
         * evSpecHorInteHit: "finns namnet som förbränningsbil?" avgör kortets drivlina. Skulle
         * vakten svara null där blir en 2018 års Golf en ELBIL — den får evSpec-fält, laddråd
         * och elpris i ägandekostnaden. Generationen säger något om siffran, inte om vad bilen är.
         */
        IceGenerationService gen = mock(IceGenerationService.class);
        when(gen.franArFor("Volkswagen golf")).thenReturn(2020);
        service.setIceGenerations(gen);
        try {
            assertThat(service.consumptionForTitle("Volkswagen Golf (2018)", null, "bensin")).isNotNull();
            // ...och samma sak när året uttryckligen inte skickas med
            assertThat(service.consumptionForTitle("Volkswagen Golf (2018)", null, "bensin", null)).isNotNull();
        } finally {
            service.setIceGenerations(null);
        }
    }

    @Test
    void utanArtalEllerUtanKantGenerationsarVisasListanSomForut() {
        // Tabellen fylls över flera nätter och ett kort får inte tappa sina motoralternativ
        // under tiden — okänd generation betyder "ingen åsikt", inte "dölj".
        IceGenerationService gen = mock(IceGenerationService.class);
        when(gen.franArFor(org.mockito.ArgumentMatchers.anyString())).thenReturn(null);
        service.setIceGenerations(gen);
        try {
            assertThat(service.engineOptionsForTitle("Volvo XC60 (2012)", 2012)).isNotNull();
            assertThat(service.engineOptionsForTitle("Volvo XC60", null)).isNotNull();
        } finally {
            service.setIceGenerations(null);
        }
    }

    // --- motoralternativ som lista, som elbilskorten redan visar ---

    @Test
    void helaMotorutbudetVisas_inteBaraEnVariant() {
        // Volvo XC60 finns som B5, B6, D4, D5, T6 PHEV och T8 PHEV i tabellen, men kortet
        // visade bara den hästkraftsnärmaste enda varianten — resten låg osynligt i databasen.
        String motorer = service.engineOptionsForTitle("Volvo XC60 (2021)");

        assertThat(motorer).contains("B5", "B6", "D4", "D5", "T8");
        assertThat(motorer.split(" · ")).hasSizeGreaterThan(3);
    }

    @Test
    void motoralternativenSorterasSvagastForst() {
        String motorer = service.engineOptionsForTitle("Volvo XC60 (2021)");

        var hk = java.util.Arrays.stream(motorer.split(" · "))
                .map(IceConsumptionService::parseHp)
                .filter(java.util.Objects::nonNull).toList();

        assertThat(hk).isSorted();
    }

    @Test
    void modellordsskyddetGallerAvenMotorlistan() {
        // Samma fälla som förbrukningssiffran hade: "3" är delsträng av "cx-30". Motorn att
        // pröva på måste vara en som BARA Mazda 3 har — Skyactiv-X 186 hk duger inte, den
        // sitter i båda bilarna på riktigt. Turbo 2.5 265 hk och 1.8 Skyactiv-D finns bara i 3:an.
        String cx30 = service.engineOptionsForTitle("Mazda CX-30 (2022)");

        assertThat(cx30).doesNotContain("Turbo 2.5 265 hk");
        assertThat(cx30).doesNotContain("1.8 Skyactiv-D 116 hk");
        assertThat(cx30).contains("Skyactiv-X 186 hk");   // CX-30 har den faktiskt själv
    }

    @Test
    void okandModellGerNull() {
        // Null, inte tom sträng: anroparen ska kunna behålla AI:ns egen motortext i stället.
        assertThat(service.engineOptionsForTitle("Koenigsegg Jesko (2023)")).isNull();
        assertThat(service.engineOptionsForTitle(null)).isNull();
    }

    @Test
    void synkenRattarEnAndradRadIStalletForAttDubblera() {
        /*
         * Seedningen kan bara LÄGGA TILL: den hoppar över allt när tabellen är minst lika stor
         * som CSV:n, och nyckeln är (brand, variant) — ett ändrat variantnamn är en ny rad, så
         * en rättelse hade gett två rader för samma bil och en motorlista med båda. Skarpt fall:
         * "BMW;225e Active Tourer PHEV" saknade hästkraftsuppgift.
         */
        SimpleDriverDataSource ds = new SimpleDriverDataSource(new org.h2.Driver(),
                "jdbc:h2:mem:sync_" + UUID.randomUUID() + ";DB_CLOSE_DELAY=-1", "sa", "");
        JdbcTemplate jdbc = new JdbcTemplate(ds);
        IceConsumptionService s = new IceConsumptionService(jdbc);
        s.ensureTableAndSeed();

        // Härma läget före rättelsen: raden utan hk-uppgift ligger kvar i drift
        jdbc.update("DELETE FROM ice_consumption WHERE brand = 'BMW' AND variant = ?",
                "225e Active Tourer PHEV 245 hk");
        jdbc.update("INSERT INTO ice_consumption(brand, variant, fuel, liter_per_mil) VALUES (?,?,?,?)",
                "BMW", "225e Active Tourer PHEV", "laddhybrid", 0.45);

        Map<String, Object> ut = s.synkaFranCsv();

        assertThat(ut).containsEntry("tillagda", 1).containsEntry("borttagna", 1);
        List<String> kvar = jdbc.queryForList(
                "SELECT variant FROM ice_consumption WHERE brand = 'BMW' AND variant LIKE '225e%'",
                String.class);
        assertThat(kvar).containsExactly("225e Active Tourer PHEV 245 hk");
    }

    @Test
    void synkenTarInteBortMerAnEnTiondel() {
        /*
         * readCsv loggar och returnerar en TOM lista när filen inte går att läsa, och en synk
         * som litar på det hade raderat allt. Spärren gäller även en halvläst fil: en rensning
         * av den storleken är ett medvetet ingrepp, inte en sidoeffekt.
         */
        SimpleDriverDataSource ds = new SimpleDriverDataSource(new org.h2.Driver(),
                "jdbc:h2:mem:sparr_" + UUID.randomUUID() + ";DB_CLOSE_DELAY=-1", "sa", "");
        JdbcTemplate jdbc = new JdbcTemplate(ds);
        IceConsumptionService s = new IceConsumptionService(jdbc);
        s.ensureTableAndSeed();
        int fore = jdbc.queryForObject("SELECT COUNT(*) FROM ice_consumption", Integer.class);

        // 200 rader som inte finns i CSV:n — långt över tiondelen
        for (int i = 0; i < 200; i++) {
            jdbc.update("INSERT INTO ice_consumption(brand, variant, fuel, liter_per_mil) VALUES (?,?,?,?)",
                    "Skräp", "rad " + i, "bensin", 0.5);
        }

        Map<String, Object> ut = s.synkaFranCsv();

        assertThat(ut).containsKey("avbrutet");
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM ice_consumption", Integer.class))
                .isEqualTo(fore + 200);
    }

    @Test
    void motorlistanLasesTillDrivlinanNarSokningenGorDet() {
        // Skarpt fall 2026-08-22: ett laddhybridssök gav "Volvo XC60 Recharge" med motorlistan
        // D4 · B4 · D5 · B5 · B6 — kortet påstod att en laddhybrid finns som D5 diesel.
        String ofiltrerad = service.engineOptionsForTitle("Volvo XC60 (2021)", null, null);
        assertThat(ofiltrerad).contains("D");   // hela utbudet, som förut

        String laddhybrid = service.engineOptionsForTitle("Volvo XC60 (2021)", null, "laddhybrid");
        assertThat(laddhybrid).isNotNull();
        // Bara laddbara varianter kvar — T6/T8 PHEV, aldrig D4/D5
        assertThat(laddhybrid).doesNotContain("D4").doesNotContain("D5");
        assertThat(laddhybrid.length()).isLessThan(ofiltrerad.length());
    }

    @Test
    void motorlistanAvstarHelltNarModellenSaknarDrivlinan() {
        // Hellre ingen lista än en om fel bil: en oflitrerad lista ser verifierad ut.
        assertThat(service.engineOptionsForTitle("Volkswagen Golf (2022)", null, "laddhybrid"))
                .satisfiesAnyOf(
                        rad -> assertThat(rad).isNull(),
                        rad -> assertThat(rad).doesNotContain("TDI"));
    }

    @Test
    void titelnsEgetDrivlineordVinnerOverSokningens() {
        // "Volvo XC60 T8" ÄR en laddhybrid vad sökningen än gällde
        String rad = service.engineOptionsForTitle("Volvo XC60 T8 (2022)", null, "bensin");
        assertThat(rad).isNotNull();
        assertThat(rad).doesNotContain("D4").doesNotContain("D5");
    }
}
