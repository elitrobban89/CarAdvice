package com.caradvice.data;

import com.caradvice.model.CargoSpec;
import com.caradvice.model.EvSpec;
import com.caradvice.model.ExpertInsight;
import com.caradvice.model.SafetyRating;
import com.caradvice.repository.CargoSpecRepository;
import com.caradvice.repository.EvSpecRepository;
import com.caradvice.repository.ExpertInsightRepository;
import com.caradvice.repository.SafetyRatingRepository;
import com.caradvice.scraper.EvDatabaseScraperService;
import com.caradvice.scraper.WebInsightScraperService;
import com.caradvice.service.CarVideoService;
import com.caradvice.service.FeedbackService;
import com.caradvice.service.IceConsumptionService;
import com.caradvice.service.NewCarPriceService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.List;

/** @author Robert Andersson Kopler */
@Component
public class DataLoader implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataLoader.class);

    private final JdbcTemplate jdbc;
    private final ExpertInsightRepository expertRepo;
    private final SafetyRatingRepository safetyRepo;
    private final EvSpecRepository evSpecRepo;
    private final CargoSpecRepository cargoRepo;
    private final NewCarPriceService newCarPriceService;
    private final FeedbackService feedbackService;
    private final WebInsightScraperService webInsightScraper;
    private final IceConsumptionService iceConsumptionService;
    private final CarVideoService carVideoService;
    private final com.caradvice.service.IceGenerationService iceGenerationService;
    private final com.caradvice.service.EvPowerService evPowerService;

    /** Fältinjektion, så att DataLoader-proven som bygger klassen med konstruktorn inte påverkas. */
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    com.caradvice.service.VektorService vektorService;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    com.caradvice.service.RekommendationsLager rekommendationsLager;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    com.caradvice.service.ElprisSnittService elprisSnittService;

    public DataLoader(JdbcTemplate jdbc,
                      ExpertInsightRepository expertRepo, SafetyRatingRepository safetyRepo,
                      EvSpecRepository evSpecRepo, CargoSpecRepository cargoRepo,
                      NewCarPriceService newCarPriceService, FeedbackService feedbackService,
                      WebInsightScraperService webInsightScraper, IceConsumptionService iceConsumptionService,
                      CarVideoService carVideoService,
                      com.caradvice.service.IceGenerationService iceGenerationService,
                      com.caradvice.service.EvPowerService evPowerService) {
        this.iceGenerationService = iceGenerationService;
        this.evPowerService = evPowerService;
        this.jdbc = jdbc;
        this.expertRepo = expertRepo;
        this.safetyRepo = safetyRepo;
        this.evSpecRepo = evSpecRepo;
        this.cargoRepo = cargoRepo;
        this.newCarPriceService = newCarPriceService;
        this.feedbackService = feedbackService;
        this.webInsightScraper = webInsightScraper;
        this.iceConsumptionService = iceConsumptionService;
        this.carVideoService = carVideoService;
    }

    @Override
    public void run(String... args) {
        newCarPriceService.ensureTableAndSeed();
        feedbackService.ensureTable();
        webInsightScraper.ensureTable();
        iceConsumptionService.ensureTableAndSeed();
        iceGenerationService.ensureTable();
        evPowerService.ensureTable();
        carVideoService.ensureTable();
        // pgvector och vektor_dokument; gör ingenting utan VOYAGE_API_KEY eller på H2
        if (vektorService != null) vektorService.ensureTable();
        if (rekommendationsLager != null) rekommendationsLager.ensureTable();
        if (elprisSnittService != null) elprisSnittService.ensureTable();
        if (expertRepo.count() == 0)  seedInsights();
        if (safetyRepo.count() == 0)  seedSafetyRatings();
        if (evSpecRepo.count() == 0)  seedEvSpecs();
        dedupeEvSpecs();
        seedEvSpecExtras();
        seedCargoSpecs();
        seedSafetyExtras();
    }

    private void seedInsights() {
        expertRepo.saveAll(List.of(
            new ExpertInsight("Bilexpert", null, null, "elbil", null,
                "Räkna alltid med 20–25% sämre räckvidd vintertid. En elbil med 500 km WLTP-räckvidd ger realistiskt 370–400 km i kyla. Köper du elbil för pendling är detta sällan ett problem, men för längre resor krävs planering.", null),
            new ExpertInsight("Bilexpert", null, null, "elbil", null,
                "Vid begagnat elbilsköp: kontrollera alltid att batterikapaciteten är minst 80% kvar. Be säljaren om en hälsorapport eller kör bilen till en verkstad med OBD-diagnostik.", null),
            new ExpertInsight("Bilexpert", "Tesla", "Model 3", "elbil", null,
                "Model 3 Long Range är fortfarande räckviddsreferensen i mellanklassen. Superchargernätet är oslagbart i Sverige. Minus: polariserande minimalistisk inredning och hög efterfrågan håller begagnatpriserna uppe.", 9),
            new ExpertInsight("Bilexpert", "Volvo", "XC40 Recharge", "elbil", "suv",
                "XC40 Recharge kombinerar Volvos säkerhetsteknik med Google-baserat infotainment som faktiskt fungerar. Laddeffekt på 150 kW DC räcker. Begagnatpriserna har kommit ner till rimliga nivåer 2024–2025.", 8),
            new ExpertInsight("Bilexpert", "Toyota", "RAV4 PHEV", "laddhybrid", "suv",
                "RAV4 PHEV är det pragmatiska laddhybridvalet med 75 km elräckvidd och Toyotas bevisade hybridsystem. Kör du 80% av sträckan inom elräckvidden sparar du rejält – men ladda varje dag.", 9),
            new ExpertInsight("Bilexpert", null, null, null, "suv",
                "Många SUV-köpare väljer för stor bil. En kompakt SUV som XC40 eller Kia Sportage räcker utmärkt för de flesta barnfamiljer – lägre förbrukning, billigare parkering och enklare att manövrera i stan.", null),
            new ExpertInsight("Bilexpert", null, null, "hybrid", null,
                "Mildhybrid och fullhybrid sparar bränsle i stadstrafik men inte på motorväg. Välj hybriddrift om du kör varierat i stad och land – annars är en renodlad bensinbil ofta mer kostnadseffektiv.", null),
            new ExpertInsight("Bilexpert", null, null, "diesel", null,
                "Diesel lönar sig fortfarande vid körsträckor över 2 000 mil/år. Partikelfilter (DPF) behöver regenereringskörningar – undvik dieselbilar som körts uteslutande i stadstrafik.", null),
            // Kategorin hette "ekonomibil" tills den slogs ihop med småbil 2026-08-10 — texten
            // gäller oförändrat, den beskriver samma segment.
            new ExpertInsight("Bilexpert", null, null, null, "smaabil",
                "I småbilsklassen är Dacia Sandero prishärskaren och Toyota Yaris tillförlitlighetsreferensen. Undvik begagnade bilar under 60 000 km utan dokumenterad servicehistorik – det är en varningssignal.", null),
            new ExpertInsight("Bilexpert", null, null, null, "familjebil",
                "Volvo V60 och V90 dominerar bland begagnade familjebilar i Sverige. Skoda Octavia Kombi ger mer lastutrymme per krona. Kontrollera alltid servostyrning, koppling och stötdämpare – gärna hos en oberoende verkstad.", null),
            new ExpertInsight("Bilexpert", null, null, null, "laddhybrid",
                "En laddhybrid är bara kostnadseffektiv om du faktiskt laddar den regelbundet. Utan laddning är den tyngre än en bensinbil och drar mer. Kräv alltid att se en laddhistorik vid begagnatköp.", null),
            new ExpertInsight("Bilexpert", null, null, null, "smaabil",
                "Toyota Aygo X och VW Polo sticker ut för tillförlitlighet i småbilsklassen. Undvik bensinsmåbilar med turbomotor under 100 000 kr begagnat – servicekostnaderna kan bli oproportionerligt höga.", null),
            new ExpertInsight("Bilexpert", null, null, "bensin", null,
                "En bensinbil i 100–200 hk-klassen är fortfarande det enklaste alternativet för låg körsträcka. Fokusera på servicehistorik och kambältsbyte – det är de vanligaste fallgroparna vid begagnatköp.", null)
        ));
    }

    // Data sourced from euroncap.com — verify exact figures at euroncap.com
    private void seedSafetyRatings() {
        safetyRepo.saveAll(List.of(
            new SafetyRating("Tesla",      "Model 3",        2019, 5, 96, 86, 82, 98),
            new SafetyRating("Tesla",      "Model Y",        2022, 5, 97, 87, 79, 98),
            new SafetyRating("Volvo",      "XC40",           2018, 5, 97, 89, 76, 75),
            new SafetyRating("Volvo",      "XC60",           2017, 5, 97, 87, 75, 73),
            new SafetyRating("Volvo",      "V60",            2018, 5, 96, 82, 71, 80),
            new SafetyRating("Toyota",     "RAV4",           2019, 5, 97, 86, 80, 74),
            new SafetyRating("Toyota",     "Yaris",          2020, 5, 98, 87, 65, 90),
            new SafetyRating("Toyota",     "Corolla",        2019, 5, 96, 91, 82, 75),
            new SafetyRating("Volkswagen", "Golf",           2020, 5, 95, 89, 71, 87),
            new SafetyRating("Volkswagen", "ID.4",           2021, 5, 91, 89, 76, 93),
            new SafetyRating("Hyundai",    "Ioniq 5",        2021, 5, 97, 91, 80, 92),
            new SafetyRating("Hyundai",    "Tucson",         2021, 5, 97, 91, 74, 79),
            new SafetyRating("Kia",        "EV6",            2022, 5, 93, 91, 71, 90),
            new SafetyRating("Kia",        "Sportage",       2022, 5, 94, 89, 71, 85),
            new SafetyRating("Skoda",      "Octavia",        2021, 5, 98, 89, 74, 74),
            new SafetyRating("Polestar",   "2",              2020, 5, 94, 90, 77, 98),
            new SafetyRating("Nissan",     "Leaf",           2018, 5, 88, 89, 69, 60),
            new SafetyRating("MG",         "ZS",             2022, 4, 79, 84, 74, 68),
            new SafetyRating("Dacia",      "Sandero",        2021, 3, 61, 55, 61, 23),
            new SafetyRating("Ford",       "Mustang Mach-E", 2022, 5, 91, 89, 71, 91)
        ));
    }

    // Elbilsdata migrerad från Elbilsladdning-projektets CarDatabase
    private void seedEvSpecs() {
        evSpecRepo.saveAll(List.of(
            // Škoda
            new EvSpec("Škoda Elroq 85",                    11.0, 175.0,  82.0, 560, 500_000),
            new EvSpec("Škoda Enyaq iV 85",                 11.0, 175.0,  82.0, 550, 490_000),
            new EvSpec("Škoda Enyaq iV 80",                 11.0, 135.0,  82.0, 530, 540_000),
            new EvSpec("Škoda Enyaq iV 60",                 11.0, 135.0,  58.0, 390, 420_000),
            // Volvo
            new EvSpec("Volvo EX30 Single Motor",                   11.0, 153.0,  51.0, 344, 320_000),
            new EvSpec("Volvo EX30 Single Motor Extended Range",    11.0, 153.0,  69.0, 480, 370_000),
            new EvSpec("Volvo EX30 Twin Motor Performance",         11.0, 200.0,  69.0, 460, 430_000),
            new EvSpec("Volvo EX30 Cross Country",                  11.0, 153.0,  69.0, 455, 395_000),
            new EvSpec("Volvo EX40 Single Motor",           11.0, 150.0,  75.0, 530, 465_000),
            new EvSpec("Volvo EX40 Twin Motor",             11.0, 150.0,  75.0, 508, 500_000),
            new EvSpec("Volvo C40 Single Motor",            11.0, 150.0,  75.0, 530, 475_000),
            new EvSpec("Volvo C40 Twin Motor",              11.0, 150.0,  75.0, 502, 515_000),
            // P12 AWD, toppversionen — samma tal som raden bar i drift. Seeden gissade
            // 100/600/250 innan bilen var visad; se rattelsen i seedEvSpecExtras.
            new EvSpec("Volvo EX60",                        22.0, 370.0, 112.0, 810, 809_000),
            new EvSpec("Volvo EX90 Twin Motor",             11.0, 250.0, 111.0, 580, 890_000),
            // Tesla
            new EvSpec("Tesla Model Y",                     11.0, 250.0,  75.0, 533, 499_000),
            new EvSpec("Tesla Model 3",                     11.0, 250.0,  75.0, 566, 499_000),
            new EvSpec("Tesla Model S",                     11.0, 250.0, 100.0, 634, 1_100_000),
            // Volkswagen
            new EvSpec("Volkswagen ID.3",                   11.0, 130.0,  77.0, 550, 390_000),
            new EvSpec("Volkswagen ID.4",                   11.0, 135.0,  77.0, 527, 440_000),
            new EvSpec("Volkswagen ID.5",                   11.0, 135.0,  77.0, 490, 465_000),
            new EvSpec("Volkswagen ID.7",                   11.0, 200.0,  82.0, 640, 600_000),
            new EvSpec("Volkswagen ID.Buzz",                11.0, 200.0,  82.0, 459, 570_000),
            // BMW
            new EvSpec("BMW i4 eDrive40",                   11.0, 210.0,  84.0, 590, 599_900),
            new EvSpec("BMW i5 eDrive40",                   11.0, 205.0,  81.0, 582, 810_000),
            new EvSpec("BMW iX xDrive50",                   11.0, 200.0, 105.0, 630, 920_000),
            new EvSpec("BMW iX3",                           11.0, 150.0,  74.0, 460, 610_000),
            new EvSpec("BMW iX1",                           11.0, 130.0,  64.7, 440, 530_000),
            // Audi
            new EvSpec("Audi Q4 e-tron",                    11.0, 135.0,  77.0, 527, 490_000),
            new EvSpec("Audi Q6 e-tron",                    22.0, 270.0, 100.0, 636, 620_000),
            new EvSpec("Audi Q8 e-tron",                    22.0, 170.0,  95.0, 582, 860_000),
            // Hyundai / Kia
            new EvSpec("Hyundai IONIQ 5",                   11.0, 220.0,  77.4, 507, 603_800),
            new EvSpec("Hyundai IONIQ 6",                   11.0, 233.0,  77.4, 614, 480_000),
            new EvSpec("Kia EV6",                           11.0, 233.0,  77.4, 528, 460_000),
            new EvSpec("Kia EV9",                           11.0, 240.0,  99.8, 563, 760_000),
            new EvSpec("Kia EV3 Long Range",                11.0, 101.0,  81.4, 605, 508_300),
            new EvSpec("Kia EV4",                           11.0, 101.0,  58.3, 410, 390_000),
            new EvSpec("Kia EV4 Long Range",                11.0, 128.0,  81.4, 590, 435_000),
            new EvSpec("Kia Niro EV",                       11.0,  80.0,  64.8, 463, 390_000),
            // Polestar
            new EvSpec("Polestar 2",                        11.0, 205.0,  82.0, 560, 510_000),
            new EvSpec("Polestar 3",                        11.0, 250.0, 111.0, 560, 760_000),
            new EvSpec("Polestar 4",                        11.0, 200.0, 100.0, 620, 640_000),
            // Mercedes
            new EvSpec("Mercedes EQA 250",                  11.0, 100.0,  67.0, 428, 490_000),
            new EvSpec("Mercedes EQB",                      11.0, 100.0,  66.5, 419, 520_000),
            new EvSpec("Mercedes EQC",                      11.0, 110.0,  80.0, 415, 610_000),
            new EvSpec("Mercedes EQE 350",                  11.0, 170.0,  91.0, 660, 760_000),
            new EvSpec("Mercedes EQS 450",                  22.0, 200.0, 107.8, 784, 1_100_000),
            // Ford / BYD / MG / Dacia
            new EvSpec("Ford Mustang Mach-E",               11.0, 150.0,  91.0, 540, 540_000),
            new EvSpec("BYD Atto 3",                        11.0, 100.0,  60.5, 420, 310_000),
            new EvSpec("BYD Dolphin",                        7.0,  88.0,  44.9, 427, 280_000),
            new EvSpec("Dacia Spring",                       7.0,  30.0,  26.8, 225, 195_000),
            new EvSpec("MG ZS EV",                          11.0,  92.0,  72.6, 440, 300_000),
            new EvSpec("MG4",                               11.0, 142.0,  64.0, 450, 335_000),
            new EvSpec("MG4 Standard Range",                11.0,  87.0,  51.0, 350, 295_000),
            new EvSpec("MG4 Long Range",                    11.0, 142.0,  64.0, 450, 335_000),
            new EvSpec("MG4 Extended Range",                11.0, 144.0,  77.0, 520, 375_000),
            new EvSpec("MG5 Long Range",                    11.0,  87.0,  61.1, 400, 355_000),
            new EvSpec("MG Marvel R",                       11.0,  92.0,  70.0, 402, 465_000),
            // Övrigt
            new EvSpec("Toyota bZ4X",                       11.0, 150.0,  71.4, 452, 480_000),
            new EvSpec("Cupra Born",                        11.0, 170.0,  77.0, 550, 380_000),
            new EvSpec("Renault Megane E-Tech",             22.0, 130.0,  60.0, 450, 380_000),
            new EvSpec("Renault Zoe",                       22.0,  50.0,  50.0, 395, 270_000),
            new EvSpec("Nissan Ariya",                      22.0, 130.0,  87.0, 533, 490_000),
            new EvSpec("Nissan Leaf",                        6.6,  50.0,  40.0, 270, 290_000),
            new EvSpec("Fiat 500e",                         11.0,  85.0,  42.0, 320, 290_000),
            new EvSpec("Xpeng G6",                          11.0, 250.0,  87.5, 570, 470_000)
        ));
    }

    // Data sourced from euroncap.com — verify exact figures at euroncap.com
    private void seedSafetyExtras() {
        java.util.Set<String> existing = safetyRepo.findAll().stream()
                .map(r -> r.getCarMake() + "|" + r.getCarModel())
                .collect(java.util.stream.Collectors.toSet());

        java.util.List<SafetyRating> extras = new java.util.ArrayList<>();
        java.util.function.BiConsumer<String, SafetyRating> add = (key, r) -> {
            if (!existing.contains(key)) extras.add(r);
        };

        add.accept("Volvo|EX30",              new SafetyRating("Volvo",      "EX30",              2023, 5, 95, 83, 67, 86));
        add.accept("Volvo|EX40",              new SafetyRating("Volvo",      "EX40",              2023, 5, 97, 88, 76, 75));
        add.accept("Volvo|C40",               new SafetyRating("Volvo",      "C40",               2023, 5, 97, 88, 76, 75));
        add.accept("Volkswagen|ID.3",         new SafetyRating("Volkswagen", "ID.3",              2020, 5, 87, 78, 64, 87));
        add.accept("Volkswagen|ID.5",         new SafetyRating("Volkswagen", "ID.5",              2021, 5, 91, 89, 76, 93));
        add.accept("Volkswagen|ID.7",         new SafetyRating("Volkswagen", "ID.7",              2023, 5, 92, 89, 77, 95));
        add.accept("Škoda|Enyaq iV",          new SafetyRating("Škoda",      "Enyaq iV",          2021, 5, 89, 90, 71, 89));
        add.accept("Skoda|Kamiq",             new SafetyRating("Skoda",      "Kamiq",             2019, 5, 84, 83, 62, 75));
        add.accept("BMW|i4",                  new SafetyRating("BMW",        "i4",                2022, 5, 91, 87, 74, 94));
        add.accept("BMW|iX",                  new SafetyRating("BMW",        "iX",                2021, 5, 90, 87, 80, 97));
        add.accept("BMW|iX3",                 new SafetyRating("BMW",        "iX3",               2021, 5, 87, 83, 71, 90));
        add.accept("Kia|EV3",                 new SafetyRating("Kia",        "EV3",               2024, 5, 88, 83, 78, 84));
        add.accept("Kia|EV9",                 new SafetyRating("Kia",        "EV9",               2023, 5, 90, 84, 81, 85));
        add.accept("Kia|Niro",               new SafetyRating("Kia",        "Niro",              2022, 5, 88, 87, 71, 83));
        add.accept("Tesla|Model S",           new SafetyRating("Tesla",      "Model S",           2021, 5, 96, 91, 74, 99));
        add.accept("Renault|Megane E-Tech",   new SafetyRating("Renault",    "Megane E-Tech",     2022, 5, 95, 83, 70, 88));
        add.accept("Mercedes|EQS",            new SafetyRating("Mercedes",   "EQS",               2022, 5, 91, 91, 71, 91));
        add.accept("Mercedes|EQA",            new SafetyRating("Mercedes",   "EQA",               2021, 5, 87, 83, 67, 84));
        add.accept("Polestar|3",              new SafetyRating("Polestar",   "3",                 2023, 5, 96, 88, 78, 95));
        add.accept("Hyundai|Kona",            new SafetyRating("Hyundai",    "Kona",              2023, 5, 87, 84, 74, 79));
        add.accept("Toyota|C-HR",             new SafetyRating("Toyota",     "C-HR",              2023, 5, 92, 86, 80, 89));
        add.accept("Nissan|Qashqai",          new SafetyRating("Nissan",     "Qashqai",           2021, 5, 91, 88, 75, 92));
        add.accept("Dacia|Sandero",           new SafetyRating("Dacia",      "Sandero",           2021, 3, 61, 55, 61, 23));
        add.accept("Honda|CR-V",              new SafetyRating("Honda",      "CR-V",              2023, 5, 88, 84, 76, 91));
        add.accept("Mazda|CX-5",              new SafetyRating("Mazda",      "CX-5",              2022, 5, 87, 82, 71, 78));
        add.accept("Volkswagen|Tiguan",       new SafetyRating("Volkswagen", "Tiguan",            2021, 5, 93, 89, 72, 87));
        add.accept("Volkswagen|Passat",       new SafetyRating("Volkswagen", "Passat",            2020, 5, 92, 89, 72, 86));
        // Modellnamnet "MG4" resp. "5 E-Tech" (inte bara "4"/"5") — contains-matchningen
        // får inte träffa andra titlar med samma siffra. OBS: Citroën ë-C3 är medvetet
        // INTE med — Euro NCAP har aldrig krocktestat nya generationen (verifierat 2026-07-06)
        add.accept("MG|MG4",                  new SafetyRating("MG",         "MG4",               2022, 5, 83, 80, 75, 78));
        add.accept("Renault|5 E-Tech",        new SafetyRating("Renault",    "5 E-Tech",          2024, 4, 80, 80, 76, 68));

        if (!extras.isEmpty()) safetyRepo.saveAll(extras);
    }

    /**
     * Städar bort dubbletter i ev_spec och gör dem omöjliga framöver.
     *
     * Bakgrund: en skanning 2026-07-28 visade 1 261 rader men bara 505 unika namn — 127 namn
     * (seed-raderna) fanns i ett exemplar, 378 namn (de nattsynken auto-skapat) i exakt tre.
     * Följdfelet var värre än slöseriet: EvDatabaseScraperService bygger sin nameMap som
     * namn → EvSpec, så tre rader med samma namn kollapsar till en och nattsynken uppdaterade
     * bara den ena. De andra två frös fast med gammal data och kunde plockas upp av bilkortet,
     * vilket gav rader som blandade netto- och bruttokapacitet för samma bil.
     *
     * Vi behåller högsta id per namn — det är den kopia nameMap får sist ur findAll() och
     * därmed den enda som faktiskt har hållits uppdaterad.
     */
    /**
     * Priser för de EV6-varianter nattsynken aldrig når (se prismotiveringen i
     * seedEvSpecExtras). DataLoader äger dem: raderna finns bara för att synkens
     * namnmatchning inte klarar dem, så det finns ingen annan källa som kan hålla
     * dem aktuella. Därför sätts de vid varje uppstart, inte bara när de saknas.
     *
     * Pre-facelift-priserna är svenska listpriser vid lanseringen av 77,4 kWh-
     * generationen (alltomelbil.se, före elbilsbonusen på 70 000 kr): 2WD 229 hk
     * 569 900, GT-Line AWD 325 hk 674 700, GT 584 hk 749 600. Källan beskriver
     * exakt våra tre rader — räckvidderna 528/506/424 km stämmer på alla tre.
     * Ersätter de härledda gissningar som stod här först (529 000 / 679 000).
     *
     * Facelift-priserna är avlästa ur synkens tvillingrader och är därmed
     * EUR × 11,5, inte svenska listpriser. Tabellen blandar alltså två
     * priskonventioner — se README, det är ett känt och medvetet kvarstående glapp.
     */
    static final java.util.Map<String, Integer> EV6_PRISER = java.util.Map.of(
            "Kia EV6 Standard Range 63 kWh",   517_000,
            "Kia EV6 Long Range 2WD 84 kWh",   569_000,
            "Kia EV6 Long Range AWD 84 kWh",   638_000,
            "Kia EV6 Long Range 2WD 77.4 kWh", 569_900,
            "Kia EV6 Long Range AWD 77.4 kWh", 674_700,
            "Kia EV6 GT 77.4 kWh",             749_600);

    /**
     * Första generationens MG4: {bruttobatteri kWh, WLTP km, DC kW}. Officiella MG-siffror, samma
     * som seeden; DC enligt ev-databases sidor för MY22-25 (2026-12-22). Utan DC-talet låg nya MG4
     * Urbans 87 respektive 82 kW kvar på Long och Standard Range. ev-database listar bara andra generationen, så synken kan aldrig hålla de här
     * raderna aktuella — DataLoader äger dem och sätter dem vid varje uppstart.
     */
    static final java.util.Map<String, double[]> MG4_GEN1 = java.util.Map.of(
            "MG4 Standard Range", new double[]{51.0, 350, 87},
            "MG4 Long Range",     new double[]{64.0, 450, 142},
            "MG4 Extended Range", new double[]{77.0, 520, 144});

    /**
     * Nissan Leafs två utgångna generationer: {bruttobatteri kWh, räckvidd km}.
     *
     * <p>Tabellen hade EN Leaf-rad — 75,1 kWh / 624 km, alltså 2026 års bil — och den var
     * därför den enda raden ett kort för "Nissan Leaf (2019)" kunde visa. Live 2026-08-11 gav
     * ett elbilssök på 175 000 kr just det kortet: årsmodell 2019 med 62 mils räckvidd, en bil
     * som inte fanns när annonsbilen tillverkades. Årsfiltret kunde inte hjälpa, för det fanns
     * ingen annan rad att välja.
     *
     * <p>ev-database listar bara den nuvarande Leafen, så synken kan aldrig hålla de här raderna
     * aktuella — DataLoader äger dem och återställer dem vid varje uppstart, precis som
     * {@link #MG4_GEN1}. Synken når dem inte heller av misstag: dess steg 1 träffar den korta
     * raden "Nissan Leaf" exakt, och våra namn bär ett kWh-suffix som det skrapade namnet saknar.
     *
     * <p><b>RÄCKVIDDSKONVENTIONEN SKILJER SIG MELLAN GENERATIONERNA och det är avsiktligt.</b>
     * Gen 2 (2018+) har riktiga WLTP-tal: 40 kWh = 270 km, e+ 62 kWh = 385 km. Gen 1 (2011–2017)
     * såldes före WLTP och har bara NEDC-tal — 175 respektive 250 km — som är så optimistiska
     * att de hade återskapat precis det fel raderna läggs in för att åtgärda. Därför används
     * verkliga bruksräckvidder för gen 1 (samma konvention som ev-databases "real range"),
     * ~120 och ~150 km. Blandningen är känd och medveten, som prisglappet i {@link #EV6_PRISER}.
     *
     * <p><b>MG ZS EV har samma form och ligger i samma karta.</b> Tabellen hade en enda rad —
     * 72,6 kWh / 440 km, alltså faceliftens Long Range — så kortet "MG ZS EV (2020)" fick den
     * i verifieringssöket 2026-08-11. Pre-facelift 2019–2021 var 44,5 kWh / 263 km WLTP.
     * Bara den raden läggs till här: faceliftens Standard Range (51,1 kWh) finns hos
     * ev-database, och det som har en riktig källa ska synken äga, inte vi.
     *
     * <p><b>Renault Zoe och Tesla Model 3 tillkom 2026-08-13</b> ur inventeringen av hela
     * {@code ev_spec} (539 rader). Båda hade samma form som Leaf: en enda rad med den nyaste
     * generationens siffror, alltså inget för årsfiltret att välja mellan.
     *
     * <ul>
     *   <li><b>Zoe</b> bar bara ZE50 (50 kWh / 395 km, 2019–2024). ZE40 (2017–2019) är
     *       41,0 kWh / 300 km WLTP enligt ev-database, alltså samma källa synken använder.
     *       Q210/R240 (2013–2016) såldes före WLTP och får verklig bruksräckvidd, som Leaf
     *       gen 1. Zoe är det billigaste begagnade elbilssegmentet och därmed mitt i appens
     *       målgrupp — memoryt noterade 49 Blocket-annonser från 58 000 kr.</li>
     *   <li><b>Model 3</b> bar bara Highland (2024+). Pre-facelift 2019–2023 var Standard
     *       Range Plus 55,4 kWh / 430 km och Long Range AWD 82 kWh / 614 km WLTP. Felet
     *       bekräftades i drift 2026-08-13: ett kort för "Tesla Model 3 (2020)" listade
     *       Highland-varianter med 716 och 750 km.</li>
     * </ul>
     *
     * <p><b>Performance-varianterna utelämnas med flit</b> för båda bilarna. De är en liten del
     * av begagnatmarknaden och deras WLTP-tal varierar mellan källor och fälgstorlekar — och en
     * rad som finns här ska vara belagd, inte ungefärlig. Samma avvägning som priset 0.
     */
    static final java.util.Map<String, double[]> UTGANGNA_GENERATIONER = java.util.Map.ofEntries(
            java.util.Map.entry("Nissan Leaf 24 kWh",    new double[]{24.0, 120}),
            java.util.Map.entry("Nissan Leaf 30 kWh",    new double[]{30.0, 150}),
            java.util.Map.entry("Nissan Leaf 40 kWh",    new double[]{40.0, 270}),
            java.util.Map.entry("Nissan Leaf e+ 62 kWh", new double[]{62.0, 385}),
            java.util.Map.entry("MG ZS EV 44.5 kWh",     new double[]{44.5, 263}),
            java.util.Map.entry("MG5 Standard Range",    new double[]{50.3, 320, 63}),
            java.util.Map.entry("Volkswagen e-Golf 24.2 kWh", new double[]{24.2, 130}),
            java.util.Map.entry("Volkswagen e-Golf 35.8 kWh", new double[]{35.8, 231}),
            java.util.Map.entry("Renault Zoe 22 kWh",    new double[]{22.0, 130}),
            java.util.Map.entry("Renault Zoe ZE40 41 kWh", new double[]{41.0, 300}),
            java.util.Map.entry("Tesla Model 3 Standard Range Plus 55 kWh", new double[]{55.4, 430}),
            java.util.Map.entry("Tesla Model 3 Long Range 82 kWh", new double[]{82.0, 614}),
            // Resten av klass A, tillagd 2026-08-13. Samtliga siffror avlästa på ev-database —
            // ANVÄNDBAR kapacitet och WLTP TEH, alltså den strängare av de två testprofilerna.
            java.util.Map.entry("Tesla Model Y Long Range 75 kWh",   new double[]{75.0, 568}),
            java.util.Map.entry("Hyundai Kona Electric 39 kWh",      new double[]{39.2, 305}),
            java.util.Map.entry("Hyundai Kona Electric 64 kWh",      new double[]{64.0, 484}),
            java.util.Map.entry("Polestar 2 Long Range 75 kWh",      new double[]{75.0, 515}),
            java.util.Map.entry("Volkswagen ID.4 Pro 77 kWh",        new double[]{77.0, 481}),
            java.util.Map.entry("Hyundai IONIQ 5 54 kWh",            new double[]{54.0, 384}),
            java.util.Map.entry("Hyundai IONIQ 5 70 kWh",            new double[]{70.0, 451}),
            java.util.Map.entry("Toyota bZ4X 64 kWh",                new double[]{64.0, 442}),
            // Tillagda 2026-08-13 efter att exponeringslistan gjorts om mot RÄTT matchningsregel
            // — se DataLoader-kommentaren vid raderna nedan.
            java.util.Map.entry("Volkswagen ID.3 Pro 58 kWh",        new double[]{58.0, 409}),
            java.util.Map.entry("BMW i3 120 Ah 37.9 kWh",            new double[]{37.9, 308}),
            java.util.Map.entry("Mini Cooper SE 28.9 kWh",           new double[]{28.9, 232}),
            java.util.Map.entry("Cupra Born 58 kWh",                 new double[]{58.0, 424}),
            // ev-database sida 1278/1586 och 1206: 46,3 kWh användbart, 318 km WLTP TEH, 101 kW
            java.util.Map.entry("Opel Mokka Electric 50 kWh",        new double[]{46.3, 318, 101}),
            java.util.Map.entry("Peugeot e-2008 50 kWh",             new double[]{46.3, 318, 101}),
            // Vanliga begagnade elbilar som saknades, ev-database 2026-12-30. Bilar från före WLTP bär verklig räckvidd.
            java.util.Map.entry("Tesla Model Y RWD 57.5 kWh", new double[]{57.5, 455, 170}),
            java.util.Map.entry("Audi e-tron 55", new double[]{86.5, 367, 155}),
            java.util.Map.entry("Audi e-tron 50", new double[]{64.7, 282, 120}),
            java.util.Map.entry("BMW iX3 74 kWh", new double[]{74.0, 450, 155}),
            java.util.Map.entry("BMW iX xDrive40", new double[]{71.0, 372, 148}),
            java.util.Map.entry("Jaguar I-Pace", new double[]{84.7, 408, 104}),
            java.util.Map.entry("Mazda MX-30", new double[]{35.5, 200, 37}),
            java.util.Map.entry("Honda e", new double[]{35.5, 213, 46}),
            java.util.Map.entry("Kia e-Soul 64 kWh", new double[]{64.0, 452, 77}),
            java.util.Map.entry("Kia e-Soul 39 kWh", new double[]{39.2, 276, 44}),
            java.util.Map.entry("Kia Soul EV 30 kWh", new double[]{30.0, 170, 50}),
            java.util.Map.entry("Volkswagen e-Up", new double[]{32.3, 252, 37}),
            java.util.Map.entry("Skoda Citigo iV", new double[]{32.3, 252, 37}),
            java.util.Map.entry("Seat Mii Electric", new double[]{32.3, 251, 37}),
            java.util.Map.entry("DS 3 Crossback E-Tense", new double[]{46.3, 328, 101}),
            java.util.Map.entry("Lexus UX 300e", new double[]{54.3, 305, 35}),
            java.util.Map.entry("Lexus RZ 450e", new double[]{64.0, 403, 147}),
            java.util.Map.entry("Tesla Model X Long Range 100 kWh", new double[]{100.0, 507, 145}),
            java.util.Map.entry("Hyundai Ioniq Electric 28 kWh", new double[]{28.0, 190, 69}),
            java.util.Map.entry("Volkswagen ID.4 Pure 52 kWh", new double[]{52.0, 326, 50}),
            java.util.Map.entry("Volkswagen ID.4 GTX 77 kWh", new double[]{77.0, 433, 175}),
            java.util.Map.entry("Polestar 2 Standard Range", new double[]{66.0, 445, 136}),
            java.util.Map.entry("Mercedes EQE SUV", new double[]{90.6, 480, 173}),
            java.util.Map.entry("Maxus Euniq 6",                     new double[]{70.0, 354}),
            java.util.Map.entry("Hyundai Ioniq Electric",            new double[]{38.3, 311}));

    /**
     * Rader som nattsynken en gång skrev fel data i, och som ingen källa rättar av sig själv.
     *
     * <p>Skiljer sig från {@link #UTGANGNA_GENERATIONER} i AVSIKT och inte i mekanik: där handlar
     * det om generationer synken aldrig kommer att känna till, här om en rad som fick en ANNAN
     * BILS siffror. Samma lärdom som MG4:s förstagenerationsrader gav — en gång fel data ligger
     * kvar i produktion även när matchningen är lagad, för ingenting skriver över den igen.
     *
     * <p><b>Tesla Model S bar 60,0 kWh / 534 km</b>, vilket är Model 3 RWD:s siffror. Hittad
     * 2026-08-13 genom att gruppera hela {@code ev_spec} på {@code kWh|räckvidd} och leta
     * grupper med minst tre rader: fem rader delade exakt 60,0/534 — {@code Tesla Model 3},
     * {@code Model 3 RWD (Highland)}, {@code Model S}, {@code Model Y} och
     * {@code Model Y RWD (Juniper)}. Det är kollisionssignaturen från {@code claimRow}, och
     * memoryt noterar att de åtta tvetydiga matchningarna 2026-08-11 var just Tesla-varianter.
     * {@code d9ff37b} stängde vägen (ettteckensordet "S" måste nu stå som eget ord), så raden
     * kan inte bli fel igen — men den blir inte heller rätt av sig själv.
     *
     * <p><b>Siffran är den osäkraste i hela filen och det ska stå här.</b> Model S Long Range
     * anges som 95–96 kWh användbart, och WLTP varierar mellan 649 och 723 km beroende på
     * årsmodell och fälg. 95,0/649 är den konservativa änden. Om någon senare hittar bilen hos
     * ev-database ska den raden vinna och den här posten tas bort — det som har en riktig källa
     * ska synken äga.
     *
     * <p>Kontrollen är värd att köra om: samma gruppering hittar nästa kollisionsoffer. Övriga
     * träffar var äkta badge-tvillingar (Stellantis skåpbilar, VW e-Caravelle/e-Transporter)
     * och ska INTE röras.
     *
     * <p><b>Volkswagen ID.3 bar 37,5 kWh / 331 km / 88 kW DC</b> i drift 2026-11-17, alltså
     * exakt {@code Volkswagen ID. Polo 99 kW - 37 kWh}:s siffror (MEB Entry-batteriet, som ID.3
     * aldrig haft). Ev-database listar i dag bara ID.3 Neo 50/58/79 kWh, som har egna rader, så
     * ingen källa rättar den nakna raden. Värdena är seedens (första generationens Pro S, 77 kWh),
     * och här återställs även DC-effekten — ett valfritt tredje tal i arrayen.
     * <b>Följdfel som det här lagar:</b> {@code /api/ev-spec?car=Volkswagen ID.3 GTI} faller i
     * pass 2 tillbaka på den nakna raden (det finns ingen egen GTI-rad), och nattrutinen läste
     * 11-17 Polo-talen som en "namnkrock i GTI-raden".
     *
     * <p><b>Volvo EX40 Single Motor och C40 Single Motor bar Extended Range-siffror</b> (79 kWh /
     * 576 resp. 583 km / 207 kW DC), alltså exakt {@code Volvo EX40 P5 Long Range}:s tal. Hittat
     * 2026-11-28. Före MY27.5 hette sidorna "EX40 Single Motor ER" och "EC40 Single Motor ER", och
     * matchningens steg 2 tog dem till våra kortare rader: alla DB-ord fanns i det skrapade namnet,
     * och för C40 räckte e-prefixundantaget ("c40" i "ec40"). Sedan ev-database bytte till P5/P8
     * når ingen sida raderna, så felet låg kvar. Värdena är ev-databases för instegsbilen, netto
     * som syskonraden P5: EX40 Single Motor (MY25 och MY26–27, sida 2120/3158) 67 kWh / 480 km /
     * 180 kW, och C40 Recharge Single Motor (MY24, sida 1799, sista årsmodellen under C40-namnet)
     * 66 kWh / 487 km / 136 kW. Twin Motor-raderna stämmer med sina sidor och rörs inte.
     */
    static final java.util.Map<String, double[]> FELSKRIVNA_AV_SYNKEN = java.util.Map.of(
            "Tesla Model S",   new double[]{95.0, 649},
            "Volkswagen ID.3", new double[]{77.0, 550, 130.0},
            "Volvo EX40 Single Motor", new double[]{67.0, 480, 180.0},
            "Volvo C40 Single Motor",  new double[]{66.0, 487, 136.0});

    /**
     * Svenska listpriser som ersatter synkens EUR x 11,5.
     *
     * <p><b>Varfor tabellen finns.</b> Prisspalten blandar tva valutakonventioner: rader som star
     * i DataLoader bar svenska listpriser, medan synken skriver EUR x 11,5 pa dem den nar
     * ({@code EUR_TO_SEK} i EvDatabaseScraperService, avrundat till tusental). Glappet ar kant
     * sedan {@link #EV6_PRISER}, men det ar storre an den javadocen sager, och det syns som
     * PRISINVERSIONER: en mindre batteriversion star dyrare an en storre inom samma modell.
     * En skanning av alla 595 rader 2026-09-20 hittade monstret hos fem modellfamiljer.
     *
     * <p><b>Att satta priset har biter, till skillnad fran batteri och rackvidd.</b> Synken
     * hoppar over priset pa raderna i {@link #agerPris} - sedan 2026-10-01 skriver den annars
     * over varje pris som andrats mer an 3 %, och da skrev natten EUR-vardet tillbaka och bara
     * nasta uppstart rattade det (sex WARN-rader vid varje deploy, EX60 P6 736 000 i drift
     * 2026-10-04). Att nolla ett pris man inte vet duger fortfarande INTE: synken fyller i
     * EUR-vardet pa en rad som inte star har.
     *
     * <p><b>Talen och deras kallor</b> (alla hamtade 2026-09-20):
     * <ul>
     *   <li>Kia EV3 Standard Range 429 900 och Long Range 508 300 - Kias officiella svenska
     *       prislista, gallande fran 30 januari 2026. Long Range stod pa 370 000, alltsa
     *       138 300 kr UNDER sitt listpris och 55 000 under den mindre Standard Range.</li>
     *   <li>Hyundai IONIQ 5 603 800 - Hyundai Sverige, RWD 84 kWh Essential MY27, ORDINARIE
     *       pris (kampanjpriset 531 344 ar dagsfarskt och hor inte hemma i en nyprisspalt).</li>
     *   <li>BMW i4 eDrive40 599 900 - BMW Sverige, Active Edition, instegsbilen i dagens utbud.
     *       Se {@link #PRISER_UTAN_SVENSK_KALLA}: eDrive35 lamnas medvetet.</li>
     *   <li>Subaru Solterra AWD 579 900 - svenskt lanseringspris for 64 kWh-bilen (2023).</li>
     *   <li>Subaru Solterra AWD 73.1 kWh 534 900 - Subaru Sverige, Limited 26MY (Touring
     *       564 900, Touring+ 574 900). <b>Att den NYA bilen ar billigare an den gamla ar
     *       SANT</b> - Subaru sankte priset med faceliftet. Den inversionen ska sta kvar.</li>
     *   <li>Volvo EX60 P6 689 000, P10 AWD 729 000, P12 AWD 809 000 - Volvos visning
     *       21 januari 2026, samma tal som raderna laggs till med nedan. Fram till 2026-10-04
     *       sattes de bara nar raden skapades, och synken hade hunnit skriva 736/770/839 000.</li>
     * </ul>
     */
    static final java.util.Map<String, Integer> SVENSKA_LISTPRISER = java.util.Map.of(
            "Kia EV3 Standard Range",       429_900,
            "Kia EV3 Long Range",           508_300,
            "Hyundai IONIQ 5",              603_800,
            "BMW i4 eDrive40",              599_900,
            "Subaru Solterra AWD",          579_900,
            "Subaru Solterra AWD 73.1 kWh", 534_900,
            "Volvo EX60 P6",                689_000,
            "Volvo EX60 P10 AWD",           729_000,
            "Volvo EX60 P12 AWD",           809_000);

    /** Rader vars pris satts i uppstarten ovan, i switchen och inte i nagon tabell. */
    private static final java.util.Set<String> PRISER_I_SWITCHEN = java.util.Set.of(
            "Volvo EX90 Single Motor", "Volvo EX90 Twin Motor", "Volvo EX60");

    /**
     * Sant nar DataLoader ager radens pris och nattsynken inte far skriva over det. Utan
     * sparren skrev synken EUR x 11,5 over raderna varje natt och uppstarten tillbaka - priset
     * var ratt bara mellan en deploy och nasta natt.
     */
    public static boolean agerPris(String carName) {
        return SVENSKA_LISTPRISER.containsKey(carName) || EV6_PRISER.containsKey(carName)
                || PRISER_I_SWITCHEN.contains(carName);
    }

    /**
     * Sant nar DataLoader ager radens batteri och rackvidd: rader ev-database inte har (forsta
     * generationens MG4, utgangna generationer) och kollisionsoffer. Synken ska inte rora dem
     * alls - det den matchar dit ar en annan generation, sa aven effekt och laddning blir fel.
     */
    public static boolean agerBatteri(String carName) {
        return MG4_GEN1.containsKey(carName) || UTGANGNA_GENERATIONER.containsKey(carName)
                || FELSKRIVNA_AV_SYNKEN.containsKey(carName);
    }

    /**
     * Rader vars pris ser fel ut men INTE rattas, och varfor. Listan finns for att nasta
     * genomgang inte ska "laga" dem igen - och for att tva av de fem misstankta inversionerna
     * 2026-09-20 visade sig inte vara fel alls.
     *
     * <ul>
     *   <li><b>BMW i4 eDrive35</b> (698 000, mot eDrive40:s 599 900). Bilen <b>sals inte i
     *       Sverige</b> - BMW erbjod den i Danmark (469 500 DKK) och har inte tagit hit den.
     *       Det finns alltsa inget svenskt listpris att satta, och att harleda ett ur den danska
     *       kvoten vore precis den sortens siffra utan hemvist som Audi A3:s 48 km var. Talet
     *       som star ar synkens EUR-omrakning. <b>Inversionen ar darfor akta men oatgardbar
     *       har</b> - den ratta atgarden ar att avgora om en bil som aldrig salts i Sverige ska
     *       ligga i en tabell kurerad for Sverige, och det ar ett beslut, inte en datarattelse.</li>
     *   <li><b>Subaru Solterra</b>: 64 kWh-bilen (579 900) ar dyrare an den nyare 73,1 kWh-bilen
     *       (534 900). <b>Det ar SANT</b> - Subaru sankte priset med faceliftet. Bada talen ar
     *       nu svenska listpriser, och ordningen ska sta kvar.</li>
     *   <li><b>CUPRA Tavascan 140 kW - 58 kWh</b> (574 000) sags forst vara en spokrad, eftersom
     *       Tavascan lange bara fanns med 77 kWh. <b>Den finns pa riktigt</b>: 2026 ars facelift
     *       gav en ny insteg med 58 kWh LFP och 190 hk. Raden ar dyrare an "CUPRA Tavascan
     *       Endurance" (494 000) darfor att den ar FACELIFT och den andra ar forfacelift - tva
     *       generationer, inte en inversion. Jamfor i stallet mot syskonraden
     *       "CUPRA Tavascan 210 kW - 77 kWh Endurance" (626 000), och da stammer ordningen.</li>
     * </ul>
     *
     * <p><b>Lardomen for nasta skanning:</b> en gruppering pa modellnamnets forsta ord staller
     * olika GENERATIONER och olika MARKNADER bredvid varandra, och da ser bada ut som fel. Tre
     * av fem traffar var akta; skanna garna igen, men verifiera varje traff mot en kalla innan
     * du kallar den ett fel.
     */
    static final java.util.List<String> PRISER_UTAN_SVENSK_KALLA = java.util.List.of(
            "BMW i4 eDrive35");

    /** EV6-variant med pris ur EV6_PRISER. AC är 11 kW på samtliga. */
    private static EvSpec ev6(String namn, double dcKw, double batteryKwh, int rangeKm) {
        return new EvSpec(namn, 11.0, dcKw, batteryKwh, rangeKm, EV6_PRISER.get(namn));
    }

    void dedupeEvSpecs() {
        int removed = jdbc.update("""
            DELETE FROM ev_spec
             WHERE id NOT IN (SELECT MAX(id) FROM ev_spec GROUP BY car_name)
            """);
        if (removed > 0) log.warn("ev_spec: rensade {} dubblettrader (behöll högsta id per car_name)", removed);

        // Unikt index i stället för enbart städning: utan det återuppstår dubbletterna tyst
        // vid nästa körning. Med det får synken ett hårt fel den dagen matchningen missar
        // sin egen rad igen — vilket är precis vad vi vill se i loggen.
        jdbc.execute("CREATE UNIQUE INDEX IF NOT EXISTS ux_ev_spec_car_name ON ev_spec (car_name)");

        // Märken utan svensk marknad. Raderingen måste paras med spärren i
        // EvDatabaseScraperService.isExcludedBrand — annars skapar nattsynken raderna igen.
        for (String brand : EvDatabaseScraperService.EXCLUDED_BRANDS) {
            // LOWER(...) LIKE och inte ILIKE — ILIKE finns bara i Postgres och skulle
            // spricka den dag projektet körs mot en annan databas.
            // cargo_spec först, och bara rader som bär ett ev_spec-namn som ska bort: bagage-
            // fyllningen skapar rader under ev_spec-namnet, så Elaris BEO 86 kWh låg i båda
            // tabellerna. En ren märkesradering tar också rader som Bilweb lagt in på egen hand
            // (som Jaecoo J7 när märket fortfarande stod på listan).
            int c = jdbc.update("DELETE FROM cargo_spec WHERE car_name IN"
                    + " (SELECT car_name FROM ev_spec WHERE LOWER(car_name) LIKE LOWER(?))", brand + "%");
            if (c > 0) log.warn("cargo_spec: tog bort {} rader för uteslutet märke {}", c, brand);
            int n = jdbc.update("DELETE FROM ev_spec WHERE LOWER(car_name) LIKE LOWER(?)", brand + "%");
            if (n > 0) log.warn("ev_spec: tog bort {} rader för uteslutet märke {}", n, brand);
        }

        // Aliasrader: samma bilar som våra egna, under ev-databases namn och med nettokapacitet.
        // Filtreras i Java och inte i SQL — mönstret är "P" följt av en siffra, och en portabel
        // LIKE kan inte uttrycka det utan att också träffa t.ex. "EX30 Plus".
        List<EvSpec> alias = evSpecRepo.findAll().stream()
                .filter(s -> EvDatabaseScraperService.isAliasName(s.getCarName()))
                .toList();
        if (!alias.isEmpty()) {
            evSpecRepo.deleteAll(alias);
            log.warn("ev_spec: tog bort {} aliasrader: {}", alias.size(),
                    alias.stream().map(EvSpec::getCarName).toList());
        }
    }

    private void seedEvSpecExtras() {
        java.util.List<com.caradvice.model.EvSpec> allSpecs = evSpecRepo.findAll();
        java.util.Set<String> existing = allSpecs.stream()
                .map(com.caradvice.model.EvSpec::getCarName)
                .collect(java.util.stream.Collectors.toCollection(java.util.HashSet::new));

        java.util.List<com.caradvice.model.EvSpec> toUpdate = new java.util.ArrayList<>();
        java.util.List<com.caradvice.model.EvSpec> toDelete = new java.util.ArrayList<>();
        java.util.List<EvSpec> extras = new java.util.ArrayList<>();

        // Korrigera EX30 poster med fel batteristorlek eller fel namn
        for (com.caradvice.model.EvSpec spec : allSpecs) {
            switch (spec.getCarName()) {
                case "Volvo EX30 Single Motor" -> {
                    if (spec.getBatteryKwh() == null || spec.getBatteryKwh() < 51.0) {
                        spec.setBatteryKwh(51.0);
                        toUpdate.add(spec);
                    }
                }
                case "Volvo EX30 Cross Country" -> {
                    if (spec.getBatteryKwh() == null || spec.getBatteryKwh() < 69.0) {
                        spec.setBatteryKwh(69.0);
                        toUpdate.add(spec);
                    }
                }
                case "Volvo EX30 Extended Range", "Volvo EX30 Twin Motor", "Volvo EX30 Single Motor 51" -> {
                    toDelete.add(spec);
                    existing.remove(spec.getCarName());
                }
                // ── VOLVOS LADDHYBRIDER HADE FEL RACKVIDD PA ALLA TRE 18,8-RADERNA ──
                //
                // Nar Volvo gick fran 11,6 till 18,8 kWh (SPA-plattformen, 2022) angav de nya
                // WLTP-tal per modell: S60 90, V60 88, V90 85-86, XC60 76-77, XC90 68 km.
                // Vara rader bar 68 / 68 / 65 - alltsa ratt BATTERI men gamla RACKVIDDER, och
                // for V90 och XC60 med 17 respektive 8 km for lite. Kortet lovade mindre an
                // bilen gor, vilket ar lika fel som att lova for mycket.
                //
                // Talet ar det LAGSTA market listar for modellen (T8 dar bade T6 och T8 finns),
                // samma regel som Kia Ceed, Terramar och Passat foljer.
                // S60 och V60 bar dessutom fel BATTERI: 11,6 kWh, alltsa 2019-2021 ars pack,
                // medan XC60/XC90/V90-raderna redan hade 18,8. Fem modeller pa samma plattform,
                // tre uppdaterade och tva inte - och det ar just V60 Recharge som ligger i
                // GroqService.PHEV_PRICE_FLOOR_KR och foreslas i varje laddhybridssok.
                //
                // **RADERNA FLYTTAS TILL NYA GENERATIONEN i stallet for att paras ihop med en
                // ny rad, och det ar ett medvetet val som ett prov tvingade fram.** T6/T8-raderna
                // finns for att TACKA EN TITELFORM ("Volvo V60 T6"), inte for att beteckna en
                // generation: pass 1 kraver att titelns ord finns i radnamnet, sa en T6-titel
                // nars BARA av T6-raden. En ny 18,8-rad vid sidan av hade darfor aldrig natts av
                // "Volvo V60 T6 (2024)" - den hade fastnat pa 11,6 anda. Tabellens konvention ar
                // att aliasraderna bar NUVARANDE bil, precis som XC60/XC90/V90 redan gor.
                //
                // **KANT PRIS:** en 2020-annons far nu nya siffror. Det galler redan XC60, XC90
                // och V90, sa begransningen blir enhetlig i stallet for godtycklig - men den ar
                // verklig. Rattas genom att lagga in 11,6-generationen for ALLA FEM modellerna
                // som egna rader med egna titelformer, nar talen gar att belagga.
                case "Volvo S60 PHEV", "Volvo S60 T8" -> {
                    if (spec.getBatteryKwh() == null || spec.getBatteryKwh() != 18.8
                            || spec.getRangeKm() == null || spec.getRangeKm() != 90) {
                        spec.setBatteryKwh(18.8);
                        spec.setRangeKm(90);
                        toUpdate.add(spec);
                    }
                }
                case "Volvo V60 PHEV", "Volvo V60 T6" -> {
                    if (spec.getBatteryKwh() == null || spec.getBatteryKwh() != 18.8
                            || spec.getRangeKm() == null || spec.getRangeKm() != 88) {
                        spec.setBatteryKwh(18.8);
                        spec.setRangeKm(88);
                        toUpdate.add(spec);
                    }
                }
                case "Volvo V90 PHEV", "Volvo V90 T8" -> {
                    if (spec.getRangeKm() == null || spec.getRangeKm() != 85) {
                        spec.setRangeKm(85);
                        toUpdate.add(spec);
                    }
                }
                case "Volvo XC60 PHEV", "Volvo XC60 T8" -> {
                    if (spec.getRangeKm() == null || spec.getRangeKm() != 76) {
                        spec.setRangeKm(76);
                        toUpdate.add(spec);
                    }
                }
                case "Volvo XC90 PHEV", "Volvo XC90 T8" -> {
                    if (spec.getRangeKm() == null || spec.getRangeKm() != 68) {
                        spec.setRangeKm(68);
                        toUpdate.add(spec);
                    }
                }
                case "Audi A3 PHEV" -> {
                    // Raden bar 48 km, och det talet horde inte till nagon A3-generation.
                    // Audis egen siffra for A3 40 TFSI e (2020-2024) ar **67 km WLTP** med
                    // samma 13,0 kWh-batteri som raden redan har; foregangaren A3 Sportback
                    // e-tron (2014-2018) hade 8,8 kWh och ca 50 km. 48 var alltsa varken det
                    // ena eller det andra - en siffra utan hemvist, och kortet visade den som
                    // VERIFIERAD bredvid AI:ns fritext.
                    //
                    // Rattas har och inte i extras-listan nedan: raden FINNS redan i drift, sa
                    // `existing.contains` hade hoppat over den och 48 hade legat kvar for alltid.
                    // Samma mekanik som EX30- och Kia EV6-rattelserna ovan.
                    if (spec.getRangeKm() == null || spec.getRangeKm() != 67) {
                        spec.setRangeKm(67);
                        toUpdate.add(spec);
                    }
                }
                case "Volvo EX90 Single Motor" -> {
                    // Priserna stod UPP OCH NER: enmotorsbilen 954 000 och tvamotorsbilen
                    // 890 000 - 64 000 kr billigare for mer bil. Volvos svenska listpriser ar
                    // 899 000 (Single Motor) och 990 000 (Twin Motor).
                    //
                    // BARA PRISET rattas har, och det ar ett medvetet val: batteri, rackvidd,
                    // DC och AC ags av nattsynken, som skriver om dem sa fort de skiljer sig
                    // fran ev-database. En rattelse dar hade varit overskriven inom ett dygn.
                    // Priset daremot ror synken ENBART nar det saknas (villkoret i
                    // EvDatabaseScraperService ar `getPriceKr() == null || == 0`), sa det vi
                    // satter har star kvar. Samma gransdragning galler EX60-raden nedan.
                    if (spec.getPriceKr() == null || spec.getPriceKr() != 899_000) {
                        spec.setPriceKr(899_000);
                        toUpdate.add(spec);
                    }
                }
                case "Volvo EX90 Twin Motor" -> {
                    if (spec.getPriceKr() == null || spec.getPriceKr() != 990_000) {
                        spec.setPriceKr(990_000);
                        toUpdate.add(spec);
                    }
                }
                case "Volvo EX60" -> {
                    // 620 000 var ett platshallarpris ur seeden, satt innan bilen fanns och
                    // fel for samtliga versioner. Volvo visade EX60 den 21 januari 2026:
                    // P6 fran 689 000, P10 AWD fran 729 000, P12 AWD fran 809 000.
                    //
                    // Raden bar numera P12:ans siffror (112 kWh/810 km/370 kW) - synken har
                    // skrivit om seedens gissning 100/600/250 - sa P12:ans pris ar det som hor
                    // till talen bredvid. Raden skrivs medvetet INTE ner till P6: batteri och
                    // rackvidd ags av synken och hade atergatt nasta natt. P6 och P10 laggs i
                    // stallet till som egna rader nedan, sa en titel som namner versionen far
                    // ratt bil. Kant pris: en naken "Volvo EX60" far toppversionens rackvidd.
                    if (spec.getPriceKr() == null || spec.getPriceKr() != 809_000) {
                        spec.setPriceKr(809_000);
                        toUpdate.add(spec);
                    }
                }
                case "Volvo XC40 Recharge" -> {
                    // 75 kWh + 530 km ar en kombination som aldrig har funnits. 75 kWh ar Twin
                    // Motors paket - och star ratt pa "Volvo XC40 Recharge Twin" med sina
                    // 424 km - medan 530 km hor till Single Motor Extended Range. Raden bar
                    // alltsa ena bilens batteri och den andras rackvidd.
                    //
                    // Extended Range ar ratt bil for det nakna namnet: volymbilen efter 2022
                    // och direkt foregangare till EX40 Single Motor ER.
                    //
                    // 2026-11-28: ocksa 530 km och 150 kW var fel. ev-database (sida 1797,
                    // "Volvo XC40 Recharge Single Motor ER (MY24)") anger 79 kWh netto (82
                    // brutto), WLTP 572 km och DC 207 kW. 150 kW ar Twin Pure Electrics
                    // laddning (MY22, sida 1520: 149 kW), och Extended Range fick 200-kW-
                    // laddningen fran start. Raden bar alltsa fortfarande tva bilars siffror.
                    //
                    // Till skillnad fran EX90 och EX60 nar nattsynken INTE den har raden:
                    // ev-database listar bilen under sitt nya namn, "Volvo EX40", och den
                    // gamla sidan star inte i cheatsheeten. DataLoader ager raden, och darfor
                    // gar det att ratta den utan att sla mot synken.
                    boolean fel = spec.getBatteryKwh() == null || spec.getBatteryKwh() != 79.0
                            || spec.getRangeKm() == null || spec.getRangeKm() != 572
                            || spec.getMaxDcKw() == null || spec.getMaxDcKw() != 207.0;
                    if (fel) {
                        log.warn("ev_spec: Volvo XC40 Recharge hade {} kWh/{} km/{} kW DC — sätter 79 kWh/572 km/207 kW",
                                spec.getBatteryKwh(), spec.getRangeKm(), spec.getMaxDcKw());
                        spec.setBatteryKwh(79.0);
                        spec.setRangeKm(572);
                        spec.setMaxDcKw(207.0);
                        toUpdate.add(spec);
                    }
                }
                case "Kia EV6" -> {
                    // Seedens rad var Long Range (77,4 kWh/528 km) men nattsynken har skrivit om
                    // den till facelift Standard Range med NETTOkapacitet (60 kWh/428 km). Kortet
                    // blandade därför konventioner: 60 netto bredvid 77,4 och 84 brutto.
                    // Nu när varianterna finns som egna rader ersätts den av en tydlig
                    // Standard Range-rad med bruttokapacitet. EvSpec saknar setCarName, så raden
                    // byts ut i stället för att döpas om. Villkoret träffar bara den omskrivna
                    // raden — en orörd seed-rad (77,4) lämnas som den är.
                    if (spec.getBatteryKwh() != null && spec.getBatteryKwh() < 65.0) {
                        toDelete.add(spec);
                        existing.remove("Kia EV6");
                    }
                }
                default -> {
                    // MG4 första generationen. Nattsynken skrev andra generationens siffror över
                    // de här raderna innan andragenerationsposterna fanns (se extras nedan), och
                    // en gång fel data ligger kvar i produktion även när matchningen är lagad.
                    //
                    // Skriver över befintligt värde, som EV6_PRISER och till skillnad från
                    // EX30-korrigeringarna ovan: ev-database har inte kvar första generationen,
                    // så DataLoader är enda källan för de här tre raderna. Utan det hade de
                    // felaktiga siffrorna suttit kvar för alltid.
                    //
                    // Samma sak gäller Nissan Leafs två äldre generationer (UTGANGNA_GENERATIONER):
                    // ev-database listar bara 2026 års bil, så de raderna har ingen annan källa.
                    double[] egen = MG4_GEN1.get(spec.getCarName());
                    if (egen == null) egen = UTGANGNA_GENERATIONER.get(spec.getCarName());
                    // Samma återställning, annan avsikt — se FELSKRIVNA_AV_SYNKEN.
                    if (egen == null) egen = FELSKRIVNA_AV_SYNKEN.get(spec.getCarName());
                    if (egen != null) {
                        boolean fel = spec.getBatteryKwh() == null || spec.getRangeKm() == null
                                || spec.getBatteryKwh() != egen[0] || spec.getRangeKm() != (int) egen[1];
                        // Valfritt tredje tal: DC-effekt, för kollisionsoffer där synken skrev
                        // även laddningen (se FELSKRIVNA_AV_SYNKEN, Volkswagen ID.3).
                        boolean felDc = egen.length > 2
                                && (spec.getMaxDcKw() == null || spec.getMaxDcKw() != egen[2]);
                        if (fel) {
                            log.warn("ev_spec: {} hade {} kWh/{} km — återställer till {} kWh/{} km (egen rad)",
                                    spec.getCarName(), spec.getBatteryKwh(), spec.getRangeKm(),
                                    egen[0], (int) egen[1]);
                            spec.setBatteryKwh(egen[0]);
                            spec.setRangeKm((int) egen[1]);
                        }
                        if (felDc) {
                            log.warn("ev_spec: {} hade {} kW DC — återställer till {} kW (egen rad)",
                                    spec.getCarName(), spec.getMaxDcKw(), egen[2]);
                            spec.setMaxDcKw(egen[2]);
                        }
                        if (fel || felDc) toUpdate.add(spec);
                    }

                    double acNu = spec.getMaxAcKw() == null ? 0 : spec.getMaxAcKw();
                    double ac = EvDatabaseScraperService.svenskAcKw(spec.getCarName(), acNu);
                    if (ac != acNu) {
                        spec.setMaxAcKw(ac);
                        if (!toUpdate.contains(spec)) toUpdate.add(spec);
                    }

                    // Svenska listpriser over synkens EUR-omrakning. Ligger i default-grenen
                    // och inte i extras-listan av samma skal som Audi A3 PHEV: raderna FINNS
                    // redan i drift, sa `existing.contains` hade hoppat over dem.
                    Integer listpris = SVENSKA_LISTPRISER.get(spec.getCarName());
                    if (listpris != null && !listpris.equals(spec.getPriceKr())) {
                        log.warn("ev_spec: {} hade priset {} — satter svenskt listpris {}",
                                spec.getCarName(), spec.getPriceKr(), listpris);
                        spec.setPriceKr(listpris);
                        if (!toUpdate.contains(spec)) toUpdate.add(spec);
                    }
                }
            }
            // Prisbackfill för EV6-varianterna: raderna finns redan i produktion, och
            // extras-listan nedan hoppar över namn som redan existerar — utan det här hade
            // priserna aldrig nått databasen. Skriver även över befintligt värde, till
            // skillnad från batterikorrigeringarna ovan: EV6_PRISER är enda källan för de
            // här raderna (synken når dem inte), så den ska vinna. Utan det hade den första
            // omgångens härledda gissningar legat kvar för evigt.
            Integer ev6Pris = EV6_PRISER.get(spec.getCarName());
            if (ev6Pris != null && !ev6Pris.equals(spec.getPriceKr())) {
                spec.setPriceKr(ev6Pris);
                toUpdate.add(spec);
            }
        }
        if (!toUpdate.isEmpty()) evSpecRepo.saveAll(toUpdate);
        if (!toDelete.isEmpty()) evSpecRepo.deleteAll(toDelete);

        // Korrekt namngivna EX30 varianter
        if (!existing.contains("Volvo EX30 Single Motor Extended Range"))
            extras.add(new EvSpec("Volvo EX30 Single Motor Extended Range", 11.0, 153.0, 69.0, 480, 370_000));
        if (!existing.contains("Volvo EX30 Twin Motor Performance"))
            extras.add(new EvSpec("Volvo EX30 Twin Motor Performance",      11.0, 200.0, 69.0, 460, 430_000));

        // EX60:ans tva ovriga versioner. Tabellen hade EN rad for hela modellen, och den bar
        // toppversionens siffror - en "Volvo EX60 P6"-annons fick darfor 810 km i stallet for
        // 620. Talen ar Volvos egna fran visningen den 21 januari 2026 (nettokapacitet, WLTP),
        // priserna ar svenska listpriser for Plus-nivan. AC 22 kW ar standard pa alla tre.
        //
        // Priset satts har och lamnas inte till synken: den skriver pris bara nar faltet ar
        // tomt, sa en ny rad utan pris hade statt prislos tills ev-database listar bilen.
        if (!existing.contains("Volvo EX60 P6"))
            extras.add(new EvSpec("Volvo EX60 P6",      22.0, 320.0,  80.0, 620, 689_000));
        if (!existing.contains("Volvo EX60 P10 AWD"))
            extras.add(new EvSpec("Volvo EX60 P10 AWD", 22.0, 370.0,  91.0, 660, 729_000));
        if (!existing.contains("Volvo EX60 P12 AWD"))
            extras.add(new EvSpec("Volvo EX60 P12 AWD", 22.0, 370.0, 112.0, 810, 809_000));

        // MG4 andra generationen (2025+). ev-database listar sex MG4-poster och ALLA är den nya
        // bilen — den första generationen finns inte kvar där. Utan egna rader matchade varje
        // skrapad andragenerationssida in på en förstagenerationsrad och skrev över den: "MG4
        // Standard Range" fick 41,9 kWh/325 km i stället för sina 51/350. Med de här raderna på
        // plats vinner de i findMatch steg 2 (fyra–fem namnord slår tre), så synken uppdaterar
        // rätt bil och förstagenerationsraderna lämnas i fred.
        //
        // Namnen följer ev-database.org minus märkesprefixet, som resten av tabellen. Priset
        // lämnas till synken (den räknar EUR × 11,5) — till skillnad från EV6-raderna NÅR den
        // de här namnen, så en hårdkodad gissning här hade bara konkurrerat med en riktig källa.
        // Siffrorna avlästa på ev-database.org 2026-08-10.
        if (!existing.contains("MG4 Urban Standard Range"))
            extras.add(new EvSpec("MG4 Urban Standard Range",    11.0,  82.0, 41.9, 325, 0));
        if (!existing.contains("MG4 Urban Comfort Long Range"))
            extras.add(new EvSpec("MG4 Urban Comfort Long Range", 11.0,  87.0, 52.8, 416, 0));
        if (!existing.contains("MG4 Urban Premium Long Range"))
            extras.add(new EvSpec("MG4 Urban Premium Long Range", 11.0,  87.0, 52.8, 405, 0));
        if (!existing.contains("MG4 Premium Long Range"))
            extras.add(new EvSpec("MG4 Premium Long Range",       11.0, 154.0, 61.7, 452, 0));
        if (!existing.contains("MG4 Premium Extended Range"))
            extras.add(new EvSpec("MG4 Premium Extended Range",   11.0, 144.0, 74.4, 545, 0));

        // Nissan Leaf gen 1 (2011–2017) och gen 2 (2018–2022). Se UTGANGNA_GENERATIONER för varför de
        // ligger här och varför gen 1:s räckvidder inte är NEDC-tal. Laddeffekterna: gen 1 hade
        // 3,6 kW AC som standard (6,6 kW mot tillägg) och CHAdeMO 50 kW; gen 2 har 6,6 kW AC,
        // och e+ tar 100 kW DC mot 40-kWh-bilens 50.
        //
        // PRISET LÄMNAS 0 med flit. Vi har ingen källa på svenska listpriser för de här bilarna,
        // och toDto sätter prisvärdhetsetikett bara när priset är > 0 — en gissad siffra hade
        // alltså inte blivit ett tomt fält utan en felaktig etikett på kortet. Samma slutsats
        // som EV6-raderna kom till efter att härledda gissningar fått ersättas med sourcade
        // priser: hellre inget värde än ett påhittat.
        if (!existing.contains("Nissan Leaf 24 kWh"))
            extras.add(new EvSpec("Nissan Leaf 24 kWh",     3.6,  50.0, 24.0, 120, 0));
        if (!existing.contains("Nissan Leaf 30 kWh"))
            extras.add(new EvSpec("Nissan Leaf 30 kWh",     3.6,  50.0, 30.0, 150, 0));
        if (!existing.contains("Nissan Leaf 40 kWh"))
            extras.add(new EvSpec("Nissan Leaf 40 kWh",     6.6,  50.0, 40.0, 270, 0));
        if (!existing.contains("Nissan Leaf e+ 62 kWh"))
            extras.add(new EvSpec("Nissan Leaf e+ 62 kWh",  6.6, 100.0, 62.0, 385, 0));

        // MG ZS EV pre-facelift (2019–2021), 44,5 kWh / 263 km WLTP. Samma fall som Leaf: den
        // enda ZS-raden i tabellen är faceliftens Long Range (72,6 kWh / 440 km), så ett kort
        // för en 2020:a fick 2022 års bil. Priset lämnas 0 av samma skäl som Leaf-raderna.
        if (!existing.contains("MG ZS EV 44.5 kWh"))
            extras.add(new EvSpec("MG ZS EV 44.5 kWh",      6.6,  76.0, 44.5, 263, 0));

        // MG5 med det mindre batteriet (2022–2025), 50,3 kWh brutto / 320 km WLTP / 63 kW DC enligt
        // ev-database. Såldes i Sverige bredvid Long Range men saknades, så varje MG5 fick 61,1 kWh.
        // Brutto med flit: Long Range-raden bär också brutto. Bilen är utgången och priset lämnas 0.
        if (!existing.contains("MG5 Standard Range"))
            extras.add(new EvSpec("MG5 Standard Range",     11.0,  63.0, 50.3, 320, 0));

        // Volkswagen e-Golf saknades HELT — kortet föll tillbaka på AI:ns fritext, som
        // 2026-08-11 gav "35.8 kWh (190km), 45 kWh (230km)". 45 kWh har aldrig funnits;
        // bilen såldes som 24,2 kWh (2014–2016) och 35,8 kWh (facelift 2017–2020).
        // Räckvidderna följer samma konvention som Leaf: WLTP där det finns (231 km för
        // 35,8 kWh), verklig bruksräckvidd för den pre-WLTP-bil som bara har NEDC-tal
        // (24,2 kWh angavs som 190 km NEDC, verkligt ~13 mil).
        if (!existing.contains("Volkswagen e-Golf 24.2 kWh"))
            extras.add(new EvSpec("Volkswagen e-Golf 24.2 kWh", 3.6, 40.0, 24.2, 130, 0));
        if (!existing.contains("Volkswagen e-Golf 35.8 kWh"))
            extras.add(new EvSpec("Volkswagen e-Golf 35.8 kWh", 7.2, 40.0, 35.8, 231, 0));

        // Renault Zoe: tabellen hade bara ZE50 (50 kWh / 395 km). Se UTGANGNA_GENERATIONER.
        // Laddeffekterna följer bilens egen historia: Zoe laddar AC snabbt (Chameleon-laddaren,
        // 22 kW) men fick DC-snabbladdning först med ZE50 — Q210 och ZE40 saknar CCS helt, och
        // 0 är därför korrekt och inte ett saknat värde. Priset lämnas 0 som Leaf-raderna.
        if (!existing.contains("Renault Zoe 22 kWh"))
            extras.add(new EvSpec("Renault Zoe 22 kWh",         22.0,  0.0, 22.0, 130, 0));
        if (!existing.contains("Renault Zoe ZE40 41 kWh"))
            extras.add(new EvSpec("Renault Zoe ZE40 41 kWh",    22.0,  0.0, 41.0, 300, 0));

        // Tesla Model 3 pre-Highland (2019–2023). Tabellens fem rader var alla Highland, så ett
        // kort för en 2020:a fick 716/750 km — bekräftat i drift 2026-08-13. Laddeffekterna är
        // bilens egna: SR+ tar 170 kW DC, Long Range 250 kW, båda 11 kW AC.
        if (!existing.contains("Tesla Model 3 Standard Range Plus 55 kWh"))
            extras.add(new EvSpec("Tesla Model 3 Standard Range Plus 55 kWh", 11.0, 170.0, 55.4, 430, 0));
        if (!existing.contains("Tesla Model 3 Long Range 82 kWh"))
            extras.add(new EvSpec("Tesla Model 3 Long Range 82 kWh",          11.0, 250.0, 82.0, 614, 0));

        /*
         * Resten av klass A ur inventeringen 2026-08-13 — modeller vars enda rad bar den nyaste
         * generationens siffror. Alla värden är ANVÄNDBAR kapacitet och WLTP TEH från
         * ev-database, samma källa nattsynken använder, så en framtida synk som når raderna inte
         * motsäger dem.
         *
         * BARA VOLYMVARIANTEN per generation läggs till där bara en är belagd. Entry- och
         * Performance-utföranden utelämnas hellre än gissas, av samma skäl som priset lämnas 0:
         * ett tomt fält är ärligt, en ungefärlig siffra ser lika trovärdig ut som en mätt.
         * Undantagen är Kona och IONIQ 5, där båda batterierna var lika vanliga och båda finns
         * belagda hos ev-database.
         *
         * KONVENTIONSGLAPPET ÄR KÄNT OCH MEDVETET: faceliftraderna i tabellen bär i flera fall
         * BRUTTOkapacitet (IONIQ 5 84, Model Y 79) medan de här bär NETTO. Det är källornas egen
         * inkonsekvens, precis som Enyaqs iV-rader mot faceliftens, och verifiedEngineOptions
         * slår bara ihop rader när räckvidden är identisk — så glappet kan inte smälta samman
         * två generationer av misstag.
         */
        if (!existing.contains("Tesla Model Y Long Range 75 kWh"))
            extras.add(new EvSpec("Tesla Model Y Long Range 75 kWh", 11.0, 250.0, 75.0, 568, 0));
        if (!existing.contains("Hyundai Kona Electric 39 kWh"))
            extras.add(new EvSpec("Hyundai Kona Electric 39 kWh",    7.2,  44.0, 39.2, 305, 0));
        if (!existing.contains("Hyundai Kona Electric 64 kWh"))
            extras.add(new EvSpec("Hyundai Kona Electric 64 kWh",    11.0, 77.0, 64.0, 484, 0));
        if (!existing.contains("Polestar 2 Long Range 75 kWh"))
            extras.add(new EvSpec("Polestar 2 Long Range 75 kWh",    11.0, 155.0, 75.0, 515, 0));
        if (!existing.contains("Volkswagen ID.4 Pro 77 kWh"))
            extras.add(new EvSpec("Volkswagen ID.4 Pro 77 kWh",      11.0, 135.0, 77.0, 481, 0));
        if (!existing.contains("Hyundai IONIQ 5 54 kWh"))
            extras.add(new EvSpec("Hyundai IONIQ 5 54 kWh",          11.0, 175.0, 54.0, 384, 0));
        if (!existing.contains("Hyundai IONIQ 5 70 kWh"))
            extras.add(new EvSpec("Hyundai IONIQ 5 70 kWh",          11.0, 225.0, 70.0, 451, 0));
        if (!existing.contains("Toyota bZ4X 64 kWh"))
            extras.add(new EvSpec("Toyota bZ4X 64 kWh",              11.0, 150.0, 64.0, 442, 0));

        /*
         * ID.3 och i3, tillagda efter att EXPONERINGSLISTAN GJORDES OM mot rätt matchningsregel.
         *
         * Första inventeringen antog att en rad med extra ord i namnet inte kan matcha en kortare
         * titel, och friade båda modellerna på den grunden. Regeln är den omvända
         * (EvSpecService.verifiedEngineOptions): varje ord i TITELN måste finnas i RADENS namn,
         * så en rad med fler ord matchar alltid en kortare titel. "Volkswagen ID.3" ⊆
         * {volkswagen, id.3, neo, 50, kwh} — alltså träff.
         *
         * Bekräftat i drift 2026-08-13: ett kort för "Volkswagen ID.3 (2022)" listade Neo-rader
         * (2026 års bil) med upp till 630 km. i3 är inte observerad live men följer av samma
         * regel: tabellens enda i3-rad är "BMW i3 50 xDrive", 108,7 kWh / 912 km, alltså 2026 års
         * Neue Klasse-sedan — en helt annan bil än 2013-2022 års i3-halvkombi.
         *
         * Siffrorna är ANVÄNDBAR kapacitet och WLTP från ev-database, som resten av klass A.
         * i3 120 Ah (2018-2022) är den i3 som faktiskt finns begagnad i antal; 60 Ah och 94 Ah
         * utelämnas hellre än gissas.
         */
        if (!existing.contains("Volkswagen ID.3 Pro 58 kWh"))
            extras.add(new EvSpec("Volkswagen ID.3 Pro 58 kWh",      11.0, 120.0, 58.0, 409, 0));
        if (!existing.contains("BMW i3 120 Ah 37.9 kWh"))
            extras.add(new EvSpec("BMW i3 120 Ah 37.9 kWh",          11.0,  50.0, 37.9, 308, 0));

        // Tillagda 2026-12-27. Första eldrivna Minin (2020–2023) och Born med 58 kWh (2022–2024) saknades, så
        // begagnade bilar fick dagens räckvidd: 402 i stället för 232 km, och 627 i stället för 424.
        // Källor: BMW:s pressblad och ev-database 1409, evkx.net och ev-database 1516.
        if (!existing.contains("Mini Cooper SE 28.9 kWh"))
            extras.add(new EvSpec("Mini Cooper SE 28.9 kWh",         11.0,  49.0, 28.9, 232, 0));
        if (!existing.contains("Cupra Born 58 kWh"))
            extras.add(new EvSpec("Cupra Born 58 kWh",               11.0, 120.0, 58.0, 424, 0));
        // Mokka-e och e-2008 före 2024: tabellen hade bara dagens 54 kWh-bilar.
        if (!existing.contains("Opel Mokka Electric 50 kWh"))
            extras.add(new EvSpec("Opel Mokka Electric 50 kWh",       7.4, 101.0, 46.3, 318, 0));
        if (!existing.contains("Peugeot e-2008 50 kWh"))
            extras.add(new EvSpec("Peugeot e-2008 50 kWh",            7.4, 101.0, 46.3, 318, 0));
        // AC-effekten för de begagnade elbilarna. Batteri, räckvidd och DC står i UTGANGNA_GENERATIONER.
        java.util.List.of(
                java.util.Map.entry("Tesla Model Y RWD 57.5 kWh", 11.0),
                java.util.Map.entry("Audi e-tron 55", 11.0),
                java.util.Map.entry("Audi e-tron 50", 11.0),
                java.util.Map.entry("BMW iX3 74 kWh", 11.0),
                java.util.Map.entry("BMW iX xDrive40", 11.0),
                java.util.Map.entry("Jaguar I-Pace", 11.0),
                java.util.Map.entry("Mazda MX-30", 6.6),
                java.util.Map.entry("Honda e", 6.6),
                java.util.Map.entry("Kia e-Soul 64 kWh", 7.2),
                java.util.Map.entry("Kia e-Soul 39 kWh", 7.2),
                java.util.Map.entry("Kia Soul EV 30 kWh", 6.6),
                java.util.Map.entry("Volkswagen e-Up", 7.2),
                java.util.Map.entry("Skoda Citigo iV", 7.2),
                java.util.Map.entry("Seat Mii Electric", 7.2),
                java.util.Map.entry("DS 3 Crossback E-Tense", 11.0),
                java.util.Map.entry("Lexus UX 300e", 6.6),
                java.util.Map.entry("Lexus RZ 450e", 11.0),
                java.util.Map.entry("Tesla Model X Long Range 100 kWh", 16.5),
                java.util.Map.entry("Hyundai Ioniq Electric 28 kWh", 6.6),
                java.util.Map.entry("Volkswagen ID.4 Pure 52 kWh", 7.2),
                java.util.Map.entry("Volkswagen ID.4 GTX 77 kWh", 11.0),
                java.util.Map.entry("Polestar 2 Standard Range", 11.0),
                java.util.Map.entry("Mercedes EQE SUV", 11.0)).forEach(b -> {
            double[] v = UTGANGNA_GENERATIONER.get(b.getKey());
            if (!existing.contains(b.getKey())) extras.add(new EvSpec(b.getKey(), b.getValue(), v[2], v[0], (int) v[1], 0));
        });
        // Säljs begagnad runt 220 000 kr. 354 km WLTP, laddar 6,6 kW hemma och 70 kW snabbt (goingelectric, ADAC).
        if (!existing.contains("Maxus Euniq 6"))
            extras.add(new EvSpec("Maxus Euniq 6",                    6.6,  70.0, 70.0, 354, 0));

        // Första Ioniq med större batteri, i Sverige årsmodell 2020–2022 (2026-12-26). Saknades, så "Hyundai Ioniq Electric" fick Ioniq 9:s
        // 106 kWh och 620 km. Siffrorna från ev-database.org/car/1165. Den äldre med 28 kWh
        // (till och med 2019) har ingen WLTP-räckvidd och utelämnas, se EvSpecService.annanIoniq.
        if (!existing.contains("Hyundai Ioniq Electric"))
            extras.add(new EvSpec("Hyundai Ioniq Electric",          7.2,  44.0, 38.3, 311, 0));

        // XC40 Recharge (renamed to EX40 but AI still uses old name)
        if (!existing.contains("Volvo XC40 Recharge"))
            extras.add(new EvSpec("Volvo XC40 Recharge",    11.0, 207.0, 79.0, 572, 465_000));
        if (!existing.contains("Volvo XC40 Recharge Twin"))
            extras.add(new EvSpec("Volvo XC40 Recharge Twin", 11.0, 150.0, 75.0, 424, 510_000));

        // Enyaq iV 80 — vanligaste begagnatvarianten 2021–2023, saknades i seeden (bara 60/85 fanns)
        if (!existing.contains("Škoda Enyaq iV 80"))
            extras.add(new EvSpec("Škoda Enyaq iV 80",      11.0, 135.0, 82.0, 530, 540_000));

        // Kia EV4 (2025+) — rekommenderades utan specs i databasen
        if (!existing.contains("Kia EV4"))
            extras.add(new EvSpec("Kia EV4",                11.0, 101.0, 58.3, 410, 390_000));
        if (!existing.contains("Kia EV4 Long Range"))
            extras.add(new EvSpec("Kia EV4 Long Range",     11.0, 128.0, 81.4, 590, 435_000));

        // Kia EV6 — databasen hade EN rad ("Kia EV6", 60 kWh/428 km = facelift Standard Range
        // med nettokapacitet), så kortet visade ett enda batterialternativ trots att bilen
        // finns med tre. Långdistansvarianterna är dessutom de vanligaste på begagnatmarknaden.
        // Namnen följer ev-database.org så nattsynken matchar dem; batteriet anges brutto som i
        // seeden ovan. Alla siffror verifierade mot ev-database.org 2026-07-27.
        //
        // PRISER: lades ursprungligen som 0 ("synken fyller i"), men det kunde den aldrig göra.
        // findMatch matchar bara när DB-namnet är KORTARE än det skrapade — våra namn har ett
        // "84 kWh"-suffix som ev-database saknar, så träffen uteblev varje natt och synken
        // skapade i stället egna parallella rader ("Kia EV6 Long Range 2WD") som fick priset.
        // Därav hårdkodade priser här, som alla andra seedrader.
        //
        // Priserna ligger i EV6_PRISER, se motiveringen där.
        //
        // Priset hämtas ur EV6_PRISER även här, så en ny rad inte föds med ett annat pris än
        // korrigeringsloopen ovan sedan sätter — en inline-siffra vore en andra sanning.
        // Facelift 2025–2026 Standard Range: 63 kWh brutto / 60 netto, 195 kW DC
        if (!existing.contains("Kia EV6 Standard Range 63 kWh"))
            extras.add(ev6("Kia EV6 Standard Range 63 kWh",   195.0, 63.0,   428));
        // Facelift 2024–2026: 84 kWh brutto / 80 netto, 263 kW DC
        if (!existing.contains("Kia EV6 Long Range 2WD 84 kWh"))
            extras.add(ev6("Kia EV6 Long Range 2WD 84 kWh",   263.0, 84.0,   582));
        if (!existing.contains("Kia EV6 Long Range AWD 84 kWh"))
            extras.add(ev6("Kia EV6 Long Range AWD 84 kWh",   263.0, 84.0,   546));
        // Pre-facelift 2021–2024: 77.4 kWh brutto / 74 netto, 233 kW DC — begagnatvolymen
        if (!existing.contains("Kia EV6 Long Range 2WD 77.4 kWh"))
            extras.add(ev6("Kia EV6 Long Range 2WD 77.4 kWh", 233.0, 77.4,   528));
        if (!existing.contains("Kia EV6 Long Range AWD 77.4 kWh"))
            extras.add(ev6("Kia EV6 Long Range AWD 77.4 kWh", 233.0, 77.4,   506));
        if (!existing.contains("Kia EV6 GT 77.4 kWh"))
            extras.add(ev6("Kia EV6 GT 77.4 kWh",             233.0, 77.4,   424));

        // MG Marvel R (2021–2023) — säljs begagnad men saknade specs
        if (!existing.contains("MG Marvel R"))
            extras.add(new EvSpec("MG Marvel R",            11.0,  92.0, 70.0, 402, 465_000));
        // MG Marvel R Performance (AWD, dubbla motorer) — egen rad så AI:ns titel med
        // "Performance" inte längre ärver Standard-variantens räckvidd/DC-effekt (verifierat
        // ev-database.org 2026-07-20: 70 kWh, 94 kW DC, 370 km WLTP; pris uppskattat proportionellt
        // mot Standard-radens pris utifrån samma DE-listpriskälla, €50 990 mot €46 990)
        if (!existing.contains("MG Marvel R Performance"))
            extras.add(new EvSpec("MG Marvel R Performance", 11.0,  94.0, 70.0, 370, 505_000));

        // PHEVs
        //
        // Volvos laddhybrider ligger med FLIT under två namn med identiska siffror — det är
        // inte dubblettrader. DRIVLINEORD i EvSpecService gör "phev" till ett krav på titeln:
        // en rad vars namn bär ordet filtreras bort så fort titeln saknar det (drivlinekrock).
        // "Volvo XC60 T8 (2021)" träffar därför BARA T8-raden, "Volvo XC60 PHEV (2021)" bara
        // PHEV-raden, och en bensin-XC60 filtreras bort av båda. Tas den ena halvan bort
        // tystnar korten för den titelformen — och svenska annonser skriver T8, inte PHEV.
        //
        // V90 saknade sin T8-halva medan S60, V60, XC60 och XC90 hade båda (uppmätt 2026-08-21),
        // så "Volvo V90 T8 Recharge" fick ingenting. Raden nedan är en ren spegling av
        // V90 PHEV — samma batteri, räckvidd och pris, inga nya uppgifter.
        if (!existing.contains("Volvo XC60 PHEV"))
            extras.add(new EvSpec("Volvo XC60 PHEV",          7.4, 0.0, 18.8,  68, 670_000, "PHEV"));
        if (!existing.contains("Volvo XC60 T8"))
            extras.add(new EvSpec("Volvo XC60 T8",            7.4, 0.0, 18.8,  68, 670_000, "PHEV"));
        if (!existing.contains("Volvo XC90 PHEV"))
            extras.add(new EvSpec("Volvo XC90 PHEV",          7.4, 0.0, 18.8,  65, 790_000, "PHEV"));
        if (!existing.contains("Volvo XC90 T8"))
            extras.add(new EvSpec("Volvo XC90 T8",            7.4, 0.0, 18.8,  65, 790_000, "PHEV"));
        if (!existing.contains("Volvo V60 PHEV"))
            extras.add(new EvSpec("Volvo V60 PHEV",           3.7, 0.0, 11.6,  56, 510_000, "PHEV"));
        if (!existing.contains("Volvo V60 T6"))
            extras.add(new EvSpec("Volvo V60 T6",             3.7, 0.0, 11.6,  56, 510_000, "PHEV"));
        if (!existing.contains("Volvo V90 PHEV"))
            extras.add(new EvSpec("Volvo V90 PHEV",           7.4, 0.0, 18.8,  68, 690_000, "PHEV"));
        if (!existing.contains("Volvo V90 T8"))
            extras.add(new EvSpec("Volvo V90 T8",             7.4, 0.0, 18.8,  68, 690_000, "PHEV"));
        if (!existing.contains("Toyota RAV4 Plug-in"))
            extras.add(new EvSpec("Toyota RAV4 Plug-in",      3.3, 0.0, 18.1,  75, 480_000, "PHEV"));
        if (!existing.contains("Toyota Prius Plug-in"))
            extras.add(new EvSpec("Toyota Prius Plug-in",     3.3, 0.0,  8.8,  69, 380_000, "PHEV"));
        if (!existing.contains("BMW 330e"))
            extras.add(new EvSpec("BMW 330e",                 3.7, 0.0, 12.0,  60, 520_000, "PHEV"));
        if (!existing.contains("BMW X5 45e"))
            extras.add(new EvSpec("BMW X5 45e",               3.7, 0.0, 24.5,  82, 890_000, "PHEV"));
        if (!existing.contains("Hyundai Tucson PHEV"))
            extras.add(new EvSpec("Hyundai Tucson PHEV",      7.2, 0.0, 13.8,  62, 430_000, "PHEV"));
        if (!existing.contains("Kia Sportage PHEV"))
            extras.add(new EvSpec("Kia Sportage PHEV",        7.2, 0.0, 13.8,  70, 410_000, "PHEV"));
        if (!existing.contains("Mitsubishi Outlander PHEV"))
            extras.add(new EvSpec("Mitsubishi Outlander PHEV",6.1, 0.0, 20.0,  75, 430_000, "PHEV"));
        if (!existing.contains("Mercedes GLC 300e"))
            extras.add(new EvSpec("Mercedes GLC 300e",        3.7, 0.0, 31.2, 100, 680_000, "PHEV"));
        if (!existing.contains("Volkswagen Golf GTE"))
            extras.add(new EvSpec("Volkswagen Golf GTE",      3.6, 0.0, 13.0,  70, 390_000, "PHEV"));
        if (!existing.contains("Volkswagen Passat GTE"))
            extras.add(new EvSpec("Volkswagen Passat GTE",    3.6, 0.0, 13.0,  67, 440_000, "PHEV"));
        if (!existing.contains("Skoda Octavia iV"))
            extras.add(new EvSpec("Skoda Octavia iV",         3.6, 0.0, 13.0,  67, 360_000, "PHEV"));
        if (!existing.contains("Cupra Formentor e-Hybrid"))
            extras.add(new EvSpec("Cupra Formentor e-Hybrid", 3.6, 0.0, 13.0,  63, 400_000, "PHEV"));
        // ── VW-koncernens NYA laddhybridgeneration + två premiumkombier, tillagda 2026-09-20 ──
        //
        // Alla sex saknade rad, och alla sex ligger i märkenas privatleasingkatalog eller i
        // GroqService.PHEV_PRICE_FLOOR_KR — alltså bilar tjänsten aktivt föreslår. Utan rad
        // faller kortet tillbaka på AI:ns fritext, och den ljuger mätbart: Cupra Leon visade
        // "1.4 150hk automat" i drift, vilket är MILDHYBRIDENS siffra på en laddhybrid.
        //
        // BATTERIET ÄR BRUTTO, som resten av tabellen (GLC 300e 31,2 och X5 45e 24,5 är också
        // brutto). De fyra VW-koncernbilarna delar exakt samma paket: Škoda skriver ut det som
        // 25,7 kWh, medan Cupras svenska material anger NETTOsiffran 19,7 för samma pack.
        // Skillnaden är alltså ingen felskrivning — men en kolumn som blandar brutto och netto
        // går inte att jämföra i, så hela kolumnen är brutto.
        //
        // DC-LADDNING ÄR NYTT för laddhybrider: tabellens 37 äldre PHEV-rader står alla på 0,
        // för deras generation kunde bara AC. Den här generationen tar 50 kW DC (Mercedes 55),
        // och det är en riktig skillnad för köparen — inte ett skrivfel att städa bort.
        //
        // Källor: Škoda Sverige (skoda.se, Superb Combi iV och Kodiaq iV: 25,7 kWh, 11 kW AC,
        // 50 kW DC, 204 hk), Cupra Sverige (cupraofficial.se, Leon Sportstourer e-Hybrid:
        // 124 km WLTP, 50 kW DC), Audi (25,9 kWh, 110 km WLTP kombinerat, 11 kW AC) och
        // Mercedes-Benz Sverige (25,4 kWh, 105 km, 11 kW AC, 55 kW DC).
        if (!existing.contains("Skoda Superb iV"))
            extras.add(new EvSpec("Skoda Superb iV",         11.0, 50.0, 25.7, 100, 569_300, "PHEV"));
        if (!existing.contains("Skoda Kodiaq iV"))
            extras.add(new EvSpec("Skoda Kodiaq iV",         11.0, 50.0, 25.7, 100, 506_400, "PHEV"));
        // Cupra Leon: "Seat Leon PHEV" fanns redan, men märket i titeln är Cupra och
        // matchningen börjar på märkesordet — Seat-raden kunde alltså aldrig nå ett Cupra-kort.
        if (!existing.contains("Cupra Leon e-Hybrid"))
            extras.add(new EvSpec("Cupra Leon e-Hybrid",     11.0, 50.0, 25.7, 124, 458_900, "PHEV"));
        // Terramar uppges till 110-121 km beroende på effektsteg (204/272 hk). Det LÄGRE talet
        // står här: kortet ska inte lova mer räckvidd än det svagaste utförandet håller.
        if (!existing.contains("Cupra Terramar e-Hybrid"))
            extras.add(new EvSpec("Cupra Terramar e-Hybrid", 11.0, 50.0, 25.7, 110, 467_900, "PHEV"));
        // Audi A5 e-hybrid laddar bara AC - ingen DC, till skillnad från VW-koncernens övriga.
        if (!existing.contains("Audi A5 e-hybrid"))
            extras.add(new EvSpec("Audi A5 e-hybrid",        11.0,  0.0, 25.9, 110, 599_000, "PHEV"));
        // Priset är Mercedes svenska säljstartspris för kombin och det äldsta i listan - använd
        // det som storleksordning, inte som dagspris.
        if (!existing.contains("Mercedes C 300e"))
            extras.add(new EvSpec("Mercedes C 300e",         11.0, 55.0, 25.4, 105, 527_900, "PHEV"));
        // ── VW:s laddhybrider bytte generation 2024, och siffrorna nastan FORDUBBLADES ──
        //
        // Raderna "Volkswagen Passat GTE" (13 kWh / 67 km) och "Volkswagen Tiguan PHEV"
        // (13 / 63) ar B8- respektive forra Tiguan-generationen. Skarpt i drift 2026-09-20 fick
        // ett 2026-kort for "Passat Sportscombi Edition eHybrid" chipsen 13 kWh (67 km) - forra
        // bilens halva rackvidd pa en ny bil.
        //
        // De GAMLA raderna star kvar och rors inte: begagnatmarknaden ar full av dem, och de ar
        // ratt svar for en 2019-annons. Arsmodellen skiljer generationerna at via
        // EvSpecService.GENERATION (PASSAT_GEN2 / TIGUAN_GEN2, fromYear 2024) - se den for varfor
        // bara den nya raden behover en tagg.
        //
        // Kallor: Volkswagen Sveriges egna pressmeddelanden. Passat eHybrid (2024-03): 19,7 kWh
        // netto, "upp till 131 km" WLTP med Business 131 / Elegance 130 / R-Line 123, 11 kW AC
        // (tidigare 3,6) och 50 kW DC, fran 529 900 kr. Tiguan eHybrid (2024-03): samma paket,
        // 127 km for 204 hk och 118 km for 272 hk, fran 514 900 kr.
        // RACKVIDDEN AR DEN LAGSTA MARKET LISTAR, samma regel som for Kia Ceed och Terramar:
        // kortet ska inte lova mer an det svagaste utforandet haller.
        if (!existing.contains("Volkswagen Passat eHybrid"))
            extras.add(new EvSpec("Volkswagen Passat eHybrid", 11.0, 50.0, 25.7, 123, 529_900, "PHEV"));
        if (!existing.contains("Volkswagen Tiguan eHybrid"))
            extras.add(new EvSpec("Volkswagen Tiguan eHybrid", 11.0, 50.0, 25.7, 118, 514_900, "PHEV"));
        // Audi A3:s TREDJE laddhybridgeneration (2025+), vid sidan av "Audi A3 PHEV" som ar
        // 40 TFSI e 2020-2024. Audi bytte till 1.5 TFSI evo2 och samma 25,7 kWh-paket som
        // resten av koncernen: "gross capacity 25.7 kWh, net 19.7 kWh" och "electric range
        // increased to up to 143 kilometers in the WLTP cycle". Audi Sverige anger DC upp till
        // 50 kW och 498 000 kr for 40 TFSI e Proline.
        //
        // A3:s FORSTA generation (A3 Sportback e-tron 2014-2018, 8,8 kWh / ca 50 km) far
        // MEDVETET ingen rad: dess namn bar inget drivlineord som DRIVLINEORD kanner igen, sa
        // raden hade matchat en vanlig bensin-"Audi A3 Sportback" och gett den ett batteri -
        // samma hal som bensin-Formentor hade. Det ar den bil golvet 179 900 kr i
        // PHEV_PRICE_FLOOR_KR gar pa, sa ett 2017-kort far tills vidare 40 TFSI e:s siffror.
        if (!existing.contains("Audi A3 e-hybrid"))
            extras.add(new EvSpec("Audi A3 e-hybrid",        11.0, 50.0, 25.7, 143, 498_000, "PHEV"));
        if (!existing.contains("Kia Niro PHEV"))
            extras.add(new EvSpec("Kia Niro PHEV",            3.3, 0.0,  8.9,  58, 290_000, "PHEV"));
        // Kia Ceed SW Plug-in Hybrid — TRE namnformer, av samma skäl som Volvos PHEV/T8-par
        // (se EvSpecServiceTest.laddhybridensTvaNamnTackerVarsinTitelform). AI:n skriver
        // "Kia Ceed SW PHEV", Kia och Blockets annonser skriver "Ceed Sportswagon Plug-in
        // Hybrid", och en naken "Kia Ceed Plug-in Hybrid" förekommer också. Ordmatchningen är
        // ordmängd mot ordmängd, så "sw" i radnamnet stänger ute den form som saknar ordet.
        //
        // TALEN ÄR UR KIA SVERIGES EGEN PRODUKTFAKTA (kia-sweden-ceed-sw-plug-in-specification.pdf,
        // gäller fr.o.m. 2026-10-01): batterikapacitet 8,9 kWh, "Max räckvidd på enbart eldrift
        // (km) (enligt WLTP): 16" 50 / 17" 47", systemeffekt 141 hk. **50 km, inte 60** — 60 km
        // är NEDC-erans marknadsföringssiffra och står fortfarande i tredjepartsartiklar.
        // 16-tummaren är standard på Action och Advance, så 50 är den siffra flest bilar bär.
        // Laddeffekten står inte som kW i bladet utan som laddtid ("ca 2 tim 15 min" på AC),
        // vilket ger 3,3 kW — samma laddare som Kia Niro PHEV, som delar drivlina.
        //
        // PRISET ÄR SISTA SVENSKA LISTPRISET, inte ett aktuellt: Ceed står INTE längre i Kias
        // prislista (2026-09-01–09-30 — modellen är ersatt av K4 SW). Bilen är alltså en ren
        // begagnatmodell nu, och det är ingen uteslutningsgrund: 49 annonser under 10 000 mil,
        // golv 179 000 kr (se GroqService.PHEV_PRICE_FLOOR_KR).
        if (!existing.contains("Kia Ceed SW PHEV"))
            extras.add(new EvSpec("Kia Ceed SW PHEV",         3.3, 0.0,  8.9,  50, 380_000, "PHEV"));
        if (!existing.contains("Kia Ceed Sportswagon PHEV"))
            extras.add(new EvSpec("Kia Ceed Sportswagon PHEV", 3.3, 0.0, 8.9,  50, 380_000, "PHEV"));
        if (!existing.contains("Kia Ceed PHEV"))
            extras.add(new EvSpec("Kia Ceed PHEV",            3.3, 0.0,  8.9,  50, 380_000, "PHEV"));
        if (!existing.contains("Hyundai Ioniq PHEV"))
            extras.add(new EvSpec("Hyundai Ioniq PHEV",       3.3, 0.0,  8.9,  52, 280_000, "PHEV"));
        if (!existing.contains("Ford Kuga PHEV"))
            extras.add(new EvSpec("Ford Kuga PHEV",           3.7, 0.0, 14.4,  56, 380_000, "PHEV"));
        if (!existing.contains("Ford Explorer PHEV"))
            extras.add(new EvSpec("Ford Explorer PHEV",       3.7, 0.0, 13.6,  42, 580_000, "PHEV"));
        if (!existing.contains("Audi Q5 PHEV"))
            extras.add(new EvSpec("Audi Q5 PHEV",             7.4, 0.0, 14.4,  48, 650_000, "PHEV"));
        if (!existing.contains("Audi A3 PHEV"))
            extras.add(new EvSpec("Audi A3 PHEV",             3.7, 0.0, 13.0,  48, 420_000, "PHEV"));
        if (!existing.contains("BMW 530e"))
            extras.add(new EvSpec("BMW 530e",                 3.7, 0.0, 12.0,  53, 680_000, "PHEV"));
        if (!existing.contains("Peugeot 308 PHEV"))
            extras.add(new EvSpec("Peugeot 308 PHEV",        7.4, 0.0, 12.4,  58, 360_000, "PHEV"));
        if (!existing.contains("Mercedes E 300e"))
            extras.add(new EvSpec("Mercedes E 300e",          3.7, 0.0, 13.5,  50, 710_000, "PHEV"));
        if (!existing.contains("Volvo S60 PHEV"))
            extras.add(new EvSpec("Volvo S60 PHEV",           3.7, 0.0, 11.6,  57, 530_000, "PHEV"));
        if (!existing.contains("Volvo S60 T8"))
            extras.add(new EvSpec("Volvo S60 T8",             3.7, 0.0, 11.6,  57, 530_000, "PHEV"));
        // Alias: AI returns "PHEV" but we stored "Plug-in"
        if (!existing.contains("Toyota RAV4 PHEV"))
            extras.add(new EvSpec("Toyota RAV4 PHEV",         3.3, 0.0, 18.1,  75, 480_000, "PHEV"));
        if (!existing.contains("Toyota Prius PHEV"))
            extras.add(new EvSpec("Toyota Prius PHEV",        3.3, 0.0,  8.8,  69, 380_000, "PHEV"));
        // Hyundai Kona (exists as EV and mild hybrid, AI sometimes calls it PHEV)
        if (!existing.contains("Hyundai Kona PHEV"))
            extras.add(new EvSpec("Hyundai Kona PHEV",        3.3, 0.0,  8.9,  58, 290_000, "PHEV"));
        if (!existing.contains("Hyundai Kona Electric"))
            extras.add(new EvSpec("Hyundai Kona Electric",   11.0, 100.0, 64.8, 484, 400_000));
        // Other common PHEVs
        if (!existing.contains("Renault Captur PHEV"))
            extras.add(new EvSpec("Renault Captur PHEV",      7.4, 0.0,  9.8,  50, 320_000, "PHEV"));
        if (!existing.contains("Volkswagen Tiguan PHEV"))
            extras.add(new EvSpec("Volkswagen Tiguan PHEV",   3.6, 0.0, 13.0,  63, 490_000, "PHEV"));
        if (!existing.contains("Seat Leon PHEV"))
            extras.add(new EvSpec("Seat Leon PHEV",           3.6, 0.0, 13.0,  60, 350_000, "PHEV"));

        // Polestar 4 SUV — EGEN bil, inte en utrustningsnivå på Polestar 4. Avslöjad i september
        // 2026 med svenskt pris (634 000 kr bakhjulsdriven, 664 000 kr fyrhjulsdriven) och samma
        // 100 kWh-batteri i båda. Raden finns för att fem insikter (1396-1399, 1409) namnger
        // SUV:en och saknade kort helt: utan namnet i ev_spec bygger /api/cars inget kort, och
        // {@code carModel = "4 SUV"} kunde bara nå golvet. Kortas modellnamnet i stället till
        // "4" landar bagagevolym och pris på kupén, som har 526/1 536 l och eget pris.
        if (!existing.contains("Polestar 4 SUV"))
            extras.add(new EvSpec("Polestar 4 SUV",          22.0, 200.0, 100.0, 630, 634_000));

        if (!extras.isEmpty()) evSpecRepo.saveAll(extras);
    }

    /** Nattsynken har lagt in namnet utan volym. Bara dessa fylls i: andra tomma rader kan vara tömda med flit. */
    static final java.util.Set<String> FYLL_TOM_BAGAGERAD = java.util.Set.of("Maxus Euniq 6");

    /** Bagagevolym med sidan talet står på. Max 0 = okänd. */
    record Bagagerad(String namn, int liter, int max, String kalla) {}

    /**
     * Ifyllda för hand 2027-01-01 när auto-data stängt. Raderna fylls bara när volymen är tom, så en befintlig siffra skrivs aldrig
     * över. Skiljer sig årgång eller kaross gäller det lägre talet; kommentaren säger vilken bil det är.
     */
    static final java.util.List<Bagagerad> BAGAGE_MED_KALLA = java.util.List.of(
            new Bagagerad("SEAT tarraco", 760, 1920, "https://cararac.com/trunk_capacity/seat/tarraco.html"), // maxtalet står inte på sidan
            new Bagagerad("Kia proceed", 594, 1545, "https://www.parkers.co.uk/kia/proceed/review/practicality/"), // maxtalet står inte på sidan
            new Bagagerad("Honda ZR-V", 380, 1312, "https://www.autoexpress.co.uk/honda/zr-v"),
            new Bagagerad("Opel insignia", 490, 1450, "https://www.parkers.co.uk/vauxhall/insignia/review/practicality/"),
            new Bagagerad("Citroen C3 Picasso", 385, 0, "https://www.parkers.co.uk/citroen/c3-picasso/review/practicality/"),
            new Bagagerad("Hyundai i40", 525, 0, "https://www.parkers.co.uk/hyundai/i40/review/practicality/"),
            new Bagagerad("Volkswagen e-Golf", 341, 1231, "https://www.autoexpress.co.uk/volkswagen/e-golf"), // maxtalet står inte på sidan
            new Bagagerad("Volkswagen Golf Alltrack", 605, 1620, "https://www.carsales.com.au/editorial/details/volkswagen-golf-alltrack-2015-review-50884"),
            new Bagagerad("Citroen C4 Cactus", 348, 1170, "https://autotijd.be/en/dimensions/citroen/c4-cactus/12-puretech-110-hp-1175"),
            new Bagagerad("MG S5 EV", 453, 1441, "https://www.autoexpress.co.uk/mg/mgs5"),
            new Bagagerad("MG S5", 453, 1441, "https://www.autoexpress.co.uk/mg/mgs5"),
            new Bagagerad("Kia Venga", 440, 1253, "https://www.parkers.co.uk/kia/venga/review/practicality/"),
            new Bagagerad("Citroen DS3", 285, 980, "https://www.carbuyer.co.uk/ds/3/practicality"),
            new Bagagerad("Suzuki S-CROSS", 430, 0, "https://www.autoexpress.co.uk/suzuki/s-cross"),
            new Bagagerad("Ford Mondeo", 525, 1437, "https://www.carbuyer.co.uk/ford/mondeo/practicality"), // maxtalet står inte på sidan
            new Bagagerad("Ford Mondeo Hybrid", 383, 0, "https://www.autoexpress.co.uk/ford/mondeo"),
            new Bagagerad("Volkswagen CC", 452, 0, "https://www.parkers.co.uk/volkswagen/cc/review/practicality/"),
            new Bagagerad("Opel Meriva", 350, 1410, "https://cararac.com/trunk_capacity/opel/meriva.html"), // maxtalet står inte på sidan
            new Bagagerad("Peugeot 407", 407, 0, "https://www.parkers.co.uk/peugeot/407/review/practicality/"),
            new Bagagerad("Peugeot 107", 139, 751, "https://www.autoexpress.co.uk/peugeot/107"),
            new Bagagerad("Citroen C1", 139, 712, "https://cararac.com/trunk_capacity/citroen/c1.html"), // maxtalet står inte på sidan
            new Bagagerad("Citroen C4 Grand Picasso", 576, 0, "https://www.parkers.co.uk/citroen/grand-c4-picasso/estate-2007/20i-16v-vtr-plus-5d-egs/specs/"),
            new Bagagerad("Citroen C3 Aircross", 410, 1289, "https://www.just-auto.com/features/interior-design-and-technology-citroen-c3-aircross-2/"),
            new Bagagerad("Citroen C4", 380, 1250, "https://www.carbuyer.co.uk/citroen/c4/practicality"),
            new Bagagerad("Citroen C5", 439, 0, "https://www.parkers.co.uk/citroen/c5/review/practicality/"),
            new Bagagerad("Kia Optima", 505, 0, "https://www.autoexpress.co.uk/kia/optima"),
            new Bagagerad("Kia Optima PHEV", 307, 0, "https://www.carbuyer.co.uk/kia/optima/practicality"),
            new Bagagerad("Nissan NOTE", 280, 1332, "https://cararac.com/trunk_capacity/nissan/note.html"), // maxtalet står inte på sidan
            new Bagagerad("Subaru Levorg", 522, 1446, "https://www.parkers.co.uk/subaru/levorg/review/practicality/"),
            new Bagagerad("Alfa Romeo Giulietta", 350, 1045, "https://www.carbuyer.co.uk/alfa-romeo/giulietta/practicality"),
            new Bagagerad("Skoda Roomster", 450, 1555, "https://www.parkers.co.uk/skoda/roomster/review/practicality/"), // maxtalet står inte på sidan
            new Bagagerad("Mercedes GLK", 450, 1550, "https://kofferraum.org/en-gb/boot-dimensions/mercedes-benz/glk/"),
            new Bagagerad("Mercedes CLA", 460, 0, "https://www.parkers.co.uk/mercedes-benz/cla/coupe-2019/used-review/practicality/"),
            new Bagagerad("Chevrolet Cruze", 413, 883, "https://www.parkers.co.uk/chevrolet/cruze/review/practicality/"),
            new Bagagerad("Toyota GT86", 237, 0, "https://www.parkers.co.uk/toyota/gt86/review/practicality/"),
            new Bagagerad("Suzuki SX4", 270, 625, "https://www.autoexpress.co.uk/suzuki/sx4"),
            new Bagagerad("Suzuki Grand Vitara", 398, 758, "https://www.autoexpress.co.uk/suzuki/grand-vitara"),
            new Bagagerad("Saab 9-3X", 419, 1287, "https://parkers.co.uk/saab/9-3/x/review/practicality"),
            new Bagagerad("Volvo 850", 445, 0, "https://cararac.com/trunk_capacity/volvo/850.html"), // sedan
            new Bagagerad("Volvo 855", 455, 0, "https://cararac.com/trunk_capacity/volvo/850.html"), // kombin
            new Bagagerad("Saab 9000", 487, 0, "https://cararac.com/trunk_capacity/saab/9000.html"), // CS; äldre 625
            new Bagagerad("MG EHS", 441, 1291, "https://www.fiches-auto.fr/essai-ehs/test-778-2083-vie-a-bord-ehs.php"), // 2024-; äldre 448/1375
            new Bagagerad("Renault Scenic", 410, 0, "https://www.rac.co.uk/drive/car-reviews/renault/scenic/scenic-2003-2009"), // 2003-2009; 2009- har 555
            new Bagagerad("Renault GRAND SCENIC", 550, 0, "https://www.fiches-auto.fr/essai-scenic-2/test-74-458-vie-a-bord.php"), // 2004-2009; 2016- har 596
            new Bagagerad("Citroen C4 Picasso", 500, 1734, "https://www.netcarshow.com/citroen/2007-c4_picasso/"), // 2007-2013; senare 537
            new Bagagerad("Citroen C4 Spacetourer", 537, 1851, "https://www.carbuyer.co.uk/citroen/c4-spacetourer/practicality"),
            new Bagagerad("Citroen C4 X", 510, 1360, "https://autoexpress.co.uk/citroen/c4/362854/citroen-c4-x-review-reasonably-priced-rather-quirky-family-car"),
            new Bagagerad("Citroen Berlingo", 675, 3000, "https://www.carbuyer.co.uk/reviews/citroen/berlingo/multispace/9086/practicality"), // 2008-2018
            new Bagagerad("Citroen C2", 193, 0, "https://parkers.co.uk/citroen/c2/review/practicality"),
            new Bagagerad("Peugeot Partner", 640, 2800, "https://parkers.co.uk/peugeot/partner-tepee/review/practicality"), // Tepee; Auto Express anger 675/3000
            new Bagagerad("Audi TT", 250, 0, "https://parkers.co.uk/audi/tt/rs/review/practicality"), // roadster 2006-2014; kupé 270-305
            new Bagagerad("Audi A2", 390, 0, "https://en.wikipedia.org/wiki/Audi_A2"), // 2000-2005
            new Bagagerad("Toyota GR86", 226, 0, "https://www.parkers.co.uk/toyota/gr86/review/practicality/"),
            new Bagagerad("Subaru BRZ", 201, 0, "https://www.carsguide.com.au/toyota/gr-86/vs/subaru-brz"), // annan uppgift 237
            new Bagagerad("Toyota Supra", 290, 0, "https://www.parkers.co.uk/toyota/gr-supra/review/practicality/"), // 2019-
            new Bagagerad("Alpine A110", 196, 0, "https://www.automobiledimension.com/sports-cars.php"), // fram och bak ihop
            new Bagagerad("Opel Vectra", 460, 0, "https://auto.ru/catalog/cars/opel/vectra/specifications/obem-bagazhnika/"), // lägsta av alla karosser; C har 500-530
            new Bagagerad("Mercedes CLS", 505, 0, "https://cararac.com/trunk_capacity/mercedes-benz/cls.html"), // 2004-2010; senare 520
            new Bagagerad("Mercedes SLK", 300, 0, "https://parkers.co.uk/mercedes-benz/slk/roadster-2004/used-review/practicality"), // 2004-2011, tak uppe
            new Bagagerad("Mercedes CLE", 385, 0, "https://www.theaa.com/cars/reviews/mercedes/cle"), // cabriolet, tak uppe; kupé 420
            new Bagagerad("Mercedes ML-Klass", 613, 0, "https://cararac.com/trunk_capacity/mercedes-benz/ml.html"), // 1998-2000; senare 633-690
            new Bagagerad("Mercedes M-Klass", 613, 0, "https://cararac.com/trunk_capacity/mercedes-benz/ml.html"), // samma bil som ML
            new Bagagerad("Mercedes GL", 680, 2300, "https://parkers.co.uk/mercedes-benz/gl-class/amg/review/practicality"), // femsitsigt läge
            new Bagagerad("Mazda CX-7", 455, 0, "https://www.parkers.co.uk/mazda/cx-7/review/practicality/"), // maxtalet skiljer 744-1348 mellan källor
            new Bagagerad("Seat ALTEA", 409, 0, "https://www.autoexpress.co.uk/seat/altea/16623/seat-altea"), // inte XL
            new Bagagerad("Jaguar X-Type", 445, 0, "https://parkers.co.uk/jaguar/x-type/estate-2004/22d-s-5d/specs"), // kombi; sedan 452
            new Bagagerad("Jaguar XJ", 470, 0, "https://parkers.co.uk/jaguar/xj/saloon-2003/used-review/practicality"), // 2003-2009; senare 478-520
            new Bagagerad("Smart FORTWO", 220, 0, "https://cararac.com/trunk_capacity/smart/fortwo.html"), // 2007-2014; senare 260
            new Bagagerad("Hyundai Grand Santa Fe", 634, 0, "https://automobiledimension.com/model/hyundai/grand-santa-fe"), // femsitsigt läge
            new Bagagerad("Jeep Cherokee", 412, 1267, "https://parkers.co.uk/jeep/cherokee/review/practicality"), // 2014-2019
            new Bagagerad("Jeep Wrangler Unlimited", 498, 0, "https://parkers.co.uk/jeep/wrangler-unlimited/4x4-2018/36-v6-jk-edition-4dr-auto-4d/specs"), // JK; 2018- har 533
            new Bagagerad("Chevrolet Aveo", 220, 653, "https://www.autoexpress.co.uk/chevrolet/aveo"), // 2008-2011; senare 290/653
            new Bagagerad("Honda FR-V", 439, 0, "https://parkers.co.uk/honda/fr-v/hatchback-2004/18-i-vtec-ex-5d/specs"),
            new Bagagerad("Honda CR-Z", 225, 401, "https://www.autoexpress.co.uk/honda/cr-z"),
            new Bagagerad("Nissan Almera", 355, 0, "https://www.parkers.co.uk/nissan/almera/hatchback-2000/18-16v-sxe-5d/specs/"), // 2000-2006
            new Bagagerad("MINI One", 150, 0, "https://cararac.com/trunk_capacity/mini/hatch.html"), // 2001-2006; senare 160 och 211
            new Bagagerad("BMW 6-Serie", 350, 0, "https://parkers.co.uk/bmw/6-series/convertible/review/practicality"), // cabriolet, tak uppe; kupé 460
            new Bagagerad("BMW 8-Serie", 350, 0, "https://parkers.co.uk/bmw/8-series/convertible/review/practicality"), // cabriolet, tak uppe; kupé 420
            new Bagagerad("Lexus GS", 451, 0, "https://www.parkers.co.uk/lexus/gs/review/practicality/"),
            new Bagagerad("Lexus ES", 454, 0, "https://www.carbuyer.co.uk/lexus/es/practicality"),
            new Bagagerad("Lexus LS", 430, 0, "https://mag.lexus.co.uk/suv-boot-space"),
            new Bagagerad("Alfa Romeo GT", 320, 0, "https://www.parkers.co.uk/alfa-romeo/gt/coupe-2004/20-jts-cloverleaf-2d/specs/"),
            new Bagagerad("Peugeot 406", 430, 0, "https://goauto.com.au/amp/peugeot/406/st-hdi-sedan/2002-04-26/36704.html"), // sedan
            new Bagagerad("Peugeot 607", 481, 0, "https://www.auto-abc.eu/compare/Peugeot-406-v21631-vs-Peugeot-607-v20097"),
            new Bagagerad("BYD Han", 410, 0, "https://greencarscompare.com/global/car/byd-han-awd-2023/faq/"),
            new Bagagerad("Ford Explorer EV", 445, 1417, "https://autoexpress.co.uk/ford/explorer/365474/ford-explorer-boot-space-comfort-practicality"), // AWD; RWD 470/1460
            new Bagagerad("Renault 5 E-Tech", 326, 1000, "https://www.renault.ie/electric-vehicles/r5-e-tech-electric/dimensions.html"), // maxtalet från ev-database-raderna
            new Bagagerad("Mercedes EQA250+", 340, 1320, "https://ev-database.org/imp/car/1985/Mercedes-Benz-EQA-250plus"), // talet ej kontrollerat mot sidan (429)
            new Bagagerad("Mercedes EQA300", 340, 1320, "https://ev-database.org/car/2987/Mercedes-Benz-EQA-300-4MATIC"), // talet ej kontrollerat mot sidan (429)
            new Bagagerad("Mercedes EQE300", 430, 0, "https://ev-database.org/car/3239/Mercedes-Benz-EQE-300"), // talet ej kontrollerat mot sidan (429)
            new Bagagerad("Mercedes EQE350", 430, 0, "https://ev-database.org/car/1899/Mercedes-EQE-350-4MATIC"), // talet ej kontrollerat mot sidan (429)
            new Bagagerad("Mercedes EQE350 SUV", 520, 1675, "https://ev-database.org/car/2046/Mercedes-EQE-SUV-350plus")); // talet ej kontrollerat mot sidan (429)

    void seedCargoSpecs() {
        java.util.List<CargoSpec> uteslutna = cargoRepo.findAll().stream()
                .filter(r -> com.caradvice.scraper.CargoSpecSyncService.arUteslutet(r.getCarName())).toList();
        if (!uteslutna.isEmpty()) cargoRepo.deleteAll(uteslutna);
        java.util.List<CargoSpec> rader = cargoRepo.findAll();
        java.util.Set<String> existing = rader.stream()
                .map(CargoSpec::getCarName).collect(java.util.stream.Collectors.toSet());

        // name, standard liters, max liters (seats folded, 0 = unknown)
        Object[][] data = {
            // === Elbilar ===
            { "Volvo EX30",              318,  904 },
            { "Volvo EX40",              419,  1295 },
            { "Volvo C40",               413,  1205 },
            { "Volvo EX60",              450,  1300 },
            { "Volvo EX90",              310,  1915 },
            { "Kia EV3",                 460,  1300 },
            { "Kia EV4",                 435,  1415 },
            { "Kia EV6",                 490,  1300 },
            { "Kia EV9",                 333,  2318 },
            { "Hyundai IONIQ 5",         527,  1587 },
            { "Hyundai IONIQ 6",         401,  0    },
            { "Hyundai Ioniq Electric",  357,  0    },
            { "Tesla Model 3",           594,  0    },
            { "Tesla Model Y",           854,  2158 },
            { "Volkswagen ID.3",         385,  1267 },
            { "Volkswagen ID.4",         543,  1575 },
            { "Volkswagen ID.7",         532,  1586 },
            { "Polestar 2",              405,  1095 },
            { "Polestar 3",              484,  1411 },
            { "BMW i4",                  470,  1290 },
            { "BMW iX1",                 490,  1495 },
            { "BMW iX3",                 510,  1560 },
            { "BMW iX",                  500,  1750 },
            { "Audi Q4 e-tron",          520,  1490 },
            { "Mercedes EQA",            340,  1320 },
            { "Mercedes EQB",            495,  1710 },
            { "MG4",                     363,  1177 },
            { "BYD Dolphin",             345,  1310 },
            { "BYD Atto 3",              440,  1340 },
            { "Dacia Spring",            308,  1004 },
            // === Laddhybrider ===
            { "Volvo XC60 Recharge",     477,  1432 },
            { "Volvo XC90 Recharge",     249,  1856 },
            { "Volvo V60 Recharge",      454,  1441 },
            { "Toyota RAV4 PHEV",        520,  1604 },
            { "Toyota Prius PHEV",       217,  0    },
            { "Kia Niro PHEV",           349,  1342 },
            { "Kia Sportage PHEV",       587,  1650 },
            { "Hyundai Tucson PHEV",     558,  1795 },
            { "Hyundai Kona PHEV",       374,  1296 },
            { "BMW 330e",                375,  0    },
            { "BMW 530e",                410,  0    },
            { "BMW X5 45e",              650,  1870 },
            { "Mitsubishi Outlander PHEV", 477, 1602 },
            { "Mercedes GLC 300e",       620,  1640 },
            { "Mercedes E 300e",         430,  0    },
            { "Volkswagen Golf GTE",     272,  1270 },
            { "Volkswagen Passat GTE",   586,  1769 },
            { "Volkswagen Tiguan PHEV",  615,  1655 },
            { "Audi Q5 PHEV",            520,  1520 },
            { "Audi A3 PHEV",            325,  1145 },
            { "Ford Kuga PHEV",          556,  1534 },
            { "Ford Explorer PHEV",      800,  2274 },
            { "Peugeot 308 PHEV",        412,  1271 },
            { "Renault Captur PHEV",     379,  1275 },
            { "Seat Leon PHEV",          380,  1301 },
            { "Skoda Octavia iV",        600,  1700 },
            { "Cupra Formentor e-Hybrid", 420, 1483 },
            // === Bensin / Diesel / Mild-hybrid ===
            { "Volvo XC60",              505,  1432 },
            { "Volvo XC90",              316,  1856 },
            { "Volvo V90",               560,  1526 },
            { "Volvo V60",               529,  1441 },
            { "Toyota RAV4",             580,  1604 },
            { "Toyota Corolla",          361,  1354 },
            { "Toyota Yaris",            286,  768  },
            { "Volkswagen Golf",         381,  1270 },
            { "Volkswagen Passat",       650,  1769 },
            { "Volkswagen Tiguan",       615,  1655 },
            { "Skoda Octavia",           600,  1700 },
            { "Skoda Superb",            625,  1800 },
            { "BMW 3-serien",            480,  1510 },
            { "BMW 5-serien",            520,  1700 },
            { "BMW X3",                  550,  1600 },
            { "BMW X5",                  650,  1870 },
            { "Mercedes C-klass",        455,  1510 },
            { "Mercedes E-klass",        490,  1610 },
            { "Mercedes GLC",            620,  1640 },
            { "Audi A4",                 480,  1495 },
            { "Audi A3",                 325,  1145 },
            { "Audi Q5",                 520,  1520 },
            { "Hyundai Tucson",          558,  1795 },
            { "Hyundai Kona",            374,  1296 },
            { "Kia Sportage",            587,  1650 },
            { "Seat Leon",               380,  1301 },
            { "Ford Kuga",               556,  1534 },
            { "Ford Focus",              375,  1354 },
            { "Mazda CX-5",              442,  1648 },
            { "Renault Kadjar",          472,  1478 },
            // === Elbilar (saknade) ===
            { "Tesla Model S",           793,  0    },
            { "Volkswagen ID.5",         549,  1561 },
            { "Volkswagen ID.Buzz",     1121,  2205 },
            { "Audi Q6 e-tron",          526,  1529 },
            { "Audi Q8 e-tron",          569,  1665 },
            { "Kia Niro EV",             475,  1447 },
            { "Polestar 4",              526,  1536 },
            { "Mercedes EQC",            500,  1460 },
            { "Mercedes EQE",            430,  0    },
            { "Mercedes EQS",            610,  1770 },
            { "Ford Mustang Mach-E",     402,  1420 },
            { "MG ZS EV",               448,  1166 },
            { "MG5",                     578,  1456 },
            { "MG Marvel R",             357,  1396 },
            // 754 l i NAF:s test, 1 388 l med fällda säten enligt elektroauto-news.net
            { "Maxus Euniq 6",           754,  1388 },
            { "Toyota bZ4X",             452,  1589 },
            { "Cupra Born",              385,  1267 },
            { "Renault Megane E-Tech",   440,  1332 },
            { "Renault Zoe",             338,  0    },
            { "Nissan Ariya",            415,  1440 },
            { "Nissan Leaf",             435,  1176 },
            { "Fiat 500e",               185,  0    },
            { "Xpeng G6",               571,  1374 },
            { "Škoda Enyaq iV",          585,  1710 },
            { "Škoda Elroq",             470,  1580 },
            { "Hyundai Kona Electric",   466,  1248 },
            { "BMW i5",                  490,  1700 },
            // === Bensin / Diesel (saknade) ===
            { "Dacia Sandero",           328,  1108 },
            { "Volkswagen Polo",         351,  1079 },
            { "Renault Clio",            391,  1146 },
            { "Peugeot 308",             412,  1271 },
            { "Honda CR-V",              589,  1694 },
            { "Nissan Qashqai",          504,  1585 },
            { "Mazda CX-30",             430,  1406 },
            { "Toyota C-HR",             377,  0    },
            { "Volkswagen T-Roc",        445,  1290 },
            { "Seat Arona",              400,  1280 },
            // === Tillagda: saknade i frikomp-listan ===
            { "Audi Q2",                 355,  1050 },
            { "Audi A6",                 530,  1680 },
            { "BMW 1-serie",             380,  1200 },
            { "BMW X1",                  540,  1600 },
            { "Dacia Duster",            472,  1623 },
            { "Dacia Jogger",            708,  1819 },
            { "Honda Civic",             410,  1267 },
            { "Honda Jazz",              304,  1205 },
            { "Hyundai i20",             352,  1165 },
            { "Hyundai i30",             395,  1301 },
            { "Hyundai Santa Fe",        571,  1652 },
            { "Kia Ceed",                395,  1301 },
            { "Kia Picanto",             255,  1010 },
            { "Kia Rio",                 325,  1155 },
            { "Kia Stonic",              352,  1165 },
            { "Kia Niro",                475,  1447 },
            { "Mazda2",                  280,   950 },
            { "Mazda3",                  358,  1026 },
            { "Mazda6",                  474,  1443 },
            { "Mazda MX-5",              127,     0 },
            { "Mini Cooper",             211,   731 },
            { "Mini Countryman",         450,  1390 },
            { "Opel Astra",              422,  1250 },
            { "Opel Corsa",              309,  1118 },
            { "Opel Grandland",          514,  1645 },
            { "Opel Mokka-e",            310,  1060 },
            { "Peugeot 208",             311,  1106 },
            { "Peugeot 2008",            434,  1467 },
            { "Peugeot e-208",           265,  1050 },
            { "Peugeot e-2008",          434,  1467 },
            { "Renault Arkana",          513,  1274 },
            { "Seat Ateca",              510,  1505 },
            { "Seat Ibiza",              355,  1165 },
            { "Skoda Fabia",             380,  1190 },
            { "Skoda Kamiq",             400,  1395 },
            { "Skoda Karoq",             521,  1630 },
            { "Skoda Kodiaq",            765,  2065 },
            { "Skoda Scala",             467,  1410 },
            { "Subaru Forester",         520,  1779 },
            { "Subaru Outback",          522,  1848 },
            { "Subaru XV",               385,  1270 },
            { "Suzuki Jimny",             85,   377 },
            { "Suzuki Swift",            265,   947 },
            { "Suzuki Vitara",           375,  1281 },
            { "Toyota Aygo X",           231,   829 },
            { "Toyota Yaris Cross",      397,  1190 },
            { "Toyota Hilux",            535,     0 },
            { "Toyota Land Cruiser",     500,  1478 },
            { "Toyota Corolla PHEV",     361,  1354 },
            { "Volkswagen Arteon",       563,  1632 },
            { "Volkswagen T-Cross",      385,  1281 },
            { "Volvo S60",               442,     0 },
            { "Volvo S60 Recharge",      442,     0 },
            { "Volvo XC40",              460,  1336 },
            { "Volvo V40",               335,     0 },
            { "Renault Captur",          422,  1235 },
            { "Mercedes A-Klass",        370,  1200 },
            { "Mercedes GLA",            421,  1235 },
            { "MG HS",                   448,  1556 },
            { "MG ZS",                   448,  1166 },
            { "Nissan Qashqai",          504,  1585 },
            { "Ford Fiesta",             292,  1093 },
            { "Ford Puma",               456,  1216 },
        };

        java.util.List<CargoSpec> toSave = new java.util.ArrayList<>();
        for (Object[] row : data) {
            String name = (String) row[0];
            if (!existing.contains(name)) {
                toSave.add(new CargoSpec(name, (Integer) row[1], (Integer) row[2]));
            } else if (FYLL_TOM_BAGAGERAD.contains(name)) {
                rader.stream().filter(r -> name.equals(r.getCarName()) && r.getCargoLiters() == null).forEach(r -> {
                    r.setCargoLiters((Integer) row[1]);
                    r.setCargoMaxLiters((Integer) row[2]);
                    toSave.add(r);
                });
            }
        }
        for (Bagagerad b : BAGAGE_MED_KALLA) {
            if (!existing.contains(b.namn())) {
                toSave.add(new CargoSpec(b.namn(), b.liter(), b.max()));
                continue;
            }
            rader.stream().filter(r -> b.namn().equals(r.getCarName()) && r.getCargoLiters() == null).forEach(r -> {
                r.setCargoLiters(b.liter());
                r.setCargoMaxLiters(b.max());
                toSave.add(r);
            });
        }
        // Nattrutinens rader fyller bara tomma namn som redan finns: ett felstavat namn ska inte bli en ny bil.
        for (Bagagerad b : bagageUrFil()) {
            rader.stream().filter(r -> b.namn().equals(r.getCarName()) && (r.getCargoLiters() == null
                    || r.getCargoLiters().equals(RATTAD_BAGAGE.get(b.namn())))).forEach(r -> {
                r.setCargoLiters(b.liter());
                r.setCargoMaxLiters(b.max());
                toSave.add(r);
            });
        }
        if (!toSave.isEmpty()) cargoRepo.saveAll(toSave);
    }

    /** Bil → volymen som låg fel i drift. Den byts mot talet i filen; alla andra befintliga volymer lämnas. */
    static final java.util.Map<String, Integer> RATTAD_BAGAGE = java.util.Map.of("Nissan Patrol", 308, "Toyota Auris", 926, "Nissan X-Trail", 177);

    static final String BAGAGE_RESURS = "morgonfix/bagage.json";

    /** Raderna nattrutinen googlat fram (docs/nattrutin.md avsnitt 26). En ogiltig rad hoppas över, resten används. */
    static List<Bagagerad> bagageUrFil() {
        try (var in = DataLoader.class.getClassLoader().getResourceAsStream(BAGAGE_RESURS)) {
            if (in == null) return List.of();
            List<Bagagerad> ut = new java.util.ArrayList<>();
            for (var r : new tools.jackson.databind.ObjectMapper().readTree(in).path("rader")) {
                Bagagerad b = new Bagagerad(r.path("bil").asString(""), r.path("liter").asInt(0),
                        r.path("max").asInt(0), r.path("kalla").asString(""));
                String fel = bagagefel(b);
                if (fel == null) ut.add(b);
                else log.warn("{}: {} hoppas över: {}", BAGAGE_RESURS, b.namn(), fel);
            }
            return ut;
        } catch (Exception e) {
            log.warn("{} kunde inte läsas: {}", BAGAGE_RESURS, e.getMessage());
            return List.of();
        }
    }

    /** Vad som är fel med raden, eller null. Parkers och Cararac förbjuder automatisk hämtning i sina villkor. */
    static String bagagefel(Bagagerad b) {
        if (b.namn().isBlank()) return "bil saknas";
        if (b.liter() < 50 || b.liter() > 1500) return "liter utanför 50-1500";
        if (b.max() != 0 && (b.max() <= b.liter() || b.max() > 6000)) return "max orimligt";
        if (!b.kalla().startsWith("https://")) return "https-källa saknas";
        if (b.kalla().matches("https://([^/]+\\.)?(parkers\\.co\\.uk|cararac\\.com)(/.*)?")) return "källan förbjuder hämtning";
        return null;
    }
}
