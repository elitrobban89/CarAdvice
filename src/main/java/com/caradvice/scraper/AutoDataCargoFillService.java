package com.caradvice.scraper;

import com.caradvice.service.CargoSpecService;
import com.caradvice.service.CarTitle;
import com.caradvice.service.IceConsumptionService;
import com.caradvice.service.IceGenerationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Fyller bagagevolym för de bilar ev-database inte kan svara för — alltså bensin, diesel och
 * hybrid.
 *
 * <p>Bakgrunden: {@code cargo_spec} hade 553 rader med volym den 2026-08-12, alla hämtade ur
 * ev-database.org, som bara listar elbilar. Bilnamnen kommer däremot från Bilweb och täcker hela
 * marknaden, så förbränningsbilarna stod som namn utan siffra. Följden syntes i bagagekravet:
 * {@code GroqService.requireCargoCapacity} faller bara på POSITIVT bevis, så en omätt bil
 * passerar. Kravet var alltså skarpt för elbilar och nästan verkningslöst för resten.
 *
 * <p>Ordningen mot ev-database är medveten: den här körs EFTER, och
 * {@link CargoSpecService#fillFromScrape} skriver aldrig över en rad som redan bär volym. Det
 * gör auto-data till komplettering, inte konkurrent, och de kurerade raderna i DataLoader står
 * kvar orörda.
 *
 * @author Robert Andersson Kopler
 */
@Service
public class AutoDataCargoFillService {

    private static final Logger log = LoggerFactory.getLogger(AutoDataCargoFillService.class);

    /**
     * Så många bilar hämtas per körning. Varje ny modell kostar upp till fyra sidhämtningar med
     * 1,5 s paus, alltså ~6 s, medan rader för en modell vi redan besökt är nästan gratis
     * (sidcachen). Taket håller nattjobbet inom rimlig tid och gör att tabellen betas av över
     * flera nätter i stället för i en körning som riskerar att timeouta.
     */
    private static final int MAX_PER_KORNING = 150;

    private final AutoDataScraperService autoData;
    private final CargoSpecService cargoSpecs;
    private final IceConsumptionService iceConsumption;
    private final com.caradvice.service.IceGenerationService iceGenerations;

    /*
     * Arbetslistornas längd vid senaste körningen, för scrape-status. Sammanfattningsraderna
     * nedan loggas på INFO och når aldrig /api/admin/logg (LoggBuffert tar bara WARN och ERROR),
     * så natten 2026-10-18 gick "0 fyllda av 0 kvar" (fronten avbetad, friskt) inte att skilja
     * från ett tyst skrivfel. -1 = ingen körning sedan omstart.
     */
    private volatile int senastKvarBagage = -1;
    private volatile int senastKvarGenerationer = -1;
    private volatile int senastOmprovningarBagage = -1;
    private volatile int senastHamtningsfelBagage = -1;

    public AutoDataCargoFillService(AutoDataScraperService autoData, CargoSpecService cargoSpecs,
                                    IceConsumptionService iceConsumption,
                                    com.caradvice.service.IceGenerationService iceGenerations) {
        this.autoData = autoData;
        this.cargoSpecs = cargoSpecs;
        this.iceConsumption = iceConsumption;
        this.iceGenerations = iceGenerations;
    }

    /**
     * Arbetslistan: bilar som saknar bagagevolym.
     *
     * <p><b>Den kan inte byggas på rader utan volym, och det var första versionens fel.</b>
     * Mätt 2026-08-12 efter deployen: {@code cargo-coverage} gav 553 / 553 / 0 — alltså noll
     * rader utan volym, och ifyllningen hade ingenting att göra. Förbränningsbilarna saknas
     * nämligen inte som TOMMA rader, de saknas som rader över huvud taget: alla 553 kommer från
     * ev-database och är elbilar, och Bilweb-namnsynken som skulle skapa resten ger 0 nya varje
     * natt.
     *
     * <p>Listan byggs därför på {@code ice_consumption}, som bär 304 distinkta modeller och per
     * definition är just bensin, diesel och hybrid — exakt luckan. Rader utan volym tas med
     * också, så listan fungerar den dag Bilweb-synken börjar leverera igen.
     *
     * <p>Redan täckta bilar filtreras bort på {@code formatForTitle}, alltså samma fuzzy-matchning
     * som kortet använder. {@code fillFromScrape} hade ändå vägrat skriva över dem, men varje
     * onödig bil kostar upp till fyra sidhämtningar.
     *
     * <p><b>Och kända nej filtreras bort på samma sätt — utan det står fronten still.</b> Listan
     * kommer sorterad ({@code ORDER BY car_name}) och taket räknar FÖRSÖK, så en bil som missar
     * och inte lämnar spår provas om varje natt före varje bil vi aldrig testat. Mätt i drift
     * 2026-09-21: de 150 försöken nådde från {@code Abarth 124 Spider} till ungefär
     * {@code Citroen C1}, 826 av 976 namn hade aldrig prövats, och {@code medVolym} hade stannat
     * på 722. Samma fel som generationsåren hade i augusti, samma fix — se
     * {@link CargoSpecService#noteraMiss}.
     */
    List<String> arbetslista() {
        java.util.LinkedHashSet<String> ut = new java.util.LinkedHashSet<>(cargoSpecs.namnUtanVolym());
        ut.addAll(iceConsumption.allModelNames());

        List<String> kvar = new java.util.ArrayList<>();
        for (String namn : ut) {
            try {
                if (cargoSpecs.formatForTitle(namn) != null) continue;   // redan täckt
            } catch (Exception ignored) { /* hellre ett extra försök än en tappad bil */ }
            if (cargoSpecs.harFarskMiss(namn)) continue;                 // känt nej, kostar inget försök
            kvar.add(namn);
        }
        return kvar;
    }

    /**
     * Fyller volym för bilar som saknar den.
     *
     * <p>Bilnamnen i tabellen bär ingen årsmodell ("Volkswagen Golf", inte "Golf (2021)"), så
     * generationsvalet får inget år att gå på och tar då den senaste generationen. Det är rätt
     * för en tabell som beskriver MODELLEN snarare än ett enskilt exemplar — och volymen ändrar
     * sig sällan mellan generationer (Golf VIII 380 l mot faceliftens 381 l), till skillnad från
     * batteri och räckvidd där samma genväg hade varit skadlig.
     *
     * @return antal rader som fylldes
     */
    /** Bagagelistans längd vid senaste {@link #fyllSaknadeVolymer}, -1 före första körningen. */
    public int senastKvarBagage() {
        return senastKvarBagage;
    }

    /** Generationslistans längd vid senaste {@link #fyllGenerationsar}, -1 före första körningen. */
    public int senastKvarGenerationer() {
        return senastKvarGenerationer;
    }

    /**
     * Hur många av bagagelistan vid senaste {@link #fyllSaknadeVolymer} som var omprövningar av
     * utgångna nej, -1 före första körningen. Står den lika med {@link #senastKvarBagage} är
     * fronten avbetad: en omprövning som missar igen skriver om sin rad, så bagageMissar står
     * still fast jobbet arbetar. Se {@link CargoSpecService#harUtgangenMiss}.
     */
    public int senastOmprovningarBagage() {
        return senastOmprovningarBagage;
    }

    /**
     * Hur många bilar som föll på hämtningen vid senaste {@link #fyllSaknadeVolymer}, -1 före första
     * körningen. 2026-12-27 började auto-data svara 403 på allt, och jobbet rapporterade OK i fem nätter.
     */
    public int senastHamtningsfelBagage() {
        return senastHamtningsfelBagage;
    }

    public int fyllSaknadeVolymer() {
        senastHamtningsfelBagage = 0;
        List<String> namn = arbetslista();
        senastKvarBagage = namn.size();
        int omprovningar = 0;
        for (String n : namn) if (cargoSpecs.harUtgangenMiss(n)) omprovningar++;
        senastOmprovningarBagage = omprovningar;
        if (namn.isEmpty()) {
            log.info("auto-data bagage: inga bilar saknar volym");
            return 0;
        }

        // Drivmedlet stämplades förr "ice" på VARJE rad listan gick. Det var sant bara för
        // halva listan: arbetslistan är namnUtanVolym UNION ice_consumption, och den förra
        // halvan kommer ur cargo_spec — där ligger elbilarna. Uppmätt 2026-09-16 bar tabellen
        // därför "ice" på BMW i7, Audi e-tron GT, BYD Sealion 7, Alpine A290 och flera till,
        // och GroqService.arElbil läser tabellen FÖRE namnregeln: okänt är inte "nej", men ett
        // felaktigt "ice" ÄR ett nej. Stämpeln kräver därför att namnet står i ice_consumption,
        // som per definition är bensin, diesel och hybrid.
        Set<String> iceNamn = new HashSet<>();
        for (String n : iceConsumption.allModelNames()) iceNamn.add(normaliseratNamn(n));

        int fyllda = 0, forsokta = 0, utanTraff = 0, iceStamplade = 0, hamtningsfel = 0;
        for (String bilnamn : namn) {
            if (forsokta >= MAX_PER_KORNING) break;
            forsokta++;
            try {
                // Karossen ur CSV:ns femte kolumn nar den finns - det ar den som gor det
                // forsvarligt att sla upp "BMW 320d" som "bmw 3 series". Tom kolumn = gamla
                // uppslaget, alltsa ingen gissning. Se AutoDataScraperService.bagageForBil.
                String kaross = iceConsumption.karossForModell(bilnamn);
                var vol = autoData.bagageForBil(bilnamn, CarTitle.year(bilnamn), kaross);
                if (vol == null || vol.minLiter() == null || vol.minLiter() <= 0) {
                    // Ett svar vi förstått: sidan gick att läsa men gav ingen volym. Parkeras i
                    // 30 dagar så nattens budget går vidare i alfabetet i stället för att
                    // mala om samma nej. Se CargoSpecService.noteraMiss.
                    cargoSpecs.noteraMiss(bilnamn, CargoSpecService.ORSAK_EJ_HITTAD);
                    utanTraff++;
                    continue;
                }
                // Maxvolymen är frivillig hos källan; 0 betyder "vet inte" för fillFromScrape.
                int max = vol.maxLiter() != null ? vol.maxLiter() : 0;
                // "ice" bara när namnet står i ice_consumption — då vet källan drivmedlet och
                // raden slipper gissas på sitt namn när bagagelistan sållas för en elbilsfråga.
                // null för resten: okänt lämnar namnregeln orörd, ett gissat "ice" gör inte det.
                String drivmedel = iceNamn.contains(normaliseratNamn(bilnamn)) ? "ice" : null;
                if (drivmedel != null) iceStamplade++;
                if (cargoSpecs.fillFromScrape(bilnamn, vol.minLiter(), max, 0, drivmedel)) {
                    fyllda++;
                    // Träffen är färskare än ett eventuellt gammalt nej, och en kvarglömd rad
                    // hade räknats i antalMissar utan att betyda något.
                    cargoSpecs.rensaMiss(bilnamn);
                    log.info("auto-data bagage: {} → {} l (max {} l)", bilnamn, vol.minLiter(), max);
                }
            } catch (Exception e) {
                // En bil som strular får aldrig fälla hela nattjobbet — och antecknas ALDRIG som
                // nej: ett undantag är ett nätverksfel eller en tillfälligt trasig sida, och den
                // bilen ska prövas igen redan nästa natt. Parkerades den hade ett avbrott mitt i
                // natten låst ute bilen i 30 dagar, och en död sajt hela listan. Samma gräns som
                // generationsifyllningen drar nedan.
                log.warn("auto-data bagage: {} misslyckades — {}", bilnamn, e.getMessage());
                hamtningsfel++;
            }
        }
        senastHamtningsfelBagage = hamtningsfel;
        // "kvar att pröva" är listan EFTER att kända nej sållats bort, och de räknas därför
        // separat: står fyllda på 0 medan kvar också är 0 har jobbet betat av allt det når —
        // står fyllda på 0 medan kvar är stort är det hämtningen som är trasig.
        log.info("auto-data bagage: {} fyllda, {} utan träff, {} hämtningsfel, {} försökta av {} "
                        + "kvar att pröva, {} drivmedelsstämplade ice ({} kända nej parkerade)",
                fyllda, utanTraff, hamtningsfel, forsokta, namn.size(), iceStamplade,
                cargoSpecs.antalMissar());
        return fyllda;
    }

    /**
     * Samma namnform som {@link IceConsumptionService#allModelNames()} ger, så att ett bilnamn ur
     * arbetslistan går att slå upp i den mängden. Bara gemener och städade blanksteg — namnen
     * jämförs med varandra, inte med en fritextstitel.
     */
    private static String normaliseratNamn(String s) {
        return s.toLowerCase(java.util.Locale.ROOT)
                .replace("š", "s").replace("ë", "e").replace("é", "e")
                .replaceAll("\\p{Cf}", "")
                .replaceAll("[\\p{Z}\\s]+", " ").trim();
    }

    /**
     * Fyller {@code ice_generation} — startåret för den generation som modellens motorlista
     * beskriver. Se {@link com.caradvice.service.IceGenerationService} för varför bara årtalet
     * hämtas och inte hela motorutbudet.
     *
     * <p>Ligger i det här jobbet och inte i ett eget av två skäl: arbetslistan är samma
     * modellnamn som bagageifyllningen redan går, och sidcachen är varm efter den — en modell vi
     * just hämtat bagage för kostar nästan ingenting att hämta generationen för. Ett eget
     * nattjobb hade dessutom krävt egen schemaläggning, egen jobbstatusrad och egen
     * adminplumbning för samma källa och samma kadens.
     *
     * <p>Eget tak: bagagelistan krymper mot noll medan den här har 310 modeller att beta av, och
     * ett gemensamt tak hade låtit den ena svälta ut den andra.
     *
     * @return antal modeller som fick ett årtal
     */
    public int fyllGenerationsar() {
        // Kända nej filtreras bort tillsammans med de redan fyllda: taket räknar FÖRSÖK, och
        // utan det här filtret gick 118 av nattens 150 försök till modeller som missat förut.
        // Se IceGenerationService.noteraMiss för hur fronten annars stannar mitt i alfabetet.
        List<String> namn = iceConsumption.allModelNames().stream()
                .filter(n -> !iceGenerations.harArtal(n))
                .filter(n -> !iceGenerations.harFarskMiss(n))
                .toList();
        senastKvarGenerationer = namn.size();
        if (namn.isEmpty()) {
            log.info("auto-data generation: inga modeller kvar att pröva (fyllda eller nyligen missade)");
            return 0;
        }

        // Familjen = de av VÅRA modellrader som slår upp samma modellsida ("BMW 730i", "740i",
        // "730d" ... är alla bmw 7 series). Den byggs ur HELA modellistan, inte ur arbetslistan:
        // syskonen är oftast redan ifyllda, och det är just deras motorer som avgör vilken
        // generation sidan beskriver. Se AutoDataScraperService.familjTackning.
        Map<String, Set<Integer>> familjer = new HashMap<>();
        for (String m : iceConsumption.allModelNames()) {
            familjer.computeIfAbsent(AutoDataScraperService.uppslagsnamn(m), k -> new HashSet<>())
                    .addAll(iceConsumption.effekterForModell(m));
        }

        int fyllda = 0, forsokta = 0, ejHittad = 0, vaktenAvstod = 0, hamtningsfel = 0;
        for (String modell : namn) {
            if (forsokta >= MAX_PER_KORNING) break;
            forsokta++;
            try {
                // Senaste generationen är nästan alltid en FACELIFT, och dess franAr är
                // faceliftens år — 2024 för Golf VIII som kom 2020. Sparat rakt av fällde vakten
                // varje kort från 2020-2023, alltså modeller där listan var helt riktig.
                // basgenerationsStartAr går tillbaka till generationens eget startår.
                //
                // Sedan 2026-08-19 prövas dessutom flera generationer, inte bara den nyaste: vår
                // motorlista kan vara äldre än sidans, och då är rätt svar en generation bakåt i
                // stället för ett nej. Se AutoDataScraperService.artalMedEffektprov.
                Set<Integer> egna = iceConsumption.effekterForModell(modell);
                var prov = autoData.artalMedEffektprov(modell, egna,
                        familjer.getOrDefault(AutoDataScraperService.uppslagsnamn(modell), egna));
                if (prov.utfall() == AutoDataScraperService.Provutfall.INGEN_TRAFF) {
                    iceGenerations.noteraMiss(modell, IceGenerationService.ORSAK_VAKTEN_AVSTOD);
                    vaktenAvstod++;
                    continue;
                }
                if (prov.franAr() == null) {
                    iceGenerations.noteraMiss(modell, IceGenerationService.ORSAK_EJ_HITTAD);
                    ejHittad++;
                    continue;
                }
                iceGenerations.spara(modell, prov.franAr());
                fyllda++;
                log.info("auto-data generation: {} → från {} ({}, {})",
                        modell, prov.franAr(), prov.utfall(), prov.generation());
            } catch (Exception e) {
                // Antecknas INTE som miss: ett undantag är ett nätverksfel eller en tillfälligt
                // trasig sida, och den modellen ska prövas igen redan nästa natt. Bara ett
                // svar vi förstått — ingen träff, eller fel generation — är ett riktigt nej.
                // Sedan 2026-08-16 håller det löftet: AutoDataScraperService.hamta kastar i
                // stället för att lämna tomsträng, så felet når hit i stället för att förklä
                // sig till ett nej. Se HamtningsFel.
                log.warn("auto-data generation: {} misslyckades — {}", modell, e.getMessage());
                hamtningsfel++;
            }
        }
        // Orsakerna räknas var för sig: "utan träff" var förut EN siffra för både ett dött
        // uppslag och en vakt som avstod med flit, och just den hopslagningen gjorde att 139
        // falska nej kunde parkeras i 30 dagar utan att något såg fel ut. Stiger ejHittad mot
        // antalet försök är uppslaget trasigt — inte auto-data som saknar bilarna.
        log.info("auto-data generation: {} fyllda, {} ej hittade, {} vakten avstod, {} hämtningsfel, "
                        + "{} försökta av {} kvar ({} kända nej)",
                fyllda, ejHittad, vaktenAvstod, hamtningsfel, forsokta, namn.size(),
                iceGenerations.antalMissar());
        return fyllda;
    }


    /*
     * Hästkraftsprovet som stod här till 2026-08-19 (beskriverSammaGeneration) har flyttat in i
     * AutoDataScraperService.artalMedEffektprov. Det gjorde rätt sak — Mazda CX-5 III kom 2025 med
     * en enda motor (141 hk) medan vår CSV bär CX-5 II:s sju varianter (150-230 hk), och ett sparat
     * 2025 hade tystat varje CX-5-kort mellan 2017 och 2024 — men det kunde bara svara ja eller nej
     * om ETT årtal, det från den nyaste generationen. Därför parkerades hela BMW:s 5- och 7-serie:
     * frågan "är det här samma generation?" var rätt, men den ställdes bara till sista sidan.
     *
     * Provet finns kvar oförändrat i sak (disjunkta hästkrafter = olika bilar, tom lista =
     * hämtningsfel och inget bevis); skillnaden är att det nu ställs till en generation i taget
     * tills en svarar ja. Det gamla nej:et blir ett ja på rätt generation.
     */
}
