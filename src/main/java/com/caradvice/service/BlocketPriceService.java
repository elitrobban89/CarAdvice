package com.caradvice.service;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.text.NumberFormat;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** @author Robert Andersson Kopler */
@Service
public class BlocketPriceService {

    private static final String SEARCH_URL =
            "https://www.blocket.se/mobility/search/api/search/SEARCH_ID_CAR_USED";
    private static final String USER_AGENT =
            "Mozilla/5.0 (X11; Linux x86_64; rv:128.0) Gecko/20100101 Firefox/128.0";
    private static final long CACHE_TTL_MS = 30 * 60 * 1_000L;
    private static final long TOM_TTL_MS = 3 * 60 * 1_000L;
    private static final int FETCH_LIMIT = 60;
    /** Blocket returnerar aldrig fler än 50 träffar, oavsett {@code lim} — och {@code page} ignoreras. */
    private static final int PAGE_CAP = 50;

    /** Försäljningsform i Blockets API: 1 = begagnad till salu, 2 = ny bil till salu, 5 = leasing. */
    private static final String SALES_FORM_KOP = "&sales_form=1&sales_form=2";
    private static final String SALES_FORM_LEASING = "&sales_form=5";

    /**
     * Under detta är beloppet en månadsavgift, inte ett köppris. Delas med
     * {@link UpcomingAdCheckService#arManadsavgift} så att de två ställena aldrig glider isär.
     */
    static final int LOWEST_PLAUSIBLE_CAR_PRICE_KR = 10_000;

    /**
     * Milgräns på köpsökningen, i skandinaviska mil ({@code mileage_unit} är alltid
     * {@code SCANDINAVIAN_MILE}).
     *
     * <p>Utan gräns sätts golvet av marknadens mest slitna exemplar, och eftersom budgettaket
     * mäts mot billigaste annonsen blev bilar "köpbara" på en bil ingen tänkt sig. Mätt
     * 2026-08-08 för en 200 000-budget: Enyaq visades från 229 900 kr — en bil som gått
     * 21 091 mil (210 000 km) — och slank därmed under taket, medan billigaste exemplaret
     * under 10 000 mil kostade 339 900 kr. Samma bild för ID.4 (249 000 kr / 15 742 mil mot
     * 309 900 kr) och EV6 (279 900 kr / 18 735 mil mot 316 990 kr).
     *
     * <p>Gränsen gör inte utbudet magrare, tvärtom: träfflistan kapas vid 50 annonser, så
     * slitna bilar tar platser från de köpbara. ID.4 gav 42 användbara annonser utan gränsen
     * och 46 med den. Äldre billiga elbilar överlever också — Leaf 2018 från 79 800 kr (15 kvar),
     * Zoe 2019 från 79 900 kr (30 kvar), e-Golf 2019 från 144 900 kr (12 kvar).
     */
    static final int MAX_MILEAGE_MIL = 10_000;

    /**
     * Andra steget i milgränsen, för modeller som inte finns lågmilade nog att ge en prisrad.
     *
     * <p>Gränsen lättas i steg i stället för att släppas: ett golv satt av en 15 000-milare
     * ligger fortfarande närmare den bil någon faktiskt köper än ett satt av en 21 000-milare,
     * och det var just det språnget som gjorde Enyaq "köpbar" på 229 900 kr 2026-08-08.
     */
    static final int RELAXED_MILEAGE_MIL = 15_000;

    /**
     * Milgränsens trappa, snävast först. Sista steget är {@code null} = hela marknaden, kvar
     * som sista utväg för modeller som inte finns lågmilade alls — utan prisrad kan
     * {@code GroqService.exceedsBudgetCeiling} inte fälla bilen (den kräver två annonser),
     * och då hade en tunn lista tyst avväpnat budgettaket.
     */
    static final List<Integer> MILEAGE_STEPS_MIL =
            Collections.unmodifiableList(Arrays.asList(MAX_MILEAGE_MIL, RELAXED_MILEAGE_MIL, null));

    /**
     * Så många annonser måste det milfiltrerade steget ge för att duga som prisrad. Under det
     * prövas nästa steg i {@link #MILEAGE_STEPS_MIL}.
     */
    private static final int MIN_ADS_FOR_RANGE = 2;
    /** Färre än så ur en full träfflista betyder att andra modeller tagit platserna. */
    private static final int FA_AV_RATT_MODELL = 10;
    /**
     * Över detta är beloppet ett köppris, inte en månadsavgift — en ID.4 låg som leasingannons
     * med 539 500 kr i månadsfältet.
     */
    private static final int HIGHEST_PLAUSIBLE_MONTHLY_KR = 20_000;

    /** @param typisktKr mittenpriset, eller mitten av spannet när Blocket bara visade ändarna av en lång lista */
    public record PriceRange(int minKr, int maxKr, int count, String formatted, int typisktKr) {
        public PriceRange(int minKr, int maxKr, int count, String formatted) {
            this(minKr, maxKr, count, formatted, minKr + (maxKr - minKr) / 2);
        }
    }

    /**
     * Vilka annonser som får sätta prisraden, uttryckt i Blockets EGNA fältvärden.
     *
     * <p>Prisgolvet var tidigare blint för drivmedel och växellåda: sökningen skickar bara
     * {@code q=<märke modell>}, och {@code pricesFrom} filtrerade på pris, årsmodell, mil och
     * modellsiffra — aldrig på {@code fuel} eller {@code transmission}, fast Blocket skickar
     * med båda i varje annons. En förfrågan om bensin + automat fick alltså sitt budgettak
     * mätt mot en manuell diesel. Uppmätt 2026-08-13 (annonser under 10 000 mil):
     *
     * <ul>
     *   <li>Volvo XC60: golvet 125 500 kr mot 249 900 kr för billigaste bensinautomat</li>
     *   <li>Volvo XC40 2019: 227 000 mot 259 500 — bilen slank under 230 000-taket med
     *       3 000 kr marginal på annonser användaren inte kan köpa</li>
     *   <li>VW T-Roc: golvet 159 900 kr fast det finns NOLL bensinautomater under 10 000 mil</li>
     * </ul>
     *
     * <p>Fälten är fritext hos Blocket, inte koder. Uppmätta värden 2026-08-13 över XC60, RAV4,
     * Golf, Niro och Model 3 (250 annonser): {@code fuel} är "Bensin", "Diesel", "El",
     * "Hybrid bensin" eller "Plug-in Bensin", och {@code transmission} är "Automatisk" eller
     * "Manuell". Enstaka annonser har fältet TOMT.
     *
     * <p><b>Tomt fält räknas som icke-match, till skillnad från saknad körsträcka som släpps
     * igenom.</b> Avsteget är avsiktligt: milgränsen finns för att hålla vrak borta, och där är
     * en okänd körsträcka ingen anledning att stryka en annons. Här är hela poängen att golvet
     * ska sättas av en bil som matchar det användaren bad om, och ett tomt fält är inget bevis
     * för att den gör det. Trappan nedan gör avsteget ofarligt.
     */
    public record AdFilter(Set<String> fuels, String gearbox) {

        /** Inget filter — golvet sätts av billigaste annons oavsett drivlina, som före 2026-08-13. */
        public static final AdFilter NONE = new AdFilter(Set.of(), null);

        public AdFilter {
            fuels = fuels == null ? Set.of() : Set.copyOf(fuels);
        }

        boolean isEmpty() { return fuels.isEmpty() && gearbox == null; }

        /**
         * Drivmedlet matchas på PREFIX och inte på likhet, eftersom "Hybrid bensin" ska räknas
         * som bensin (en självladdande hybrid är en bensinbil, samma bedömning som
         * {@code GroqService.fuelIntent} gör) medan "Plug-in Bensin" inte ska det — den som
         * bett om bensin har inte bett om en laddhybrid. Anroparen skickar därför hela
         * prefixet: "Bensin" och "Hybrid bensin" är två olika poster i mängden.
         */
        boolean matches(JsonNode doc) {
            if (!fuels.isEmpty()) {
                String f = doc.path("fuel").asString("");
                if (f.isBlank() || fuels.stream().noneMatch(f::equalsIgnoreCase)) return false;
            }
            if (gearbox != null) {
                String g = doc.path("transmission").asString("");
                if (!gearbox.equalsIgnoreCase(g)) return false;
            }
            return true;
        }

        /** Filtret MÅSTE ingå i cachenyckeln — annars serveras ett elbilssöks golv till ett bensinsök. */
        String cacheKey() {
            if (isEmpty()) return "";
            return "|f=" + String.join("+", fuels.stream().sorted().toList()) + ";g=" + gearbox;
        }
    }

    /** Årsmodeller från och med, till och med. {@code till} är {@link #TILLS_VIDARE} för den som säljs än. */
    record Ar(int fran, int till) {
        static Ar kring(Integer year) { return year == null ? null : new Ar(year - 1, year + 1); }

        boolean har(int year) { return year >= fran && year <= till; }
    }

    static final int TILLS_VIDARE = 9999;

    /**
     * Årsmodellerna en viss version av bilen såldes, till exempel 2019-2021 för MG ZS EV med det
     * mindre batteriet.
     *
     * @param modell namnet att söka på om versionens eget namn inte ger några annonser
     * @param text   så som det visas: "2019–2021" eller "från 2022"
     * @param filter drivmedlet, så att en Hyundai Kona på bensin inte sätter elbilens pris
     */
    public record Arsmodeller(int fran, int till, String modell, String text, AdFilter filter) {}

    private record CacheEntry(PriceRange result, long timestamp) {}

    private final HttpClient httpClient = HttpClient.newHttpClient();
    private final ObjectMapper mapper = new ObjectMapper();
    private final Map<String, CacheEntry> cache = new ConcurrentHashMap<>();
    private final NumberFormat sekFmt = NumberFormat.getNumberInstance(new Locale("sv", "SE"));

    /**
     * Billigaste och dyraste annonsen för bilen, årsmodellsfiltrerad ±1 år.
     *
     * <p>Undre gränsen var tidigare 20:e percentilen, vilket kastade bort en femtedel av den
     * verkliga marknadens billigaste annonser: Kia EV3 visades från 434 900 kr när billigaste
     * annonsen låg på 369 900 kr, Dacia Sandero från 105 000 kr när marknaden börjar på
     * 42 900 kr. Siffran är inte kosmetisk — budgettaket mäts mot den, så bilar föll som "för
     * dyra" trots att de gick att köpa. Nu tas i stället bara uppenbara avvikare bort:
     * medianrelativa gränser (0,4× och 2,5×) fångar fluff- och scamannonser utan att stryka
     * ett helt prisspann.
     *
     * <p>Årsmodellen sätts med {@code year_from}/{@code year_to}. Det hette tidigare
     * {@code year_min}/{@code year_max}, som API:t tyst ignorerade — varje årsmodell av samma
     * bil fick då identiskt prisspann (en Leaf 2018 och en Leaf 2022 visades båda
     * 129 900–198 900 kr). Filtreringen görs dessutom om på {@code docs[].year} här, eftersom
     * parametrarna redan en gång slutat fungera utan att något gick sönder synligt.
     *
     * <p>Sorterat på pris stigande, inte relevans: träfflistan kapas vid 50 annonser och
     * {@code page} ignoreras, så relevansordningen gömde de billigaste bilarna bakom taket.
     * Kia EV3 började på 359 000 kr — vi visade 369 900 kr, och före det 434 900 kr. Är listan
     * full hämtas även den dyraste änden, annars vore maxpriset den 50:e billigaste bilen.
     *
     * @return null när ingen annons matchar bilen och årsmodellen — anroparen får då avgöra
     *         på annan grund (se GroqService.verifiedFloor)
     */
    public PriceRange fetchPriceRange(String carTitle) {
        return fetchRange(carTitle, false, AdFilter.NONE);
    }

    /**
     * Som ovan, men bara annonser som matchar det användaren faktiskt bad om får sätta golvet.
     * Se {@link AdFilter} för varför, och {@code GroqService.adFilterFor} för hur formulärets
     * val översätts till Blockets fältvärden.
     */
    public PriceRange fetchPriceRange(String carTitle, AdFilter filter) {
        return fetchRange(carTitle, false, filter == null ? AdFilter.NONE : filter);
    }

    /**
     * Priset för just den versionen av bilen. Finns inga annonser blir svaret {@code null}, aldrig
     * hela modellens pris: det skulle visa den gamla bilens pris på den nya.
     */
    public PriceRange prisForArsmodeller(String carTitle, Arsmodeller ar) {
        if (ar == null) return fetchPriceRange(carTitle);
        String query = extractSearchQuery(carTitle);
        if (query == null || query.isBlank()) return null;
        String cacheKey = query + "|" + ar.fran() + "-" + ar.till() + ar.filter().cacheKey();
        CacheEntry cached = cache.get(cacheKey);
        if (cached != null && System.currentTimeMillis() - cached.timestamp() < CACHE_TTL_MS)
            return cached.result();
        try {
            Ar spann = new Ar(ar.fran(), ar.till());
            PriceRange result = rangeFor(query, spann, false, ar.filter());
            if ((result == null || result.count() < MIN_ADS_FOR_RANGE) && ar.modell() != null) {
                PriceRange bredare = rangeFor(ar.modell(), spann, false, ar.filter());
                if (bredare != null) result = bredare;
            }
            if (result == null) return null;
            result = new PriceRange(result.minKr(), result.maxKr(), result.count(),
                    result.formatted().replaceFirst("\\)$", ", årsmodell " + ar.text() + ")"), result.typisktKr());
            cache.put(cacheKey, new CacheEntry(result, System.currentTimeMillis()));
            return result;
        } catch (Exception e) {
            return null;
        }
    }

    /**
     * Samma sökning, men privatleasing — där är beloppet kr/mån och ett helt annat prisläge.
     * Leasingannonser ligger annars mitt i köpträfflistan med månadsavgiften i samma
     * {@code price.amount} och samma {@code price_unit} "kr": 4 495 kr bredvid 479 000 kr.
     */
    public PriceRange fetchLeasingRange(String carTitle) {
        return fetchRange(carTitle, true, AdFilter.NONE);
    }

    private PriceRange fetchRange(String carTitle, boolean leasing, AdFilter filter) {
        String query = extractSearchQuery(carTitle);
        if (query == null || query.isBlank()) return null;
        // Privatleasing gäller nya bilar — annonserna ligger på årsmodell 2026-2027 medan AI:n
        // sätter ett årtal som hör begagnatmarknaden till. Årsfiltret hade tömt träfflistan.
        Integer year = leasing ? null : extractYear(carTitle);

        boolean longRange = !leasing && carTitle.toLowerCase(java.util.Locale.ROOT).contains("long range");
        String cacheKey = (leasing ? "leasing|" : longRange ? "longrange|" : "") + (year != null ? query + "|" + year : query)
                + filter.cacheKey();
        CacheEntry cached = cache.get(cacheKey);
        if (cached != null && System.currentTimeMillis() - cached.timestamp() < CACHE_TTL_MS)
            return cached.result();

        try {
            // Long Range kostar klart mer än det lilla batteriet (MG ZS EV: 197 000 mot 130 000 kr), så den söks
            // för sig. Skriver för få säljare ut namnet gäller hela modellen, som förut.
            PriceRange result = longRange ? rangeFor(query + " Long Range", Ar.kring(year), false, filter) : null;
            if (result == null || result.count() < 5) result = rangeFor(query, Ar.kring(year), leasing, filter);

            /*
             * Trappa nummer två, byggd av exakt samma skäl som milgränsens: filtret får aldrig
             * kosta hela prisraden. Utan reservsteget vore ett för snävt filter INTE en
             * skärpning utan en tyst uppluckring — GroqService.exceedsBudgetCeiling kan bara
             * fälla en bil som har en prisrad, så en tömd träfflista slipper igenom allt.
             *
             * Villkoret är count < MIN_ADS_FOR_RANGE och inte bara null, av samma anledning:
             * budgettaket kräver två annonser, så en ensam kvarvarande träff avväpnar det lika
             * effektivt som noll. Hellre ett trubbigt golv än inget golv alls.
             */
            if (!filter.isEmpty() && (result == null || result.count() < MIN_ADS_FOR_RANGE))
                result = rangeFor(query, Ar.kring(year), leasing, AdFilter.NONE);

            // Inga annonser: kom ihåg det några minuter, så att samma sökning inte frågar Blocket om igen
            if (result == null) {
                cache.put(cacheKey, new CacheEntry(null, System.currentTimeMillis() - CACHE_TTL_MS + TOM_TTL_MS));
                return null;
            }
            cache.put(cacheKey, new CacheEntry(result, System.currentTimeMillis()));
            return result;

        } catch (Exception e) {
            return null;
        }
    }

    /** Ett försök med ett givet filter — hela milgränstrappan, men utan cache och reservsteg. */
    private PriceRange rangeFor(String query, Ar year, boolean leasing, AdFilter filter)
            throws Exception {
        {
            // Leasingannonser gäller nya bilar och saknar körsträcka — milgränsen är en
            // begagnatregel och hade bara tömt den träfflistan.
            Integer milTak = leasing ? null : MAX_MILEAGE_MIL;

            JsonNode billigast = fetchDocs(query, year, leasing, "PRICE_ASC", milTak);
            if (billigast == null || billigast.isEmpty()) return null;

            String digits = modelDigits(query);
            List<Integer> prices = pricesFrom(billigast, year, leasing, digits, milTak, filter);

            // Milgränsen får aldrig kosta hela prisraden, men den lättas ett steg i taget i
            // stället för att släppas: räcker inte de lågmilade annonserna prövas 15 000 mil,
            // och först när även det steget är för tunt tas hela marknaden in.
            for (Integer nasteTak : MILEAGE_STEPS_MIL) {
                if (milTak == null || prices.size() >= MIN_ADS_FOR_RANGE) break;
                if (nasteTak != null && nasteTak <= milTak) continue;   // redan prövat
                JsonNode bredare = fetchDocs(query, year, leasing, "PRICE_ASC", nasteTak);
                if (bredare == null || bredare.isEmpty()) continue;
                milTak = nasteTak;
                billigast = bredare;
                prices = pricesFrom(billigast, year, leasing, digits, nasteTak, filter);
            }

            // Syskonmodeller kan fylla listan: "Hyundai IONIQ 5" gav 50 träffar på Ioniq och Ioniq 3,
            // och kvar blev en IONIQ 5 N för 843 900 kr. Relevansordningen ger rätt modell.
            if (!leasing && billigast.size() >= PAGE_CAP && prices.size() < FA_AV_RATT_MODELL) {
                JsonNode relevanta = fetchDocs(query, year, false, "RELEVANCE", milTak);
                if (relevanta != null) prices = medRelevanta(prices, pricesFrom(relevanta, year, false, digits, milTak, filter));
            }

            boolean kapad = billigast.size() >= PAGE_CAP;
            // Full lista = vi såg bara den billigaste änden; dyraste priset finns bortom taket.
            //
            // Leasing hämtar aldrig den änden. Företagsleasing ("Businesslease 1500mil/år"),
            // månadshyra ("HYR PER MÅNAD", 12 375 kr) och privatleasing ligger i samma
            // träfflista utan något fält som skiljer dem åt — bindningstid finns varken som
            // annonsfält eller filter, bara ett prisfilter (leaseprice_month). Privatleasingen
            // för en modell är däremot ett smalt band som ryms i de 50 billigaste: ID.4 låg på
            // 3 021-4 695 kr/mån där, mot 12 375 kr/mån när dyraste änden togs med.
            if (kapad && !leasing) {
                JsonNode dyrast = fetchDocs(query, year, leasing, "PRICE_DESC", milTak);
                if (dyrast != null)
                    return medTypisktPris(rangeOf(prices, pricesFrom(dyrast, year, false, digits, milTak, filter), false, true),
                            fetchDocs(query, year, false, "RELEVANCE", milTak), year, digits, milTak, filter);
            }

            return rangeOf(prices, leasing, kapad);
        }
    }

    /**
     * Vid fler än 50 annonser har vi bara de billigaste och de dyraste, och mitten mellan dem är inte vad bilen
     * brukar kosta: ID.4 (2022) gav 372 000 kr. Blockets eget urval är ett tvärsnitt, så medianen tas därifrån.
     */
    private PriceRange medTypisktPris(PriceRange r, JsonNode urval, Ar year, String digits, Integer milTak, AdFilter filter) {
        if (r == null || urval == null) return r;
        List<Integer> p = pricesFrom(urval, year, false, digits, milTak, filter).stream().sorted().toList();
        return p.size() < 5 ? r : new PriceRange(r.minKr(), r.maxKr(), r.count(), r.formatted(), p.get(p.size() / 2));
    }

    /** Den längre listan, med billigaste annonsen kvar. Samma annons får inte räknas två gånger. */
    static List<Integer> medRelevanta(List<Integer> billigast, List<Integer> relevanta) {
        if (relevanta.size() <= billigast.size()) return billigast;
        List<Integer> ut = new ArrayList<>(relevanta);
        if (!billigast.isEmpty() && !ut.contains(Collections.min(billigast))) ut.add(Collections.min(billigast));
        return ut;
    }

    /**
     * Rå träfflista för en fritextsökning — annonsernas NAMN, inte deras priser.
     *
     * <p>Finns för kommande-köns annonskoll ({@link UpcomingAdCheckService}): frågan där är inte
     * "vad kostar bilen" utan "finns bilen över huvud taget till salu", och den frågan går inte
     * att ställa till {@link #priceRange} — den svarar {@code null} både när modellen saknas helt
     * och när annonserna finns men inga priser överlever milgränsen och prisvakterna.
     *
     * <p><b>{@code null} och tom lista betyder olika saker och slås aldrig ihop.</b> {@code null}
     * är "uppslaget misslyckades" (nätfel, annat svar än 200), tom array är "Blocket svarade,
     * noll träffar". Ett misslyckat uppslag som såg ut som noll annonser hade blivit ett tyst
     * godkännande av varje parkering i kön — samma fälla som cargo-jobbet stod i när en död
     * parser rapporterade 100 % täckning.
     */
    public JsonNode searchAds(String query) {
        try {
            return fetchDocs(query, null, false, "PRICE_ASC", null);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return null;
        } catch (Exception e) {
            return null;
        }
    }

    private JsonNode fetchDocs(String query, Ar year, boolean leasing, String sort, Integer mileageTo)
            throws Exception {
        String url = SEARCH_URL + "?q=" + URLEncoder.encode(query, StandardCharsets.UTF_8)
                + "&page=0&lim=" + FETCH_LIMIT + "&sort=" + sort
                + (leasing ? SALES_FORM_LEASING : SALES_FORM_KOP);
        if (year != null) url += "&year_from=" + year.fran() + (year.till() == TILLS_VIDARE ? "" : "&year_to=" + year.till());
        // Parametern heter mileage_to. Mätt 2026-08-08 ignorerar API:t både milage_to och
        // mileage_max tyst och svarar med hela marknaden — samma fälla som year_min/year_max,
        // därför filtreras docs[].mileage om i pricesFrom.
        if (mileageTo != null) url += "&mileage_to=" + mileageTo;

        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .header("User-Agent", USER_AGENT)
                .header("Accept", "application/json")
                .GET()
                .build();

        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) return null;
        JsonNode docs = mapper.readTree(response.body()).path("docs");
        return docs.isArray() ? docs : null;
    }

    /** Träfflistan → prisspann. Egen metod för att gå att testa utan HTTP. */
    PriceRange priceRangeFrom(JsonNode docs, Integer year) {
        return priceRangeFrom(docs, year, null);
    }

    PriceRange priceRangeFrom(JsonNode docs, Integer year, String modelDigits) {
        return rangeOf(pricesFrom(docs, Ar.kring(year), false, modelDigits), false, false);
    }

    /** Som ovan, med milgränsen på — samma seam för att testa filtret utan HTTP. */
    PriceRange priceRangeFrom(JsonNode docs, Integer year, String modelDigits, Integer mileageTo) {
        return rangeOf(pricesFrom(docs, Ar.kring(year), false, modelDigits, mileageTo), false, false);
    }

    /** Som ovan, med drivmedels- och växellådsfiltret på. */
    PriceRange priceRangeFrom(JsonNode docs, Integer year, String modelDigits, Integer mileageTo,
                              AdFilter filter) {
        return rangeOf(pricesFrom(docs, Ar.kring(year), false, modelDigits, mileageTo, filter), false, false);
    }

    PriceRange priceRangeFrom(JsonNode docs, Ar ar, AdFilter filter) {
        return rangeOf(pricesFrom(docs, ar, false, null, null, filter), false, false);
    }

    /** Som ovan, för privatleasingens kr/mån. */
    PriceRange leasingRangeFrom(JsonNode docs, Integer year) {
        return rangeOf(pricesFrom(docs, Ar.kring(year), true), true, false);
    }

    /**
     * Beloppen ur träfflistan, med fel prisläge bortsorterat. {@code sales_form} räcker inte:
     * mätt 2026-08-07 låg leasingannonser på 4 495 kr märkta som "begagnad till salu", så
     * beloppets storlek är den enda tillförlitliga skiljelinjen mellan kr och kr/mån.
     */
    private List<Integer> pricesFrom(JsonNode docs, Ar year, boolean leasing) {
        return pricesFrom(docs, year, leasing, null, null);
    }

    private List<Integer> pricesFrom(JsonNode docs, Ar year, boolean leasing, String modelDigits) {
        return pricesFrom(docs, year, leasing, modelDigits, null);
    }

    private List<Integer> pricesFrom(JsonNode docs, Ar year, boolean leasing, String modelDigits,
                                     Integer mileageTo) {
        return pricesFrom(docs, year, leasing, modelDigits, mileageTo, AdFilter.NONE);
    }

    private List<Integer> pricesFrom(JsonNode docs, Ar year, boolean leasing, String modelDigits,
                                     Integer mileageTo, AdFilter filter) {
        List<Integer> prices = new ArrayList<>();
        for (JsonNode doc : docs) {
            int amount = doc.path("price").path("amount").asInt(0);
            if (leasing ? (amount <= 0 || amount > HIGHEST_PLAUSIBLE_MONTHLY_KR)
                        : amount <= LOWEST_PLAUSIBLE_CAR_PRICE_KR) continue;
            if (leasing && harMomsuppdelatPris(doc)) continue;
            if (year != null) {
                if (!year.har(doc.path("year").asInt(0))) continue;
            }
            // Saknad körsträcka släpps igenom: fältet är tomt på just de leasingannonser som
            // ändå faller på prisgolvet, och att kasta okända hade strukit riktiga annonser
            // om Blocket slutar fylla fältet.
            if (mileageTo != null) {
                int mil = doc.path("mileage").asInt(-1);
                if (mil > mileageTo) continue;
            }
            if (!matchesModel(doc, modelDigits)) continue;
            // Drivmedel och växellåda sist: filtret är det snävaste villkoret och det enda som
            // har ett reservsteg ovanför sig, så det ska mäta på en lista som redan passerat
            // pris, årsmodell, mil och modell.
            if (!filter.matches(doc)) continue;
            prices.add(amount);
        }
        return prices;
    }

    /**
     * Sant för annonser vars månadsbelopp är ett företags- eller finansieringspris, inte
     * privatleasing.
     *
     * <p>Blockets Leasing-hink ({@code sales_form=5}) bär båda sorterna och API:t har inget
     * filter som skiljer dem åt — {@code sales_form} har bara värdena 1, 2 och 5, och
     * {@code labels}, {@code flags} och {@code ad_type} är identiska. Skillnaden syns bara på
     * att beloppet är momsuppdelat: {@code amount_ex_vat} är satt på företagsleasing och
     * avbetalning, och saknas på privatleasing.
     *
     * <p>Mätt 2026-08-12 över Tesla Model 3, VW ID.4, Kia EV6 och Volvo XC60. Annonserna med
     * {@code amount_ex_vat} var undantagslöst begagnade bilar med verklig körsträcka
     * (2021-2024, 1 270-10 921 mil), de utan var nya (årsmodell 2027, noll mil) från
     * märkeshandlare. Annons 18117231 (HedBil i Jönköping, 2 723 kr) säger det rent ut i
     * texten: "Köp på avbetalning 2723kr / månad eller leasing för företag 2358kr / månad".
     *
     * <p>De satte dessutom golvet, som är talet budgettaket mäts mot: ID.4 visades från
     * 3 191 kr/mån på en 2021:a med 10 570 mil när privatleasingen börjar på 3 395 kr, och
     * Model 3 från 2 412 kr i stället för 6 295 kr.
     */
    private static boolean harMomsuppdelatPris(JsonNode doc) {
        return doc.path("price").has("amount_ex_vat");
    }

    /**
     * Siffran i modellnamnet, t.ex. "4" ur "Volkswagen ID.4". Null när namnet saknar siffror.
     *
     * <p>Blockets fritextsökning matchar syskonmodeller: {@code q=Volkswagen ID.4} gav ID. Buzz
     * (699 900 kr), ID.5 GTX och till och med Tiguan Allspace, och {@code q=Kia EV3} gav en
     * Kia PV5. Så länge felträffarna låg mitt i relevanslistan syntes de inte, men sedan
     * dyraste änden hämtas separat satte en ID. Buzz taket för ID.4:s prisspann.
     */
    static String modelDigits(String query) {
        if (query == null) return null;
        Matcher m = Pattern.compile("\\d+").matcher(query);
        return m.find() ? m.group() : null;
    }

    /**
     * Annonsen får bara räknas om märke + modell bär samma siffra som söktermen. Namn utan
     * siffror (Enyaq, Model Y, Leaf) filtreras inte alls — där finns ingen sådan förväxling
     * att skydda mot, och en regel som gissar hade kostat riktiga annonser.
     */
    private static boolean matchesModel(JsonNode doc, String modelDigits) {
        if (modelDigits == null) return true;
        String makeModel = doc.path("make").asString("") + doc.path("model").asString("");
        return makeModel.contains(modelDigits);
    }

    private PriceRange rangeOf(List<Integer> prices, boolean leasing, boolean kapad) {
        return rangeOf(prices, List.of(), leasing, kapad);
    }

    /**
     * Prisspannet ur den billigaste och den dyraste änden av träfflistan.
     *
     * <p>Varje ände mäts mot sin EGEN median. Slogs de ihop hamnade medianen bland de dyraste
     * bilarna när modellen sålts länge, och då räknades hela den billiga änden som avvikare:
     * Volvo V60 visades från 562 900 kr och Golf från 501 004 kr (2026-12-25).
     */
    PriceRange rangeOf(List<Integer> billiga, List<Integer> dyra, boolean leasing, boolean kapad) {
        List<Integer> lag = billiga.stream().sorted().toList();
        List<Integer> hog = dyra.isEmpty() ? lag : dyra.stream().sorted().toList();
        if (lag.isEmpty()) lag = hog;
        if (lag.isEmpty()) return null;
        int n = billiga.size() + dyra.size();
        int lagMedian = lag.get(lag.size() / 2), hogMedian = hog.get(hog.size() / 2);
        int min = lag.get(0), max = hog.get(hog.size() - 1);
        for (int p : lag) { if (p >= 0.4 * lagMedian) { min = p; break; } }
        for (int p : hog) { if (p <= 2.5 * hogMedian) max = p; }
        String antal = kapad ? "50+ annonser" : n + " annonser";
        String formatted = sekFmt.format(min) + " – " + sekFmt.format(max)
                + (leasing ? " kr/mån (" : " kr (") + antal + ")";
        return kapad ? new PriceRange(min, max, n, formatted) : new PriceRange(min, max, n, formatted, lagMedian);
    }

    private Integer extractYear(String title) {
        return CarTitle.year(title);
    }

    private String extractSearchQuery(String title) {
        if (title == null) return null;
        String s = CarTitle.stripYear(title);
        // Strip engine displacement: "1.0 TSI", "1.5 T-GDI", "2.0 TDI", etc.
        s = s.replaceAll("\\s+\\d+[.,]\\d+.*$", "").trim();
        // Strip battery capacity: "26 kWh", "51 kWh", etc.
        s = s.replaceAll("(?i)\\s+\\d+\\s*kwh.*$", "").trim();
        // "Enyaq iV 60" gav inga träffar alls på Blocket, "Enyaq" ger 35 (2026-12-27)
        s = s.replaceAll("(?i)(\\bEnyaq( Coup[eé])?)( iV)?\\s+\\d+x?$", "$1").trim();
        // Strip EV range variants
        s = s.replaceAll("(?i)\\s+(Long Range|Short Range|Extended Range|Standard Range|Single Motor|Dual Motor|Grande Autonomie).*$", "").trim();
        return s;
    }
}
