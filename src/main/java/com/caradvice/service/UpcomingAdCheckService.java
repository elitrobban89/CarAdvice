package com.caradvice.service;

import tools.jackson.databind.JsonNode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Rådgivande koll av kommande-kön mot Blockets annonser: <b>står raden i kö för en bil som
 * faktiskt redan går att köpa?</b>
 *
 * <p><b>Varför den finns.</b> Kommande-vakten i {@code WebInsightScraperService} är ett
 * Groq-anrop, och en språkmodell vet sämst av allt just det den ska döma: om en helt ny modell
 * hunnit börja levereras. Natten 2026-09-02 parkerade den elva rader och <b>tio var fel</b> —
 * sex om Hyundai Ioniq 3 och fyra om Subaru E-Outback, båda till salu hos svenska handlare, den
 * senare med rader som redan låg <i>osparkerade</i> på sitt eget bilkort från tidigare nätter.
 * Samma överblockering fällde Kia EV3 och Polestar 4 den 2026-08-28. Felet hittas i dag genom att
 * en människa läser kön rad för rad och slår upp varje bil för hand; den här kollen gör det i ett
 * anrop.
 *
 * <p><b>Den släpper aldrig en rad själv — och det är inte försiktighet, det är mätt.</b> Den
 * självklara automatiken ("har Blocket annonser, parkera inte") prövades mot hela kön 2026-09-02
 * och hade släppt ut <b>Hyundai Tucson (4 rader), Santa Fe (1) och Lexus NX 450h+ (1)</b> på
 * bilkorten. Alla tre är korrekt parkerade: bilarna säljs, men texterna handlar om <i>nästa
 * generation</i> ("den nya femte generationens Tucson", en EREV-version, den NX som introduceras
 * mot slutet av 2026). Sex riktiga parkeringar hade alltså offrats för att rädda tio felaktiga,
 * och en osläppt bil på ett bilkort går inte att ta tillbaka medan en rad i kön går att släppa
 * fram. Skillnaden mellan grupperna finns inte i annonsdatan utan i texten — se
 * {@link #NYHETSORD}.
 *
 * <p><b>Därför är {@link Status#GRANSKA} en egen utgång.</b> Att slå ihop "bilen säljs och raden
 * ser ut som ren fakta" med "bilen säljs men raden handlar om nästa generation" hade gjort
 * rapporten värdelös på samma sätt som ett {@code INGEN_DATA} som räknas som ett godkännande i
 * {@code VpicYearCheckService}: två sorters svar i samma siffra döljer vilket av dem som växer.
 * {@link Status#ANNAN_DRIVLINA} är en egen utgång av exakt samma skäl — "bilen säljs, men inte i
 * den drivlina raden handlar om" är ett tredje svar och inte en sorts {@code GRANSKA}.
 *
 * <p><b>Varför den inte är ett nattjobb.</b> Samma skäl som vPIC-vakten: {@code GRANSKA} kommer
 * att stå kvar natt efter natt för Tucson, Santa Fe och NX 450h+, och ett larm som är falskt varje
 * dag gör att rapporten slutar läsas. Den körs när någon frågar.
 *
 * @author Robert Andersson Kopler
 */
@Service
public class UpcomingAdCheckService {

    private static final Logger log = LoggerFactory.getLogger(UpcomingAdCheckService.class);

    /**
     * Tak på antalet Blocket-uppslag i en körning. Kön låg på 48 rader över 14 bilar 2026-09-02,
     * så taket bör aldrig slå — men <b>en kapad körning måste synas</b> ({@code hoppade} i
     * {@link Rapport}), annars ser en halv granskning ut som en hel.
     *
     * <p><b>Taket slog 2026-12-11</b>: kön växte till 41 bilar mot taket 40, så en bil
     * granskades inte alls tre nätter i rad ({@code hoppade 1}, {@code bilar 40} mot 41 unika
     * bilar i {@code /upcoming}). Det lästes som en räknaravvikelse. Höjt till 80, dubbla
     * kön, så att taket åter bara fångar en skenande kö.
     */
    static final int MAX_ANROP = 80;

    /**
     * Så många annonser som följer med per bil, nog för att avgöra om träffen är rätt bil.
     * Se {@link #exempeltext} för varför namnet ensamt inte räcker till det.
     */
    private static final int MAX_EXEMPEL = 3;

    /**
     * Mätarställningen (i skandinaviska mil) där en bil är sliten nog att faktiskt kunna kosta
     * under tiotusen kronor. Skiljer riktiga billiga bilar från leasingavgifter i
     * {@link #arManadsavgift} — samma gräns som {@link BlocketPriceService#RELAXED_MILEAGE_MIL}
     * använder för prisgolvet, men av ett eget skäl och därför en egen konstant.
     */
    static final int SLITEN_BIL_MIL = 15_000;

    /**
     * Orden som skiljer "raden handlar om nästa generation" från "raden är ren fakta om bilen
     * som står hos handlaren i dag".
     *
     * <p>Mätt på kön 2026-09-02: <b>varenda</b> korrekt parkerad rad för Tucson, Santa Fe och
     * NX 450h+ bär ett av orden ("den nya femte generationens Tucson", "Hyundai planerar en
     * EREV-version", "Den nya laddhybriden NX 450h+"), medan <b>ingen</b> av de sex felparkerade
     * Ioniq 3-raderna gör det ("Pris för Ioniq 3 Standard Range Select startar på 344 900 kr")
     * och bara en av fyra E-Outback-rader.
     *
     * <p>Texten körs genom {@code foldDiacritics} före matchningen, så orden står folierade här:
     * {@code vantas}, {@code premiar}, {@code saljstart}. Missar ordlistan ett nyhetsord blir
     * domen {@code LARM} i stället för {@code GRANSKA} — ett falskt larm i en rådgivande rapport,
     * aldrig ett släpp.
     *
     * <p><b>Böjningen var hålet, inte ordet</b> (2026-09-18): listan bar {@code lanseras},
     * {@code lansering} och {@code lanseringen} men inte den aktiva formen, så id 1573 —
     * "Volvo har <i>lanserat</i> en laddhybrid av XC70 i Kina … och <i>överväger</i> att ta den
     * till den europeiska marknaden" — gav {@code LARM} mot 46 annonser för den XC70 som såldes
     * 2004–2016. Raden var korrekt parkerad; det var ordlistan som inte kände igen sin egen
     * verbstam i tempus. Ett ord läggs till som en <b>böjning av något listan redan bär</b>, och
     * {@code overvager} hör hit av samma skäl som {@code planerar}: ett övervägande är per
     * definition inte en bil hos handlaren. Åt överblockeringshållet kostar de nästan ingenting —
     * en svensk lanseringsrad bär nästan alltid {@code ny} också och står därför redan som
     * {@code GRANSKA}.
     *
     * <p><b>"Nästan ny" är en ålder, inte en nyhet</b> (2026-10-14): id 1895 — "redan i en nästan
     * ny motor finns hål i två kolvar" (MG3) — stod som {@code GRANSKA} mot fem annonser på exakt
     * den motorn, eftersom {@code ny} träffade. Raden beskriver en skada på en såld bil och
     * släpptes för hand. Undantaget är smalt med flit: bara {@code nastan} direkt före ordet.
     * {@code helt ny} och {@code som ny} står kvar, eftersom "en helt ny generation" och "kommer
     * som ny laddhybrid" är just de rader listan finns för. Åt det här hållet kostar ett
     * undantag högst ett falskt {@code LARM}, aldrig ett släpp.
     */
    static final Pattern NYHETSORD = Pattern.compile(
            "(?<![\\p{L}\\p{N}])(?<![Nn]astan )(ny|nya|nytt|nasta generation|kommande|kommer att|planerar|planeras"
            + "|lanseras|lansering|lanseringen|lanserar|lanserat|lanserade|overvager|overvags"
            + "|vantas|premiar|saljstart|introduceras|blir|debuterar)"
            + "(?![\\p{L}\\p{N}])");

    /**
     * Orden som gör nästa ord till en elbil — se {@link #gallerElversionAv}. Folierade och i
     * gemener, eftersom texten körs genom {@code foldDiacritics} + {@code flattenSpaces} före
     * matchningen.
     */
    private static final String ELKVALIFICERARE =
            "(el|eldriv[a-z]*|elektrisk[a-z]*|helelektrisk[a-z]*|batterielektrisk[a-z]*)";

    /** Tecken som skalas bort i annonsernas kanter — Blocket skriver "Outback," och "EV6." */
    private static final Pattern KANTTECKEN = Pattern.compile("^[.,;:!?\"'()\\[\\]|&/]+|[.,;:!?\"'()\\[\\]|&/]+$");

    private final BlocketPriceService blocket;

    public UpcomingAdCheckService(BlocketPriceService blocket) {
        this.blocket = blocket;
    }

    /**
     * Utfallet för en bil i kön. <b>Ordningen är rapportens prioritetsordning</b> — domarna
     * sorteras på den, så det som kräver ett beslut ligger överst.
     */
    public enum Status {
        /** Bilen har annonser OCH minst en köad rad saknar nyhetsord — troligen felparkerad. */
        LARM,
        /** Blocket svarade inte. Ingen åsikt — och uttryckligen inte ett godkännande. */
        UPPSLAG_MISSLYCKADES,
        /**
         * Bilen har annonser, men varje köad rad säger själv att den gäller något kommande — eller
         * ligger där genom ett beslut ({@link Dom#raderBeslutade}).
         */
        GRANSKA,
        /**
         * Annonserna bär modellnamnet men <b>ingen av dem har den drivlina raden handlar om</b> —
         * namnet träffade en annan bil. Parkeringen ser riktig ut. Se {@link #gallerElversionAv}.
         */
        ANNAN_DRIVLINA,
        /** Inga annonser bär modellnamnet. Parkeringen ser riktig ut. */
        INGA_ANNONSER
    }

    /**
     * @param annonser            annonser vars namn bär modellbeteckningen (inte Blockets råa träffantal)
     * @param raderUtanNyhetsord  de köade id:n som läses som ren fakta om en bil man kan köpa
     * @param raderBeslutade      köade id:n som parkerats genom ett beslut — se {@link #arBeslutad}
     */
    public record Dom(String carMake, String carModel, Status status, int annonser,
                      List<Long> rader, List<Long> raderUtanNyhetsord, List<String> exempel,
                      List<Long> raderBeslutade) {
        public Dom(String carMake, String carModel, Status status, int annonser,
                   List<Long> rader, List<Long> raderUtanNyhetsord, List<String> exempel) {
            this(carMake, carModel, status, annonser, rader, raderUtanNyhetsord, exempel, List.of());
        }
    }

    public record Rapport(int bilar, int rader, int hoppade,
                          Map<String, Long> perStatus, List<Dom> domar) {}

    /** Granskar kön som den ligger i {@code UpcomingInsightService.list()}. */
    public Rapport granska(List<Map<String, Object>> koRader) {
        return granska(koRader, blocket::searchAds);
    }

    /** Samma granskning med annonsuppslaget som söm, så domarna går att prova utan HTTP. */
    Rapport granska(List<Map<String, Object>> koRader, Function<String, JsonNode> annonssok) {
        Map<String, List<Map<String, Object>>> perBil = new LinkedHashMap<>();
        int rader = 0;
        for (Map<String, Object> rad : koRader) {
            String make = text(rad.get("car_make"));
            String model = text(rad.get("car_model"));
            // Rader utan märke eller modell når varken kort eller prompt och har ingen bil att
            // slå upp — de är ett eget problem, inte den här kollens.
            if (make.isBlank() || model.isBlank()) continue;
            perBil.computeIfAbsent(make + " " + model, k -> new ArrayList<>()).add(rad);
            rader++;
        }

        List<Dom> domar = new ArrayList<>();
        Map<Status, Long> rakning = new LinkedHashMap<>();
        int anrop = 0, hoppade = 0;

        for (Map.Entry<String, List<Map<String, Object>>> bil : perBil.entrySet()) {
            List<Map<String, Object>> gruppen = bil.getValue();
            String make = text(gruppen.get(0).get("car_make"));
            String model = text(gruppen.get(0).get("car_model"));

            if (anrop >= MAX_ANROP) { hoppade++; continue; }
            anrop++;

            JsonNode docs = annonssok.apply(bil.getKey());
            Dom dom = domFor(make, model, gruppen, docs);
            domar.add(dom);
            rakning.merge(dom.status(), 1L, Long::sum);
        }

        Map<String, Long> perStatus = new LinkedHashMap<>();
        for (Status s : Status.values()) perStatus.put(s.name(), rakning.getOrDefault(s, 0L));

        domar.sort(Comparator.comparingInt((Dom d) -> d.status().ordinal()));
        log.info("Annonskoll av kommande-kön: {} bilar, {} rader, {} larm, {} att granska, {} hoppade",
                domar.size(), rader, perStatus.get(Status.LARM.name()),
                perStatus.get(Status.GRANSKA.name()), hoppade);
        return new Rapport(domar.size(), rader, hoppade, perStatus, domar);
    }

    private Dom domFor(String make, String model, List<Map<String, Object>> gruppen, JsonNode docs) {
        List<Long> alla = new ArrayList<>();
        List<Long> utanNyhetsord = new ArrayList<>();
        List<Long> beslutade = new ArrayList<>();
        for (Map<String, Object> rad : gruppen) {
            Long id = idOf(rad.get("insight_id"));
            if (id == null) continue;
            alla.add(id);
            if (arBeslutad(rad)) beslutade.add(id);
            else if (!sagerAttBilenArKommande(text(rad.get("insight")))) utanNyhetsord.add(id);
        }

        if (docs == null)
            return new Dom(make, model, Status.UPPSLAG_MISSLYCKADES, 0, alla, utanNyhetsord, List.of(), beslutade);

        List<String> exempel = new ArrayList<>();
        int annonser = 0, elAnnonser = 0, kandDrivlina = 0;
        for (JsonNode doc : docs) {
            String namn = annonsnamn(doc);
            if (!annonsenNamnerModellen(model, namn)) continue;
            annonser++;
            String drivmedel = doc.path("fuel").asString("").trim();
            if (!drivmedel.isBlank()) kandDrivlina++;
            if (drivmedel.equalsIgnoreCase("El")) elAnnonser++;
            if (exempel.size() < MAX_EXEMPEL) exempel.add(exempeltext(doc, namn));
        }

        Status status;
        if (annonser == 0) status = Status.INGA_ANNONSER;
        else if (utanNyhetsord.isEmpty()) status = Status.GRANSKA;
        else if (elAnnonser == 0 && kandDrivlina > 0
                && allaGallerElversion(gruppen, utanNyhetsord, make, model)) status = Status.ANNAN_DRIVLINA;
        else status = Status.LARM;
        return new Dom(make, model, status, annonser, alla, utanNyhetsord, exempel, beslutade);
    }

    /**
     * Ligger raden i kön genom ett beslut (admin-API:t, morgonfixens {@code parkera})?
     *
     * <p><b>Beslutet har redan läst det kollen gissar på</b> (2026-10-17). Hyundai Bayon 1904
     * parkerades 10-15 som tvilling till 1905 — hybriddrivlinan hör till nästa generation — och
     * låstes 10-16. Meningen bär inget nyhetsord, så kollen gav {@code LARM} mot de gamla
     * bensin-Bayon på Blocket natten efter, och skulle ha gjort det varje natt framöver: ett larm
     * som är falskt varje dag gör att rapporten slutar läsas. En beslutad rad räknas därför inte
     * bland {@code raderUtanNyhetsord} utan redovisas i {@code raderBeslutade}, så att den syns
     * men inte larmar. Raden släpps fortfarande bara av ett nytt beslut.
     */
    static boolean arBeslutad(Map<String, Object> rad) {
        return !text(rad.get("beslutad_at")).isBlank();
    }

    /**
     * Gäller <b>varje</b> rad som annars hade larmat en elversion av bilen?
     *
     * <p>Kravet är {@code varje} av samma skäl som {@link Status#GRANSKA} kräver nyhetsord i varje
     * rad: en generell faktarad om bensinbilen bredvid en elversionsrad är fortfarande en trolig
     * felparkering, och den får inte tystas av grannen.
     */
    private static boolean allaGallerElversion(List<Map<String, Object>> gruppen,
                                               List<Long> utanNyhetsord, String make, String model) {
        for (Map<String, Object> rad : gruppen) {
            Long id = idOf(rad.get("insight_id"));
            if (id == null || !utanNyhetsord.contains(id)) continue;
            if (!gallerElversionAv(text(rad.get("insight")), make, model)) return false;
        }
        return true;
    }

    /**
     * Handlar raden om en <b>elversion</b> av just den här bilen?
     *
     * <p><b>Felet regeln lagar</b> (uppmätt 2026-09-18). Id 1578 — "Med smart mjukvara,
     * luftfjädring och 900 mm vadardjup klarar den 2,8 ton tunga <b>el‑Range Rover</b> lätt över
     * klippor och leriga underlag" — gav {@code LARM} mot 49 annonser som bär namnet Range Rover.
     * Raden är ren presensfakta, så {@link #NYHETSORD} kan aldrig rädda den, och den är ändå
     * korrekt parkerad: el-Range Rovern går inte att köpa. Drivmedlet i Blockets egna annonser
     * avgör saken utan tolkning — <b>42 diesel, 7 bensin, 0 el</b> av de 49. Namnet träffade en
     * annan bil.
     *
     * <p><b>Motprovet i samma kö samma dag:</b> Mazda 6e svarade med 45 träffar där <b>samtliga
     * 45</b> är {@code fuel=El}. En elversionsrad om 6e behåller alltså sitt larm — vakten är
     * smal nog att inte tysta den bil den mätta faran gäller.
     *
     * <p><b>Elordet måste sitta på bilens namn, inte i texten någonstans.</b> Ett fritt
     * {@code elbil} eller {@code eldrift} hade fällt fel på precis det sätt som redan kostat i
     * fyndlistan: "Lexus LBX … jämfört med <b>elbilar</b>" är en bensinbilsrad där elordet står i
     * en jämförelse ({@code EvFactCandidateService.STARKA_ELMARKORER}). Kvalificeraren prövas
     * därför bara direkt före märkets eller modellens första ord: {@code el-Range},
     * {@code eldrivna Range}, {@code elektriska Range}.
     *
     * <p>Att raden <b>inte</b> gäller en elversion är aldrig ett besked åt andra hållet: då står
     * larmet kvar som förut. Vakten kan bara byta {@code LARM} mot {@link Status#ANNAN_DRIVLINA},
     * aldrig släppa en rad — se klassens javadoc.
     */
    static boolean gallerElversionAv(String insiktstext, String make, String model) {
        String text = ExpertInsightService.foldDiacritics(
                ExpertInsightService.flattenSpaces(insiktstext));
        if (text.isBlank()) return false;
        for (List<String> namnord : List.of(ord(model), ord(make))) {
            if (namnord.isEmpty()) continue;
            Pattern elversionen = Pattern.compile("(?<![\\p{L}\\p{N}])" + ELKVALIFICERARE + "[- ]"
                    + Pattern.quote(namnord.get(0)) + "(?![\\p{L}\\p{N}])");
            if (elversionen.matcher(text).find()) return true;
        }
        return false;
    }

    /** Rubrik + trimnivå: "Hyundai IONIQ" ensamt räcker inte, "3 Long Range Trend" sitter i specen. */
    static String annonsnamn(JsonNode doc) {
        String rubrik = doc.path("heading").asString("");
        String spec = doc.path("model_specification").asString("");
        return (rubrik + " " + spec).trim();
    }

    /**
     * Exempelraden i rapporten: annonsens namn plus drivmedel, årsmodell, pris och mätarställning.
     *
     * <p><b>Namnet ensamt går inte att döma på.</b> Den 2026-09-10 stod tio Audi A2 e-tron-rader
     * i kön med domen {@code LARM} och exemplen "Audi A2 e-tron 125,00 kW Proline" och
     * "Audi A2 e-tron 240,00 kW S line". Den rimliga läsningen var att en A2 från 2003 byggts om
     * till el av en privatperson — modellen fanns aldrig med e-tron — alltså ett falskt larm.
     * Först ett uppslag för hand mot Blockets API avgjorde saken åt andra hållet: annonserna var
     * <b>2027, 0 mil, 454 800–822 300 kr</b>, alltså nya beställningsbara bilar hos svenska
     * handlare, och raderna var korrekt fällda. Ett uppslag som rapporten inte bär bevis nog för
     * att avgöra kostar precis den handpåläggning kollen byggdes för att slippa.
     *
     * <p>Fälten är valfria med flit: {@code mileage} skrivs ut även när den är 0, eftersom
     * <i>noll mil</i> är själva beskedet att annonsen gäller en ny bil, medan ett saknat pris
     * eller årtal bara utelämnas. Matchningen i {@link #annonsenNamnerModellen} rör inte den
     * här strängen — den läser {@link #annonsnamn} som förut.
     *
     * <p>Priset märks {@code kr/mån} när det är en leasingavgift — se {@link #arManadsavgift}
     * för varför det inte går att läsa ur annonsens egna fält.
     */
    static String exempeltext(JsonNode doc, String namn) {
        List<String> delar = new ArrayList<>();
        // Drivmedlet står först, eftersom det är beviset bakom ANNAN_DRIVLINA: "Diesel, 2010"
        // säger på en rad varför 49 träffar på namnet Range Rover inte är el-Range Rovern.
        String drivmedel = doc.path("fuel").asString("").trim();
        if (!drivmedel.isBlank()) delar.add(drivmedel);
        int ar = doc.path("year").asInt(0);
        if (ar > 0) delar.add(String.valueOf(ar));
        long pris = doc.path("price").path("amount").asLong(0);
        JsonNode matare = doc.path("mileage");
        if (pris > 0) delar.add(pris + (arManadsavgift(pris, matare) ? " kr/mån" : " kr"));
        if (matare.isNumber()) delar.add(matare.asLong(0) + " mil");
        return delar.isEmpty() ? namn : namn + " (" + String.join(", ", delar) + ")";
    }

    /**
     * Är beloppet en månadsavgift i stället för ett köppris?
     *
     * <p><b>Annonsen säger det inte själv.</b> Leasingerbjudanden ligger i köpträfflistan med
     * {@code sales_form} 1 och 2 — samma värden som en vanlig bil till salu — och bär
     * {@code price.amount} 3 794 med {@code price_unit} "kr", precis som en bil för 3 794 kr
     * hade gjort. Rapporten skrev därför ut "Hyundai Santa Fe … Business Lease (2025, 3794 kr,
     * 0 mil)", en rad som vid en snabb blick ser ut som en bil för under 4 000 kr.
     *
     * <p><b>Namnet duger inte som signal.</b> Mätt 2026-09-10 över tio sökningar (478 annonser,
     * 105 under {@link BlocketPriceService#LOWEST_PLAUSIBLE_CAR_PRICE_KR}): bara 48 av de 105
     * hade ett leasingord i namnet, och en ordlista som fångar "/mån" tar samtidigt med
     * "M-värmare" och "/Moms" i namn på bilar som kostar 119 900 och 469 500 kr.
     *
     * <p><b>Beloppet plus mätarställningen skiljer dem rent.</b> Samma mätning: av de 105
     * låga annonserna var 73 årsmodell 2024 eller senare — samtliga månadsavgifter — och av de
     * 32 äldre hade 29 gått {@value #SLITEN_BIL_MIL} mil eller mer, alltså riktiga slitna bilar
     * ("Toyota RAV4 2002, 30 000 mil, 7 500 kr"). De tre äldre med låg mätarställning var alla
     * leasing ("Nissan Leaf 2021, 5 335 mil, [Leasing 3850kr/mån]"). Ett saknat {@code mileage}
     * räknas som låg — i mätningen var varenda sådan annons en leasingrad.
     *
     * <p>En bil som gått långt <b>och</b> kostar under tiotusen är alltså den enda kombination
     * som får behålla den nakna "kr"-märkningen.
     */
    static boolean arManadsavgift(long pris, JsonNode matare) {
        if (pris >= BlocketPriceService.LOWEST_PLAUSIBLE_CAR_PRICE_KR) return false;
        return !matare.isNumber() || matare.asLong(0) < SLITEN_BIL_MIL;
    }

    /**
     * Ett årtal som står ensamt — inte inuti ett längre tal.
     *
     * <p><b>Ett framtida årtal är också ett nyhetsord</b> (2026-10-08): id 1784, "Laddhybridvarianten
     * av Hyundai Tucson 2027 har en elektrisk räckvidd på upp till åtta mil", parkerades för hand
     * 10-06 bredvid sina köade syskon 1783/1785 och släpptes samma natt av autoslappet — raden bar
     * inget av orden, och Tucson har annonser. Nattrapporten kallade det sedan en lucka i
     * kommande-prompten tre morgnar i rad. Åt överblockeringshållet kostar det lika lite som
     * orden: raden blir {@code GRANSKA} i stället för att släppas.
     */
    private static final Pattern ARTAL = Pattern.compile("(?<![\\p{L}\\p{N}])(20\\d\\d)(?![\\p{L}\\p{N}])");

    static boolean sagerAttBilenArKommande(String text) {
        String folierad = ExpertInsightService.foldDiacritics(ExpertInsightService.flattenSpaces(text));
        if (NYHETSORD.matcher(folierad).find()) return true;
        int iAr = java.time.Year.now().getValue();
        Matcher m = ARTAL.matcher(folierad);
        while (m.find()) {
            if (Integer.parseInt(m.group(1)) > iAr) return true;
        }
        return false;
    }

    /**
     * Bär annonsens namn modellbeteckningen?
     *
     * <p><b>Två regler, båda framtvingade av mätning 2026-09-02.</b>
     * <ol>
     *   <li><b>Modellens ord som sammanhängande delsekvens av annonsens.</b> Ren
     *       {@code contains} på strängen fäller inte {@code Model Y L} mot
     *       "Tesla Model Y Long Range" — modellen är ett tecken-prefix av annonsen. Ord för ord
     *       är {@code l} inte {@code long}, och träffen uteblir som den ska.</li>
     *   <li><b>Modellens ord hopslagna = EN hel token i annonsen.</b> Blocket registrerar
     *       laddhybriden som "Lexus NX450h+" utan mellanslag medan vi lagrar "NX 450h+", så
     *       regel 1 ensam missar den. Regeln är smal med flit: den kräver att hela hopslagningen
     *       är ett eget ord i annonsen, så {@code Model Y L} -> {@code modelyl} fortfarande inte
     *       träffar "Model Y Long Range". Den lösare varianten — stryk mellanslagen på BÅDA
     *       sidor och gör {@code contains} — gör precis det felet.</li>
     * </ol>
     *
     * <p>Att fråga på hela fritexten och räkna Blockets träffantal duger inte: {@code q=Kia EV3}
     * svarar med syskonmodeller, och {@code q=Subaru E-Outback} gav 2026-09-02 lika många
     * bensin-Outback som elbilar. Det är namnet i annonsen som avgör, inte att sökningen svarade.
     */
    static boolean annonsenNamnerModellen(String model, String annonsnamn) {
        List<String> m = ord(model);
        List<String> a = ord(annonsnamn);
        if (m.isEmpty() || a.isEmpty()) return false;

        for (int i = 0; i + m.size() <= a.size(); i++) {
            boolean lika = true;
            for (int j = 0; j < m.size(); j++) {
                if (!a.get(i + j).equals(m.get(j))) { lika = false; break; }
            }
            if (lika) return true;
        }
        return m.size() > 1 && a.contains(String.join("", m));
    }

    /**
     * Namnet till jämförbara ord. Går genom {@code flattenSpaces} + {@code foldDiacritics} av
     * samma skäl som bilkortens matchning: annonser och insikter bär U+2011 och U+202F, och
     * "Citroën" stavas på två sätt i vår egen data.
     */
    private static List<String> ord(String s) {
        String rent = ExpertInsightService.foldDiacritics(ExpertInsightService.flattenSpaces(s));
        List<String> ut = new ArrayList<>();
        for (String bit : rent.split(" ")) {
            String t = KANTTECKEN.matcher(bit).replaceAll("");
            if (!t.isBlank()) ut.add(t);
        }
        return ut;
    }

    private static String text(Object v) {
        return v == null ? "" : v.toString().trim();
    }

    private static Long idOf(Object v) {
        if (v instanceof Number n) return n.longValue();
        try {
            return v == null ? null : Long.valueOf(v.toString().trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
