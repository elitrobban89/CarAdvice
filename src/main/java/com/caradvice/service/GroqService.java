package com.caradvice.service;

import com.caradvice.model.CargoSpecDto;
import com.caradvice.model.EvSpecDto;
import com.caradvice.model.CarPreferences;
import com.caradvice.model.CarRecommendation;
import com.caradvice.model.InsightTaxonomy;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** @author Robert Andersson Kopler */
@Service
public class GroqService {

    private static final Logger log = LoggerFactory.getLogger(GroqService.class);
    private static final String SUBSCRIPTION_PRICE = "29 kr/mån";
    private static final String DEPRECIATION_RULE =
            "NYPRIS PER GENERATION: Se \"ICE-nypris\"-tabellen nedan. Begagnatpris = nypris (för bilens generation) × koefficient: ×0.85 (1år), ×0.75 (2år), ×0.65 (3år), ×0.57 (4år), ×0.50 (5år), ×0.44 (6år), ×0.39 (7år), ×0.34 (8+år).";

    /**
     * Uppmätta begagnatgolv för elbilar — prisankare åt modellvalet.
     *
     * <p>Elbilskategorin var den enda utan exempellista i prompten (SUV och Småbil har sina),
     * så AI:n fick nypristabellen plus {@link #DEPRECIATION_RULE} och skulle räkna ut
     * begagnatpriserna själv. Den överskattar dem systematiskt: live 2026-08-10 gav elbil +
     * 200 000 kr förslagen EV6/Leaf/Polestar 2, där EV6:s billigaste annons låg på 316 990 kr
     * och utlöste banderollen om att budgeten inte räcker — medan MG4 fanns från 193 990 kr och
     * MG5 från 179 700 kr. Ingen vakt hade fällt någon av dem; de föreslogs bara aldrig.
     *
     * <p><b>Håll listan i synk med {@code CA_BUDGET_LEVELS.elbil} i car-advice-main.js.</b> Det
     * är samma siffror sedda från två håll — budgetrutan säger vad pengarna räcker till, den här
     * listan säger åt AI:n vad den får föreslå — och går de isär motsäger sidan sig själv inom
     * samma vy. Golven är mätta mot Blocket med **högst 10 000 mil** och samma outlier-trimning
     * som prisraden på korten; utan milgränsen sätts golvet av marknadens mest slitna exemplar.
     * Siffrorna åldras: mät om båda listorna samtidigt, aldrig bara den ena.
     */
    /**
     * Uppmätta begagnatgolv, som DATA och inte bara som prompttext.
     *
     * <p>Första versionen stod bara i prompten, och två live-sökningar 2026-08-10 visade att det
     * inte räcker: Kia EV6 föreslogs för en 200 000-budget i BÅDA körningarna, med sitt eget golv
     * på 317 000 utskrivet tio rader ovanför regeln som förbjuder det. Samma lärdom som
     * familjespärren, drivmedelsvakten, årsmodellvakten och bagagekravet gav — en regel som bara
     * står i prompten är ingen regel. {@link #requireAffordableModels} läser den här tabellen.
     *
     * <p>Golven är billigaste annons med högst 10 000 mil (samma underlag som prisraden på
     * korten) och speglar {@code CA_BUDGET_LEVELS.elbil} i car-advice-main.js — mät om båda
     * samtidigt. Nyckeln matchas ord för ord mot titeln, mest specifika namnet vinner.
     */
    static final Map<String, Integer> EV_PRICE_FLOOR_KR = new LinkedHashMap<>(Map.ofEntries(
            // Alla mätta om 2026-12-26, bara annonser med drivmedel El. Polestar 2 och Kia Niro EV har
            // stigit mest sedan augusti (209 000 och 175 000), EV6 har sjunkit från 317 000.
            Map.entry("Renault Zoe",            55_000),
            Map.entry("Nissan Leaf",            59_000),
            Map.entry("MG ZS EV",               130_000),
            Map.entry("Volkswagen e-Golf",      139_000),
            Map.entry("Hyundai Ioniq Electric", 139_000),
            Map.entry("Hyundai Kona Electric",  180_000),
            Map.entry("MG5",                    185_000),
            Map.entry("MG4",                    190_000),
            Map.entry("Tesla Model 3",          210_000),
            Map.entry("Renault Megane E-Tech",  210_000),
            Map.entry("Volkswagen ID.3",        219_000),
            Map.entry("Kia Niro EV",            220_000),
            Map.entry("Volkswagen ID.4",        245_000),
            Map.entry("Polestar 2",             289_000),
            Map.entry("Skoda Enyaq",            295_000),
            Map.entry("Hyundai Ioniq 5",        299_000),
            Map.entry("Kia EV6",                300_000))
            // SORTERAD på pris: Map.ofEntries är OORDNAD, så både prisraden och den ihopslagna
            // volymraden fick en godtycklig ordning som dessutom kunde ändras mellan byggen.
            // Billigast först gör listan läsbar och prompten reproducerbar.
            .entrySet().stream()
            // Namnet som tiebreak: Model 3 och Megane står båda på 210 000, och utan andra
            // steget hade de två kunnat byta plats mellan byggen.
            .sorted(Map.Entry.<String, Integer>comparingByValue().thenComparing(Map.Entry::getKey))
            .collect(java.util.stream.Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue,
                    (a, b) -> a, LinkedHashMap::new)));

    private static final String EV_PRICE_FLOORS_INTRO =
            "ELBIL (kategori \"elbil\") — UPPMÄTTA BEGAGNATGOLV på svenska marknaden (billigaste annons"
            + " med högst 10 000 mil, december 2026). Använd dem som prisankare i stället för att räkna"
            + " fram priset ur nypriset";

    /** Promptraden byggs UR tabellen — annars glider text och vakt isär vid nästa mätning. */
    private static final String EV_PRICE_FLOORS_TABELL =
            // Locale.ROOT med flit: svensk locale ger HÅRT mellanslag (U+00A0) som
            // grupperingstecken, och då matchar varken testet eller en sökning i prompten det
            // som står där. Samma familj av fälla som U+202F i AI-titlarna 2026-08-10.
            EV_PRICE_FLOOR_KR.entrySet().stream()
                    .map(e -> e.getKey() + " fr. ca "
                            + String.format(java.util.Locale.ROOT, "%,d", e.getValue()).replace(',', ' '))
                    .collect(java.util.stream.Collectors.joining(", "));

    private static final String EV_PRICE_FLOORS_REGLER =
            "\nEn modell vars golv ligger över budgeten + 30 000 kr är fel förslag — välj i stället en"
            + " modell vars golv ligger nära budgeten. Regeln gäller BARA när användaren angett en"
            + " budget."
            // Taket lästes som ett FÖNSTER i skarpt prov 2026-09-05: användaren nämnde bara att
            // hen tittar på en EV6 (golv 317 000) och fick sju bilar, medan MG5 (578 l till
            // 180 000 kr) föll bort med motiveringen "begagnatgolv som ligger över 30 000 kr
            // från din budget". Ett LÄGRE pris är en fördel; regeln är ett tak, inte ett spann.
            + " Regeln är ett TAK och aldrig ett spann: ett lägre golv är aldrig ett skäl att välja"
            + " bort en bil, och att användaren nämner en dyrare bil gör den inte till en budget."
            + " Har ingen budget angetts — hitta inte på en, och sålla då aldrig på pris."
            + " Golvet är billigaste exemplaret: ett välutrustat eller lågmilat exemplar kostar mer.";

    /** Hela blocket — chatten och testernas {@code prefs == null}-väg får alltid det här. */
    private static final String EV_PRICE_FLOORS =
            EV_PRICE_FLOORS_INTRO + ":\n" + EV_PRICE_FLOORS_TABELL + "." + EV_PRICE_FLOORS_REGLER;

    /**
     * Samma regler, utan modellraderna — för sökningar där användarprompten redan bär golven.
     *
     * <p>Uppmätt 2026-09-08: {@code affordableModelsLine} skriver ut exakt samma modeller med
     * exakt samma golv i användarprompten ("MODELLER SOM RYMS I BUDGETEN"), budgetfiltrerade,
     * OCH namnger dem som ligger över taket. Tabellen här var alltså samma 423 tecken en gång
     * till i samma anrop. Reglerna är däremot inte dubblerade och måste stanna.
     */
    private static final String EV_PRICE_FLOORS_UTAN_TABELL =
            EV_PRICE_FLOORS_INTRO + ". De golv som är aktuella för budgeten står i användarens"
            + " fråga." + EV_PRICE_FLOORS_REGLER;

    /**
     * Sant när användarprompten redan skriver ut golven med priser.
     *
     * <p>Frågar {@link #affordableModelsLine} i stället för att upprepa dess fyra villkor —
     * villkoren har flyttat sig två gånger (golvvakt, nybil/leasing, "ryms hela tabellen"), och
     * en kopia av dem här hade glidit isär vid nästa ändring precis som text och vakt gjorde.
     */
    static boolean golvenStarIAnvandarprompten(CarPreferences prefs) {
        return prefs != null && affordableModelsLine(prefs).contains(GOLVLISTA_MARKOR);
    }

    /** Rubriken som gör golvlistan igenkännlig — delas av raden som skriver den och vakten ovan. */
    static final String GOLVLISTA_MARKOR = "MODELLER SOM RYMS I BUDGETEN";

    /**
     * {@code budgetShortfallFromKr} är null i normalfallet. Är den satt gick ingen bil att
     * hitta inom budgettaket — korten visas ändå (tomt resultat hjälper ingen), och värdet
     * är billigaste verkliga marknadspris bland dem så frontend kan säga varför.
     */
    public record Result(List<CarRecommendation> recommendations, boolean fromCache, long cacheAgeSeconds,
                         Integer budgetShortfallFromKr) {}

    @Value("${groq.api.key}")
    private String apiKey;

    @Value("${groq.model:openai/gpt-oss-120b}")
    private String model;

    @Value("${groq.chat.model:openai/gpt-oss-20b}")
    private String chatModel;

    // Reservmodell för rekommendationer/jämförelser: tredje 429-utväg (egen TPM-pott hos Groq)
    // och omförsöksmodell när svaret kom tillbaka trunkerat/tomt.
    // qwen är preview-tier hos Groq ("evaluation only") — därför reserv, inte primär.
    // Bevakas av hälsokollen så en avveckling larmar via UptimeRobot, och den bevakningen
    // BET 2026-09-17: qwen3.6-27b avvecklades och /api/health/groq svarade 503 MODEL_MISSING.
    // Reserven pekar sedan dess på qwen3.8-27b — se application.properties för hela historien.
    @Value("${groq.reserve.model:qwen/qwen3.8-27b}")
    private String reserveModel;

    /**
     * Fjärde modellen i 429-kedjan — ren kapacitet, ingen ny nyckel.
     *
     * <p>Taket är 8 000 tokens per minut <b>och modell</b>, inte per konto: ett fjärde
     * modellnamn på samma {@code GROQ_API_KEY} ger alltså en egen pott. Uppmätt 2026-09-08 tar
     * en sökning 7 334 av 8 000 på en modell, så varje extra modell är ungefär en sökning till
     * i en skur — och det är den enda spak som flyttar antalet sökningar per minut. Att korta
     * prompten gör det inte: två anrop kräver ≤ 4 000 per anrop och prompten ensam är ~4 200.
     *
     * <p>TOM som default med flit. En modell som inte finns hos kontot ligger sist i kedjan,
     * nås först när de tre andra gett 429, och byter då en ärlig 429:a mot ett hårt fel. Sätts
     * bara till ett namn som setts i {@code GET /api/admin/groq-models}.
     */
    @Value("${groq.fourth.model:}")
    private String fourthModel;

    // Extra modeller som hälsokollen bevakar utöver de egna — Tag/VaderKlader kör gpt-oss-120b
    // men saknar egen /health/groq, så avveckling larmas härifrån
    @Value("${groq.watched.models:openai/gpt-oss-120b}")
    private String watchedModels;

    private final ExpertInsightService expertInsightService;
    private final ValueRetentionClient valueRetentionClient;
    private final SafetyRatingService safetyRatingService;
    private final EvSpecService evSpecService;
    private final CargoSpecService cargoSpecService;
    private final BlocketPriceService blocketPriceService;
    private final NewCarPriceService newCarPriceService;
    private final FeedbackService feedbackService;
    private final IceConsumptionService iceConsumptionService;
    private final FuelPriceService fuelPriceService;
    private final ElectricityPriceService electricityPriceService;
    private final LeasingPriceService leasingPriceService;

    /**
     * Vad splashens datarader ska visa: modellnamnet rekommendationerna körs på och de priser
     * som redan ligger i cachen.
     *
     * <p>Går via GroqService därför att det är den som äger båda pristjänsterna — alternativet
     * hade varit att injicera dem en andra gång i controllern. Värdena hämtas utan att blockera:
     * en sidladdning får aldrig vänta på en systertjänst som sover (se
     * {@link FuelPriceService#senastKandaPriser()}).
     *
     * @return karta med {@code model}, {@code bensin95}, {@code diesel}, {@code elHemma} och
     *         {@code elSnabb}; prisfälten är 0 tills en hämtning lyckats.
     */
    public java.util.Map<String, Object> splashDatapunkter() {
        double[] bransle = fuelPriceService.senastKandaPriser();
        java.util.Map<String, Object> ut = new java.util.LinkedHashMap<>();
        ut.put("model", model);
        ut.put("bensin95", bransle[0]);
        ut.put("diesel", bransle[1]);
        ut.put("elHemma", ElectricityPriceService.HEMMA_KR_PER_KWH);
        ut.put("elSnabb", electricityPriceService.senastKandSnabbladdning());
        return ut;
    }

    public GroqService(ExpertInsightService expertInsightService, SafetyRatingService safetyRatingService,
                       EvSpecService evSpecService, CargoSpecService cargoSpecService,
                       BlocketPriceService blocketPriceService, NewCarPriceService newCarPriceService,
                       FeedbackService feedbackService, IceConsumptionService iceConsumptionService,
                       FuelPriceService fuelPriceService, ElectricityPriceService electricityPriceService,
                       LeasingPriceService leasingPriceService,
                       ValueRetentionClient valueRetentionClient) {
        this.valueRetentionClient = valueRetentionClient;
        this.leasingPriceService = leasingPriceService;
        this.expertInsightService = expertInsightService;
        this.safetyRatingService = safetyRatingService;
        this.evSpecService = evSpecService;
        this.cargoSpecService = cargoSpecService;
        this.blocketPriceService = blocketPriceService;
        this.newCarPriceService = newCarPriceService;
        this.feedbackService = feedbackService;
        this.iceConsumptionService = iceConsumptionService;
        this.fuelPriceService = fuelPriceService;
        this.electricityPriceService = electricityPriceService;
    }

    private static final String GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
    private static final String GROQ_MODELS_URL = "https://api.groq.com/openai/v1/models";
    /**
     * Tokentaket för ett rekommendationssvar. Får INTE höjas utan att prompten krymps först.
     *
     * <p>Höjdes till 4000 2026-08-09 för att komma åt "AI-svaret blev ofullständigt", och gav
     * inom minuter <b>HTTP 413</b> live. Groq mäter en enskild förfrågan som
     * {@code prompt + reserverade max_tokens} mot per-minut-taket på 8 000 tokens, och avvisar
     * hela anropet med 413 "request too large" när summan går över — det är alltså inte svarets
     * längd som räknas utan takets. Systemprompten (nypristabeller, expertkontext,
     * feedback-kontext) är stor nog att 4 000 reserverade tokens spränger gränsen.
     *
     * <p>Vill man åt trunkeringen är vägen att korta systemprompten, inte att höja taket.
     * Reserverade tokens räknas dessutom mot dygnstaket (200 000 per organisation) som delas
     * med nattscrapern.
     */
    private static final int RECOMMENDATION_MAX_TOKENS = 3000;
    /**
     * Omförsökets tokentak. Lika med det ordinarie, och får inte höjas över det — samma regel
     * som {@link #RECOMMENDATION_MAX_TOKENS}, av samma skäl.
     *
     * <p>Stod på 4500 från {@code a0d7256} (2026-08-09) och sänktes sedan till 3400 för att
     * bekämpa trunkering, men aldrig hela vägen ned. Återställningen till 3000 som stängde 413
     * på primärvägen rörde alltså aldrig reservvägen, och den bar felet vidare tills trafiken
     * blev hög nog att visa det: mätt i produktionsloggen 2026-08-13 kl. 08:59-09:01 avvisades
     * sex anrop mot {@code qwen/qwen3.6-27b} med 413, med {@code Requested} 8044, 8092, 8110,
     * 8151, 8157 och 8165 mot taket 8000. Drar man bort de 3400 reserverade landar prompten på
     * 4644-4765 tokens — varenda ett av dem hade rymts under 8000 med 3000 reserverade.
     *
     * <p>Avvägningen är medveten: 3400 fanns för att ett omförsök med samma tak ofta upprepar
     * trunkeringen. Men 413 är ett hårt fel som fäller hela anropet, medan trunkering utlöser
     * just det omförsök som finns här — den sämre av de två utfallen är alltså 413. Vägen till
     * att bli av med båda går genom en kortare systemprompt, inte genom ett högre tak.
     */
    private static final int RETRY_MAX_TOKENS = RECOMMENDATION_MAX_TOKENS;
    private static final long CACHE_TTL_MS = 4 * 60 * 60 * 1000;
    private static final int MAX_CACHE_SIZE = 200;
    private static final long PRICES_TTL_MS = 60 * 60 * 1000;
    private static final int CHAT_MAX_HISTORY = 8;

    private volatile String cachedIcePrices = "";
    private volatile String cachedEvPrices = "";
    private volatile long pricesCachedAt = 0L;

    // Modellhallucinationsvakt: ordmängder för varje känd bil ur cargo_spec/ev_spec/ice_consumption
    // (~700+ modeller) — samma seed-data och uppdateringscykel som pris-cachen ovan.
    private volatile List<Set<String>> knownModelTokenSets = List.of();

    private final HttpClient httpClient = HttpClient.newHttpClient();
    private final ObjectMapper mapper = new ObjectMapper();
    /** Se {@link #registreraTokenanvandning} — läses av {@code GET /api/admin/token-usage}. */
    private final TokenUsageStats tokenStatistik = new TokenUsageStats();

    public Map<String, Object> tokenAnvandning() { return tokenStatistik.rapport(); }

    private final AiFailureStats aiFelStatistik = new AiFailureStats();

    public Map<String, Object> aiMisslyckanden() { return aiFelStatistik.rapport(); }
    private final Map<String, CacheEntry> cache = new ConcurrentHashMap<>();

    /**
     * {@code alternativeRanges} används bara av budgetalternativen — de behöver sina
     * Blocket-priser cachade tillsammans med bilarna, annars hade en cacheträff tappat
     * priserna som är hela poängen med raden. Null för vanliga poster.
     */
    private record CacheEntry(List<CarRecommendation> result, long timestamp, Integer budgetShortfallFromKr,
                              Map<String, BlocketPriceService.PriceRange> alternativeRanges, long ttlMs,
                              long prisTid) {
        CacheEntry(List<CarRecommendation> result, long timestamp, Integer budgetShortfallFromKr,
                   Map<String, BlocketPriceService.PriceRange> alternativeRanges, long ttlMs) {
            this(result, timestamp, budgetShortfallFromKr, alternativeRanges, ttlMs, timestamp);
        }
    }

    private final RekommendationsStatistik sokStatistik = new RekommendationsStatistik();

    public Map<String, Object> cacheStatistik() { return sokStatistik.rapport(); }

    /** Sökningar som pågår just nu, se {@link #getRecommendation}. */
    private final Map<String, CompletableFuture<Result>> pagaende = new ConcurrentHashMap<>();
    /** Så länge väntar en sökning på en likadan. Sidan ger upp efter 75 s. */
    private static final long VANTA_PA_LIKADAN_S = 70;

    /** Rekommendationssvaren i databasen. Fältinjektion av samma skäl som {@link #vektor}: null i GroqServiceTest. */
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    RekommendationsLager lager;

    /**
     * Utfallet av budgetkontrollen. {@code shortfallFromKr} är satt bara när INGEN bil gick
     * att hitta inom taket i någondera omgången — värdet är då billigaste verkliga
     * Blocket-pris bland de bilar som ändå visas, så användaren får veta vad som faktiskt
     * krävs i stället för att gissa varför förslagen ligger över budget.
     */
    private record BudgetOutcome(List<CarRecommendation> recommendations, Integer shortfallFromKr) {}

    public boolean isConfigured() {
        return apiKey != null && !apiKey.isBlank();
    }

    /**
     * qwen stöder "none" (stänger av reasoning helt); gpt-oss tar bara low/medium/high.
     *
     * <p>Regeln sitter på {@code openai/}-prefixet och inte på ett modellnamn, och det är
     * skälet till att modellbytet 2026-09-17 (qwen3.6 avvecklad → 3.8) inte krävde en rad här.
     * "none" är live-provat mot 3.8 samma dag.
     */
    static String reasoningEffortFor(String modelName) {
        return modelName.startsWith("openai/") ? "low" : "none";
    }

    private HttpRequest buildRequest(Object body) throws Exception {
        HttpRequest.Builder b = HttpRequest.newBuilder()
                .uri(URI.create(GROQ_URL))
                .header("Authorization", "Bearer " + apiKey)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(body)));
        Long slut = AI_SLUTTID.get();
        if (slut != null) b.timeout(aterstaende(slut, System.currentTimeMillis()));
        return b.build();
    }

    /**
     * Hur länge servern får sova på ett 429 innan den ger upp och lämnar felet vidare.
     *
     * <p>Minuttaket är per MODELL och släpper nästan alltid inom en halvminut — kedjan har tre
     * modeller med var sin budget, så att ALLA tre är fulla betyder att användaren klickat i
     * täta skurar. Då är en kort paus ett bättre svar än ett felmeddelande: väggen blir en
     * väntan. Taket finns för att pausen aldrig får äta upp klientens egen timeout.
     */
    private static final int MAX_429_WAIT_SECONDS = 25;

    /**
     * Paus när Groq svarar 429 utan att säga hur länge taket varar.
     *
     * <p>{@link #parseRetrySeconds} ger 0 i TVÅ helt olika lägen: taket har redan släppt, och
     * svaret säger ingenting alls om väntetid. Fram till 2026-09-08 lästes bägge som "ge upp",
     * och det gjorde att hela pausen nedan kopplades bort just i det fall användaren faktiskt
     * möter — ett skarpt prov gav 429 på 3,0 s med {@code retryAfterSeconds: 0}, och nästa
     * anrop några sekunder senare gick igenom. Vet vi inget är en kort väntan alltså ett
     * sannare svar än ett felmeddelande.
     */
    private static final int OKAND_429_WAIT_SECONDS = 5;

    /**
     * Provar modellerna i tur och ordning och byter vid 429 — taket är per modell, så nästa
     * modell har en egen budget. Är ALLA fulla sover den en gång i den tid Groq själv anger
     * och provar första modellen på nytt.
     *
     * <p>Utan pausen kastades 429:an rakt ut i gränssnittet fast taket ofta hade släppt inom
     * 20 sekunder — och eftersom en sökning kan kosta flera anrop (fallback, reservmodell,
     * budget- och regelomförsök) räckte två-tre klick i rad för att tömma hela kedjan.
     * Klientens tak måste vara större än {@link #MAX_429_WAIT_SECONDS} plus rundturerna,
     * annars byter man bara ett ärligt "vänta" mot en timeout.
     *
     * <p>Sedan {@link #sendMedPaus} finns kan EN sökning i värsta fall sova två gånger: här och
     * på reservmodellens omförsök. Taket är alltså 2 × {@link #MAX_429_WAIT_SECONDS} plus
     * rundturerna ≈ 65 s, och det är den siffran klientens 75 s ska mätas mot — inte 25.
     * Höjs {@link #MAX_429_WAIT_SECONDS} måste klientens tak följa med.
     */
    /**
     * Hur många sekunder pausen ska sova innan omförsöket — eller {@code -1} för "ge upp och
     * lämna 429:an vidare".
     *
     * <p>Egen metod för att den avgör HELA skillnaden mellan "väggen blir en väntan" och ett
     * felmeddelande, och för att {@link #callGroqWithFallback} runt den bara går att prova med
     * riktiga HTTP-anrop. Regeln har tre utfall, inte två:
     * <ul>
     *   <li>Groq anger en tid som ryms i pausen → sov exakt den tiden.</li>
     *   <li>Groq anger en tid som INTE ryms → ge upp; att sova längre än klientens tak byter
     *       bara ett ärligt "vänta" mot en timeout.</li>
     *   <li>Groq anger ingen tid alls → sov {@link #OKAND_429_WAIT_SECONDS}. Det här utfallet
     *       saknades: {@code vanta <= 0} lästes som "ryms inte", och eftersom
     *       {@link #parseRetrySeconds} ger 0 även för ett svar utan väntetid kopplades pausen
     *       bort just i det fall som nådde användaren.</li>
     * </ul>
     */
    static int pausInnanOmforsok(String body) {
        int vanta = parseRetrySeconds(body);
        if (vanta > MAX_429_WAIT_SECONDS) return -1;
        return vanta <= 0 ? OKAND_429_WAIT_SECONDS : vanta;
    }

    /**
     * Ett enskilt Groq-anrop utanför modellkedjan, med samma paus som {@link #callGroqWithFallback}.
     *
     * <p>Skarpt prov 2026-09-08, EFTER att pausen i modellkedjan lagats: /api/recommend svarade
     * fortfarande 429 på 3,2 sekunder. Felmeddelandets svans ("Dina kriterier är inte problemet")
     * pekade ut varifrån — inte kedjan, utan {@code parseWithRetry}. Modellkedjan hade alltså
     * svarat 200, svaret föll på tolkningen eller en regelvakt, och reservmodellens omförsök var
     * ETT ensamt anrop som kastade 429:an rakt ut. Den vägen såg pausen aldrig.
     *
     * <p>Det är den vanligaste vägen till felet, inte den ovanliga: att kedjan svarar men att
     * innehållet faller är precis vad regelvakterna är byggda för att göra.
     *
     * <p>Mätningen låg länge BARA i {@link #callGroqWithFallback}, och det här anropet gick
     * utanför den. Reservmodellens anrop var därmed osynliga i /api/admin/token-usage: qwen
     * syntes aldrig i en enda mätning 2026-08-28 trots att den var konfigurerad och frisk, och
     * varje siffra jag läste den dagen underskattade förbrukningen. En mätning som tyst
     * utelämnar en av vägarna är värre än ingen — man felsöker i halvmörker och tror att man
     * ser hela bilden. Därför bokförs BÅDA anropen nedan.
     */
    /**
     * Den fjärde modellens body, kopierad ur den första — eller {@code null} när ingen är satt.
     *
     * <p>Kopian i stället för ett eget {@code jsonCallBody}-anrop är med flit: kedjans anropare
     * bygger sina bodies med olika temperatur, prompt och {@code max_tokens} på sex olika
     * ställen, och ett sjunde bygge här hade behövt hållas i takt med alla sex. Byts bara
     * modellnamnet är den fjärde modellen per definition samma anrop som det första.
     */
    private Object fjardeModellBody(Object forstaBody) {
        if (fourthModel == null || fourthModel.isBlank()) return null;
        if (!(forstaBody instanceof Map<?, ?> forsta)) return null;
        Map<String, Object> kopia = new LinkedHashMap<>();
        forsta.forEach((k, v) -> kopia.put(String.valueOf(k), v));
        kopia.put("model", fourthModel);
        kopia.put("reasoning_effort", reasoningEffortFor(fourthModel));
        return kopia;
    }

    /**
     * När AI:n senast ska vara klar, satt medan en sökning pågår som kan besvaras ur egna prismätningar.
     * Anropen saknade tidsgräns, och en trög AI-tjänst höll sökningen i 70 s (2026-12-27). Sidan ger upp efter 75.
     */
    private static final ThreadLocal<Long> AI_SLUTTID = new ThreadLocal<>();
    static final long AI_TAK_MS = 25_000;

    /** Tiden som är kvar. Är den slut avbryts anropet direkt (HttpClient kräver mer än noll). */
    static java.time.Duration aterstaende(long slut, long nu) {
        return java.time.Duration.ofMillis(Math.max(1, slut - nu));
    }
    static final int MAX_VANTA_MED_RESERV = 4;

    /** Sekunder att vänta på en full AI-tjänst, eller -1 för att ge upp direkt. */
    static int pausFor(String svar, boolean harReserv) {
        int vanta = pausInnanOmforsok(svar);
        return harReserv && vanta > MAX_VANTA_MED_RESERV ? -1 : vanta;
    }

    private HttpResponse<String> sendMedPaus(Object body) throws Exception {
        HttpResponse<String> resp = httpClient.send(buildRequest(body), HttpResponse.BodyHandlers.ofString());
        registreraTokenanvandning(body, resp);
        if (resp.statusCode() != 429) return resp;

        int vanta = pausFor(resp.body(), AI_SLUTTID.get() != null);
        if (vanta < 0) {
            log.warn("Reservmodellen gav 429 och vantetiden ({} s) ryms inte i pausen — lamnar felet vidare",
                    parseRetrySeconds(resp.body()));
            return resp;
        }
        log.info("Reservmodellen gav 429 — sover {} s och provar den igen", vanta);
        try {
            Thread.sleep(vanta * 1000L);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return resp;
        }
        HttpResponse<String> omforsok = httpClient.send(buildRequest(body), HttpResponse.BodyHandlers.ofString());
        registreraTokenanvandning(body, omforsok);
        return omforsok;
    }

    private HttpResponse<String> callGroqWithFallback(Object... bodies) throws Exception {
        HttpResponse<String> resp = null;
        for (Object body : bodies) {
            resp = httpClient.send(buildRequest(body), HttpResponse.BodyHandlers.ofString());
            registreraTokenanvandning(body, resp);
            if (resp.statusCode() != 429) return resp;
        }
        if (resp == null || bodies.length == 0) return resp;

        // Fjärde modellen provas FÖRST när alla konfigurerade gett 429 — den är extra kapacitet,
        // inte ett bättre svar. Bodyn kopieras från den första så prompt, max_tokens och
        // response_format är identiska; bara modellnamnet och reasoning_effort byts.
        Object fjarde = fjardeModellBody(bodies[0]);
        if (fjarde != null) {
            HttpResponse<String> fjardeSvar = httpClient.send(buildRequest(fjarde), HttpResponse.BodyHandlers.ofString());
            registreraTokenanvandning(fjarde, fjardeSvar);
            if (fjardeSvar.statusCode() == 200) return fjardeSvar;
            // Allt ANNAT än 200 och 429 kastas medvetet bort. Den fjärde modellen är extra
            // kapacitet, aldrig en ny felkälla: svarar den 400 (kroppen den inte stöder), 404
            // (avvecklad) eller 5xx vore det att byta de andras ärliga "vänta" mot ett hårt fel
            // — och det i exakt det läge där felet är som dyrast, när allt annat redan är fullt.
            // Sämsta utfall ska vara "precis som utan fjärde modell", aldrig "sämre".
            if (fjardeSvar.statusCode() == 429) resp = fjardeSvar;
            else log.warn("Fjarde modellen {} svarade {} — behaller ovriga modellers 429 i stallet",
                    fourthModel, fjardeSvar.statusCode());
        }

        int vanta = pausFor(resp.body(), AI_SLUTTID.get() != null);
        if (vanta < 0) {
            log.warn("Alla {} modeller gav 429 och vantetiden ({} s) ryms inte i pausen — lamnar felet vidare",
                    bodies.length, parseRetrySeconds(resp.body()));
            return resp;
        }
        log.info("Alla {} modeller gav 429 — sover {} s och provar forsta modellen igen", bodies.length, vanta);
        try {
            Thread.sleep(vanta * 1000L);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return resp;
        }
        HttpResponse<String> omforsok = httpClient.send(buildRequest(bodies[0]), HttpResponse.BodyHandlers.ofString());
        registreraTokenanvandning(bodies[0], omforsok);
        return omforsok;
    }

    /**
     * Groqs egen {@code usage}-räkning per anrop — <b>enda sättet att veta hur stor prompten
     * faktiskt är</b>.
     *
     * <p>Fram till 2026-08-22 lästes fältet aldrig. Det enda som avslöjade promptstorleken var
     * felmeddelanden: 413-raderna 2026-08-13 bar {@code Requested} 8044-8165, och därifrån gick
     * det att räkna baklänges till 4 644-4 765 prompttokens. Ett tal som bara syns när det redan
     * sprängt taket går inte att tuna mot — samma blindhet som täckningsmätaren hade när
     * bagageparsern var död.
     *
     * <p>Talet spelar roll av en konkret anledning: Groq mäter {@code prompt + reserverade
     * max_tokens} mot minuttaket 8 000. Med 3 000 reserverade fyller en prompt på 4 700 nästan
     * hela budgeten, och då ryms bara ETT anrop per minut och modell. Varje tusen tokens som
     * kortas bort är alltså en sökning till i samma minut.
     *
     * <p>Sparas i minnet och exponeras av {@code GET /api/admin/token-usage}. Inget skrivs till
     * databasen: det här är ett mätvärde för tuning, inte historik, och en tabell till hade
     * kostat mer än den gav.
     */
    private void registreraTokenanvandning(Object body, HttpResponse<String> resp) {
        if (resp == null || resp.statusCode() < 200 || resp.statusCode() >= 300) return;
        try {
            JsonNode usage = mapper.readTree(resp.body()).path("usage");
            if (usage.isMissingNode()) return;
            String modell = (body instanceof Map<?, ?> m && m.get("model") != null)
                    ? String.valueOf(m.get("model")) : "okänd";
            int prompt = usage.path("prompt_tokens").asInt(0);
            int svar = usage.path("completion_tokens").asInt(0);
            int reserverat = (body instanceof Map<?, ?> m2 && m2.get("max_tokens") instanceof Integer i) ? i : 0;
            tokenStatistik.registrera(modell, prompt, svar, reserverat);
            log.info("Groq {}: prompt {} + svar {} tokens (reserverat {}, mot minuttaket räknas {})",
                    modell, prompt, svar, reserverat, prompt + reserverat);
        } catch (Exception ignored) {
            // Mätningen får aldrig fälla ett svar som gick igenom.
        }
    }

    private Map<String, Object> jsonCallBody(String modelName, double temperature, String systemPrompt, String userPrompt) {
        return jsonCallBody(modelName, temperature, systemPrompt, userPrompt, RECOMMENDATION_MAX_TOKENS);
    }

    /**
     * Med eget takvärde. Reservmodellen körde en tid med ett HÖGRE tak än ordinarie, eftersom
     * "AI-svaret blev ofullständigt" betyder att svaret inte hann skrivas färdigt och ett
     * omförsök med samma tak ofta upprepar trunkeringen. Det gav i stället 413 på reservvägen —
     * se {@link #RETRY_MAX_TOKENS}. Överlagringen finns kvar för att taket ska gå att sätta per
     * anrop, men inget anrop får längre reservera mer än {@link #RECOMMENDATION_MAX_TOKENS}.
     */
    private Map<String, Object> jsonCallBody(String modelName, double temperature, String systemPrompt,
                                             String userPrompt, int maxTokens) {
        // response_format tillkom 2026-08-28: JSON var fram till dess BARA ombedd i prompttexten
        // ("Svara ENDAST med JSON"), och en promptregel är ett önskemål — samma lärdom som bakom
        // familje-, drivmedels- och SUV-vakterna. Skarpt fall samma dag: fyra sökningar i rad
        // (elbil, 350 000 kr, 4 passagerare, 300 l bagage, max 5 år) gav "AI-svaret blev
        // ofullständigt", och token-usage visade att BÅDA modellerna skrev färdigt av sig själva
        // — 946/944/917 tokens för 120b och 764/629/755/1026 för 20b, alla mot 3000 reserverade.
        // Svaret höggs alltså inte av; det var ogiltig JSON, och omförsöket med reservmodellen
        // upprepade felet varje gång. Med json_object kan modellen inte producera trasig JSON.
        //
        // KRAV: varje anropare måste ha ordet "JSON" i prompten, annars avvisar Groq anropet.
        // Uppfyllt av båda systemprompterna ("Svara ENDAST med JSON"). Gäller bara den här
        // vägen — chattens body byggs separat och streamar fri text, den ska INTE ha formatet.
        //
        // Mätt mot Groq före ändringen: gpt-oss-120b 651 tokens med formatet mot 716 utan,
        // 20b 520 mot 540 — alltså inget pristillägg mot minutbudgeten, snarare tvärtom.
        return Map.of(
                "model", modelName, "max_tokens", maxTokens, "temperature", temperature,
                "reasoning_effort", reasoningEffortFor(modelName),
                "response_format", Map.of("type", "json_object"),
                "messages", List.of(
                        Map.of("role", "system", "content", systemPrompt),
                        Map.of("role", "user", "content", userPrompt)));
    }

    private List<CarRecommendation> extractAndParse(HttpResponse<String> response, String label) throws Exception {
        JsonNode json = mapper.readTree(response.body());
        String content = json.at("/choices/0/message/content").asString("");
        if (content.isBlank())
            content = json.at("/choices/0/message/reasoning").asString("");
        if (content.isBlank()) {
            String finishReason = json.at("/choices/0/finish_reason").asString("unknown");
            log.warn("Groq empty content {} finish_reason={} body={}", label, finishReason, response.body());
            throw new RuntimeException("AI-tjänsten returnerade tomt svar. Försök igen.");
        }
        try {
            // I en jämförelse har användaren valt bilarna, så lika titlar rättas i valdaTitlar.
            return parseRecommendations(content, !label.startsWith("compareSpecific"));
        } catch (RuleViolationException e) {
            // Egen kanal för "giltig JSON men inga användbara bilar" — den loggar redan råsvaret
            // och leder till rättelseförsöket, inte till ett fel. Ska inte larma här.
            throw e;
        } catch (RuntimeException e) {
            // VILKEN modell som skrev det oläsbara svaret är hela frågan sedan kedjan fick en
            // fjärde modell. parseRecommendations känner bara innehållet; modellnamnet står i
            // Groqs svarskuvert och finns bara här.
            String modell = json.at("/model").asString("okand");
            String finishReason = json.at("/choices/0/finish_reason").asString("unknown");
            log.warn("Otolkbart svar {} — modell={} finish_reason={} langd={}", label,
                    modell, finishReason, content.length());
            // Loggen hjälper bara den som kan läsa värdens logg. Bufferten gör samma fakta
            // läsbara över /api/admin/ai-failures — annars kan felet bara gissas om utifrån.
            aiFelStatistik.registrera(label, modell, finishReason, e.getMessage(), content);
            throw e;
        }
    }

    /** Tolkar svaret; vid tomt/trunkerat svar görs ETT omförsök med reservmodellen innan felet släpps ut. */
    private List<CarRecommendation> parseWithRetry(HttpResponse<String> response, Object reserveBody, String label) throws Exception {
        return parseWithRetry(response, reserveBody, label, null);
    }

    /** Som ovan, men med extra regelvalidering (t.ex. familjestorlek) som också triggar omförsöket. */
    private List<CarRecommendation> parseWithRetry(HttpResponse<String> response, Object reserveBody, String label,
                                                   java.util.function.Consumer<List<CarRecommendation>> validator) throws Exception {
        try {
            List<CarRecommendation> parsed = extractAndParse(response, label);
            if (validator != null) validator.accept(parsed);
            return parsed;
        } catch (RuntimeException first) {
            log.warn("{}: ofullständigt/tomt svar — omförsök med {}", label, reserveModel);
            HttpResponse<String> retry = sendMedPaus(reserveBody);
            // Ett rate limit på omförsöket är INTE samma fel som det första: förr kastades det
            // ursprungliga trunkeringsfelet vidare, så användaren fick "AI-svaret blev
            // ofullständigt" plus rådet att lätta på sina kriterier — fast kriterierna var
            // oskyldiga och det enda som hjälpte var att vänta en minut. En sökning drar ~5 000
            // av minutbudgetens 8 000 tokens, så två inom samma minut räcker för att utlösa det.
            // Återanvänder buildRateLimitError: den skiljer dygnstaket (TPD/RPD) från minuttaket
            // och läser väntetiden ur Groqs eget svar, i stället för att gissa "en minut".
            if (retry.statusCode() == 429)
                throw new RateLimitedException(buildRateLimitError(retry.body())
                        + " Dina kriterier är inte problemet.", parseRetrySeconds(retry.body()));
            if (retry.statusCode() != 200) throw first;
            try {
                List<CarRecommendation> parsed = extractAndParse(retry, label + " (omförsök)");
                if (validator != null) validator.accept(parsed);
                return parsed;
            } catch (RuntimeException second) {
                // Bröt BÅDA omgångarna mot en regel vinner den som lämnade flest godkända bilar —
                // annars kastas omförsökets bättre svar bort bara för att det kom sist.
                if (first instanceof RuleViolationException f && second instanceof RuleViolationException s
                        && s.kvar().size() > f.kvar().size()) throw s;
                throw first;
            }
        }
    }

    /**
     * Skarpt läge: AI:n satte 200 000–210 000 kr på en Kia EV6 som på Blocket börjar vid 333 500 kr.
     * Ligger AI:ns intervall helt under eller helt över Blockets årsfiltrerade annonsintervall
     * ersätts det med Blocket-intervallet — verkligheten vinner över deprecieringskalkylen.
     * Minst 2 annonser krävs (sänkt från 3) så att en enstaka fel-/scamannons inte ensam
     * skriver över rimliga priser — BlocketPriceService trimmar bara percentil-outliers vid
     * ≥5 träffar, så en enda annons har noll skydd mot fluktannonser.
     */
    static String correctedPrice(String aiPrice, BlocketPriceService.PriceRange blocket, String title) {
        return correctedPrice(aiPrice, blocket, title, false);
    }

    /** leasing=true: samma jämförelse men i kr/mån, mot privatleasingannonserna. */
    static String correctedPrice(String aiPrice, BlocketPriceService.PriceRange blocket, String title,
                                 boolean leasing) {
        if (aiPrice == null || blocket == null || blocket.count() < 2) return aiPrice;
        java.util.List<Long> nums = new ArrayList<>();
        Matcher m = Pattern.compile("\\d[\\d\\s\\u00a0]*").matcher(aiPrice);
        while (m.find()) {
            try { nums.add(Long.parseLong(m.group().replaceAll("[\\s\\u00a0]", ""))); } catch (NumberFormatException ignored) {}
        }
        if (nums.isEmpty()) return aiPrice;
        long aiMin = nums.get(0), aiMax = nums.get(nums.size() - 1);
        if (aiMax < blocket.minKr() || aiMin > blocket.maxKr()) {
            String enhet = leasing ? " kr/mån" : " kr";
            log.warn("AI-pris {} för {} utanför Blocket-intervallet {}–{}{} ({} annonser) — ersätter",
                    aiPrice, title, blocket.minKr(), blocket.maxKr(), enhet, blocket.count());
            return formatSekSpace(blocket.minKr()) + "–" + formatSekSpace(blocket.maxKr()) + enhet;
        }
        return aiPrice;
    }

    /** Nedskrivningen ur {@link #DEPRECIATION_RULE} — samma kurva som prompten föreskriver för AI:n. */
    private static final double[] AGE_COEFFICIENTS = {1.0, 0.85, 0.75, 0.65, 0.57, 0.50, 0.44, 0.39, 0.34};

    /**
     * Prisraden när Blocket inte kan säga emot: räknad ur verifierat nypris i stället för gissad.
     *
     * <p>Utan annonser kunde varken {@code correctedPrice} eller budgettaket röra AI:ns siffra.
     * Live 2026-08-07 stod Kia EV3 på "170 000–190 000 kr" med noll annonser medan vårt eget
     * {@code ev_spec} bar 370 000 kr — 200 000 kr fel, helt utan täckning. Nyprisreferensen
     * fäller numera bilen när den ligger över budgettaket, men en bil som ryms i budgeten stod
     * kvar med samma påhittade intervall.
     *
     * <p>Talet är uttryckligen märkt "ca": det är en beräkning, inte marknadsdata. Nybilssök får
     * nypriset rakt av eftersom det är vad användaren faktiskt betalar.
     *
     * @return null när årsmodellen saknas i titeln och sökningen gäller begagnat — då finns
     *         ingen ålder att skriva ned med, och en oskriven siffra är bättre än en påhittad
     */
    static String estimatedPrice(int nyprisKr, Integer titleYear, int currentYear, boolean newCar) {
        if (nyprisKr <= 0) return null;
        if (newCar) return "fr. " + formatSekSpace(nyprisKr) + " kr";
        if (titleYear == null) return null;
        int alder = Math.max(0, currentYear - titleYear);
        double koefficient = AGE_COEFFICIENTS[Math.min(alder, AGE_COEFFICIENTS.length - 1)];
        int uppskattat = (int) Math.round(nyprisKr * koefficient / 1000d) * 1000;
        return "ca " + formatSekSpace(uppskattat) + " kr";
    }

    private static String formatSekSpace(int amount) {
        String s = String.valueOf(amount);
        StringBuilder sb = new StringBuilder();
        int start = s.length() % 3;
        if (start > 0) sb.append(s, 0, start);
        for (int i = start; i < s.length(); i += 3) {
            if (sb.length() > 0) sb.append(' ');
            sb.append(s, i, i + 3);
        }
        return sb.toString();
    }

    /**
     * Hur långt över budgeten en bils billigaste Blocket-annons får ligga.
     *
     * Live-fynd: budget 275 000 kr gav Kia EV3, som börjar på 359 000 kr på Blocket — 84 000 kr
     * över, alltså inte köpbar för användaren. Budgeten var tidigare enbart en promptregel
     * ("UTNYTTJA BUDGETEN"), aldrig kontrollerad mot verklig marknadsdata, och correctedPrice
     * gjorde felet synligt utan att åtgärda det: den bytte AI:ns påhittade pris mot Blockets
     * riktiga och visade 359 000 kr på ett kort som föreslagits för en 275 000-budget.
     *
     * Bara ett tak, inget golv: en bil under budget är fortfarande köpbar, och prompten ska
     * kunna lägga ett prisvärt fynd bland förslagen.
     */
    static final int BUDGET_CEILING_MARGIN_KR = 30_000;

    /**
     * Blocket-verifierat budgettak. Jämför mot annonsintervallets LÄGSTA pris: räcker inte
     * den billigaste annonsen finns bilen inte att köpa inom budget, oavsett var snittet ligger.
     *
     * Kräver minst 2 annonser av samma skäl som correctedPrice — en ensam fel- eller scamannons
     * ska inte kunna fälla en bil som egentligen är prisvärd.
     */
    static boolean exceedsBudgetCeiling(BlocketPriceService.PriceRange blocket, int budgetKr) {
        if (blocket == null || blocket.count() < 2) return false;
        return blocket.minKr() > budgetKr + BUDGET_CEILING_MARGIN_KR;
    }

    /** Lägsta pris vi kan belägga för en bil, och om siffran kommer från Blocket eller är ett nypris. */
    record VerifiedFloor(int kr, boolean fromBlocket) {}

    /**
     * Blocket är måttstocken — appen handlar om vad som faktiskt går att köpa begagnat idag.
     * Nypriset ur ev_spec är enbart en referens, och används bara när Blocket är helt tyst.
     *
     * Live-fynd 2026-08-07: Kia EV3 föreslogs för en 200 000-budget med AI-priset
     * "170 000–190 000 kr" och NOLL annonser. Utan annonser kunde varken correctedPrice eller
     * budgettaket säga emot, trots att vårt eget ev_spec bar 370 000 kr på samma kort. Saknas
     * annonser finns inget bevis att bilen går att köpa över huvud taget, och då är nypriset
     * den enda verifierade siffra vi har: ligger den över taket ska bilen inte stå kvar.
     *
     * Nypriset får aldrig läcka ut som ett annonspris — banderollen skriver ut sin siffra som
     * "... på Blocket just nu", därför är {@code cheapest} fortfarande Blocket-only.
     */
    static VerifiedFloor verifiedFloor(CarRecommendation r, BlocketPriceService.PriceRange blocket) {
        return verifiedFloor(r, blocket, null, false);
    }

    /**
     * Nybilssök vänder på ordningen: nypriset är måttstocken och Blocket sekundärt.
     *
     * <p>Ber användaren om en NY bil är begagnatpriset inte vad hen betalar — då är nypriset
     * det enda relevanta talet, och Blocket bara en nödlösning för modeller vi saknar nypris
     * för. I begagnatsök gäller det omvända: annonserna är verkligheten och nypriset en
     * referens för när de saknas.
     *
     * @param nyprisKr nypris ur {@code ev_spec} (elbil/PHEV) eller {@code new_car_price} (ICE)
     */
    static VerifiedFloor verifiedFloor(CarRecommendation r, BlocketPriceService.PriceRange blocket,
                                       Integer nyprisKr, boolean newCar) {
        Integer nypris = nyprisKr != null ? nyprisKr
                : (r != null && r.evSpec() != null && r.evSpec().priceKr() > 0) ? r.evSpec().priceKr() : null;
        boolean harBlocket = blocket != null && blocket.count() >= 2 && blocket.minKr() > 0;

        if (newCar && nypris != null) return new VerifiedFloor(nypris, false);
        if (harBlocket) return new VerifiedFloor(blocket.minKr(), true);
        if (nypris != null) return new VerifiedFloor(nypris, false);
        return null;
    }

    /** Som ovan, men med bilens egen specdata som referens när Blocket inte kan döma. */
    static boolean exceedsBudgetCeiling(CarRecommendation r, BlocketPriceService.PriceRange blocket, int budgetKr) {
        return exceedsBudgetCeiling(r, blocket, budgetKr, false);
    }

    /**
     * Hur långt över en leasingbudget månadskostnaden får ligga. 30 000 kr är räknat för
     * köpbudgetar och hade gjort taket meningslöst här: en 5 000-budget skulle rymma allt.
     */
    static final int LEASING_CEILING_MARGIN_KR = 500;

    /**
     * Leasingläget mäter kr/mån mot kr/mån och har två skillnader mot köp.
     *
     * <p>Nyprisfallbacken stängs av: {@code ev_spec} bär bilens pris i kronor, och en jämförelse
     * mot en månadsbudget hade fällt varenda bil (370 000 > 5 000). Utan leasingannonser finns
     * alltså ingen grund att döma på, precis som taket fungerade före nyprisreferensen.
     *
     * <p>Marginalen är 500 kr/mån i stället för 30 000 kr.
     *
     * <p>En enda annons räcker här, till skillnad från köp. Tvåannonskravet finns för att en
     * ensam fel- eller scamannons inte ska fälla en prisvärd bil, men leasingannonser läggs av
     * bilhandlare (sales_form=5 är företagsannonser) och utbudet per modell är tunt. Live
     * 2026-08-07 hade Kia EV6 GT-Line exakt en annons — 8 295 kr/mån mot en 5 000-budget — och
     * kravet på två släppte igenom just det fall taket byggdes för.
     *
     * <p>{@code correctedPrice} står kvar på två annonser även i leasingläge: att fälla en bil
     * på en ensam annons är en mindre risk än att skriva om priset användaren ser till den.
     */
    static boolean exceedsBudgetCeiling(CarRecommendation r, BlocketPriceService.PriceRange blocket,
                                        int budgetKr, boolean leasing) {
        return exceedsBudgetCeiling(r, blocket, null, budgetKr, leasing, false);
    }

    static boolean exceedsBudgetCeiling(CarRecommendation r, BlocketPriceService.PriceRange blocket,
                                        Integer nyprisKr, int budgetKr, boolean leasing, boolean newCar) {
        if (leasing) {
            return blocket != null && blocket.count() >= 1
                    && blocket.minKr() > budgetKr + LEASING_CEILING_MARGIN_KR;
        }
        VerifiedFloor golv = verifiedFloor(r, blocket, nyprisKr, newCar);
        return golv != null && golv.kr() > budgetKr + BUDGET_CEILING_MARGIN_KR;
    }

    /**
     * Nya bilar och leasing får årets årsmodell. AI:n skrev årtal ur sitt minne, så "Kia Ceed SW (2023)" visades
     * som ny, och årtalet styrde dessutom vilka annonser priset hämtades ur.
     */
    static CarRecommendation medAretsArsmodell(CarRecommendation r) {
        if (r.title() == null) return r;
        return new CarRecommendation(CarTitle.stripYear(r.title()).trim() + " (" + java.time.Year.now().getValue() + ")", r.price(), r.whyRecommended(),
                r.pros(), r.con(), r.fitSummary(), r.expertOpinion(), r.safetyRating(), r.evSpec(), r.cargoSpec(), r.fuelSpec(),
                r.blocketPrice(), r.horsepower(), r.engineOptions());
    }

    private List<CarRecommendation> enrichRecommendations(List<CarRecommendation> parsed, int kmPerYear) {
        return enrichRecommendations(parsed, kmPerYear, null, false);
    }

    /**
     * leasing=true hämtar privatleasingannonserna i stället för köpannonserna. Tidigare
     * hoppades Blocket över helt i leasingläge, eftersom begagnatpriserna är fel prisläge —
     * men annonserna finns, de ligger bara bakom {@code sales_form=5} och räknas i kr/mån.
     */
    private List<CarRecommendation> enrichRecommendations(List<CarRecommendation> parsed, int kmPerYear,
                                                          String fuelPref, boolean leasing) {
        return enrichRecommendations(parsed, kmPerYear, fuelPref, leasing, null);
    }

    /**
     * rangesOut != null: Blocket-intervallet per titel läggs där för anropare som behöver
     * siffrorna efteråt (budgettaket) — CarRecommendation bär bara den formaterade strängen.
     */
    private List<CarRecommendation> enrichRecommendations(List<CarRecommendation> parsed, int kmPerYear,
                                                          String fuelPref, boolean leasing,
                                                          Map<String, BlocketPriceService.PriceRange> rangesOut) {
        return enrichRecommendations(parsed, kmPerYear, fuelPref, leasing, rangesOut, null);
    }

    private List<CarRecommendation> enrichRecommendations(List<CarRecommendation> parsed, int kmPerYear,
                                                          String fuelPref, boolean leasing,
                                                          Map<String, BlocketPriceService.PriceRange> rangesOut,
                                                          Map<String, Integer> nyprisOut) {
        return enrichRecommendations(parsed, kmPerYear, fuelPref, leasing, rangesOut, nyprisOut, false,
                BlocketPriceService.AdFilter.NONE);
    }

    private List<CarRecommendation> enrichRecommendations(List<CarRecommendation> parsed, int kmPerYear,
                                                          String fuelPref, boolean leasing,
                                                          Map<String, BlocketPriceService.PriceRange> rangesOut,
                                                          Map<String, Integer> nyprisOut, boolean newCar) {
        return enrichRecommendations(parsed, kmPerYear, fuelPref, leasing, rangesOut, nyprisOut, newCar,
                BlocketPriceService.AdFilter.NONE);
    }

    /**
     * adFilter begränsar vilka annonser som får sätta prisgolvet till dem som matchar
     * användarens drivmedel och växellåda — se {@link #adFilterFor}. {@code AdFilter.NONE} för
     * anropare utan {@link CarPreferences} (jämförelseläget), som före 2026-08-13.
     */
    private List<CarRecommendation> enrichRecommendations(List<CarRecommendation> parsed, int kmPerYear,
                                                          String fuelPref, boolean leasing,
                                                          Map<String, BlocketPriceService.PriceRange> rangesOut,
                                                          Map<String, Integer> nyprisOut, boolean newCar,
                                                          BlocketPriceService.AdFilter adFilter) {
        return enrichRecommendations(parsed, kmPerYear, fuelPref, leasing, rangesOut, nyprisOut, newCar, adFilter, false);
    }

    /** Säger namnet eller sökningen att bilen är en ren elbil? */
    private static boolean arElbilstitel(String title, BlocketPriceService.AdFilter filter) {
        String d = ExpertInsightService.drivetrainOf(CarTitle.stripYear(title == null ? "" : title));
        return "ev".equals(d) || (d == null && filter != null && java.util.Set.of("El").equals(filter.fuels()));
    }

    /** {@code valdVersion}: användaren har själv valt versionen, så priset gäller bara dess årsmodeller. */
    private List<CarRecommendation> enrichRecommendations(List<CarRecommendation> parsed, int kmPerYear,
                                                          String fuelPref, boolean leasing,
                                                          Map<String, BlocketPriceService.PriceRange> rangesOut,
                                                          Map<String, Integer> nyprisOut, boolean newCar,
                                                          BlocketPriceService.AdFilter adFilter, boolean valdVersion) {
        boolean nybil = newCar && !leasing && !valdVersion;
        if ((nybil || leasing) && !valdVersion) parsed = parsed.stream().map(GroqService::medAretsArsmodell).toList();
        List<CompletableFuture<BlocketPriceService.PriceRange>> blocketFutures = parsed.stream()
                .map(r -> CompletableFuture.supplyAsync(() -> {
                    try {
                        var ar = valdVersion ? evSpecService.arsmodeller(r.title()) : null;
                        if (ar != null) return blocketPriceService.prisForArsmodeller(r.title(), ar);
                        return leasing ? blocketPriceService.fetchLeasingRange(r.title())
                                       : blocketPriceService.fetchPriceRange(r.title(), adFilter);
                    } catch (Exception e) { return null; }
                }))
                .toList();

        List<CarRecommendation> result = new ArrayList<>();
        for (int i = 0; i < parsed.size(); i++) {
            CarRecommendation r = parsed.get(i);
            String safety = null;
            com.caradvice.model.EvSpecDto evSpec = null;
            com.caradvice.model.CargoSpecDto cargo = null;
            BlocketPriceService.PriceRange blocketRange = null;
            try { safety = safetyRatingService.formatForTitle(r.title()); } catch (Exception ignored) {}
            try {
                evSpec = evSpecService.formatForTitle(r.title(), kmPerYear);
                // Drop EV/PHEV match if the title year predates the technology
                if (evSpec != null) {
                    Integer titleYear = CarTitle.year(r.title());
                    if (titleYear != null) {
                        boolean isPhev = "PHEV".equals(evSpec.carType());
                        if (isPhev && titleYear < 2014) evSpec = null;       // PHEVs before 2014 don't exist
                        else if (!isPhev && titleYear < 2011) evSpec = null; // consumer EVs before 2011 don't exist
                    }
                }
                // ice_consumption har företräde: en bensinbil eller självladdande hybrid ska
                // inte bära laddråd. Se evSpecHorInteHit för de skarpa fallen.
                if (evSpec != null && evSpecHorInteHit(r.title())) evSpec = null;
            } catch (Exception ignored) {}
            try { cargo = cargoSpecService.formatForTitle(r.title()); } catch (Exception ignored) {}
            try { blocketRange = blocketFutures.get(i).get(6, TimeUnit.SECONDS); } catch (Exception ignored) {}
            // En ny bil ska säljas i dag. Finns ingen annons med årsmodell från i fjol eller senare har den slutat säljas
            if (nybil && (blocketRange == null || !Slutar.finns(r.title()))) {
                log.info("{} visas inte som ny bil: inga annonser på så nya årsmodeller", r.title());
                continue;
            }
            if (rangesOut != null && blocketRange != null) rangesOut.put(r.title(), blocketRange);
            // Nypris per titel: ev_spec för el/PHEV, new_car_price för bensin/diesel. Behövs
            // separat eftersom kortet bara bär evSpec — en ICE-bil har inget prisfält alls.
            Integer nypris = evSpec != null && evSpec.priceKr() > 0 ? evSpec.priceKr() : null;
            if (nypris == null) {
                try { nypris = newCarPriceService.priceForTitle(r.title()); } catch (Exception ignored) {}
            }
            if (nypris != null && nypris <= 0) nypris = null;   // 0 betyder att priset saknas
            if (nyprisOut != null && nypris != null) nyprisOut.put(r.title(), nypris);

            // Märkets eget listpris går före handlarannonserna i leasingläge: det är siffran
            // kunden möter på märkets sajt. Saknas modellen i utbudet betyder det att den inte
            // går att privatleasa — då står Blocket-annonserna kvar som enda uppgift.
            LeasingPriceService.LeasingOffer officiellt = null;
            if (leasing) {
                try { officiellt = leasingPriceService.offerForTitle(r.title()); } catch (Exception ignored) {}
                if (officiellt != null) {
                    blocketRange = new BlocketPriceService.PriceRange(officiellt.monthlyKr(),
                            officiellt.monthlyKr(), 1,
                            "från " + formatSekSpace(officiellt.monthlyKr()) + " kr/mån ("
                                    + officiellt.brand() + " privatleasing"
                                    + (officiellt.insatsKr() > 0 ? ", " + formatSekSpace(officiellt.insatsKr()) + " kr i insats" : "")
                                    + ")");
                    if (rangesOut != null) rangesOut.put(r.title(), blocketRange);
                }
            }
            // Den som söker en ny bil betalar nypriset. Annonsernas pris gäller bara när vi saknar det
            String blocketPrice = blocketRange != null && !(nybil && nypris != null) ? blocketRange.formatted() : null;
            // Samma jämförelse i båda lägena, men aldrig över prislägena: i leasingläge är
            // både AI:ns siffra och annonsintervallet kr/mån
            String price = correctedPrice(r.price(), blocketRange, r.title(), leasing);

            // MÄRKETS EGET PRIS VINNER ALLTID, utan omväg via correctedPrice.
            //
            // Felet, uppmätt skarpt 2026-09-20 efter att leasingPhevLine börjat namnge rätt
            // bilar: korten sa fortfarande "4 800–5 200 kr/mån" för både Audi A3 40 TFSI e och
            // Škoda Superb iV, fast katalogen säger 4 995 kr/mån för båda. Orsaken är
            // correctedPrice första rad — den kräver **minst två annonser** innan den vågar
            // säga emot AI:n, och det officiella erbjudandet läggs in med count = 1.
            // Tvåannonsregeln finns för att en enstaka fel- eller scamannons inte ska skriva
            // över ett rimligt pris. **Ett katalogpris är ingen annons**: det är listpriset
            // märket självt publicerar, och det har inget behov av det skyddet. AI:ns intervall
            // låg dessutom OMKRING rätt tal, så ingen av correctedPrice-grenarna hade fällt det
            // ens med två annonser — ett påhittat spann som råkar innehålla sanningen är
            // fortfarande påhittat, och det är just spannet kunden läser som sitt pris.
            if (officiellt != null) {
                String friskt = "fr. " + formatSekSpace(officiellt.monthlyKr()) + " kr/mån";
                if (!friskt.equals(price)) {
                    log.info("Leasingpris for {}: AI:ns \"{}\" ersatt med {} ur {}s egen katalog",
                            r.title(), price, friskt, officiellt.brand());
                    price = friskt;
                }
            }

            // Utan annonser kan correctedPrice inte säga emot — då räknas priset ur nypriset
            // i stället för att AI:ns gissning får stå oemotsagd (Kia EV3: "170 000–190 000 kr"
            // för en bil som kostar 370 000 ny)
            boolean harAnnonser = blocketRange != null && blocketRange.count() >= 2;
            if (!leasing && (!harAnnonser || nybil) && nypris != null) {
                String uppskattat = estimatedPrice(nypris, CarTitle.year(r.title()),
                        java.time.Year.now().getValue(), newCar);
                if (uppskattat != null && !uppskattat.equals(price)) {
                    log.warn("{}: AI-priset {} ersätts med {} räknat på nypris {} kr",
                            r.title(), price, uppskattat, nypris);
                    price = uppskattat;
                }
            }

            // Förbrukning, drivmedel, effekt och volym kommer bara ur ice_consumption. AI:ns hk används
            // till att välja bland tabellens motorer men visas aldrig. Saknas raden visas ingen siffra.
            // OBS enhetskonventionen: consumptionLiterPerMil bär l/100km (frontend delar med 10 vid visning
            // och räknar ägandekostnad på l/100km) — ice_consumption lagrar l/mil, därav ×10 här.
            com.caradvice.model.FuelSpecDto fuelSpec = r.fuelSpec();
            IceConsumptionService.Variant iceVariant = null;
            if (!arRenElbil(evSpec)) {
                try {
                    Integer hp = fuelSpec != null && fuelSpec.horsepower() != null ? fuelSpec.horsepower() : r.horsepower();
                    // Årsmodellen skickas med för att tabellen bär EN generations motorer per modell. Utan den
                    // fick en Kia Sportage (2020) gen 5:ans (2022+) förbrukning märkt som verifierad.
                    iceVariant = iceConsumptionService.consumptionForTitle(r.title(), hp, fuelPref, CarTitle.year(r.title()));
                } catch (Exception ignored) {}
                String lada = fuelSpec == null ? null : utanVaxelantal(rensaVaxellada(fuelSpec.gearbox(), r.title()));
                fuelSpec = iceVariant == null && lada == null ? null : new com.caradvice.model.FuelSpecDto(
                        iceVariant == null ? null : iceVariant.literPerMil() * 10, lada,
                        iceVariant == null ? null : IceConsumptionService.parseHp(iceVariant.variant()),
                        iceVariant == null ? null : motorvolym(iceVariant.variant()),
                        iceVariant == null ? null : iceVariant.fuel());
            }

            // En elbil visas bara med tabellens siffror, samma tabell som elbilsappen. Finns den inte där
            // byts den mot en av våra egna (narmastBudgeten fyller på). I jämförelsen har användaren valt
            // bilen, så där står den kvar men utan AI:ns gissade batteri och hästkrafter.
            boolean okandElbil = evSpec == null && arElbilstitel(r.title(), adFilter) && evSpecService.okandElbil(r.title());
            if (okandElbil && !valdVersion) {
                log.warn("Elbilen \"{}\" finns inte i ev_spec och visas inte", r.title());
                continue;
            }

            if (safety == null && evSpec == null && cargo == null && blocketRange == null) {
                log.info("Ingen verifierad specdata hittades för \"{}\" — bygger enbart på AI:ns friitext", r.title());
            }

            // Ersätt AI:ns "Motor & batterialternativ"-fritext med verifierade kWh/räckvidd-varianter
            // ur ev_spec om bilen har en träff — fångar t.ex. EX30 med fabricerade 58/77/44 kWh
            // istället för de riktiga 51/65/65 kWh-varianterna.
            String engineOptions = null;
            if (evSpec != null) {
                try {
                    String verified = evSpecService.verifiedEngineOptions(r.title());
                    if (verified != null) engineOptions = verified;
                } catch (Exception ignored) {}
            }

            // Ersätt AI:ns gissade systemeffekt med verifierad hk för modeller där gissningen
            // historiskt varit fel (t.ex. MG Marvel R "150hk" mot riktiga 180/288).
            Integer horsepower = null;
            try {
                Integer verifiedHp = evSpecService.getSystemPowerHk(r.title());
                if (verifiedHp != null) horsepower = verifiedHp;
            } catch (Exception ignored) {}

            // Laddhybridens effekt står i ice_consumption
            boolean arsmodellensEffekt = VolvoLaddhybrid.ar(r.title()) || Laddhybrid.styrEffekten(r.title());
            if (horsepower == null && !arsmodellensEffekt && evSpec != null && iceVariant != null && "laddhybrid".equals(iceVariant.fuel()))
                horsepower = IceConsumptionService.parseHp(iceVariant.variant());
            // Årsmodellerna delar rad i ice_consumption, så radens effekt får inte stå på en äldre bil.
            if (arsmodellensEffekt && evSpec != null && fuelSpec != null)
                fuelSpec = new com.caradvice.model.FuelSpecDto(fuelSpec.consumptionLiterPerMil(), fuelSpec.gearbox(), horsepower,
                        fuelSpec.engineVolumeLiters(), fuelSpec.fuel());

            // Samma verifiering för bensin-/diesel-/hybridbilar: ice_consumption-varianten som redan
            // hittades ovan (för förbrukningen) bär även riktig hk och motorbeteckning i sin variant-
            // sträng ("Golf 1.5 TSI 150 hk") — ersätter AI:ns friitext för både topplevel-hk OCH
            // fuelSpec.horsepower (frontend visar en egen chip för fuelSpec.horsepower — måste rättas
            // tillsammans, annars uppstår samma "två olika hk-tal på samma kort"-motsägelse som
            // Marvel R hade innan engineOptions verifierades där).
            if (evSpec == null && iceVariant != null) {
                Integer verifiedHp = IceConsumptionService.parseHp(iceVariant.variant());
                if (verifiedHp != null) horsepower = verifiedHp;
                // Hela motorutbudet, inte bara den variant förbrukningssiffran togs från —
                // elbilskorten har alltid visat sina batterivarianter som lista, medan
                // förbränningskorten visade en enda motor fast databasen bar flera.
                // Årsmodellen skickas med: tabellen bär EN generations motorer per modell, så
                // ett äldre kort ska hellre få AI:ns egen text än 2020 års motorutbud.
                //
                // Fallbacken nedan var en bakdörr så länge vakten satt enbart här: när listan
                // tystnade för en för gammal årsmodell skrevs i stället den fällda generationens
                // EGEN beteckning ut. Nu bär consumptionForTitle samma vakt, så iceVariant är
                // redan null i det läget och hela blocket hoppas över — descriptorn kan bara nå
                // hit när modellen har en verifierad rad som vakten släppt igenom.
                // Drivlinan skickas med: för ett laddhybrids- eller hybridsök beskriver den
                // ofiltrerade listan en annan bil än den kortet visar (XC60 Recharge fick
                // "D4 · D5 · B6" 2026-08-22). Bensin- och dieselsök får hela utbudet som förut.
                String kravdDrivlina = drivlinaFor(adFilter);
                String allaMotorer = iceConsumptionService.engineOptionsForTitle(
                        r.title(), CarTitle.year(r.title()), kravdDrivlina);
                // Fallbacken är en BAKDÖRR när en drivlina krävs: listan avstår korrekt när
                // modellen saknar laddbara rader, men engineDescriptor bär den enda variant
                // consumptionForTitle hittade — och den kan vara en diesel. Skarpt 2026-08-22,
                // efter att listan lagats: "Škoda Kodiaq iV" fick "2.0 TDI 200 hk" den vägen.
                // Samma sorts bakdörr som generationsvakten en gång hade.
                if (allaMotorer != null) engineOptions = allaMotorer;
                else if (kravdDrivlina == null) engineOptions = IceConsumptionService.engineDescriptor(iceVariant);
            }

            if (fuelSpec != null && arRenElbil(evSpec)) {
                log.warn("Elbilen \"{}\" fick en fuelSpec av AI:n (växellåda: {}) — stryks",
                        r.title(), fuelSpec.gearbox());
                fuelSpec = null;
            }

            if (arRenElbil(evSpec)) r = utanVaxlar(r);
            KortetsSiffror tal = new KortetsSiffror(cargo, evSpec, fuelSpec, horsepower);
            // Varken annonser, nypris eller katalog: då finns inget pris att visa
            if (blocketRange == null && (leasing || nypris == null || CarTitle.year(r.title()) == null && !newCar)) price = "Pris saknas";
            List<String> pros = r.pros() == null ? null
                    : r.pros().stream().filter(java.util.Objects::nonNull).map(p -> medBelagdaTal(p, tal)).filter(p -> !p.isBlank()).toList();
            result.add(new CarRecommendation(
                    r.title(), price, medBelagdaTal(bagageUtanMm(utanMarknadspastaende(r.whyRecommended(), r.title())), tal),
                    fordelarUtanMm(utanDubblerandeSpec(pros, cargo, evSpec, fuelSpec, r.title())), medBelagdaTal(bagageUtanMm(r.con()), tal),
                    medBelagdaTal(bagageUtanMm(utanFormularval(r.fitSummary())), tal), medBelagdaTal(bagageUtanMm(r.expertOpinion()), tal), safety, evSpec, cargo, fuelSpec, blocketPrice, horsepower, engineOptions));
        }
        return result;
    }

    /**
     * Tar bort AI:ns egna marknadspåståenden ur {@code whyRecommended}.
     *
     * <p>Fältet ska bära en källa ("Teknikens Värld: toppbetyg"), men live 2026-08-10 skrev
     * modellen "Blocket-annonser visar begagnatgolv 199 000 kr för 2021-modell med 11 800 km"
     * — en påhittad siffra som renderas i kursiv stil direkt UNDER kortets verifierade prisrad,
     * där det stod 239 900–469 900 kr ur riktiga annonser. Två motstridiga Blocket-siffror med
     * två centimeters mellanrum, varav den påhittade ser mest specifik ut.
     *
     * <p>Samma skäl som bakom "FABRICERA ALDRIG PRISER": en gissad siffra bredvid en verifierad
     * är värre än ingen siffra alls. Prompten säger nu ifrån, men prompttext har visat sig vara
     * en svag garanti i det här projektet — därför tas påståendet bort i kod också. Bara den
     * meningen faller, inte hela fältet: källhänvisningen är fortfarande värd att visa.
     */
    /**
     * En fördel som upprepar bagagevolymen — "Stort bagageutrymme på 520 l". Kräver BÅDE ett
     * bagageord och en litersiffra: "smidig att lasta" är en riktig fördel och ska stå kvar.
     */
    private static final Pattern BAGAGE_UPPREPNING = Pattern.compile(
            "(?iu)(bagage|lastutrymm|lastvolym|baklucka)");
    private static final Pattern LITER_SIFFRA = Pattern.compile("(?iu)\\b\\d{3,4}\\s*(l|liter)\\b");
    /** Samma sak för räckvidden — "Räckvidd 528 km WLTP", "upp till 52 mil". */
    private static final Pattern RACKVIDD_UPPREPNING = Pattern.compile(
            "(?iu)(räckvidd|wltp|på en laddning)");
    private static final Pattern STRACKA_SIFFRA = Pattern.compile("(?iu)\\b\\d{2,4}\\s*(km|mil)\\b");

    /**
     * Fördelar som bara upprepar en siffra kortet redan visar i ett eget, VERIFIERAT fält.
     *
     * <p>Skarpt fall 2026-08-28: Kia EV6 hade "bagage 520 l" bland fördelarna medan
     * bagagefältet — hämtat ur {@code cargo_spec} — sa 490 l. Två olika tal om samma bil på
     * samma kort, och det som stod i fördelarna var AI:ns egen gissning. Samma grundproblem
     * som {@link #utanMarknadspastaende} löser för whyRecommended: en gissad siffra bredvid en
     * verifierad är värre än ingen siffra alls, för läsaren kan inte veta vilken som gäller.
     *
     * <p><b>Bara när fältet faktiskt finns.</b> Saknar bilen rad i {@code cargo_spec} är AI:ns
     * 520 l den enda uppgift som finns, och då är den bättre än tomrum — samma fail open som
     * bagagevakten och drivmedelsvakten bygger på.
     *
     * <p><b>Kräver både ord och siffra.</b> "Smidig att lasta" och "lång räckvidd i verklig
     * körning" är riktiga fördelar utan att göra anspråk på ett tal, och de ska stå kvar.
     *
     * <p><b>Tömmer aldrig listan.</b> Vore alla tre fördelarna sifferupprepningar lämnas de
     * kvar orörda: ett kort utan fördelar läser som ett renderingsfel, och priset för en
     * dubblerad siffra är lägre än priset för en tom ruta.
     */
    static List<String> utanDubblerandeSpec(List<String> pros, CargoSpecDto cargo, EvSpecDto evSpec, String title) {
        return utanDubblerandeSpec(pros, cargo, evSpec, null, title);
    }

    static List<String> utanDubblerandeSpec(List<String> pros, CargoSpecDto cargo, EvSpecDto evSpec,
                                            com.caradvice.model.FuelSpecDto fuelSpec, String title) {
        if (pros == null || pros.isEmpty()) return pros;
        List<String> kvar = new ArrayList<>();
        List<String> tappade = new ArrayList<>();
        for (String p : pros) {
            if (p == null) continue;
            boolean bagagedubblett = cargo != null && cargo.cargoLiters() > 0
                    && BAGAGE_UPPREPNING.matcher(p).find() && LITER_SIFFRA.matcher(p).find();
            boolean rackviddsdubblett = evSpec != null
                    && RACKVIDD_UPPREPNING.matcher(p).find() && STRACKA_SIFFRA.matcher(p).find();
            boolean forbrukningsdubblett = literPerHundra(evSpec, fuelSpec) > 0 && FORBRUKNING_TAL.matcher(p).find();
            if (bagagedubblett || rackviddsdubblett || forbrukningsdubblett) tappade.add(p);
            else kvar.add(p);
        }
        if (tappade.isEmpty()) return pros;
        if (kvar.isEmpty()) {
            log.info("Alla fördelar för \"{}\" var sifferupprepningar — behåller dem hellre än en tom lista", title);
            return pros;
        }
        log.info("Tog bort {} fördel(ar) som upprepade ett verifierat fält för \"{}\": {}",
                tappade.size(), title, tappade);
        return kvar;
    }

    /** Talen som kortet visar. Allt AI:n skriver om samma sak rättas efter dem. */
    record KortetsSiffror(CargoSpecDto cargo, EvSpecDto ev, com.caradvice.model.FuelSpecDto fuel, Integer hk) {}

    private static final String TAL = "(?<![\\d.,–-])(\\d+(?:[.,]\\d+)?)";
    private static final Pattern FORBRUKNING_TAL = Pattern.compile("(?iu)" + TAL + "\\s*(?:l|liter)\\s*(?:/|per\\s+)\\s*(?:100\\s*km|mil)\\b");
    private static final Pattern HK_TAL = Pattern.compile("(?iu)" + TAL + "\\s*(?:hk|hästkrafter)\\b");
    private static final Pattern KWH_TAL = Pattern.compile("(?iu)" + TAL + "\\s*kwh\\b(?!\\s*(?:/|per\\b))");
    private static final Pattern KW_TAL = Pattern.compile("(?iu)" + TAL + "\\s*kw\\b");
    private static final Pattern LITER_TAL = Pattern.compile("(?iu)(?<![\\d.,–-])(\\d{3,4})\\s*(?:l|liter)\\b(?!\\s*(?:/|per\\b))");
    private static final Pattern STRACKA_TAL = Pattern.compile("(?iu)(?<![\\d.,–-])(\\d{2,4})\\s*(km|mil)\\b"
            // "500 mil per år" är hur långt man kör, inte hur långt bilen räcker
            + "(?!\\s*(?:/|per\\s+|om\\s+|varje\\s+)\\s*år|\\s+årligen)");
    /** Text som jämför med något annat kan bära den andra bilens tal, och "under 150 kW" är en gräns. De rörs inte. */
    private static final Pattern JAMFOR = Pattern.compile("(?iuU)(\\bän\\b|jämfört|skillnad|konkurrent|\\bunder\\s+\\d|\\böver\\s+\\d)");

    /** Förbrukningen i liter per 100 km, eller 0 när kortet inte visar någon (elbil, laddhybrid eller okänd). */
    private static double literPerHundra(EvSpecDto ev, com.caradvice.model.FuelSpecDto fuel) {
        Double l = ev != null || fuel == null ? null : fuel.consumptionLiterPerMil();
        return l == null || l < 3 ? 0 : l;
    }

    /**
     * Rättar AI:ns tal efter kortets: "förbrukning 6,9 l/100 km" blir "0,72 l/mil" när kortet visar 0,72. Två olika
     * tal om samma bil på samma kort går inte att lita på. Saknar kortet uppgiften står AI:ns text kvar.
     */
    static String medKortetsSiffror(String text, KortetsSiffror k) {
        if (text == null || k == null || JAMFOR.matcher(text).find()) return text;
        // Rådet att välja Long Range säger inget om räckvidden i resten av texten.
        String ut = text, liten = text.replace(VALJ_LONG_RANGE, "").toLowerCase();
        double liter = literPerHundra(k.ev(), k.fuel());
        if (liter > 0) ut = FORBRUKNING_TAL.matcher(ut).replaceAll(svensktTal(Math.round(liter * 10) / 100.0) + " l/mil");
        if (k.hk() != null && k.hk() > 0) ut = HK_TAL.matcher(ut).replaceAll(k.hk() + " hk");
        if (k.cargo() != null && k.cargo().cargoLiters() > 0 && BAGAGE_UPPREPNING.matcher(ut).find() && !liten.contains("frunk") && !liten.contains("fram")) {
            int bas = k.cargo().cargoLiters(), max = k.cargo().cargoMaxLiters();
            ut = LITER_TAL.matcher(ut).replaceAll(m -> {
                int v = Integer.parseInt(m.group(1));
                return (max > bas && Math.abs(v - max) < Math.abs(v - bas) ? max : bas) + " liter";
            });
        }
        if (k.ev() == null) return ut;
        if (k.ev().batteryKwh() > 0 && !liten.contains("förbruk")) ut = KWH_TAL.matcher(ut).replaceAll(svensktTal(k.ev().batteryKwh()) + " kWh");
        if (k.ev().maxDcKw() > 0 && (liten.contains("snabbladd") || liten.contains("dc-ladd") || liten.contains("dc ladd"))) ut = KW_TAL.matcher(ut).replaceAll(k.ev().maxDcKw() + " kW");
        if ((RACKVIDD_UPPREPNING.matcher(ut).find() || liten.contains("long range") || liten.contains("wltp")) && !liten.contains("minut")) {
            int km = liten.contains("vinter") ? k.ev().winterKm() : liten.contains("verklig") || liten.contains("sommar") ? k.ev().summerKm() : k.ev().wltpKm();
            if (km > 0) ut = STRACKA_TAL.matcher(ut).replaceAll(m -> m.group(2).equalsIgnoreCase("mil") ? Math.round(km / 10.0) + " mil" : km + " km");
        }
        return ut;
    }

    private static final Pattern NAGON_HK = Pattern.compile("(?iu)\\d\\s*(?:hk|hästkrafter)\\b");
    private static final Pattern ANTAL_VAXLAR = Pattern.compile("(?iu)\\(?\\b\\d{1,2}\\s*[-‐‑–]?\\s*(?:växlad|växlar|stegad|steg|vxl)\\w*\\)?");
    private static final Pattern MOTORVOLYM = Pattern.compile("(?<![\\d.])(\\d\\.\\d)(?![\\d.])");

    /** Rättar talen efter kortet och stryker meningar med tal som kortet inte kan styrka. */
    static String medBelagdaTal(String text, KortetsSiffror k) {
        if (text == null) return null;
        StringBuilder ut = new StringBuilder();
        for (String m : medKortetsSiffror(text, k).split("(?<=[.!?])\\s+")) {
            boolean obelagd = k.hk() == null && NAGON_HK.matcher(m).find()
                    || literPerHundra(k.ev(), k.fuel()) == 0 && FORBRUKNING_TAL.matcher(m).find()
                    || k.ev() == null && (KWH_TAL.matcher(m).find() || RACKVIDD_UPPREPNING.matcher(m).find() && STRACKA_SIFFRA.matcher(m).find())
                    || (k.cargo() == null || k.cargo().cargoLiters() <= 0) && BAGAGE_UPPREPNING.matcher(m).find() && LITER_SIFFRA.matcher(m).find();
            if (!obelagd) ut.append(ut.isEmpty() ? "" : " ").append(m);
        }
        return ut.toString();
    }

    /** "Automat 8-växlad" blir "Automat": antalet växlar finns inte i databasen. */
    static String utanVaxelantal(String lada) {
        if (lada == null) return null;
        String s = ANTAL_VAXLAR.matcher(lada).replaceAll("").replaceAll("\\s{2,}", " ").replaceAll("^[\\s,–-]+|[\\s,–-]+$", "");
        return s.isEmpty() ? null : s.substring(0, 1).toUpperCase() + s.substring(1);
    }

    /** Motorvolymen ur tabellens motornamn: "Golf 1.5 TSI 150 hk" är 1,5 liter. Null när namnet inte säger den. */
    static Double motorvolym(String variant) {
        Matcher m = MOTORVOLYM.matcher(variant);
        return m.find() ? Double.valueOf(m.group(1)) : null;
    }

    private static String svensktTal(double tal) {
        return java.math.BigDecimal.valueOf(tal).stripTrailingZeros().toPlainString().replace('.', ',');
    }

    private static final Pattern MM_LED = Pattern.compile(
            "(?iu)(\\s*[–—,]\\s*|\\s*\\(|\\s+-\\s+)?[^.,–—()]*\\d\\s*mm\\b[^.,–—()]*?(?=\\s*(?:[.,–—()]|$))\\)?");

    private static final Pattern MILARS = Pattern.compile("(?iU)\\b\\d[\\d\\s]*[-‐‑–]?\\s?milars[-‐‑–]?\\s*");
    private static final Pattern FORMULARVAL = Pattern.compile("(?iU)(?:\\s*,|\\s+och|\\s+samt)\\s+(?:en\\s+)?"
            + "(?:(?:max\\s+)?\\d+[-‐‑–]\\s?årig(?:t)?\\s+(?:modell|årsmodell|bil)|budget(?:en)?\\s+på\\s+\\d[\\d\\s]*\\s?(?:kr|kronor)\\b)");

    /**
     * Köparens egna val ur formuläret säger inget om bilen. "Passar en 5-milars familj med 4
     * passagerare, 5-årig modell och budget på 200 000 kr" (2026-12-30) blir "Passar en familj
     * med 4 passagerare".
     */
    static String utanFormularval(String text) {
        if (text == null) return null;
        return FORMULARVAL.matcher(MILARS.matcher(text).replaceAll("")).replaceAll("").strip();
    }

    /**
     * Bagage anges i liter. AI:n blandade ihop benutrymmets millimeter med bagaget ("mindre bagage
     * – 35 mm mindre", 2026-12-27). Bara ledet med millimetertalet faller, och bara i text om
     * utrymme: en markfrigång på 200 mm är en riktig uppgift.
     */
    static String bagageUtanMm(String text) {
        if (text == null || !(BAGAGE_UPPREPNING.matcher(text).find() || text.toLowerCase().contains("benutrymme"))) return text;
        return MM_LED.matcher(text).replaceAll("").replaceAll("^[\\s–—,.]+|[\\s–—,]+$", "").replaceAll("\\s{2,}", " ");
    }

    private static List<String> fordelarUtanMm(List<String> pros) {
        if (pros == null) return null;
        return pros.stream().map(GroqService::bagageUtanMm).filter(p -> p != null && !p.isBlank()).toList();
    }

    static String utanMarknadspastaende(String why, String title) {
        if (why == null || why.isBlank()) return why;
        String[] meningar = why.split("(?<=[.!?])\\s+");
        StringBuilder kvar = new StringBuilder();
        boolean tappat = false;
        for (String m : meningar) {
            String lower = m.toLowerCase();
            boolean marknad = lower.contains("blocket") || lower.contains("annons")
                    || lower.contains("begagnatgolv") || lower.contains("mätarställning");
            if (marknad) { tappat = true; continue; }
            if (kvar.length() > 0) kvar.append(' ');
            kvar.append(m);
        }
        if (tappat) log.info("Tog bort AI:ns marknadspåstående ur whyRecommended för \"{}\": {}", title, why);
        return kvar.toString().trim();
    }

    /**
     * Vektorsökningen, om den finns. Fältinjektion med flit: GroqServiceTest bygger tjänsten
     * med konstruktorn och får null här, alltså samma prompt som före vektorerna.
     */
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    VektorService vektor;

    /** Hur många bilar ur vektorsökningen som nämns i prompten. Åtta namn ≈ 60 tokens. */
    static final int MAX_NARMASTE_BILAR = 8;

    /**
     * Bilarna i vår egen databas vars profil (motor, drivmedel, bagage, räckvidd …) ligger
     * närmast sökningen. Ett förslag till AI:n, inte en spärr: alla vakter efter svaret gäller
     * som förut, och namnen kommer ur våra egna tabeller, så hallucinationsvakten känner igen dem.
     * Tom text när vektorsökningen är avstängd eller inte svarar.
     */
    String narmasteBilarKontext(CarPreferences prefs) {
        if (vektor == null || !vektor.aktiv()) return "";
        List<String> namn = new ArrayList<>();
        for (VektorService.Traff t : vektor.sokProfil(prefs, VektorService.KALLA_BIL, MAX_NARMASTE_BILAR * 2)) {
            if (t.likhet() <= 0) continue; // bara ordträffar, Voyage svarade inte: för svagt för ett bilförslag
            if (t.bil() != null && !namn.contains(t.bil())) namn.add(t.bil());
            if (namn.size() >= MAX_NARMASTE_BILAR) break;
        }
        if (namn.isEmpty()) return "";
        return "Bilar i vår databas vars profil ligger närmast användarens behov (vektorsökning; ett underlag att"
                + " överväga, inte ett krav, och alla regler ovan gäller fortfarande): " + String.join(", ", namn);
    }

    /**
     * Söker med AI:n. Är AI-tjänsten full, i första anropet eller mitt i ett omförsök, kommer svaret ur ett
     * äldre sparat svar eller ur våra egna prismätningar. Felet visas bara när inget av dem har en enda bil.
     */
    public Result getRecommendation(CarPreferences prefs) throws Exception {
        return ihopslagen(buildCacheKey(prefs), () -> sokOchFyll(prefs));
    }

    /**
     * Görs samma sökning redan i en annan tråd väntar vi på det svaret, eller felet, i stället för
     * att fråga AI:n två gånger.
     */
    Result ihopslagen(String key, java.util.concurrent.Callable<Result> sok) throws Exception {
        CompletableFuture<Result> min = new CompletableFuture<>();
        CompletableFuture<Result> annan = pagaende.putIfAbsent(key, min);
        if (annan != null) {
            sokStatistik.ihopslagna.increment();
            try {
                return annan.get(VANTA_PA_LIKADAN_S, TimeUnit.SECONDS);
            } catch (java.util.concurrent.ExecutionException e) {
                if (e.getCause() instanceof Exception fel) throw fel;
                throw e;
            } catch (java.util.concurrent.TimeoutException e) {
                throw new RateLimitedException("AI-tjänsten svarade inte i tid. Vänta en stund och försök igen.", 10);
            }
        }
        try {
            Result r = sok.call();
            min.complete(r);
            return r;
        } catch (Throwable t) {
            min.completeExceptionally(t);
            throw t;
        } finally {
            pagaende.remove(key, min);
        }
    }

    /** Hämta priserna medan AI:n skriver. Av utan Spring, så att enhetsproven inte får en tråd vid sidan av. */
    @Value("${caradvice.varm-priser:true}")
    boolean varmPriser;

    /**
     * Slår upp priserna på bilarna som ska fylla listan medan AI:n skriver sina tre. Väntan är ändå dödtid, och
     * påfyllningen hittar sedan priserna i {@link BlocketPriceService}s cache. Kostar inga tokens.
     */
    private void varmPriserna(CarPreferences prefs, long start) {
        if (!varmPriser || !harGolvvakt(prefs) || sparatSvar(buildCacheKey(prefs)) != null) return;
        Thread.ofVirtual().name("varm-priser").start(() -> {
            try {
                fyllListan(List.of(), prefs, start);
            } catch (Exception e) {
                log.debug("Förvärmningen av priser avbröts: {}", e.toString());
            }
        });
    }

    /**
     * Sista spärren före kortet: årsmodellen ska ha funnits, och en begagnad bil ska ha ett pris från riktiga
     * annonser. Bilen stryks utan att AI:n frågas igen, för påfyllningen ersätter den.
     */
    static List<CarRecommendation> bekraftade(List<CarRecommendation> bilar, CarPreferences prefs) {
        List<CarRecommendation> ut = bilar.stream().filter(b -> Slutar.finns(b.title())
                && (!harGolvvakt(prefs) || (b.blocketPrice() != null && !b.blocketPrice().isBlank()))).toList();
        if (ut.size() < bilar.size()) log.info("Visas inte, årsmodell eller Blocketpris saknas: {}",
                bilar.stream().filter(b -> !ut.contains(b)).map(CarRecommendation::title).toList());
        return ut;
    }

    private Result sokOchFyll(CarPreferences prefs) throws Exception {
        long start = System.currentTimeMillis();
        varmPriserna(prefs, start);
        Result r;
        try {
            r = sokMedReserv(prefs);
        } catch (RateLimitedException e) {
            List<CarRecommendation> fyllda = fyllListan(List.of(), prefs, start);
            if (fyllda.isEmpty()) throw e;
            return new Result(fyllda, false, 0, null);
        }
        int fore = r.recommendations().size();
        r = new Result(bekraftade(r.recommendations(), prefs), r.fromCache(), r.cacheAgeSeconds(), r.budgetShortfallFromKr());
        if (!harGolvvakt(prefs) || r.recommendations().size() >= ANTAL_FORSLAG) return r;
        // Ligger korten över budgeten är bilar inom den ett bättre svar, om det finns några
        boolean over = r.budgetShortfallFromKr() != null;
        List<CarRecommendation> fyllda = fyllListan(over ? List.of() : r.recommendations(), prefs, start);
        // Kraven är inte felet när bilarna fanns men saknade pris, så svaret får inte be användaren lätta på dem
        if (fyllda.isEmpty() && r.recommendations().isEmpty() && fore > 0)
            throw new RuntimeException("Vi hittade inga annonser på Blocket för bilarna just nu. Försök igen om en stund.");
        if (fyllda.isEmpty() || (!over && fyllda.size() == r.recommendations().size())) return r;
        storeFyllda(buildCacheKey(prefs), fyllda);
        return new Result(fyllda, r.fromCache(), r.cacheAgeSeconds(), null);
    }

    /** Så länge får sökningen ha pågått för att ännu ett varv ska hinnas med. Sidan ger upp efter 75 s. */
    private static final long SISTA_FYLLNING_MS = 45_000;
    /** Så många år äldre än valt får en påfylld bil vara när inget annat finns. Det skrivs ut på kortet. */
    static final int EXTRA_AR = 3;

    /**
     * Fyller på till tio bilar. Kraven släpps ett steg i taget: först priser längre under budgeten, sedan äldre
     * årsmodeller och sist bilar som redan visats. Budgettaket, drivmedlet och storleken släpps aldrig.
     */
    List<CarRecommendation> fyllListan(List<CarRecommendation> bilar, CarPreferences prefs, long start) {
        return fyllTill(ANTAL_FORSLAG, bilar, prefs, start, true);
    }

    /**
     * Upp till fem bilar till, utan AI: samma prismätningar som fyller på en vanlig sökning. Bilarna i
     * {@code undvik} kommer aldrig igen här, för de står redan på sidan. Tom för nybil och leasing.
     */
    public List<CarRecommendation> femTill(CarPreferences prefs) {
        return fyllTill(ANTAL_FLER, List.of(), prefs, System.currentTimeMillis(), false);
    }

    /** @param visadeIgen ta bilar som redan visats när de nya är slut */
    private List<CarRecommendation> fyllTill(int antal, List<CarRecommendation> bilar, CarPreferences prefs, long start, boolean visadeIgen) {
        if (!harGolvvakt(prefs)) return bilar;
        List<CarPreferences> varv = new ArrayList<>(List.of(prefs));
        Integer alder = prefs.maxAgeYears();
        if (alder != null) varv.add(prefs.med(alder + EXTRA_AR, prefs.undvik()));
        if (visadeIgen && !prefs.undvik().isEmpty()) {
            varv.add(prefs.med(alder, List.of()));
            if (alder != null) varv.add(prefs.med(alder + EXTRA_AR, List.of()));
        }
        int aldst = alder == null ? 0 : java.time.Year.now().getValue() - alder;
        List<CarRecommendation> ut = new ArrayList<>(bilar);
        for (CarPreferences p : varv) {
            if (ut.size() >= antal || System.currentTimeMillis() - start > SISTA_FYLLNING_MS) break;
            // Finns det redan fem bilar delar varven på tiden. Var AI:n långsam får varvet ändå några sekunder,
            // för priserna är redan hämtade (varmPriserna) och då går det fort.
            long nu = System.currentTimeMillis();
            long stopp = Math.max(nu + MINST_PER_VARV_MS, Math.min(nu + LETA_FLER_MS, start + FLER_AN_FEM_MS));
            for (CarRecommendation b : bekraftade(narmastBudgeten(List.of(), p, true, antal, ut.size(), stopp), prefs)) {
                if (ut.size() >= antal) break;
                if (ut.stream().anyMatch(u -> sammaModell(u.title(), b.title()))) continue;
                Integer ar = CarTitle.year(b.title());
                if (ar == null || ar >= aldst) { ut.add(b); continue; }
                List<String> plus = new ArrayList<>(b.pros());
                plus.add(0, "Årsmodell " + ar + ", äldre än du valde men inom budgeten");
                ut.add(new CarRecommendation(b.title(), b.price(), b.whyRecommended(), plus, b.con(), b.fitSummary(), b.expertOpinion(),
                        b.safetyRating(), b.evSpec(), b.cargoSpec(), b.fuelSpec(), b.blocketPrice(), b.horsepower(), b.engineOptions()));
            }
        }
        if (ut.size() > bilar.size()) log.info("Fyllde på från {} till {} förslag", bilar.size(), ut.size());
        return ut;
    }

    /** Finns en bil med som användaren redan fått? Då är de nya slut, och nästa sökning börjar om. */
    public static boolean harRedanVisade(List<CarRecommendation> bilar, CarPreferences prefs) {
        return bilar.stream().anyMatch(b -> redanVisad(b.title(), prefs));
    }

    private Result sokMedReserv(CarPreferences prefs) throws Exception {
        if (harGolvvakt(prefs)) AI_SLUTTID.set(System.currentTimeMillis() + AI_TAK_MS);   // begagnatköp: bara de har egna priser att falla tillbaka på
        try {
            return sokMedAi(prefs);
        } catch (RateLimitedException | java.net.http.HttpTimeoutException e) {
            String key = buildCacheKey(prefs);
            CacheEntry sparat = sparatSvar(key);
            if (sparat != null) {
                sokStatistik.gamlaSomReserv.increment();
                sparat = medFarskaPriser(key, sparat, prefs);
                return new Result(sparat.result(), true,
                        (System.currentTimeMillis() - sparat.timestamp()) / 1000, sparat.budgetShortfallFromKr());
            }
            List<CarRecommendation> egna = narmastBudgeten(List.of(), prefs);
            if (egna.size() < 3) egna = narmastBudgeten(medFamiljeelbil(fyllTillTre(egna, prefs), prefs), prefs);
            egna = egna.stream().filter(r -> !redanVisad(r.title(), prefs)).toList();
            if (egna.isEmpty()) throw e instanceof RateLimitedException r ? r
                    : new RateLimitedException("AI-tjänsten svarade inte i tid. Vänta en stund och försök igen.", 10);
            log.info("AI-tjänsten är full eller trög ({}): visar {} bilar ur egna mätningar", e.getClass().getSimpleName(), egna.size());
            return new Result(egna, false, 0, null);
        } finally {
            AI_SLUTTID.remove();
        }
    }

    Result sokMedAi(CarPreferences prefs) throws Exception {
        if (!prefs.undvik().isEmpty()) log.info("Ny omgång: {} bilar är redan visade", prefs.undvik().size());
        String key = buildCacheKey(prefs); //Skapar cachen etiketten
        boolean urMinnet = isFresh(cache.get(key));
        CacheEntry cached = sparatSvar(key); //Slår upp cachen i lådan av sparade svar, först minnet och sedan databasen (rå post — 429-vägen nedan får använda även en utgången)
        if (isFresh(cached)) { //Fanns det något cachat och isf är det inom 12 timmar?
            sokStatistik.traff(urMinnet, System.currentTimeMillis() - cached.timestamp());
            cached = medFarskaPriser(key, cached, prefs);
            long ageSeconds = (System.currentTimeMillis() - cached.timestamp()) / 1000;
            return new Result(cached.result(), true, ageSeconds, cached.budgetShortfallFromKr()); //Ja på båda då returneras det cachade svaret går alltså inte en fråga till LLM
        } //Annars blir det alltså en fråga till LLM om cachat svar inte finns --> Sparar alltså tid o pengar
        sokStatistik.ai();

        String prompt = buildPrompt(prefs);
        String expertContext = "";
        try { expertContext = expertInsightService.buildExpertContext(prefs); } catch (Exception ignored) {}
        String systemPrompt = withEnergyPrices(buildSystemPrompt(expertContext, prefs));
        String feedbackContext = getFeedbackContext();
        if (!feedbackContext.isBlank()) systemPrompt = systemPrompt + "\n" + feedbackContext;
        String narmasteBilar = narmasteBilarKontext(prefs);
        if (!narmasteBilar.isBlank()) systemPrompt = systemPrompt + "\n" + narmasteBilar;
//Här går ett riktigt anrop ifall cachat svar ej finns ovan alltså
        Map<String, Object> primaryBody = jsonCallBody(model, 0.3, systemPrompt, prompt);
        Map<String, Object> fallbackBody = jsonCallBody(chatModel, 0.3, systemPrompt, prompt);
        Map<String, Object> reserveBody = jsonCallBody(reserveModel, 0.3, systemPrompt, prompt, RETRY_MAX_TOKENS);

        HttpResponse<String> response = callGroqWithFallback(primaryBody, fallbackBody, reserveBody);

        if (response.statusCode() == 429) {
            throw new RateLimitedException(buildRateLimitError(response.body()),
                    parseRetrySeconds(response.body()));
        }
        if (response.statusCode() != 200) {
            log.error("Groq {} för getRecommendation: {}", response.statusCode(), response.body());
            throw new RuntimeException(buildGroqErrorMessage(response.statusCode(), response.body()));
        }

        java.util.function.Consumer<List<CarRecommendation>> validator = validatorFor(prefs);
        List<CarRecommendation> parsed;
        try {
            parsed = parseWithRetry(response, reserveBody, "getRecommendation", validator);
        } catch (RuleViolationException e) {
            // Både första svaret och omförsöket bröt mot en regel. Samma avvägning som
            // budgettaket gör: en kortare lista med bilar som stämmer med sökningen är mer värd
            // än ett felmeddelande.
            parsed = keepPassingCars(e, validator);
            if (parsed.isEmpty()) parsed = retryAfterRuleViolation(systemPrompt, prompt, e, validator);
            if (parsed.isEmpty()) {
                // Klarade INGEN bil kraven är tomt resultat ärligare än ett fel. Felet skyllde
                // på AI:n ("AI:n föreslog en bilmodell som inte kunde verifieras") för något
                // som oftast är ett rimligt svar på en hård fråga: sökningen har numera fem
                // vakter som kan fälla samtidigt — okänd modell, årsmodell, familjestorlek,
                // drivmedel, bagage och prisgolv — och ju fler krav, desto större chans att
                // ingenting överlever hela kedjan. Controllern sätter narrowCriteria på ett
                // tomt svar precis som på ett tunt, så användaren får kraven uppräknade i
                // stället för ett tekniskt fel. Live 2026-08-10: familjeelbil + 400 l +
                // 200 000 kr gav HTTP 500 i ena körningen och ett Tesla-kort i nästa.
                //
                // MEN bara när det var VAKTERNA som fällde. Kom svaret tomt från AI:n redan
                // från början säger det ingenting om kraven, och då blir narrowCriteria ett
                // påstående om användarens sökning utan täckning — hen sitter och lättar på
                // krav som aldrig var problemet. Skarpt 2026-08-28: elbil 350 000 kr föll så,
                // och exakt samma sökning gick igenom på tredje försöket.
                if (e instanceof TomtAiSvarException) {
                    log.warn("AI:n svarade utan bilar två gånger i rad ({}) — felet är AI:ns, inte kravens",
                            String.join(", ", activeConstraints(prefs)));
                    throw new RuntimeException("AI-tjänsten svarade utan innehåll två gånger i rad."
                            + " Försök igen — dina kriterier är inte problemet.");
                }
                log.warn("Ingen bil klarade kraven ({}) — returnerar tomt svar i stället för fel",
                        String.join(", ", activeConstraints(prefs)));
                List<CarRecommendation> reserver = narmastBudgeten(medFamiljeelbil(fyllTillTre(List.of(), prefs), prefs), prefs);
                if (!reserver.isEmpty()) store(key, reserver, null);
                return new Result(reserver, false, 0, null);
            }
            log.warn("Visar {} av 3 kort — resten bröt mot en regel ({})", parsed.size(), e.getMessage());
        } catch (RuntimeException e) {
            throw medRadOmKriterier(e);
        }

        if (!prefs.undvik().isEmpty()) {
            parsed = parsed.stream().filter(r -> !redanVisad(r.title(), prefs)).toList();
            if (parsed.isEmpty()) {
                List<CarRecommendation> egna = narmastBudgeten(List.of(), prefs);
                store(key, egna, null);
                return new Result(egna, false, 0, null);
            }
        }

        boolean isLeasing = "leasing".equals(prefs.budgetType());
        Map<String, BlocketPriceService.PriceRange> ranges = new LinkedHashMap<>();
        Map<String, Integer> nypriser = new LinkedHashMap<>();
        List<CarRecommendation> result = enrichRecommendations(medRackviddsversion(parsed, prefs), prefs.kmPerYear(), prefs.fuelType(),
                isLeasing, ranges, nypriser, prefs.newCar(),
                adFilterFor(prefs.fuelType(), prefs.carCategory(), prefs.transmission()));
        if (result.isEmpty() && prefs.newCar() && !isLeasing)
            throw new RuntimeException("Vi hittade ingen ny bil som säljs i dag och passar sökningen. Försök igen, eller höj budgeten.");

        // Taket gäller alla lägen. Nybilssök omfattas trots att begagnatpriset är fel måttstock
        // där, för slutsatsen håller i EN riktning: kostar billigaste BEGAGNADE exemplaret mer
        // än taket kan en NY omöjligt kosta mindre. Att hoppa över kontrollen helt var den enda
        // oskyddade vägen — live 2026-08-07 föreslogs MG4 (billigaste annons 249 900 kr) för en
        // 200 000-budget, alltså 20 000 kr över taket, utan att någon spärr utlöstes.
        //
        // Leasing stod utanför så länge Blocket inte hämtades där. Nu finns kr/mån att mäta mot,
        // och samma natt föreslogs Kia EV6 GT-Line på 8 295 kr/mån mot en 5 000-budget.
        // GOLVET, mätt mot marknaden. Taket har haft tre lager sedan 2026-08-07 — validatorn,
        // exceedsBudgetCeiling med sitt omförsök, och prompten. Golvet hade BARA promptregeln
        // ("UTNYTTJA BUDGETEN ... en billig outlier är OK men aldrig som enda nivå"), och en
        // promptregel är ett önskemål: samma lärdom som familje-, drivmedels- och SUV-vakterna,
        // och som response_format. Skarpt fall 2026-08-28: elbil, 350 000 kr, 4 passagerare,
        // 300 l bagage → Nissan Leaf och Hyundai Kona Electric, alla tre en klass under.
        //
        // Körs FÖRE takkontrollen så att båda mäter på samma data: omförsökets bilar skrivs in
        // i samma ranges/nypriser, och taket får sista ordet över det golvet släppt fram.
        //
        // Bara begagnatköp. Nypris och leasing har egna prisvärldar, precis som golvvakten
        // ovan (harGolvvakt) — och ett nybilssök kan inte "utnyttja budgeten" åt fel håll på
        // samma sätt, där är nypriset given måttstock.
        if (!isLeasing && !prefs.newCar() && !utnyttjarBudgeten(result, ranges, prefs.budget())) {
            result = retryForBudgetUsage(prefs, systemPrompt, prompt, result, ranges, nypriser);
        }

        Integer shortfall = null;
        List<CarRecommendation> over = overBudget(result, ranges, nypriser, prefs.budget(), isLeasing, prefs.newCar());
        if (!over.isEmpty()) {
            BudgetOutcome outcome = retryWithinBudget(prefs, systemPrompt, prompt, result, over, ranges,
                    nypriser, isLeasing);
            result = outcome.recommendations();
            // Banderollen skriver ut siffran som ett Blocket-pris i kronor — en månadskostnad
            // där hade läst som att bilen kostar 8 295 kr att köpa
            shortfall = isLeasing ? null : outcome.shortfallFromKr();
        }

        // Dedupen låg bara i budgetomförsöket, så utan omförsök fanns ingen kontroll alls
        List<CarRecommendation> unika = distinctModels(result);
        if (unika.size() < result.size()) {
            log.warn("AI föreslog samma modell flera gånger: {} — behåller {} av {}",
                    result.stream().map(CarRecommendation::title).toList(), unika.size(), result.size());
            result = unika;
        }

        // Låg varje förslag över budgeten byts de mot bilar som ryms, om det finns några.
        List<CarRecommendation> fyllda = medFamiljeelbil(fyllTillTre(shortfall == null ? result : List.of(), prefs), prefs);
        if (!fyllda.isEmpty()) {
            result = fyllda;
            shortfall = null;
        }

        // Ett omförsök kan ha tagit tillbaka en bil som redan visats.
        List<CarRecommendation> nyaBilar = result.stream().filter(r -> !redanVisad(r.title(), prefs)).toList();
        if (nyaBilar.size() < result.size()) {
            result = nyaBilar;
            shortfall = null;
        }
        if (shortfall == null) result = narmastBudgeten(result, prefs);

        storeRekommendation(key, result, System.currentTimeMillis(), shortfall);
        return new Result(result, false, 0, shortfall);
    }

    /** Så många Blocketuppslag får påfyllningen kosta. Varje svar cachas i 30 minuter. */
    private static final int MAX_RESERVUPPSLAG = 14;

    /** Vanliga bensin-, diesel- och hybridbilar att fylla på med. Elbilar och laddhybrider har egna pristabeller. */
    private static final List<String> RESERV_FAMILJ = List.of("Volkswagen Passat", "Skoda Octavia", "Volvo V60",
            "Skoda Superb", "Toyota Corolla", "Kia Ceed", "Ford Focus", "Volkswagen Golf");
    private static final List<String> RESERV_SUV = List.of("Kia Sportage", "Hyundai Tucson", "Skoda Karoq",
            "Nissan Qashqai", "Volkswagen T-Roc", "Volvo XC40", "Skoda Kamiq", "Peugeot 3008");
    private static final List<String> RESERV_SMABIL = List.of("Toyota Yaris", "Skoda Fabia", "Volkswagen Polo",
            "Renault Clio", "Hyundai i20", "Kia Picanto", "Peugeot 208");

    /** Självladdande hybrider. De vanliga listorna är mest bensin och diesel. */
    private static final List<String> HYBRID_FAMILJ = List.of("Toyota Corolla", "Toyota RAV4", "Kia Niro Hybrid", "Suzuki Swace",
            "Toyota C-HR", "Honda CR-V", "Hyundai Tucson", "Kia Sportage", "Honda Civic", "Ford Kuga", "Renault Austral", "Nissan Qashqai");
    private static final List<String> HYBRID_SUV = List.of("Toyota RAV4", "Toyota C-HR", "Kia Sportage", "Hyundai Tucson", "Honda CR-V",
            "Toyota Yaris Cross", "Ford Kuga", "Nissan Qashqai", "Honda HR-V", "Renault Arkana", "Renault Austral", "Lexus UX", "Nissan Juke");
    private static final List<String> HYBRID_SMABIL = List.of("Toyota Yaris", "Honda Jazz", "Renault Clio", "Mazda 2");

    /** Fler modeller att ta av när användaren söker om och vill se nya bilar. */
    private static final List<String> FLER_FAMILJ = List.of("Seat Leon", "Peugeot 308", "Hyundai i30", "Opel Astra",
            "Mazda 6", "Volvo V90", "Audi A4");
    private static final List<String> FLER_SUV = List.of("Mazda CX-5", "Toyota RAV4", "Volkswagen Tiguan", "Seat Ateca",
            "Volvo XC60", "Skoda Kodiaq", "Ford Kuga", "Mazda CX-30", "Toyota C-HR", "Ford Puma", "Renault Captur", "Dacia Duster");
    private static final List<String> FLER_SMABIL = List.of("Suzuki Swift", "Honda Jazz", "Mazda 2", "Seat Ibiza", "Opel Corsa",
            "Citroën C3", "Ford Fiesta", "Dacia Sandero");
    /** Elbilar som är småbilar. Den som valt småbil ska inte få en kombi. */
    private static final Set<String> SMA_ELBILAR = Set.of("Renault Zoe", "Fiat 500e", "Mini Cooper SE", "BMW i3", "Peugeot e-208",
            "Opel Corsa-e", "Renault 5", "Hyundai Kona Electric", "Nissan Leaf", "Opel Mokka-e", "Peugeot e-2008");
    /** Billiga små elbilar att fylla på med: begagnatgolven täcker bara Zoe, Leaf och Kona. Priset avgör vilka som ryms. */
    private static final List<String> FLER_SMA_ELBILAR = List.of("Peugeot e-208", "Opel Corsa-e", "BMW i3", "Fiat 500e",
            "Peugeot e-2008", "Mini Cooper SE", "Opel Mokka-e");
    /** De två av dem som har baksäte och bagage nog för en familj. */
    private static final List<String> FLER_ELBILAR = List.of("Peugeot e-2008", "Opel Mokka-e");

    /** Fördel och nackdel för de bilar som oftast fylls på. Övriga får en allmän text. */
    private static final Map<String, List<String>> RESERV_TEXT = Map.ofEntries(
            Map.entry("MG5", List.of("Elkombi med stort bagage för pengarna", "Laddar långsammare än många konkurrenter på långresa")),
            Map.entry("Maxus Euniq 6", List.of("Mycket plats och utrustning för pengarna", "Räckvidden är kort för ett så stort batteri")),
            Map.entry("MG4", List.of("Bakhjulsdriven och trevlig att köra", "Mindre bagage än en kombi")),
            Map.entry("Volkswagen ID.3", List.of("Rymlig kupé för en bil i Golfklassen", "Mindre bagage än en kombi")),
            Map.entry("Volkswagen ID.4", List.of("Hög sittställning och gott om plats bak", "Drar mer ström än en lägre bil på motorväg")),
            Map.entry("Tesla Model 3", List.of("Låg förbrukning och tillgång till Teslas snabbladdare", "Bagageluckan har en smal öppning")),
            Map.entry("Hyundai Ioniq Electric", List.of("Mycket låg förbrukning, även i verklig trafik", "Litet batteri, så räckvidden är kort på långresa")),
            Map.entry("Renault Megane E-Tech", List.of("Smidigt format med Google inbyggt i skärmen", "Finns med två batterier, och det mindre ger klart kortare räckvidd")),
            Map.entry("Polestar 2", List.of("Stor baklucka som öppnas hela vägen upp", "Trångt för den som sitter i mitten bak")),
            Map.entry("Kia Niro EV", List.of("Lättkörd med låg förbrukning", "Laddar långsammare än många konkurrenter på långresa")),
            Map.entry("MG ZS EV", List.of("Hög sittställning till lågt pris", "Kortare räckvidd i de tidiga årsmodellerna")));

    /** Allt som någonsin kan fyllas på, oavsett budget. Provet kräver ett omdöme för var och en. */
    static Set<String> allaReservmodeller() {
        Set<String> alla = new java.util.TreeSet<>();
        List.of(FAMILJE_ELBILAR, RESERV_FAMILJ, RESERV_SUV, RESERV_SMABIL, FLER_FAMILJ, FLER_SUV, FLER_SMABIL, FLER_SMA_ELBILAR,
                HYBRID_FAMILJ, HYBRID_SUV, HYBRID_SMABIL).forEach(alla::addAll);
        List.of(EV_PRICE_FLOOR_KR, SUV_EV_PRICE_FLOOR_KR, PHEV_PRICE_FLOOR_KR, SUV_PHEV_PRICE_FLOOR_KR)
                .forEach(golv -> alla.addAll(golv.keySet()));
        return alla;
    }

    /** Modellerna som kan fylla på en sökning, bäst först. Vakterna avgör sedan vilka som får vara med. */
    static List<String> reservmodeller(CarPreferences prefs) {
        FuelIntent avsikt = fuelIntent(prefs.fuelType(), prefs.carCategory());
        boolean suv = requiresSuvShapedCar(prefs);
        List<String> ut = new ArrayList<>();
        if (avsikt.pureEv() || avsikt.phev()) {
            if (avsikt.pureEv() && !suv && requiresFamilySizedCar(prefs)) ut.addAll(FAMILJE_ELBILAR);
            Map<String, Integer> golv = avsikt.phev() ? (suv ? SUV_PHEV_PRICE_FLOOR_KR : PHEV_PRICE_FLOOR_KR)
                    : (suv ? SUV_EV_PRICE_FLOOR_KR : EV_PRICE_FLOOR_KR);
            // Dyrast först: närmast det budgeten räcker till.
            golv.entrySet().stream()
                    .filter(e -> e.getValue() <= prefs.budget() + BUDGET_CEILING_MARGIN_KR)
                    .sorted(Map.Entry.<String, Integer>comparingByValue().reversed())
                    .map(Map.Entry::getKey).filter(n -> !ut.contains(n)).forEach(ut::add);
            ut.removeIf(n -> EV_PRICE_FLOOR_KR.getOrDefault(n, 0) > prefs.budget() + BUDGET_CEILING_MARGIN_KR);
            return ut;
        }
        String kategori = prefs.carCategory() == null ? "" : prefs.carCategory().toLowerCase(java.util.Locale.ROOT);
        if (avsikt.hev()) return suv ? HYBRID_SUV : kategori.startsWith("sm") ? HYBRID_SMABIL : HYBRID_FAMILJ;
        return suv ? RESERV_SUV : kategori.startsWith("sm") ? RESERV_SMABIL : RESERV_FAMILJ;
    }

    /** Som {@link #sameModel}, men "Kia e-Niro" är också "Kia Niro EV" och "MG MG4" är "MG4". */
    static boolean sammaBil(String a, String b) {
        return sameModel(reservnamn(a), reservnamn(b));
    }

    private static String reservnamn(String titel) {
        return CarTitle.stripYear(titel).replaceAll("(?i)^MG\\s+(?=MG)", "").replaceAll("(?i)\\s+e-(?=niro|kona)", " ")
                .replaceAll("(?i)\\s+(EV|Electric)$", "").trim();
    }

    /**
     * Fyller på till tre bilar när AI:n gav färre som håller måttet.
     *
     * <p>Prompten ber om tre, men vakterna och budgettaket fäller de som inte passar. Familjebil på
     * el för 200 000 kr gav därför ibland en eller två bilar. Reserverna kommer ur våra egna listor,
     * går genom samma vakter och måste finnas på Blocket inom budgeten. Inget AI-anrop, så det går
     * fort och fungerar även när AI-tjänsten är full. Räcker inte kraven till tre bilar blir det
     * färre: en bil som bryter mot användarens krav visas aldrig.
     */
    List<CarRecommendation> fyllTillTre(List<CarRecommendation> bilar, CarPreferences prefs) {
        return fyllTillTre(bilar, prefs, reservmodeller(prefs));
    }

    private List<CarRecommendation> fyllTillTre(List<CarRecommendation> bilar, CarPreferences prefs, List<String> modeller) {
        if (bilar.size() >= 3 || !harGolvvakt(prefs)) return bilar;
        List<CarRecommendation> ut = new ArrayList<>(bilar);
        var vakt = validatorFor(prefs);
        var filter = adFilterFor(prefs.fuelType(), prefs.carCategory(), prefs.transmission());
        int iAr = java.time.Year.now().getValue();
        int aldst = iAr - (prefs.maxAgeYears() != null ? prefs.maxAgeYears() : 6);
        int uppslag = 0;
        for (String modell : modeller) {
            if (ut.size() >= 3 || uppslag >= MAX_RESERVUPPSLAG) break;
            if (ut.stream().anyMatch(b -> sammaBil(b.title(), modell)) || redanVisad(modell, prefs)) continue;
            // Prisraden täcker ett år åt varje håll, så året efter det äldsta tillåtna provas först.
            for (int ar = Math.min(aldst + 1, iAr); ar <= Math.min(aldst + 3, iAr) && uppslag < MAX_RESERVUPPSLAG; ar++) {
                CarRecommendation kort = reservkort(modell, ar, null, prefs);
                try { vakt.accept(List.of(kort)); } catch (RuleViolationException e) { continue; }
                uppslag++;
                BlocketPriceService.PriceRange pris = blocketPriceService.fetchPriceRange(kort.title(), filter);
                if (pris == null || pris.count() < 2) continue;
                if (exceedsBudgetCeiling(pris, prefs.budget())) break;   // nyare årsmodeller är dyrare
                String prisText = formatSekSpace(pris.minKr()) + "–" + formatSekSpace(pris.maxKr()) + " kr";
                ut.addAll(enrichRecommendations(medRackviddsversion(List.of(reservkort(modell, ar, prisText, prefs)), prefs), prefs.kmPerYear(), prefs.fuelType(), false,
                        null, null, false, filter));
                break;
            }
        }
        if (ut.size() > bilar.size())
            log.info("Fyllde på från {} till {} bilar: {}", bilar.size(), ut.size(),
                    ut.stream().map(CarRecommendation::title).toList());
        return ut;
    }

    /**
     * Familjebil där el är aktuellt: MG5 har mest bagage för pengarna och ska vara med när den ryms.
     * Prompten ber om det, men AI:n hoppade ändå över den ibland. Saknas den byts den sista bilen ut.
     * Finns den inte på Blocket inom budgeten är listan oförändrad.
     */
    List<CarRecommendation> medFamiljeelbil(List<CarRecommendation> bilar, CarPreferences prefs) {
        String forst = FAMILJE_ELBILAR.get(0);
        if (bilar.size() < 3 || redanVisad(forst, prefs) || !familjeElbilarLine(prefs).contains(forst)
                || bilar.stream().anyMatch(b -> sammaBil(b.title(), forst))) return bilar;
        // Med öppet drivmedel räcker det att någon av bilarna går på el.
        if (!fuelIntent(prefs.fuelType(), prefs.carCategory()).pureEv()
                && bilar.stream().anyMatch(b -> floorForTitle(b.title()) != null)) return bilar;
        List<CarRecommendation> ny = fyllTillTre(bilar.subList(0, 2), prefs, List.of(forst));
        return ny.size() == 3 ? ny : bilar;
    }

    // ── Tio förslag nära budgeten ─────────────────────────────────────────────

    /** Så många bilar visas på en begagnatsökning. AI:n skriver tre, resten kommer ur våra prismätningar. */
    static final int ANTAL_FORSLAG = 10;
    /** Så många lägger "Visa fem till" till, och så många räcker när prisuppslagen drar ut på tiden. */
    static final int ANTAL_FLER = 5;
    /** Så länge letar en omgång efter fler än {@link #ANTAL_FLER} bilar. Sidan ger upp efter 75 s. */
    private static final long LETA_FLER_MS = 12_000;
    /** Så länge får hela sökningen ha pågått när det redan finns {@link #ANTAL_FLER} bilar men inte tio. */
    private static final long FLER_AN_FEM_MS = 28_000, MINST_PER_VARV_MS = 6_000;
    /** Så långt från budgeten får det vanliga priset ligga, i första och andra hand. */
    static final double NARA_ANDEL = 0.10, GANSKA_NARA_ANDEL = 0.15;
    /**
     * Den som saknar laddbox stannar vid publika laddare, och då är räckvidden det viktigaste (WLTP, km).
     * En sådan bil får kosta lite mer än budgeten i snitt, så länge det finns exemplar inom den.
     */
    static final int LANG_RACKVIDD_KM = 380, KORT_RACKVIDD_KM = 350;
    private static final double LANG_RACKVIDD_TAK = 1.20;
    /**
     * Blockets fritext skiljer inte Enyaq 60 från 80, så priset för hela modellen drar iväg uppåt. En version
     * som själv är mätt nära budgeten får därför lite större marginal när den prissätts.
     */
    private static final double LANG_RACKVIDD_TAK_BLANDAT = 1.25;
    /** Längre bort än så fylls ingen bil på, även om det då blir färre än tio. */
    static final double LANGST_BORT_ANDEL = 0.20;
    /** Så långt bort får modellens median ligga för att prövas: en äldre eller nyare årsmodell kan ändå passa. */
    private static final double PROVAS_ANDEL = 0.35;
    /** Så många modeller prövas mot Blocket i en sökning, några i taget. */
    private static final int MAX_KANDIDATER = 36, SAMTIDIGA_UPPSLAG = 6;
    private static final Pattern ANNAN_MODELL = Pattern.compile("(?i)\\b(Urban|Neo|Combi|Cargo|Gen-E|XPOWER|JCW)\\b");

    private PrisklassService prisklasser;
    private BastaElbilarService bastaElbilar;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    void setPrisklasser(PrisklassService prisklasser) { this.prisklasser = prisklasser; }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    void setBastaElbilar(BastaElbilarService bastaElbilar) { this.bastaElbilar = bastaElbilar; }

    /**
     * En modell som kan fylla på.
     *
     * @param modell namnet i {@link ReservOmdomen}
     * @param namn   det som står på kortet
     * @param ar     årsmodellen att börja leta på
     * @param fran   första och {@code till} sista årsmodellen som namnet är mätt på. Utanför dem visas bara modellen.
     */
    record Kandidat(String modell, String namn, int ar, int aldst, int nyast, int fran, int till, boolean elbil, boolean lang) {
        String namn(int ar) { return ar >= fran && ar <= till ? namn : modell; }
    }

    private record Prissatt(Kandidat bil, int ar, BlocketPriceService.PriceRange pris, double avvikelse, String namn) {}

    /** Har användaren redan fått bilen på den här sökningen? */
    static boolean redanVisad(String titel, CarPreferences prefs) {
        return prefs.undvik().stream().anyMatch(v -> sammaModell(v, titel));
    }

    private static final String VALJ_LONG_RANGE =
            "Välj Long Range och inte Standard Range: batteriet är större, så du behöver ladda ute mer sällan.";

    /** Namnet med Long Range eller Standard Range när modellen finns som båda, utan årtal. */
    private String versionsnamn(String namn, int ar, CarPreferences prefs) {
        try {
            String titel = evSpecService.medRackviddsversion(namn + " (" + ar + ")", !prefs.hasCharger());
            return titel == null ? namn : CarTitle.stripYear(titel).strip();
        } catch (RuntimeException e) { return namn; }
    }

    /**
     * AI:n skriver "MG5 (2022)", men bilen finns som Long Range och Standard Range. Den som saknar
     * laddare hemma får Long Range, och kortet säger varför.
     */
    List<CarRecommendation> medRackviddsversion(List<CarRecommendation> bilar, CarPreferences prefs) {
        return bilar.stream().map(r -> {
            String titel;
            try { titel = evSpecService.medRackviddsversion(r.title(), !prefs.hasCharger()); }
            catch (RuntimeException e) { return r; }
            if (titel == null || titel.equals(r.title())) return r;
            String passar = r.fitSummary();
            if (!prefs.hasCharger()) passar = (passar == null || passar.isBlank() ? "" : passar.strip().replaceFirst("[.!\\s]*$", ".") + " ")
                    + VALJ_LONG_RANGE;
            return new CarRecommendation(titel, r.price(), r.whyRecommended(), r.pros(), r.con(), passar, r.expertOpinion(),
                    r.safetyRating(), r.evSpec(), r.cargoSpec(), r.fuelSpec(), r.blocketPrice(), r.horsepower(), r.engineOptions());
        }).toList();
    }

    /** Som {@link #sammaBil}, men "MG4 Long Range" och "MG4 Standard Range" är också samma modell. */
    static boolean sammaModell(String a, String b) {
        if (sammaBil(a, b)) return true;
        String ma = grundmodell(a);
        return ma != null && ma.equals(grundmodell(b));
    }

    /** Modellen i {@link ReservOmdomen} som titeln hör till, eller null. Det längsta namnet vinner. */
    static String grundmodell(String titel) {
        List<String> ord = modelKeyWords(reservnamn(titel == null ? "" : titel));
        return ReservOmdomen.modeller().stream()
                .filter(m -> {
                    List<String> mo = modelKeyWords(reservnamn(m));
                    return mo.size() <= ord.size() && ord.subList(0, mo.size()).equals(mo);
                })
                .max(java.util.Comparator.comparingInt((String m) -> modelKeyWords(reservnamn(m)).size())
                        .thenComparing(java.util.Comparator.naturalOrder())).orElse(null);
    }

    private static double avvikelse(int kr, int budgetKr) {
        return budgetKr <= 0 ? 1 : Math.abs(kr - budgetKr) / (double) budgetKr;
    }

    private static boolean oppetDrivmedel(CarPreferences prefs) {
        String d = prefs.fuelType();
        return d == null || d.isBlank() || "spelar ingen roll".equals(d);
    }

    private static boolean arSmabil(CarPreferences prefs) {
        return prefs.carCategory() != null && prefs.carCategory().toLowerCase(java.util.Locale.ROOT).startsWith("sm");
    }

    /**
     * Elbilarna vars vanliga begagnatpris ligger nära budgeten, bäst först: närmast i pris, och bland dem
     * mest räckvidd för pengarna. Bilarna i elbilsappens listor över bästa elbilar går före.
     */
    List<Kandidat> elbilarNaraBudgeten(CarPreferences prefs) {
        if (prisklasser == null) return List.of();
        int iAr = java.time.Year.now().getValue();
        int aldst = prefs.maxAgeYears() != null ? iAr - prefs.maxAgeYears() : 0;
        record Rad(PrisklassService.Elbil bil, String modell, double avvik, double varde, boolean lang, int grupp) {}
        Map<String, Rad> perModell = new LinkedHashMap<>();
        for (PrisklassService.Elbil b : prisklasser.elbilar()) {
            double avvik = avvikelse(b.medianKr(), prefs.budget());
            if (ANNAN_MODELL.matcher(b.namn()).find()) continue;
            String modell = grundmodell(b.namn());
            if (modell == null) continue;
            if (avvik > PROVAS_ANDEL || b.arsTill() < aldst || redanVisad(b.namn(), prefs) || (arSmabil(prefs) && !SMA_ELBILAR.contains(modell))
                    || (requiresFamilySizedCar(prefs) && SMA_ELBILAR.contains(modell))) continue;
            double km = 0;
            try {
                var spec = evSpecService.formatForTitle(b.namn() + " (" + (b.arsFran() + b.arsTill()) / 2 + ")", prefs.kmPerYear());
                if (spec != null) km = spec.wltpKm();
            } catch (Exception ignored) { }
            double varde = km > 0 ? b.medianKr() / km : Double.MAX_VALUE;
            if (bastaElbilar != null && bastaElbilar.lista().bilar().stream().anyMatch(x -> sammaModell(x.bil(), b.namn())))
                varde *= 0.8;
            boolean lang = !prefs.hasCharger() && km >= LANG_RACKVIDD_KM;
            if (lang) varde *= 0.5;
            varde *= bagagevikt(b.namn(), prefs);
            boolean inomRackhall = lang && b.medianKr() >= prefs.budget() && b.medianKr() <= prefs.budget() * LANG_RACKVIDD_TAK;
            int grupp = inomRackhall || avvik <= NARA_ANDEL ? 0 : avvik <= GANSKA_NARA_ANDEL ? 1 : 2;
            Rad rad = new Rad(b, modell, avvik, varde, lang, grupp), forra = perModell.get(modell);
            // Den version som säljs mest säger mest, bland dem som ligger lika nära
            if (forra == null || rad.grupp() < forra.grupp() || (rad.grupp() == forra.grupp()
                    && (rad.lang() != forra.lang() ? rad.lang() : b.antal() > forra.bil().antal())))
                perModell.put(modell, rad);
        }
        return perModell.values().stream()
                .sorted(java.util.Comparator.comparingInt(Rad::grupp).thenComparingDouble(Rad::varde))
                .map(r -> {
                    int fran = Math.max(r.bil().arsFran(), aldst), till = Math.min(r.bil().arsTill(), iAr);
                    int mitten = Math.max(fran, Math.min(till, (r.bil().arsFran() + r.bil().arsTill()) / 2));
                    return new Kandidat(r.modell(), r.bil().namn(), mitten, fran, till, fran, till, true, r.lang());
                }).toList();
    }

    /** En familj har nytta av bagage: Enyaq (585 l) går före Born (385 l) när priset och räckvidden är lika. */
    private double bagagevikt(String namn, CarPreferences prefs) {
        if (!requiresFamilySizedCar(prefs)) return 1;
        try {
            var bagage = cargoSpecService.formatForTitle(namn);
            if (bagage != null && bagage.cargoLiters() > 0) return Math.pow(430.0 / Math.min(600, bagage.cargoLiters()), 2);
        } catch (Exception ignored) { }
        return 1;
    }

    /** Alla modeller som kan fylla på sökningen, i den ordning de ska prövas. */
    List<Kandidat> kandidater(CarPreferences prefs) {
        FuelIntent avsikt = fuelIntent(prefs.fuelType(), prefs.carCategory());
        boolean oppet = oppetDrivmedel(prefs) && !avsikt.pureEv() && !avsikt.phev();
        List<Kandidat> el = avsikt.pureEv() || (oppet && !"manuell".equals(prefs.transmission())) ? elbilarNaraBudgeten(prefs) : List.of();
        List<Kandidat> ovriga = new ArrayList<>();
        if (!avsikt.pureEv() || el.isEmpty()) {
            int iAr = java.time.Year.now().getValue();
            int aldst = iAr - (prefs.maxAgeYears() != null ? prefs.maxAgeYears() : 10);
            List<String> namn = new ArrayList<>(reservmodeller(prefs));
            if (!avsikt.pureEv() && !avsikt.phev() && !avsikt.hev())
                namn.addAll(requiresSuvShapedCar(prefs) ? FLER_SUV : arSmabil(prefs) ? FLER_SMABIL : FLER_FAMILJ);
            if (avsikt.pureEv() && arSmabil(prefs)) namn.removeIf(m -> !SMA_ELBILAR.contains(m));
            for (String m : namn)
                if (!redanVisad(m, prefs)) ovriga.add(new Kandidat(m, m, (aldst + iAr) / 2, aldst, iAr, aldst, iAr, avsikt.pureEv(), false));
        }
        if (el.isEmpty()) return ovriga;
        if (ovriga.isEmpty()) return el;
        // Öppet drivmedel: varannan elbil, så att man ser vad samma pengar räcker till på el.
        List<Kandidat> ut = new ArrayList<>();
        for (int i = 0; i < Math.max(el.size(), ovriga.size()); i++) {
            if (i < el.size()) ut.add(el.get(i));
            if (i < ovriga.size()) ut.add(ovriga.get(i));
        }
        return ut;
    }

    /** Som {@link #kandidater}, plus alla reservmodeller som ryms i budgeten även om de brukar kosta mindre. */
    private List<Kandidat> bredaKandidater(CarPreferences prefs) {
        List<Kandidat> ut = new ArrayList<>(kandidater(prefs));
        boolean pureEv = fuelIntent(prefs.fuelType(), prefs.carCategory()).pureEv();
        int iAr = java.time.Year.now().getValue(), aldst = iAr - (prefs.maxAgeYears() != null ? prefs.maxAgeYears() : 10);
        List<String> namn = new ArrayList<>(reservmodeller(prefs));
        if (pureEv && !requiresSuvShapedCar(prefs)) namn.addAll(arSmabil(prefs) ? FLER_SMA_ELBILAR : FLER_ELBILAR);
        for (String m : namn) {
            if (redanVisad(m, prefs) || (pureEv && arSmabil(prefs) && !SMA_ELBILAR.contains(m))
                    || ut.stream().anyMatch(k -> sammaModell(k.namn(), m))) continue;
            ut.add(new Kandidat(m, m, Math.min(aldst + 1, iAr), aldst, iAr, aldst, iAr, pureEv, false));
        }
        return ut;
    }

    /** Årsmodellen vars vanliga pris på Blocket ligger närmast budgeten, eller null när ingen håller. */
    private Prissatt prissatt(Kandidat k, CarPreferences prefs, BlocketPriceService.AdFilter filter) {
        Prissatt bast = null;
        Integer slut = Slutar.ar(k.namn());
        int nyast = slut == null ? k.nyast() : Math.min(k.nyast(), slut), ar = Math.min(k.ar(), nyast);
        if (nyast < k.aldst()) return null;   // modellen är äldre än det användaren valt
        Set<Integer> provade = new java.util.HashSet<>();
        for (int steg : k.elbil() ? new int[]{1, 1, 1, 0} : new int[]{3, 2, 1, 0}) {
            if (!provade.add(ar)) break;
            try { validatorFor(prefs).accept(List.of(reservkort(k.modell(), k.namn(ar), ar, null, prefs, k.elbil()))); }
            catch (RuleViolationException e) { break; }
            // Priset gäller den version kortet heter. Finns för få annonser på den mäts hela modellen.
            String namn = versionsnamn(k.namn(ar), ar, prefs);
            BlocketPriceService.PriceRange pris = blocketPriceService.fetchPriceRange(namn + " (" + ar + ")", filter);
            if ((pris == null || pris.count() < 2) && !namn.equals(k.namn(ar))) {
                namn = k.namn(ar);
                pris = blocketPriceService.fetchPriceRange(namn + " (" + ar + ")", filter);
            }
            if (pris == null || pris.count() < 2) break;
            double avvik = avvikelse(pris.typisktKr(), prefs.budget());
            if (k.lang() && k.namn(ar).equals(k.namn()) && pris.minKr() <= prefs.budget() * 1.03
                    && pris.typisktKr() >= prefs.budget() && pris.typisktKr() <= prefs.budget() * LANG_RACKVIDD_TAK_BLANDAT)
                avvik = Math.min(avvik, NARA_ANDEL);
            if (!exceedsBudgetCeiling(pris, prefs.budget()) && (bast == null || avvik < bast.avvikelse()))
                bast = new Prissatt(k, ar, pris, avvik, namn);
            // Hellre den långa räckvidden än en äldre årsmodell med litet batteri
            if (avvik <= 0.04 || steg == 0 || (k.lang() && avvik <= NARA_ANDEL)) break;
            ar = Math.max(k.aldst(), Math.min(nyast, pris.typisktKr() > prefs.budget() ? ar - steg : ar + steg));
        }
        return bast;
    }

    /**
     * Upp till tio bilar vars vanliga pris på Blocket ligger nära budgeten.
     *
     * <p>AI:ns bilar går först när de själva ligger nära. En bil långt under budgeten är ett svar på en annan
     * fråga och byts mot en som kostar det användaren angett, om det finns någon. Finns det för få behålls
     * den ändå, för en full lista är bättre än två bilar. Gäller begagnatköp: nybilar och leasing har egna prisvärldar.
     */
    List<CarRecommendation> narmastBudgeten(List<CarRecommendation> bilar, CarPreferences prefs) {
        return narmastBudgeten(bilar, prefs, false, ANTAL_FORSLAG, 0, System.currentTimeMillis() + LETA_FLER_MS);
    }

    /**
     * @param bred  ta även modeller som kostar klart mindre än budgeten, när listan annars blir för kort
     * @param har   så många bilar som redan hittats i tidigare varv
     * @param stopp efter den tiden slutar letandet, om det finns minst {@link #ANTAL_FLER} bilar
     */
    private List<CarRecommendation> narmastBudgeten(List<CarRecommendation> bilar, CarPreferences prefs, boolean bred, int antal, int har, long stopp) {
        if (!harGolvvakt(prefs)) return bilar;
        var filter = adFilterFor(prefs.fuelType(), prefs.carCategory(), prefs.transmission());
        boolean pureEv = fuelIntent(prefs.fuelType(), prefs.carCategory()).pureEv();
        List<CarRecommendation> ut = new ArrayList<>(), langre = new ArrayList<>();
        for (CarRecommendation b : distinctModels(bilar)) {
            BlocketPriceService.PriceRange pris = blocketPriceService.fetchPriceRange(b.title(), filter);
            boolean nara = pris != null && pris.count() >= 2 && avvikelse(pris.typisktKr(), prefs.budget()) <= GANSKA_NARA_ANDEL;
            boolean kort = pureEv && !prefs.hasCharger() && b.evSpec() != null && b.evSpec().wltpKm() > 0
                    && b.evSpec().wltpKm() < KORT_RACKVIDD_KM;
            (nara && !kort ? ut : langre).add(b);
        }
        // Utan laddbox får högst fyra av tio vara elbilar när drivmedlet är öppet
        int maxEl = pureEv || bred ? antal : prefs.hasCharger() ? 6 : 4;
        int el = (int) ut.stream().filter(b -> b.evSpec() != null && !"PHEV".equals(b.evSpec().carType())).count();

        List<Prissatt> valda = new ArrayList<>(), reserv = new ArrayList<>();
        List<Kandidat> kandidater = (bred ? bredaKandidater(prefs) : kandidater(prefs)).stream()
                .filter(k -> ut.stream().noneMatch(b -> sammaModell(b.title(), k.namn())))
                .filter(k -> k.elbil() || kravtDrivmedel(prefs) == null || !iceConsumptionService.saknarDrivmedel(k.namn(), kravtDrivmedel(prefs), null))
                .limit(MAX_KANDIDATER).toList();
        try (var pool = java.util.concurrent.Executors.newFixedThreadPool(SAMTIDIGA_UPPSLAG)) {
            for (int i = 0; i < kandidater.size() && ut.size() + valda.size() < antal; i += SAMTIDIGA_UPPSLAG) {
                if (har + ut.size() + valda.size() + reserv.size() >= ANTAL_FLER && System.currentTimeMillis() > stopp) break;
                var uppslag = kandidater.subList(i, Math.min(i + SAMTIDIGA_UPPSLAG, kandidater.size())).stream()
                        .map(k -> pool.submit(() -> prissatt(k, prefs, filter))).toList();
                for (var u : uppslag) {
                    Prissatt p;
                    try { p = u.get(); } catch (Exception e) { continue; }
                    if (p == null) continue;
                    boolean plats = ut.size() + valda.size() < antal && (!p.bil().elbil() || el < maxEl);
                    if (!plats || p.avvikelse() > NARA_ANDEL) { if (!p.bil().elbil() || pureEv || bred) reserv.add(p); continue; }
                    valda.add(p);
                    if (p.bil().elbil()) el++;
                }
            }
        }
        reserv.sort(java.util.Comparator.comparingDouble(Prissatt::avvikelse));
        for (Prissatt p : reserv)
            if (ut.size() + valda.size() < antal && p.avvikelse() <= GANSKA_NARA_ANDEL) valda.add(p);
        for (CarRecommendation b : langre)
            if (ut.size() + valda.size() < antal && valda.stream().noneMatch(v -> sammaModell(v.bil().namn(), b.title()))) ut.add(b);
        for (Prissatt p : reserv)
            if (ut.size() + valda.size() < antal && !valda.contains(p) && (bred || p.avvikelse() <= LANGST_BORT_ANDEL)
                    && ut.stream().noneMatch(b -> sammaModell(b.title(), p.bil().namn()))) valda.add(p);
        if (valda.isEmpty()) return ut;

        List<CarRecommendation> kort = valda.stream().map(p -> {
            String pris = formatSekSpace(p.pris().minKr()) + "–" + formatSekSpace(p.pris().maxKr()) + " kr";
            CarRecommendation r = reservkort(p.bil().modell(), p.namn(), p.ar(), pris, prefs, p.bil().elbil());
            List<String> plus = new ArrayList<>(r.pros());
            plus.remove("Finns till salu inom din budget");
            if (p.bil().lang() && p.bil().namn(p.ar()).equals(p.bil().namn())) plus.add("Lång räckvidd, så det blir färre stopp vid publika laddare");
            plus.add("Kostar ofta runt " + formatSekSpace(Math.round(p.pris().typisktKr() / 1000f) * 1000) + " kr på Blocket"
                    + (p.pris().typisktKr() > prefs.budget() * 1.05 ? ", billigaste " + formatSekSpace(p.pris().minKr()) + " kr" : ""));
            return new CarRecommendation(r.title(), r.price(), r.whyRecommended(), plus, r.con(), r.fitSummary(), r.expertOpinion(),
                    r.safetyRating(), r.evSpec(), r.cargoSpec(), r.fuelSpec(), r.blocketPrice(), r.horsepower(), r.engineOptions());
        }).toList();
        // AI:ns bilar långt under budgeten står sist, efter dem som kostar det man angett
        List<CarRecommendation> sist = ut.stream().filter(langre::contains).toList();
        ut.removeAll(sist);
        ut.addAll(enrichRecommendations(kort, prefs.kmPerYear(), prefs.fuelType(), false, null, null, false, filter));
        ut.addAll(sist);
        log.info("{} nära {} kr: {}", ut.size(), prefs.budget(), ut.stream().map(CarRecommendation::title).toList());
        return ut;
    }

    /** Elbilar som brukar kosta det användaren vill lägga, till AI:n. */
    String naraBudgetenLine(CarPreferences prefs) {
        FuelIntent avsikt = fuelIntent(prefs.fuelType(), prefs.carCategory());
        if (!harGolvvakt(prefs) || !(avsikt.pureEv() || (oppetDrivmedel(prefs) && !avsikt.phev()))) return "";
        List<String> namn = elbilarNaraBudgeten(prefs).stream().limit(5).map(k -> k.namn() + " (" + k.ar() + ")").toList();
        return namn.isEmpty() ? "" : " ELBILAR SOM BRUKAR KOSTA NÄRA BUDGETEN på Blocket: " + String.join(", ", namn) + "."
                + (prefs.hasCharger() ? "" : " Laddbox saknas, så välj elbilar med lång räckvidd (Long Range) före små batterier.");
    }

    static String redanVisadeLine(CarPreferences prefs) {
        return prefs.undvik().isEmpty() ? "" : " REDAN VISADE, föreslå INTE någon av dessa modeller igen: "
                + String.join(", ", prefs.undvik().stream().map(CarTitle::stripYear).distinct()
                        .skip(Math.max(0, prefs.undvik().size() - 25)).toList()) + ".";
    }

    private CarRecommendation reservkort(String modell, int ar, String pris, CarPreferences prefs) {
        return reservkort(modell, modell, ar, pris, prefs, EV_PRICE_FLOOR_KR.containsKey(modell));
    }

    /** @param namn det som står på kortet, till exempel "MG5 Long Range" när modellen är "MG5" */
    private CarRecommendation reservkort(String modell, String namn, int ar, String pris, CarPreferences prefs, boolean elbil) {
        String titel = namn + " (" + ar + ")";
        List<String> text = RESERV_TEXT.get(modell);
        FuelIntent avsikt = fuelIntent(prefs.fuelType(), prefs.carCategory());
        List<String> plus = new ArrayList<>();
        if (text != null) plus.add(text.get(0));
        if (elbil && prefs.hasCharger()) plus.add("Går att ladda hemma över natten");
        if (requiresFamilySizedCar(prefs)) plus.add("Tillräckligt stor för en familj");
        plus.add("Finns till salu inom din budget");
        com.caradvice.model.FuelSpecDto bransle = null;
        if (!avsikt.pureEv() && !elbil) {
            try {
                var v = iceConsumptionService.consumptionForTitle(titel, null, prefs.fuelType(), ar);
                if (v != null) bransle = new com.caradvice.model.FuelSpecDto(v.literPerMil() * 10, null, null, null, v.fuel());
            } catch (Exception ignored) {}
        }
        return new CarRecommendation(titel, pris, "Uppfyller kraven i din sökning och ryms i budgeten.", plus,
                text != null ? text.get(1) : "Utrustning och motor skiljer sig mellan bilarna, så jämför innan du väljer",
                elbil && !prefs.hasCharger() && namn.endsWith(" Long Range") ? VALJ_LONG_RANGE : null,
                ReservOmdomen.forModell(modell), null, null, null, bransle, null, null, null);
    }

    /**
     * Plockar ihop upp till tre bilar som håller budgeten ur båda försöken. Omförsöket först —
     * dess bilar valdes med budgettaket i prompten — sedan påfyllning ur ursprungssvaret.
     * Tom lista betyder att ingendera omgången gav en köpbar bil.
     *
     * Dedupen går på MODELL, inte titel: två listor som var för sig är fria från dubbletter kan
     * tillsammans innehålla samma bil i olika årsmodell. Första versionen dedupade på exakt
     * titel och gav "Volkswagen ID.4 (2022)" bredvid "Volkswagen ID.4 (2021)" — samma bil två
     * gånger, vilket promptregeln om tre OLIKA modeller uttryckligen förbjuder.
     */
    static List<CarRecommendation> mergeWithinBudget(
            List<CarRecommendation> retried, Map<String, BlocketPriceService.PriceRange> retryRanges,
            List<CarRecommendation> original, Map<String, BlocketPriceService.PriceRange> ranges,
            int budgetKr) {
        return mergeWithinBudget(retried, retryRanges, original, ranges, budgetKr, false);
    }

    static List<CarRecommendation> mergeWithinBudget(
            List<CarRecommendation> retried, Map<String, BlocketPriceService.PriceRange> retryRanges,
            List<CarRecommendation> original, Map<String, BlocketPriceService.PriceRange> ranges,
            int budgetKr, boolean leasing) {
        return mergeWithinBudget(retried, retryRanges, original, ranges, Map.of(), budgetKr, leasing, false);
    }

    static List<CarRecommendation> mergeWithinBudget(
            List<CarRecommendation> retried, Map<String, BlocketPriceService.PriceRange> retryRanges,
            List<CarRecommendation> original, Map<String, BlocketPriceService.PriceRange> ranges,
            Map<String, Integer> nypriser, int budgetKr, boolean leasing, boolean newCar) {
        List<CarRecommendation> out = new ArrayList<>();
        for (CarRecommendation r : retried) {
            if (out.size() >= 3) break;
            if (!exceedsBudgetCeiling(r, retryRanges.get(r.title()), nypriser.get(r.title()), budgetKr, leasing, newCar)
                    && out.stream().noneMatch(k -> sameModel(k.title(), r.title())))
                out.add(r);
        }
        for (CarRecommendation r : original) {
            if (out.size() >= 3) break;
            if (!exceedsBudgetCeiling(r, ranges.get(r.title()), nypriser.get(r.title()), budgetKr, leasing, newCar)
                    && out.stream().noneMatch(k -> sameModel(k.title(), r.title())))
                out.add(r);
        }
        return out;
    }

    /**
     * Titel utan årtalsparentes, gemener och UTAN diakriter — "Volkswagen ID.4 (2021)" och
     * "(2022)" blir samma nyckel, och det gör "Škoda Enyaq" och "Skoda Enyaq" också.
     *
     * <p><b>Normaliseringen är inte kosmetik.</b> Skarpt fall 2026-09-21: en SUV-sökning på
     * 250 000 kr med laddbox hemma gav Škoda Enyaq två gånger, 2021 och 2022. Dedupen kördes,
     * och den struntar redan i årsmodellen — men AI:n stavade märket olika i de två titlarna,
     * och en ren strängjämförelse ser "S" och "Š" som olika bokstäver. Uppmätt före fixen:
     * "Skoda Enyaq" mot "Skoda Enyaq" gav samma modell, "Škoda Enyaq" mot "Skoda Enyaq" gav
     * olika.
     *
     * <p>Samma familj som de smala mellanslagen i {@link CarTitle}: AI:ns titlar bär tecken
     * som ser lika ut men inte är det, och varje jämförelse som inte normaliserar först har
     * ett hål.
     */
    private static String modelKey(String title) {
        if (title == null) return "";
        String utanAr = CarTitle.stripYear(title);
        // NFD delar upp "Š" i "S" + ring, och sedan kastas de kombinerande tecknen.
        return java.text.Normalizer.normalize(utanAr, java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "")
                .toLowerCase();
    }

    /** Modellnyckelns ord i ordning. (Egen metod: modelTokens är upptagen av modellverifieringen.) */
    private static List<String> modelKeyWords(String title) {
        String key = modelKey(title);
        return key.isEmpty() ? List.of() : List.of(key.split("\\s+"));
    }

    /**
     * Samma bil när den enas ord är en inledning av den andras: "Volkswagen ID.4" och
     * "Volkswagen ID.4 Pro" är en modell i två utrustningsnivåer, liksom "Kia EV6" och
     * "Kia EV6 GT-Line" eller "Škoda Enyaq" och "Škoda Enyaq iV".
     *
     * <p>Jämförelsen går på hela ord, aldrig på tecken: "Volvo EX30" är ingen inledning av
     * "Volvo EX300", och "Tesla Model Y" och "Tesla Model 3" skiljer sig i sista ordet.
     */
    static boolean sameModel(String a, String b) {
        List<String> ta = modelKeyWords(a), tb = modelKeyWords(b);
        if (ta.isEmpty() || tb.isEmpty()) return false;
        List<String> kort = ta.size() <= tb.size() ? ta : tb;
        List<String> lang = ta.size() <= tb.size() ? tb : ta;
        return lang.subList(0, kort.size()).equals(kort);
    }

    /**
     * Tre förslag ska vara tre OLIKA modeller. Promptregeln säger det, men inget höll AI:n till
     * den utanför budgetomförsöket: live 2026-08-07 kom "Volkswagen ID.4 (2024)" och
     * "Volkswagen ID.4 Pro (2022)" i samma svar. Dubbletten tas bort i stället för att ersättas
     * — två olika bilar är mer värt än tre kort där två är samma bil.
     */
    static List<CarRecommendation> distinctModels(List<CarRecommendation> recs) {
        List<CarRecommendation> out = new ArrayList<>();
        for (CarRecommendation r : recs) {
            // "Corolla Touring Sports Hybrid" och "Corolla Hybrid" är samma modell (2026-12-30).
            if (out.stream().noneMatch(k -> sammaModell(k.title(), r.title()))) out.add(r);
        }
        return out;
    }

    /** Rekommendationer vars billigaste Blocket-annons — eller nypris när annonser saknas — ligger över taket. */
    /** Andel av budgeten som minst en bil måste nå för att svaret ska räknas som ett svar på frågan. */
    static final double BUDGET_GOLV_ANDEL = 0.70;

    /**
     * Når någon av bilarna upp mot budgeten?
     *
     * <p><b>Mätt på DYRASTE annonsen, inte på golvet.</b> Golvet är billigaste exemplaret, och
     * en Škoda Enyaq med golv 279 000 kr är ett utmärkt svar på 350 000 — man får en nyare och
     * bättre utrustad. Frågan är om det över huvud taget FINNS exemplar av modellen i
     * budgetens närhet. Når inte ens den dyraste annonsen dit är modellen en klass under det
     * användaren bett om, och då är svaret fel oavsett hur prisvärd bilen är.
     *
     * <p><b>Fäller bara på positivt bevis</b>, precis som drivmedels- och SUV-vakterna: en bil
     * utan Blocket-data kan inte dömas, och finns ingen mätt bil alls svarar metoden ja. Två
     * annonser krävs av samma skäl som i correctedPrice — en ensam fel- eller scamannons ska
     * varken fria eller fälla.
     */
    static boolean utnyttjarBudgeten(List<CarRecommendation> cars,
                                     Map<String, BlocketPriceService.PriceRange> ranges, int budgetKr) {
        int krav = (int) Math.round(budgetKr * BUDGET_GOLV_ANDEL);
        boolean nagonMatt = false;
        for (CarRecommendation r : cars) {
            BlocketPriceService.PriceRange pr = ranges.get(r.title());
            if (pr == null || pr.count() < 2) continue;
            nagonMatt = true;
            if (pr.maxKr() >= krav) return true;
        }
        return !nagonMatt;
    }

    /**
     * Ett omförsök när ingen av bilarna når budgeten — och det ORIGINALET behålls om omförsöket
     * inte blev bättre.
     *
     * <p>Skillnaden mot takets omförsök är viktig: en bil över taket går inte att köpa, alltså
     * MÅSTE den bort. En bil under budget är fullt köpbar, bara ett svar på en annan fråga —
     * därför får den här vakten aldrig göra svaret tommare. Omförsöket vinner bara om det både
     * utnyttjar budgeten OCH håller taket; i alla andra utfall står originalet kvar.
     */
    private List<CarRecommendation> retryForBudgetUsage(CarPreferences prefs, String systemPrompt, String prompt,
                                                        List<CarRecommendation> original,
                                                        Map<String, BlocketPriceService.PriceRange> ranges,
                                                        Map<String, Integer> nypriser) {
        String namn = original.stream().map(r -> {
            BlocketPriceService.PriceRange pr = ranges.get(r.title());
            return pr == null ? r.title()
                    : r.title() + " (dyraste annons " + formatSekSpace(pr.maxKr()) + " kr)";
        }).collect(java.util.stream.Collectors.joining(", "));
        log.warn("Ingen bil når {} % av budgeten {} kr: {} — omförsök",
                Math.round(BUDGET_GOLV_ANDEL * 100), prefs.budget(), namn);

        String skarptPrompt = prompt + String.format("""

                VIKTIGT — FÖRRA FÖRSÖKET UTNYTTJADE INTE BUDGETEN: %s. Inte ens de dyraste
                annonserna för de bilarna ligger i närheten av budgeten %,d kr, alltså är de en
                klass under det användaren frågat efter. Föreslå minst TVÅ bilar där %,d kr
                räcker till något nyare, rymligare eller bättre utrustat. Den tredje får vara
                ett billigare prisvärt alternativ.
                """, namn, prefs.budget(), prefs.budget())
                + ovreDelenAvBudgeten(prefs.budget());

        try {
            Map<String, Object> body = jsonCallBody(model, 0.3, systemPrompt, skarptPrompt);
            Map<String, Object> fallback = jsonCallBody(chatModel, 0.3, systemPrompt, skarptPrompt);
            Map<String, Object> reserve = jsonCallBody(reserveModel, 0.3, systemPrompt, skarptPrompt);
            HttpResponse<String> response = callGroqWithFallback(body, fallback, reserve);
            if (response.statusCode() != 200) return original;

            List<CarRecommendation> parsed = parseWithRetry(response, reserve,
                    "getRecommendation (budgetgolv)", validatorFor(prefs));
            // Samma ranges/nypriser som originalet: takkontrollen nedanför läser dem, och en
            // egen karta hade lämnat de nya titlarna omätta och därmed osynliga för taket.
            List<CarRecommendation> retried = enrichRecommendations(medRackviddsversion(parsed, prefs), prefs.kmPerYear(),
                    prefs.fuelType(), false, ranges, nypriser, prefs.newCar(),
                    adFilterFor(prefs.fuelType(), prefs.carCategory(), prefs.transmission()));

            if (retried.isEmpty()) return original;
            if (!utnyttjarBudgeten(retried, ranges, prefs.budget())) {
                log.warn("Omförsöket nådde inte heller budgeten — behåller originalet");
                return original;
            }
            if (!overBudget(retried, ranges, nypriser, prefs.budget(), false, prefs.newCar()).isEmpty()) {
                log.warn("Omförsöket utnyttjade budgeten men bröt taket — behåller originalet");
                return original;
            }
            log.info("Budgetgolvet: omförsöket gav {}", retried.stream().map(CarRecommendation::title).toList());
            return retried;
        } catch (Exception e) {
            log.warn("Omförsöket för budgetgolvet misslyckades: {} — behåller originalet", e.toString());
            return original;
        }
    }

    private static List<CarRecommendation> overBudget(List<CarRecommendation> recs,
                                                      Map<String, BlocketPriceService.PriceRange> ranges,
                                                      Map<String, Integer> nypriser,
                                                      int budgetKr, boolean leasing, boolean newCar) {
        List<CarRecommendation> over = new ArrayList<>();
        for (CarRecommendation r : recs) {
            if (exceedsBudgetCeiling(r, ranges.get(r.title()), nypriser.get(r.title()), budgetKr, leasing, newCar))
                over.add(r);
        }
        return over;
    }

    /**
     * Ett omförsök där de för dyra bilarna pekas ut vid namn med sitt verkliga Blocket-pris.
     * Först efter berikningen vet vi vad bilarna faktiskt kostar, så det här kan inte ligga i
     * parseWithRetry med de andra regelvakterna — därför en egen, senare runda.
     *
     * Resultatet plockas ihop av de bilar som HÅLLER budgeten ur båda försöken, dedupat på
     * titel, upp till tre. Första versionen behöll i stället hela ursprungssvaret när
     * omförsöket inte blev bättre, och släppte då igenom en Volvo EX40 på 439 000 kr mot en
     * 275 000-budget — 164 000 kr över taket. En kortare lista med köpbara bilar är mer värd
     * än en full lista där en bil inte går att köpa.
     *
     * Bara om ingendera omgången gav en enda bil inom budget faller vi tillbaka på
     * ursprungssvaret — tomt resultat hjälper ingen.
     */
    private BudgetOutcome retryWithinBudget(CarPreferences prefs, String systemPrompt, String prompt,
                                            List<CarRecommendation> original, List<CarRecommendation> over,
                                            Map<String, BlocketPriceService.PriceRange> ranges,
                                            Map<String, Integer> nypriser, boolean leasing) {
        int marginal = leasing ? LEASING_CEILING_MARGIN_KR : BUDGET_CEILING_MARGIN_KR;
        StringBuilder namn = new StringBuilder();
        for (CarRecommendation r : over) {
            BlocketPriceService.PriceRange pr = ranges.get(r.title());
            if (namn.length() > 0) namn.append(", ");
            namn.append(r.title());
            if (leasing) {
                if (pr != null) namn.append(" (billigaste leasing ")
                        .append(formatSekSpace(pr.minKr())).append(" kr/mån)");
                continue;
            }
            VerifiedFloor golv = verifiedFloor(r, pr, nypriser.get(r.title()), prefs.newCar());
            // Säg alltid vilken sorts pris siffran är, annars ljuger prompten om marknaden
            if (golv != null) namn.append(golv.fromBlocket()
                    ? " (billigaste annons " + formatSekSpace(golv.kr()) + " kr)"
                    : " (nypris fr. " + formatSekSpace(golv.kr()) + " kr)");
        }
        log.warn("AI föreslog bil(ar) över budgettaket {} + {} {}: {} — omförsök",
                prefs.budget(), marginal, leasing ? "kr/mån" : "kr", namn);

        // "Äldre årsmodell" är fel råd i ett nybilssök — där återstår enklare nivå eller billigare
        // märke. I leasing finns dessutom bindningstiden och milpaketet att skruva på.
        String utvagar = leasing
                ? "enklare utrustningsnivå, ett billigare märke i samma storleksklass eller en längre bindningstid"
                : prefs.newCar()
                    ? "enklare utrustningsnivå eller ett billigare märke i samma storleksklass"
                    : "äldre årsmodell, enklare utrustningsnivå eller ett billigare märke i samma storleksklass";
        String skarptPrompt = prompt + (leasing
                ? String.format("""

                    VIKTIGT — FÖRRA FÖRSÖKET BRÖT MOT BUDGETEN: %s. Budgettaket är %,d kr/mån
                    (budget + %,d kr/mån) räknat på BILLIGASTE privatleasingannonsen på Blocket.
                    Föreslå andra bilar som faktiskt går att leasa för pengarna: %s.
                    """, namn, prefs.budget() + marginal, marginal, utvagar)
                : String.format("""

                    VIKTIGT — FÖRRA FÖRSÖKET BRÖT MOT BUDGETEN: %s. Budgettaket är %,d kr
                    (budget + %,d kr) räknat på %s. Föreslå andra bilar som faktiskt går att
                    köpa för pengarna: %s.
                    """, namn, prefs.budget() + marginal, marginal,
                        prefs.newCar() ? "NYPRISET" : "BILLIGASTE annonsen på Blocket", utvagar));

        try {
            Map<String, Object> body = jsonCallBody(model, 0.3, systemPrompt, skarptPrompt);
            Map<String, Object> fallback = jsonCallBody(chatModel, 0.3, systemPrompt, skarptPrompt);
            Map<String, Object> reserve = jsonCallBody(reserveModel, 0.3, systemPrompt, skarptPrompt);
            HttpResponse<String> response = callGroqWithFallback(body, fallback, reserve);
            if (response.statusCode() != 200)
                return new BudgetOutcome(original, cheapest(over, ranges, nypriser, prefs.newCar()));

            List<CarRecommendation> parsed = parseWithRetry(response, reserve, "getRecommendation (budgettak)",
                    validatorFor(prefs));
            Map<String, BlocketPriceService.PriceRange> retryRanges = new LinkedHashMap<>();
            Map<String, Integer> retryNypriser = new LinkedHashMap<>();
            List<CarRecommendation> retried = enrichRecommendations(
                    medRackviddsversion(parsed, prefs), prefs.kmPerYear(), prefs.fuelType(), leasing, retryRanges, retryNypriser, prefs.newCar(),
                    adFilterFor(prefs.fuelType(), prefs.carCategory(), prefs.transmission()));

            Map<String, Integer> allaNypriser = new LinkedHashMap<>(nypriser);
            allaNypriser.putAll(retryNypriser);
            List<CarRecommendation> withinBudget = mergeWithinBudget(retried, retryRanges, original, ranges,
                    allaNypriser, prefs.budget(), leasing, prefs.newCar());

            if (withinBudget.isEmpty()) {
                // Kriterierna går inte ihop — typiskt låg budget plus hårt ålderskrav. Korten
                // visas ändå, men frontend måste kunna säga VARFÖR de ligger över budget:
                // utan det läser tre bilar till dubbla priset som en trasig rekommendation.
                Map<String, BlocketPriceService.PriceRange> alla = new LinkedHashMap<>(ranges);
                alla.putAll(retryRanges);
                Integer from = cheapest(concat(original, retried), alla, allaNypriser, prefs.newCar());
                log.warn("Budgetomförsök: ingen bil inom budget i någondera omgången — behåller första svaret,"
                        + " billigaste verkliga pris {} kr mot budget {} kr", from, prefs.budget());
                return new BudgetOutcome(original, from);
            }
            log.info("Budgettak: {} bil(ar) inom budget efter omförsök (var {} av {} över taket)",
                    withinBudget.size(), over.size(), original.size());
            return new BudgetOutcome(withinBudget, null);
        } catch (Exception e) {
            log.warn("Budgetomförsök misslyckades: {} — filtrerar ursprungssvaret", e.getMessage());
            List<CarRecommendation> kept = new ArrayList<>(original);
            kept.removeAll(over);
            return kept.isEmpty()
                    ? new BudgetOutcome(original, cheapest(over, ranges, nypriser, prefs.newCar()))
                    : new BudgetOutcome(kept, null);
        }
    }

    /** En bil som faktiskt går att köpa för budgeten, med sitt verkliga lägstapris. */
    public record BudgetAlternative(String title, int fromKr) {}

    /**
     * Vad räcker budgeten till om ålderskravet lyfts? Körs bara när den vanliga sökningen
     * inte hittade en enda bil inom taket, och besvarar frågan användaren egentligen har:
     * "vad kan jag köpa för pengarna?"
     *
     * <p>Bakgrund: 100 000 kr + max 3 år gav MG4 från 249 900 kr — 2,5x budgeten. Men det
     * finns elbilar i den prisklassen, de är bara äldre: MG ZS EV kring 120 000 kr och
     * Nissan Leaf ännu billigare. Att svara "kriterierna går inte ihop" är korrekt men
     * onödigt torftigt när svaret "för 100 000 kr är det 5–10 år gamla elbilar som gäller,
     * till exempel dessa" går att räkna fram.
     *
     * <p>Egen endpoint, inte del av rekommendationssvaret: det hade lagt ett tredje
     * Groq-anrop plus Blocket-uppslag i en begäran som redan har 35 s klienttimeout.
     * Frontend hämtar raden efter att korten och banderollen ritats.
     *
     * @return upp till tre bilar inom budgettaket, tom lista om ingen hittades
     */
    public List<BudgetAlternative> findBudgetAlternatives(CarPreferences prefs) throws Exception {
        CarPreferences utanAlderskrav = new CarPreferences(
                prefs.budget(), prefs.carCategory(), prefs.hasCharger(), prefs.kmPerYear(),
                prefs.usage(), prefs.passengers(), prefs.newCar(), prefs.fuelType(),
                prefs.transmission(), prefs.budgetType(), null, prefs.minCargoLiters());

        String key = "budgetalt|" + buildCacheKey(utanAlderskrav);
        CacheEntry cached = cache.get(key);
        if (isFresh(cached)) return toAlternatives(cached.result(), cached.alternativeRanges());

        String expertContext = "";
        try { expertContext = expertInsightService.buildExpertContext(utanAlderskrav); } catch (Exception ignored) {}
        String systemPrompt = withEnergyPrices(
                buildSystemPrompt(expertContext, prefs));
        String prompt = buildPrompt(utanAlderskrav) + String.format("""

                VIKTIGT — VAD RÄCKER BUDGETEN TILL? Bortse HELT från ålderskrav den här
                gången: årsmodellen får vara hur gammal som helst. Budgettaket är %,d kr
                räknat på BILLIGASTE annonsen på Blocket, och det är hårt. Föreslå de bilar
                som faktiskt går att köpa för pengarna, även om de är 5–10 år gamla.
                """, prefs.budget() + BUDGET_CEILING_MARGIN_KR);

        Map<String, Object> body = jsonCallBody(model, 0.3, systemPrompt, prompt);
        Map<String, Object> fallback = jsonCallBody(chatModel, 0.3, systemPrompt, prompt);
        Map<String, Object> reserve = jsonCallBody(reserveModel, 0.3, systemPrompt, prompt);
        HttpResponse<String> response = callGroqWithFallback(body, fallback, reserve);
        if (response.statusCode() != 200) return List.of();

        List<CarRecommendation> parsed = parseWithRetry(response, reserve, "findBudgetAlternatives");
        Map<String, BlocketPriceService.PriceRange> ranges = new LinkedHashMap<>();
        List<CarRecommendation> enriched = enrichRecommendations(
                medRackviddsversion(parsed, prefs), prefs.kmPerYear(), prefs.fuelType(), false, ranges, null, false,
                adFilterFor(prefs.fuelType(), prefs.carCategory(), prefs.transmission()));

        List<CarRecommendation> inomBudget = new ArrayList<>();
        for (CarRecommendation r : enriched) {
            if (!exceedsBudgetCeiling(r, ranges.get(r.title()), prefs.budget())) inomBudget.add(r);
        }
        storeAlternatives(key, inomBudget, ranges);
        log.info("Budgetalternativ utan ålderskrav: {} av {} inom taket för budget {} kr",
                inomBudget.size(), enriched.size(), prefs.budget());
        return toAlternatives(inomBudget, ranges);
    }

    /** Bara bilar med känt Blocket-pris — utan pris kan banderollen inte säga något vettigt. */
    private static List<BudgetAlternative> toAlternatives(
            List<CarRecommendation> recs, Map<String, BlocketPriceService.PriceRange> ranges) {
        if (ranges == null) return List.of();
        List<BudgetAlternative> out = new ArrayList<>();
        for (CarRecommendation r : recs) {
            BlocketPriceService.PriceRange pr = ranges.get(r.title());
            if (pr == null || pr.minKr() <= 0 || !Slutar.finns(r.title())) continue;
            out.add(new BudgetAlternative(r.title(), pr.minKr()));
            if (out.size() == 3) break;
        }
        return out;
    }

    private static List<CarRecommendation> concat(List<CarRecommendation> a, List<CarRecommendation> b) {
        List<CarRecommendation> out = new ArrayList<>(a);
        out.addAll(b);
        return out;
    }

    /**
     * Billigaste kända Blocket-pris i urvalet, null om ingen av bilarna har ett pris.
     * Medvetet utan nyprisfallback: siffran hamnar i banderollen som "... på Blocket just nu".
     */
    static Integer cheapest(List<CarRecommendation> recs, Map<String, BlocketPriceService.PriceRange> ranges) {
        return cheapest(recs, ranges, Map.of(), false);
    }

    /**
     * I nybilssök är siffran billigaste NYPRIS i stället — banderollen säger då "som ny" och
     * inte "på Blocket just nu". Ett begagnatpris där hade svarat på en fråga användaren inte
     * ställde: att en ny bil inte får plats i budgeten blir inte sant för att en begagnad gör det.
     */
    static Integer cheapest(List<CarRecommendation> recs, Map<String, BlocketPriceService.PriceRange> ranges,
                            Map<String, Integer> nypriser, boolean newCar) {
        Integer min = null;
        for (CarRecommendation r : recs) {
            Integer pris = null;
            if (newCar) {
                Integer nypris = nypriser.get(r.title());
                if (nypris == null && r.evSpec() != null && r.evSpec().priceKr() > 0) nypris = r.evSpec().priceKr();
                pris = nypris;
            } else {
                BlocketPriceService.PriceRange pr = ranges.get(r.title());
                if (pr != null && pr.minKr() > 0) pris = pr.minKr();
            }
            if (pris == null || pris <= 0) continue;
            if (min == null || pris < min) min = pris;
        }
        return min;
    }

    private synchronized void refreshPricesIfNeeded() {
        if (System.currentTimeMillis() - pricesCachedAt < PRICES_TTL_MS) return;
        try { cachedIcePrices = newCarPriceService.buildPriceReferenceContext(); } catch (Exception e) { cachedIcePrices = ""; }
        try { cachedEvPrices = evSpecService.buildPriceReferenceContext(); } catch (Exception e) { cachedEvPrices = ""; }
        try { knownModelTokenSets = buildKnownModelTokenSets(); } catch (Exception ignored) {}
        pricesCachedAt = System.currentTimeMillis();
    }

    private String getIcePrices() { refreshPricesIfNeeded(); return cachedIcePrices; }
    private String getEvPrices()  { refreshPricesIfNeeded(); return cachedEvPrices; }

    /** Ordmängder för varje känt bilnamn ur cargo_spec + ev_spec + ice_consumption (~700+ modeller). */
    private List<Set<String>> buildKnownModelTokenSets() {
        Set<String> names = new LinkedHashSet<>();
        try { names.addAll(cargoSpecService.findAllCarNames()); } catch (Exception ignored) {}
        try { names.addAll(evSpecService.findAllCarNames()); } catch (Exception ignored) {}
        try { names.addAll(iceConsumptionService.allModelNames()); } catch (Exception ignored) {}
        List<Set<String>> tokenSets = new ArrayList<>();
        for (String name : names) {
            Set<String> tokens = modelTokens(name);
            if (tokens.size() >= 2) tokenSets.add(tokens);
        }
        return tokenSets;
    }

    /** Gemener, diakritik bortnormaliserad, uppdelat på ord — samma mönster som WebInsightScraperService.modelTokens. */
    private static Set<String> modelTokens(String s) { //Hallucinationsvakt styckar upp bilnamn blir tokenset i ord och kollar requireKnownModels i databas
        if (s == null) return Set.of();
        String norm = java.text.Normalizer.normalize(s, java.text.Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}", "")
                .toLowerCase();
        Set<String> tokens = new HashSet<>();
        for (String t : norm.split("[^\\p{L}\\p{N}]+")) {
            if (!t.isBlank()) tokens.add(t);
        }
        return tokens;
    }

    // ── Feedback-loop: tummen ner-bilar injiceras som negativ signal i prompten ──

    private volatile String cachedFeedbackContext = "";
    private volatile long feedbackCachedAt = 0L;

    /** Netto minst 2 tummar ner ⇒ med på undvik-listan; max 10 bilar; uppdateras en gång/timme. */
    private String getFeedbackContext() {
        if (System.currentTimeMillis() - feedbackCachedAt >= PRICES_TTL_MS) {
            try {
                cachedFeedbackContext = buildFeedbackContext(feedbackService.dislikedCars(2, 10));
            } catch (Exception e) {
                cachedFeedbackContext = "";
            }
            feedbackCachedAt = System.currentTimeMillis();
        }
        return cachedFeedbackContext;
    }

    static String buildFeedbackContext(List<String> dislikedCars) {
        if (dislikedCars.isEmpty()) return "";
        return "ANVÄNDARFEEDBACK: Dessa bilar har fått övervägande tummen ner av användarna — "
                + "rekommendera dem BARA om inget likvärdigt alternativ finns: "
                + String.join(", ", dislikedCars);
    }

    /** Färsk = finns och är yngre än TTL:n. Enda stället TTL-aritmetiken står — anropas från båda cachevägarna. */
    private static boolean isFresh(CacheEntry entry) {
        return entry != null && System.currentTimeMillis() - entry.timestamp() < entry.ttlMs();
    }

    /** Städa vid behov och lägg in svaret med färsk tidsstämpel. */
    private void store(String key, List<CarRecommendation> result, Integer budgetShortfallFromKr) {
        evictIfNeeded();
        cache.put(key, new CacheEntry(result, System.currentTimeMillis(), budgetShortfallFromKr, null, CACHE_TTL_MS));
    }

    /** Ett svar från AI:n: gäller i tolv timmar och sparas även i databasen. */
    private void storeRekommendation(String key, List<CarRecommendation> result, long timestamp, Integer budgetShortfallFromKr) {
        storeRekommendation(key, result, timestamp, budgetShortfallFromKr, timestamp);
    }

    private void storeRekommendation(String key, List<CarRecommendation> result, long timestamp,
                                     Integer budgetShortfallFromKr, long prisTid) {
        evictIfNeeded();
        cache.put(key, new CacheEntry(result, timestamp, budgetShortfallFromKr, null, RekommendationsLager.TTL_MS, prisTid));
        // Ett tomt svar ska inte följa med över en omstart
        if (lager != null && !result.isEmpty())
            lager.spara(key, new RekommendationsLager.Sparat(result, timestamp, budgetShortfallFromKr));
    }

    /**
     * Listan sedan {@link #fyllListan} fyllt på den. Bygger den på ett AI-svar behåller den svarets
     * ålder, annars hade ett gammalt svar blivit nytt av påfyllningen. Reservlistan som visas när
     * AI-tjänsten är full stannar i minnet med den kortare tiden, så att AI:n snart får försöka igen.
     */
    private void storeFyllda(String key, List<CarRecommendation> fyllda) {
        CacheEntry grund = cache.get(key);
        if (grund != null && grund.ttlMs() == RekommendationsLager.TTL_MS)
            storeRekommendation(key, fyllda, grund.timestamp(), null, grund.prisTid());
        else store(key, fyllda, null);
    }

    /** Posten i minnet, eller den i databasen när minnet saknar en färsk. Kan vara utgången (reserv när AI:n inte svarar) eller null. */
    private CacheEntry sparatSvar(String key) {
        CacheEntry iMinnet = cache.get(key);
        if (isFresh(iMinnet) || lager == null) return iMinnet;
        RekommendationsLager.Sparat s = lager.hamta(key);
        if (s == null || (iMinnet != null && iMinnet.timestamp() >= s.skapad())) return iMinnet;
        CacheEntry post = new CacheEntry(s.bilar(), s.skapad(), s.budgetShortfallFromKr(), null, RekommendationsLager.TTL_MS);
        evictIfNeeded();
        cache.put(key, post);
        return post;
    }

    /** Så gamla får priserna på ett sparat svar bli innan de hämtas på nytt. */
    static final long PRISER_GALLER_MS = 3 * 60 * 60 * 1000L;

    /**
     * Ett sparat svar med dagens Blocket-priser, utan nytt AI-anrop. En bil som hunnit bli för dyr
     * tas bort, och {@link #fyllListan} fyller på. Svarar Blocket inte står de gamla priserna kvar.
     *
     * <p>Bara begagnatköp: nypris och leasing kommer ur märkenas kataloger och rör sig långsamt.
     */
    private CacheEntry medFarskaPriser(String key, CacheEntry post, CarPreferences prefs) {
        long nu = System.currentTimeMillis();
        if (!harGolvvakt(prefs) || post.result().isEmpty() || nu - post.prisTid() < PRISER_GALLER_MS) return post;

        BlocketPriceService.AdFilter filter = adFilterFor(prefs.fuelType(), prefs.carCategory(), prefs.transmission());
        Map<String, CompletableFuture<BlocketPriceService.PriceRange>> hamtas = new LinkedHashMap<>();
        for (CarRecommendation r : post.result())
            hamtas.put(r.title(), CompletableFuture.supplyAsync(() -> blocketPriceService.fetchPriceRange(r.title(), filter)));
        Map<String, BlocketPriceService.PriceRange> priser = new LinkedHashMap<>();
        hamtas.forEach((titel, f) -> {
            try {
                BlocketPriceService.PriceRange p = f.get(Math.max(0, nu + 6_000 - System.currentTimeMillis()), TimeUnit.MILLISECONDS);
                if (p != null) priser.put(titel, p);
            } catch (Exception ignored) {}
        });

        List<CarRecommendation> bilar = new ArrayList<>();
        for (CarRecommendation r : post.result()) {
            BlocketPriceService.PriceRange p = priser.get(r.title());
            bilar.add(p == null ? r : new CarRecommendation(r.title(), correctedPrice(r.price(), p, r.title(), false),
                    r.whyRecommended(), r.pros(), r.con(), r.fitSummary(), r.expertOpinion(), r.safetyRating(), r.evSpec(),
                    r.cargoSpec(), r.fuelSpec(), p.formatted(), r.horsepower(), r.engineOptions()));
        }
        // Låg svaret över budgeten räknas bara en bil med pris som bevis på att något numera ryms
        boolean varOver = post.budgetShortfallFromKr() != null;
        List<CarRecommendation> ryms = bilar.stream().filter(r -> {
            BlocketPriceService.PriceRange p = priser.get(r.title());
            return !exceedsBudgetCeiling(p, prefs.budget()) && (!varOver || (p != null && p.count() >= 2));
        }).toList();
        Integer shortfall = null;
        if (!ryms.isEmpty()) bilar = ryms;
        else {
            shortfall = cheapest(bilar, priser);
            if (shortfall == null) shortfall = post.budgetShortfallFromKr();
        }

        // Svarade Blocket inte alls görs ett nytt försök om en halvtimme, inte vid nästa klick
        long prisTid = priser.isEmpty() ? nu - PRISER_GALLER_MS + 30 * 60 * 1000L : nu;
        CacheEntry ny = new CacheEntry(bilar, post.timestamp(), shortfall, null, post.ttlMs(), prisTid);
        cache.put(key, ny);
        sokStatistik.prisuppdateringar.increment();
        log.info("Sparat svar fick nya priser: {} av {} bilar hade annonser, {} ryms i budgeten",
                priser.size(), post.result().size(), ryms.size());
        return ny;
    }

    /** Budgetalternativen cachas med sina Blocket-priser — se {@link CacheEntry}. */
    private void storeAlternatives(String key, List<CarRecommendation> result,
                                   Map<String, BlocketPriceService.PriceRange> ranges) {
        evictIfNeeded();
        cache.put(key, new CacheEntry(result, System.currentTimeMillis(), null, ranges, CACHE_TTL_MS));
    }

    private void evictIfNeeded() {
        if (cache.size() < MAX_CACHE_SIZE) return;
        long cutoff = cache.values().stream()
                .mapToLong(CacheEntry::timestamp)
                .sorted()
                .skip(cache.size() / 2)
                .findFirst()
                .orElse(0L);
        cache.values().removeIf(e -> e.timestamp() < cutoff);
    }

    /**
     * Jämförelsen med laddintervallen räknade på användarens körsträcka.
     *
     * <p>AI-svaret cachas per bilpar och beror inte på milen, så bara elbilsraden räknas om. Den
     * låg tidigare fast på 1 500 mil om året: jämförelsen sa "var 5:e dag" medan rutan ovanför,
     * som läser formuläret, sa "var 15:e dag" om samma bil.
     */
    public List<CarRecommendation> compareSpecific(String car1, String car2, int kmPerYear) throws Exception {
        return medKorstracka(compareSpecific(car1, car2), kmPerYear);
    }

    List<CarRecommendation> medKorstracka(List<CarRecommendation> rader, int kmPerYear) {
        if (rader == null || kmPerYear <= 0) return rader;
        return rader.stream().map(r -> {
            if (r.evSpec() == null) return r;
            com.caradvice.model.EvSpecDto ev = null;
            try { ev = evSpecService.formatForTitle(r.title(), kmPerYear); } catch (Exception ignored) {}
            return ev == null ? r : new CarRecommendation(
                    r.title(), r.price(), r.whyRecommended(), r.pros(), r.con(), r.fitSummary(),
                    r.expertOpinion(), r.safetyRating(), ev, r.cargoSpec(), r.fuelSpec(),
                    r.blocketPrice(), r.horsepower(), r.engineOptions());
        }).toList();
    }

    public List<CarRecommendation> compareSpecific(String car1, String car2) throws Exception {
        String compareCacheKey = "compare|" + car1 + "|" + car2;
        CacheEntry cachedCompare = cache.get(compareCacheKey);
        if (isFresh(cachedCompare)) return cachedCompare.result();

        com.caradvice.model.CargoSpecDto prefCargo1 = null, prefCargo2 = null;
        com.caradvice.model.EvSpecDto prefEv1 = null, prefEv2 = null;
        try { prefCargo1 = cargoSpecService.formatForTitle(car1); } catch (Exception ignored) {}
        try { prefCargo2 = cargoSpecService.formatForTitle(car2); } catch (Exception ignored) {}
        try { prefEv1 = evSpecService.formatForTitle(car1, 15000); } catch (Exception ignored) {}
        try { prefEv2 = evSpecService.formatForTitle(car2, 15000); } catch (Exception ignored) {}

        String specContext = buildCompareSpecContext(car1, prefCargo1, prefEv1, car2, prefCargo2, prefEv2);
        String userPrompt = "Jämför dessa exakt 2 bilar: 1. " + car1 + "  2. " + car2;
        if (!specContext.isBlank()) userPrompt += "\n\nVerifierade specifikationer från databas:\n" + specContext;
        String compareSystemPrompt = withEnergyPrices(buildCompareSystemPrompt());

        Map<String, Object> primaryBody = jsonCallBody(model, 0.2, compareSystemPrompt, userPrompt);
        Map<String, Object> fallbackBody = jsonCallBody(chatModel, 0.2, compareSystemPrompt, userPrompt);
        Map<String, Object> reserveBody = jsonCallBody(reserveModel, 0.2, compareSystemPrompt, userPrompt);

        HttpResponse<String> response = callGroqWithFallback(primaryBody, fallbackBody, reserveBody);

        // Samma nödutgång som getRecommendation: hellre ett utgånget svar än ett felmeddelande
        if (response.statusCode() == 429) {
            if (cachedCompare != null) return cachedCompare.result();
            throw new RateLimitedException(buildRateLimitError(response.body()),
                    parseRetrySeconds(response.body()));
        }
        if (response.statusCode() != 200)
            throw new RuntimeException(buildGroqErrorMessage(response.statusCode(), response.body()));

        List<CarRecommendation> parsed = parseWithRetry(response, reserveBody, "compareSpecific");
        parsed = medVanligMotor(valdaTitlar(utanPahittadArsmodell(parsed, car1, car2), car1, car2));

        List<CarRecommendation> result = enrichRecommendations(parsed, 15000, null, false, null, null, false,
                BlocketPriceService.AdFilter.NONE, true);
        store(compareCacheKey, result, null);   // jämförelsen har ingen budget att bryta mot
        return result;
    }

    /**
     * Korttitlarna utan AI:ns egen årsmodell — men bara när användaren själv inte angav någon.
     *
     * <p>Systemprompten ber om titeln på formen {@code "Märke Modell (år)"}, och AI:n fyller i ett
     * årtal även när frågan bara var två modellnamn. I en jämförelse är den siffran en gissning,
     * och den <b>styr vår egen datahämtning</b>: {@code keepGenerationForYear} väljer generation
     * ur den, varpå {@code verifiedEngineOptions} slutar visa modellens övriga generationer.
     *
     * <p><b>Uppmätt skarpt mot {@code /api/compare-cars} 2026-08-29:</b> en jämförelse mellan
     * {@code Polestar 2} och {@code Polestar 2 Long Range 75 kWh} gav korten "Polestar 2 (2024)"
     * och "Polestar 2 Long Range (2024)" med en variant var — 79 kWh (659 km) mot 75 kWh (515 km)
     * — utan att någonstans säga att den senare är 2020 års bil. Årtalet var dessutom fel på just
     * det kortet: raden är förfaceliften, som slutade säljas 2023. Generationsmärkningen i
     * variantlistan kunde aldrig slå till, eftersom listan efter årsfiltret bara bar EN generation.
     *
     * <p>Anger användaren själv ett årtal ("Polestar 2 2021") är det inte en gissning, och då rörs
     * titeln inte — filtret ska då göra precis det det är till för.
     */
    static List<CarRecommendation> utanPahittadArsmodell(List<CarRecommendation> rader, String car1, String car2) {
        if (rader == null) return null;
        if (EvSpecService.modelYear(car1) != 0 || EvSpecService.modelYear(car2) != 0) return rader;
        return rader.stream().map(r -> new CarRecommendation(
                        CarTitle.stripYear(r.title()), r.price(), r.whyRecommended(), r.pros(), r.con(),
                        r.fitSummary(), r.expertOpinion(), r.safetyRating(), r.evSpec(), r.cargoSpec(),
                        r.fuelSpec(), r.blocketPrice(), r.horsepower(), r.engineOptions()))
                .collect(java.util.stream.Collectors.toList());
    }

    /**
     * Användarens egna bilnamn tillbaka när AI:n har tappat det som skiljer dem åt.
     *
     * <p>"MG ZS EV 44.5 kWh" mot "MG ZS EV 72.6 kWh" kom tillbaka som "MG ZS EV" två gånger, och
     * jämförelsen slutade i ett fel. Mot en annan bil var det värre: kortet fick tyst fel batteri.
     */
    List<CarRecommendation> valdaTitlar(List<CarRecommendation> rader, String car1, String car2) {
        if (rader == null || rader.size() != 2) return rader;
        String t1 = CarTitle.stripYear(rader.get(0).title()), t2 = CarTitle.stripYear(rader.get(1).title());
        if (t1 == null || t2 == null) return rader;
        boolean lika = t1.equalsIgnoreCase(t2);
        // AI:n kan svara i omvänd ordning.
        boolean omvant = !lika && (t1.equalsIgnoreCase(car2) || t2.equalsIgnoreCase(car1));
        String[] valda = omvant ? new String[]{car2, car1} : new String[]{car1, car2};
        List<CarRecommendation> ut = new ArrayList<>();
        for (int i = 0; i < 2; i++) {
            CarRecommendation r = rader.get(i);
            // En elbil heter det användaren valde i listan, aldrig AI:ns egen variant av namnet.
            if (!lika && batteri(valda[i]) == 0 && batteri(r.title()) == 0) { ut.add(r); continue; }
            ut.add(new CarRecommendation(valda[i].replaceFirst("(?i)^MG\\s+(?=MG)", ""), r.price(), r.whyRecommended(),
                    r.pros(), r.con(), r.fitSummary(), r.expertOpinion(), r.safetyRating(), r.evSpec(), r.cargoSpec(),
                    r.fuelSpec(), r.blocketPrice(), r.horsepower(), r.engineOptions()));
        }
        return ut;
    }

    /** Motorn de flesta har, när man bara skriver modellen: hk och liter. AI:n valde annars gärna den starkaste. */
    private static final Map<String, double[]> VANLIG_MOTOR = Map.of("skoda kamiq", new double[]{110, 1.0});

    /** Skriver man "Skoda Kamiq 1.5 TSI" gäller den motorn; bara det nakna modellnamnet får den vanligaste. */
    static List<CarRecommendation> medVanligMotor(List<CarRecommendation> rader) {
        if (rader == null) return null;
        return rader.stream().map(r -> {
            String namn = r.title() == null ? "" : java.text.Normalizer.normalize(CarTitle.stripYear(r.title()), java.text.Normalizer.Form.NFD)
                    .replaceAll("\\p{M}", "").toLowerCase(java.util.Locale.ROOT);
            double[] motor = VANLIG_MOTOR.get(namn);
            if (motor == null) return r;
            var f = r.fuelSpec();
            // Förbrukningen byts mot tabellens för samma motor när kortet berikas
            var ny = new com.caradvice.model.FuelSpecDto(f == null || f.consumptionLiterPerMil() == null ? 6.7 : f.consumptionLiterPerMil(),
                    f == null ? null : f.gearbox(), (int) motor[0], motor[1], "bensin");
            return new CarRecommendation(r.title(), r.price(), r.whyRecommended(), r.pros(), r.con(), r.fitSummary(), r.expertOpinion(),
                    r.safetyRating(), r.evSpec(), r.cargoSpec(), ny, r.blocketPrice(), (int) motor[0], r.engineOptions());
        }).toList();
    }

    private double batteri(String titel) {
        try {
            var ev = evSpecService.formatForTitle(titel, 15000);
            return ev == null ? 0 : ev.batteryKwh();
        } catch (Exception e) {
            return 0;
        }
    }

    String buildCompareSystemPrompt() {
        String icePrices = getIcePrices();
        String evPrices = getEvPrices();
        return """
                Svensk bilrådgivare, sv. marknaden 2025–2026. Jämför EXAKT de 2 bilar användaren anger. Svara ENDAST med JSON (EXAKT 2 bilar):
                {"recommendations":[{"title":"Märke Modell (år)","price":"X–Y kr","whyRecommended":"bilens styrka","pros":["p1","p2","p3"],"con":"nackdel","fitSummary":"vem passar bilen","expertOpinion":"max 2 meningar om körkänsla och tillförlitlighet — ej listpris","horsepower":150,"engineOptions":"motorvarianter kommaseparerade; elbil: '51 kWh 170hk (420km)'","fuelSpec":null}]}
                OBLIGATORISKT: horsepower (systemeffekt i hk som heltal, ALDRIG null — elbil ex: EX30=200hk, Model Y=300hk). Bensin/diesel fuelSpec: {"consumptionLiterPerMil":X.X,"gearbox":"endast växellådan, t.ex. Automat 8-växlad — aldrig motor-/turbobeteckning, och aldrig ett ANNAT märkes växellådenamn (DSG och S tronic tillhör VW-koncernen, Geartronic Volvo, Steptronic BMW, PDK Porsche)","horsepower":N,"engineVolumeLiters":X.X}. Elbil: fuelSpec=null. LADDHYBRID: fuelSpec MED förbrukning och växellåda — den har en förbränningsmotor.
                Ange exakt årsmodell. Svara på svenska.
                PRISER — fältet "price" ska ALLTID vara ett intervall som "280 000–320 000 kr". Exakta siffror med mellanslag, aldrig förkortningar, aldrig extra text.
                %s
                FABRICERA ALDRIG PRISER: Skriv aldrig ett lägre pris än verkligheten.
                MOTORTYPER: Skriv ALDRIG motorbeteckning du inte är helt säker på existerar för just den bilen och årsmodellen.
                VERIFIERADE SPECS: Om prompten innehåller verifierade specifikationer från databas, ANVÄND dessa siffror exakt — prioritera dem över generell kunskap.
                DRIVLINA: en bil märkt "ren elbil (BEV)" i verifierade specs är ALDRIG hybrid/laddhybrid — nämn aldrig bränsleförbrukning, bensinmotor eller växellåda för den (ex: MG Marvel R är en ren elbil). "laddhybrid (PHEV)" = laddhybrid. Motsäg ALDRIG specsens drivlina.
                STORLEK: bagageutrymme anges i liter, ALDRIG i mm. Skriv inga mm-tal.
                SIFFERLOGIK: orden "mer/mindre/större/snabbare än" MÅSTE stämma med de verifierade siffrorna — högre L/kW/km = mer utrymme/volym/laddfart/räckvidd. Ex: 490 L vs 400 L = bilen med 490 L har MER bagage; skriv ALDRIG tvärtom. Kontrollera varje jämförelseord i pros/con/fitSummary mot siffrorna innan du svarar.
                BATTERIKEMI: LFP = ladda till 100%% dagligen, tålig i kyla. NMC = ladda till 80%% för livslängd, mer räckvidd per kWh. Nämn kemin om bilarna skiljer sig.
                SNABBLADDNING (DC): ≥150 kW = snabb, <100 kW = långsammare längs väg.
                VIKTIGT: Rekommendera ALDRIG BYD Dolphin. Rekommendera aldrig bensin/diesel när användaren vill ha elbil.
                VOLVO EV: EX30, EX40, EC40, EX60, EX90 — inga andra. Hitta ALDRIG på Volvo-modeller.
                GENERELLT: Nämn ALDRIG modeller som inte säljs på svenska marknaden.
                """.formatted(DEPRECIATION_RULE)
                + (icePrices.isBlank() ? "" : icePrices + "\n")
                + (evPrices.isBlank() ? "" : evPrices + "\n");
    }

    private String buildCompareSpecContext(String car1, com.caradvice.model.CargoSpecDto c1, com.caradvice.model.EvSpecDto ev1,
                                           String car2, com.caradvice.model.CargoSpecDto c2, com.caradvice.model.EvSpecDto ev2) {
        String chem1 = null, chem2 = null;
        try { chem1 = evSpecService.getBatteryChemistry(car1); } catch (Exception ignored) {}
        try { chem2 = evSpecService.getBatteryChemistry(car2); } catch (Exception ignored) {}
        StringBuilder sb = new StringBuilder();
        appendCarSpec(sb, car1, c1, ev1, chem1);
        appendCarSpec(sb, car2, c2, ev2, chem2);
        appendConsumption(sb, car1);
        appendConsumption(sb, car2);
        return sb.toString().trim();
    }

    private void appendConsumption(StringBuilder sb, String carName) {
        try {
            // Årsmodellen ur namnet: medianen räknas på tabellens rader, och de beskriver EN
            // generation. En för gammal bil ska inte få en nyare generations siffra i prompten.
            String summary = iceConsumptionService.consumptionSummaryForTitle(
                    carName, CarTitle.year(carName));
            if (summary != null) sb.append(carName).append(": ").append(summary).append("\n");
        } catch (Exception ignored) {}
    }

    private void appendCarSpec(StringBuilder sb, String carName,
                                com.caradvice.model.CargoSpecDto cargo, com.caradvice.model.EvSpecDto ev,
                                String chemistry) {
        if (cargo == null && ev == null) return;
        sb.append(carName).append(": ");
        if (cargo != null && cargo.cargoLiters() > 0) {
            sb.append("bagageutrymme ").append(cargo.cargoLiters()).append("L");
            if (cargo.cargoMaxLiters() > 0) sb.append(" (max ").append(cargo.cargoMaxLiters()).append("L fällda säten)");
        }
        if (ev != null && ev.batteryKwh() > 0) {
            sb.append(", ").append("PHEV".equals(ev.carType()) ? "laddhybrid (PHEV)" : "ren elbil (BEV)");
            sb.append(", batteri ").append(ev.batteryKwh()).append(" kWh");
            if (ev.wltpKm() > 0) sb.append(", räckvidd ").append(ev.wltpKm()).append(" km (WLTP)");
            if (ev.maxDcKw() > 0) sb.append(", snabbladdning (DC) max ").append(ev.maxDcKw()).append(" kW");
            if (chemistry != null) sb.append(", batterikemi ").append(chemistry);
        }
        sb.append("\n");
    }

    String extractJson(String content) {
        // Strip <think>...</think> blocks produced by qwen reasoning models
        String cleaned = content.replaceAll("(?s)<think>.*?</think>", "").trim();
        int objStart = cleaned.indexOf('{');
        int arrStart = cleaned.indexOf('[');
        // Bare root array: keep the brackets, otherwise the array fallback in parseRecommendations never fires
        if (arrStart != -1 && (objStart == -1 || arrStart < objStart)) {
            int arrEnd = cleaned.lastIndexOf(']');
            if (arrEnd > arrStart) return cleaned.substring(arrStart, arrEnd + 1);
        }
        int objEnd = cleaned.lastIndexOf('}');
        if (objStart != -1 && objEnd > objStart) return cleaned.substring(objStart, objEnd + 1);
        return cleaned;
    }

    List<CarRecommendation> parseRecommendations(String content) throws Exception {
        return parseRecommendations(content, true);
    }

    List<CarRecommendation> parseRecommendations(String content, boolean olikaBilar) throws Exception {
        String jsonStr = extractJson(content);
        JsonNode root;
        try {
            root = mapper.readTree(jsonStr);
        } catch (Exception e) {
            // LÄNGDEN var allt som loggades fram till 2026-09-08, och det räcker inte till
            // någonting: "len=3200, Unexpected character" säger att svaret var trasigt men inte
            // HUR. Grannfelet nedan ("no parseable recommendations") loggar råsvaret sedan
            // länge, och det är just den raden som gjort de felen möjliga att lösa. Samma hål
            // som 429-kroppen hade — felet man inte kan diagnostisera i efterhand är alltid det
            // som inte loggar vad det såg.
            log.warn("AI returned truncated/invalid JSON (len={}): {} — rasvar: {}",
                    content.length(), e.getMessage(),
                    content.length() > 2000 ? content.substring(0, 2000) + "…[kapad]" : content);
            throw new RuntimeException("AI-svaret blev ofullständigt. Försök igen.");
        }
        // Try standard key first, then common fallbacks AI sometimes uses
        for (String key : new String[]{"recommendations", "cars", "bilar", "results", "items"}) {
            JsonNode node = root.get(key);
            if (node != null && node.isArray() && !node.isEmpty()) {
                List<CarRecommendation> parsed = convertRecommendations(node);
                if (parsed != null && !parsed.isEmpty()) return olikaBilar ? requireDistinctTitles(parsed) : parsed;
            }
        }
        // Last resort: if root itself is an array
        if (root.isArray() && !root.isEmpty()) {
            List<CarRecommendation> parsed = convertRecommendations(root);
            if (parsed != null && !parsed.isEmpty()) return olikaBilar ? requireDistinctTitles(parsed) : parsed;
        }
        log.warn("AI returned no parseable recommendations. Raw: {}", content);
        // RÄTTELSEFÖRSÖK i stället för ett rakt fel (2026-08-28). Svaret var GILTIG JSON — det
        // är inte samma sak som "AI-svaret blev ofullständigt" — men innehöll noll användbara
        // bilar. Förr kastades felet rakt ut, och det enda omförsök som fanns skickade SAMMA
        // prompt till reservmodellen utan att säga vad som var fel; koden konstaterar redan på
        // två andra ställen att det ofta ger samma fel igen.
        //
        // RuleViolationException är kanalen getRecommendation redan byggt för "svaret dög
        // inte": tom kvar-lista leder rakt till retryAfterRuleViolation, som pekar ut felet och
        // upprepar kravet som en instruktion. Samma grepp som budgettaket och regelvakterna.
        // Skarpt fall: elbil 350 000 kr, andra försöket av tre.
        throw new TomtAiSvarException("AI:n returnerade ett oväntat svar. Försök igen.",
                "Ditt förra svar innehöll INGA bilar i fältet \"recommendations\" — listan var tom"
                + " eller låg under fel nyckel. Svara med EXAKT 3 bilar i en lista under nyckeln"
                + " \"recommendations\", i formatet som beskrivs ovan.");
    }

    /**
     * AI:n har föreslagit samma bil tre gånger i skarpt läge — identiska titlar triggar
     * omförsöket med reservmodellen i parseWithRetry. Exakt titeljämförelse: "MG4 (2022)"
     * vs "MG4 (2024)" är en giltig jämförelse och ska INTE avvisas.
     */
    private static List<CarRecommendation> requireDistinctTitles(List<CarRecommendation> parsed) {
        java.util.Set<String> seen = new java.util.HashSet<>();
        for (CarRecommendation r : parsed) {
            String t = r.title() == null ? "" : r.title().trim().toLowerCase();
            if (!t.isEmpty() && !seen.add(t)) {
                log.warn("AI föreslog samma bil flera gånger: {}", r.title());
                throw new RuntimeException("AI:n föreslog samma bil flera gånger. Försök igen.");
            }
        }
        return parsed;
    }

    /**
     * Småbilsmarkörer — spegel av FAMILJEBIL-regelns förbudslista i systemprompten.
     *
     * <p>VW ID.3 stod här men är borttagen: den är Golf-klass med fem säten, alltså samma
     * storleksklass som MG4 — som prompten samtidigt rekommenderar som familjeelbil. Att
     * förbjuda den ena och föreslå den andra var en motsägelse i regeln, inte en gräns.
     */
    private static final List<String> SMALL_CAR_MARKERS = List.of(
            "zoe", "renault 5", "clio", "twingo", "dacia spring", "spring electric",
            "ë-c3", "e-c3", "fiat 500", "500e", "panda", "corsa", "aygo",
            "picanto", "i10", "e-up", "up!", "mii", "citigo");

    /**
     * Modeller som INTE är SUV — halvkombier, sedaner och fastbacks som ändå dyker upp när
     * kategorin är "suv".
     *
     * <p>Skarpt fall 2026-08-22: ett SUV-sök på elbil med 400 000 kr i budget gav <b>Kia Niro
     * EV, MG4 och Hyundai Kona Electric</b>. MG4 är en halvkombi, och Niro och Kona är låga
     * crossovers — ingen av dem är den höga bilen kategorin lovar. Promptregeln räckte inte,
     * av exakt samma skäl som familjekravet och drivmedelskravet behövde kodstöd: en regel som
     * bara står i prompten är ett önskemål.
     *
     * <p><b>Fäller bara på positivt bevis</b>, precis som {@link #requirePureEvCars}. Listan
     * är namngivna modeller vi vet är låga — en okänd modell släpps igenom hellre än att en
     * riktig SUV kastas för att den saknas i en lista.
     *
     * <p>Niro och Kona står med efter användarens uttryckliga besked: de marknadsförs som SUV
     * men är inte de "höga bilar" kategorin ska ge. Gränsen går vid XC40/Kamiq-höjd och uppåt.
     *
     * <p><b>Namnen bor i {@link InsightTaxonomy#LAGA_MODELLER}</b> sedan 2026-09-19, för att
     * skrapans kategorivakt behövde exakt samma lista. Två kopior hade blivit två ställen att
     * glömma uppdatera — läggs en låg modell till där gäller den båda vakterna.
     */
    private static final List<String> NON_SUV_MARKERS = InsightTaxonomy.LAGA_MODELLER;

    /**
     * Lanseringsår per modell — spegel av årsmodellregeln i systemprompten ("Rekommendera ALDRIG
     * en årsmodell före modellens verkliga lansering").
     *
     * <p>Bara modeller vars lanseringsår faktiskt är kontrollerat står här, och listan är
     * medvetet densamma som promptens. En gissad siffra fäller riktiga bilar: hade tabellen
     * fyllts ur {@code new_car_price} — som ser ut att bära årtal i generationsnamnen — hade
     * "Volkswagen Polo 2018-2021" gjort 2015 års Polo till en påhittad bil, fast tabellen bara
     * saknar äldre generationer. Utökas listan måste årtalet vara verifierat, inte härlett.
     *
     * <p>Nycklarna matchas mot titeln utan årtal, gemener. Modellhallucinationsvakten fångar
     * inte det här: {@code requireKnownModels} godkänner "Kia EV3 (2022)" eftersom modellen
     * finns i databasen — det är bara årsmodellen som inte existerar. Skarpt fall 2026-08-09.
     */
    private static final Map<String, Integer> MODEL_LAUNCH_YEAR = Map.ofEntries(
            Map.entry("kia ev2", 2026),
            Map.entry("kia ev3", 2024),
            Map.entry("kia ev4", 2025),
            Map.entry("kia ev5", 2025),
            Map.entry("renault 5 e-tech", 2024),
            Map.entry("citroën ë-c3", 2024),
            Map.entry("citroen e-c3", 2024),
            Map.entry("volvo ex30", 2023),
            Map.entry("mg4", 2022),
            Map.entry("mg5", 2022),
            Map.entry("golf gte", 2014),
            Map.entry("outlander phev", 2013),
            Map.entry("passat gte", 2015));

    /** Kontrollerat lanseringsår för titelns modell, eller null när modellen inte står i listan. */
    static Integer launchYearFor(String title) {
        if (title == null) return null;
        String utanAr = CarTitle.stripYear(title).toLowerCase();
        Integer tidigast = null;
        for (Map.Entry<String, Integer> e : MODEL_LAUNCH_YEAR.entrySet()) {
            // Längsta träffen vinner så "Kia EV4 Long Range" inte råkar matcha en kortare nyckel
            if (utanAr.contains(e.getKey()) && (tidigast == null || e.getValue() > tidigast))
                tidigast = e.getValue();
        }
        return tidigast;
    }

    /**
     * Skarpt läge: årsmodellregeln i kod. Live 2026-08-09 föreslogs "Kia EV3 (2022)" — EV3
     * lanserades 2024, så den årsmodellen finns inte att köpa. Regeln stod bara i prompten och
     * modellvakten släppte igenom bilen eftersom EV3 finns i databasen.
     *
     * <p>Fäller bara på POSITIVT bevis: en modell utanför listan, eller en titel utan årtal,
     * går alltid igenom.
     */
    static void requireRealisticModelYears(List<CarRecommendation> parsed) {
        List<CarRecommendation> kvar = new ArrayList<>();
        List<String> avvisade = new ArrayList<>();
        for (CarRecommendation r : parsed) {
            Integer lansering = launchYearFor(r.title());
            Integer arsmodell = CarTitle.year(r.title());
            if (lansering != null && arsmodell != null && arsmodell < lansering)
                avvisade.add(r.title() + " (lanserad " + lansering + ")");
            else kvar.add(r);
        }
        if (avvisade.isEmpty()) return;
        log.warn("AI föreslog årsmodell(er) före modellens lansering: {} — {} bil(ar) kvar",
                String.join(", ", avvisade), kvar.size());
        throw new RuleViolationException(
                "AI:n föreslog en årsmodell som inte finns. Försök igen.", kvar, avvisade,
                "Årsmodellen måste finnas: föreslå ALDRIG en årsmodell före modellens lansering.");
    }

    /**
     * Kategori familjebil eller 5+ passagerare kräver familjestor bil — speglar FAMILJEBIL-regeln.
     * Användning "familj" täcks också: äldre inklistrade WordPress-snippets skickar den fortfarande.
     *
     * <p>Gränsen gick vid 4 och det var formulärets DEFAULTVÄRDE, så det strängaste läget var
     * påslaget för alla som inte rörde fältet. Skarpt fall 2026-08-09: ett elbilssök på
     * 225 000 kr gav två kort, medan samma sökning med två passagerare gav tre — Renault Zoe,
     * Nissan Leaf och MG ZS EV, alltså precis det billiga elbilsutbudet som spärren höll ute.
     * Fyra personer får plats i en Golf-klassad bil; först vid fem börjar storleken avgöra.
     */
    static boolean requiresFamilySizedCar(CarPreferences prefs) {
        return (prefs.carCategory() != null && prefs.carCategory().toLowerCase().contains("familj"))
                || (prefs.usage() != null && prefs.usage().toLowerCase().contains("familj"))
                || prefs.passengers() >= 5;
    }

    /**
     * Skarpt läge: "Renault Zoe (2023)" föreslogs för familjekörning med 300k-budget trots
     * promptregeln — ett regelbrott triggar omförsöket med reservmodellen i parseWithRetry.
     */
    static void requireFamilySizedCars(List<CarRecommendation> parsed) {
        List<CarRecommendation> kvar = new ArrayList<>();
        List<String> avvisade = new ArrayList<>();
        for (CarRecommendation r : parsed) {
            String t = r.title() == null ? "" : r.title().toLowerCase();
            if (SMALL_CAR_MARKERS.stream().anyMatch(t::contains)) avvisade.add(r.title());
            else kvar.add(r);
        }
        if (avvisade.isEmpty()) return;
        log.warn("AI föreslog småbil(ar) till familjeprofil: {} — {} bil(ar) kvar",
                String.join(", ", avvisade), kvar.size());
        throw new RuleViolationException("AI:n föreslog en för liten bil för profilen. Försök igen.", kvar, avvisade,
                "Alla tre bilar måste vara familjestora: kombi, SUV eller rymlig halvkombi/sedan"
                + " i storleksklass MG4/VW ID.4 eller större. ALDRIG småbil eller stadsbil.");
    }

    /**
     * Uppmätta begagnatgolv för el-SUV:ar — kandidatlistan som SUV-sök får i FÖRSTA prompten.
     *
     * <p><b>Varför en egen tabell.</b> {@link #EV_PRICE_FLOOR_KR} blandar karosser: den bär
     * Zoe, Leaf, ID.3 och Model 3 för att den svarar på frågan "vad ryms i budgeten", inte
     * "vilken SUV ryms i budgeten". Skickas den listan till ett SUV-sök pekar den ut precis de
     * låga bilar spärren sedan fäller.
     *
     * <p><b>Mätt 2026-08-22</b> med appens egen {@code BlocketPriceService} (milgränstrappan,
     * {@code fuel=El}, billigaste annonsen per modell), antal annonser inom parentes:
     * MG ZS EV (30), e-2008 (68), Mokka-e (21), ID.4 (62), Model X (36), Mach-E (96),
     * Enyaq (92), Q4 e-tron (89), Ioniq 5 (41), EQA (94), XC40 Recharge (70), bZ4X (100),
     * C40 Recharge (99), Solterra (100), Ariya (99), EV6 (96), Model Y (98), EQB (99),
     * iX1 (91), Scenic (82), iX3 (99), EC40 (94), EX40 (80), Elroq (97), iX (91),
     * Atto 3 (79), Enyaq Coupe (99), EX30 (83), EV3 (92), Tavascan (85), EV5 (96),
     * EQE SUV (47), EV9 (59), Ioniq 9 (64), EX90 (98).
     *
     * <p><b>Att siffrorna åldras är ofarligt här, och det är avsiktligt.</b> Ett begagnatgolv
     * sjunker med tiden — BMW iX3 kostar 764 300 kr ny men går redan att köpa för 364 800 kr
     * begagnad. Tabellen fäller ingenting: den väljer bara vilka modeller som NAMNGES i
     * prompten. Det som faktiskt kastar en för dyr bil är {@code exceedsBudgetCeiling}, och den
     * mäter mot riktiga annonser vid varje sökning. En inaktuell rad här gör alltså listan
     * försiktig, aldrig fel — till skillnad från {@link #EV_PRICE_FLOOR_KR}, som fäller bilar
     * och därför måste stämma.
     */
    static final Map<String, Integer> SUV_EV_PRICE_FLOOR_KR = new LinkedHashMap<>(Map.ofEntries(
            Map.entry("MG ZS EV",              139_500),
            Map.entry("Peugeot e-2008",        175_000),
            Map.entry("Opel Mokka-e",          179_900),
            Map.entry("Volkswagen ID.4",       229_900),
            Map.entry("BYD Atto 3",            239_000),
            Map.entry("Tesla Model X",         269_900),
            Map.entry("Ford Mustang Mach-E",   279_000),
            Map.entry("Skoda Enyaq",           279_000),
            Map.entry("Audi Q4 e-tron",        284_700),
            Map.entry("Hyundai Ioniq 5",       285_000),
            Map.entry("Mercedes EQA",          289_800),
            Map.entry("Volvo XC40 Recharge",   289_900),
            Map.entry("Toyota bZ4X",           294_900),
            Map.entry("Volvo C40 Recharge",    298_800),
            Map.entry("Subaru Solterra",       299_900),
            Map.entry("Nissan Ariya",          299_900),
            Map.entry("Skoda Enyaq Coupe",     304_900),
            Map.entry("Volvo EX30",            305_000),
            Map.entry("Kia EV6",               314_900),
            Map.entry("Tesla Model Y",         318_900),
            Map.entry("Mercedes EQB",          326_990),
            Map.entry("BMW iX1",               328_700),
            Map.entry("Renault Scenic",        349_900),
            Map.entry("Kia EV3",               359_000),
            Map.entry("BMW iX3",               364_800),
            Map.entry("Volvo EC40",            379_000),
            Map.entry("Volvo EX40",            389_500),
            Map.entry("Skoda Elroq",           389_500),
            Map.entry("Cupra Tavascan",        394_900),
            Map.entry("BMW iX",                409_900),
            Map.entry("Mercedes EQE SUV",      469_000),
            Map.entry("Kia EV5",               475_300),
            Map.entry("Kia EV9",               629_800),
            Map.entry("Hyundai Ioniq 9",       663_748),
            Map.entry("Volvo EX90",            719_000)));

    /**
     * Så många modeller namnges. Listan sorteras med den DYRASTE först, alltså den största
     * SUV budgeten når — det är hela poängen: felet var att svaret la sig långt under budgeten,
     * och en lista som börjar i den billiga änden hade upprepat just det.
     */
    static final int SUV_FORSLAG_MAX = 8;

    /**
     * Uppmätta begagnatgolv för bensin-/hybrid-SUV:ar.
     *
     * <p><b>Mätt 2026-08-22</b> med {@code BlocketPriceService} och filtret
     * {@code fuel=Bensin|Hybrid bensin, transmission=Automatisk} — alltså samma sorts annonser
     * ett SUV-sök på bensin faktiskt landar i. Antal annonser inom parentes: X1 (14),
     * Tiguan (29), Kamiq (69), Tucson (39), Karoq (79), RAV4 (65), Sportage (24), GLA (46),
     * Q3 (63), XC40 (48), XC60 (14), Kodiaq (42), Q5 (24), X3 (21), T-Roc (51), XC90 (17),
     * Q7 (16), GLC (21).
     *
     * <p><b>Golvet är alltid dyrare än det ofiltrerade.</b> Volvo XC60 ligger på 125 500 kr utan
     * filter och 249 900 kr som bensinautomat, och VW T-Roc saknar bensinautomater under
     * 10 000 mil helt — se {@code BlocketPriceService.AdFilter}. Ett SUV-sök på bensin ska
     * mötas av den dyrare siffran, för det är den bil användaren kan köpa.
     *
     * <p>Precis som {@link #SUV_EV_PRICE_FLOOR_KR} fäller den här tabellen ingenting: den
     * väljer bara vilka modeller som namnges. Diesel- och manuellsök får därför också den här
     * listan, trots att deras golv ligger lägre — ett för högt golv gör listan försiktig, och
     * {@code exceedsBudgetCeiling} mäter ändå mot annonser som matchar sökningen.
     */
    static final Map<String, Integer> SUV_ICE_PRICE_FLOOR_KR = new LinkedHashMap<>(Map.ofEntries(
            Map.entry("BMW X1",              134_900),
            Map.entry("Volkswagen Tiguan",   148_800),
            Map.entry("Škoda Kamiq",         184_800),
            Map.entry("Hyundai Tucson",      184_900),
            Map.entry("Škoda Karoq",         189_900),
            Map.entry("Toyota RAV4",         208_900),
            Map.entry("Kia Sportage",        209_800),
            Map.entry("Mercedes GLA",        245_000),
            Map.entry("Audi Q3",             249_000),
            Map.entry("Volvo XC40",          249_900),
            Map.entry("Volvo XC60",          249_900),
            Map.entry("Škoda Kodiaq",        289_800),
            Map.entry("Audi Q5",             289_900),
            Map.entry("BMW X3",              319_900),
            Map.entry("Volkswagen T-Roc",    405_600),
            Map.entry("Volvo XC90",          419_900),
            Map.entry("Audi Q7",             539_000),
            Map.entry("Mercedes GLC",        929_000)));

    /**
     * Uppmätta begagnatgolv för LADDHYBRID-SUV:ar.
     *
     * <p><b>Mätt 2026-09-17</b> mot Blockets sök-API med exakt samma metod som
     * {@link #SUV_ICE_PRICE_FLOOR_KR}: {@code sales_form} 1+2, pris över 10 000 kr, högst
     * {@link BlocketPriceService#MAX_MILEAGE_MIL} mil och {@code AdFilter} med drivmedlet
     * {@code "Plug-in Bensin"}. Antal matchande annonser inom parentes.
     *
     * <p><b>Varför tabellen måste finnas:</b> {@code suvModelsLine} valde tabell på
     * {@code pureEv()} allena, så ett laddhybridssök landade i bensintabellen. Skarpt
     * 2026-08-22 prissattes <i>Škoda Kodiaq iV</i> till 289 800 kr — exakt bensin-Kodiaqens
     * golv. Mätningen ovan ger 429 000 kr för laddhybriden, alltså <b>139 200 kr fel</b>, och
     * felet pekar konsekvent åt samma håll: laddhybriden är den dyraste varianten av samma
     * kaross, aldrig den billigaste. Prisraden på kortet blev därför för låg.
     *
     * <p>Bara modeller med <b>minst fem</b> matchande annonser står här. Volvo XC40 (2),
     * Audi Q7 (3, och näst billigaste annons låg på 969 000 kr) och Seat Tarraco (3) mättes
     * men är utelämnade: ett golv som vilar på ett par annonser är en slump, inte en
     * marknad. Cupra Formentor (22 annonser, 248 900 kr) är utelämnad av ett annat skäl —
     * den är lika låg som Niro och Kona, som användaren uttryckligen inte räknar som SUV:ar
     * (se {@link #NON_SUV_MARKERS}). Vill man ha in den är det en rad, inte en ommätning.
     *
     * <p>Precis som de två andra tabellerna fäller den här ingenting — den väljer bara vilka
     * modeller som namnges.
     */
    static final Map<String, Integer> SUV_PHEV_PRICE_FLOOR_KR = new LinkedHashMap<>(Map.ofEntries(
            Map.entry("Jeep Renegade 4xe",        179_500),   // (5)
            Map.entry("Mitsubishi Outlander",     179_800),   // (11)
            Map.entry("Jeep Compass 4xe",         194_800),   // (17)
            Map.entry("Peugeot 3008 Hybrid",      194_900),   // (5)
            Map.entry("Opel Grandland",           199_000),   // (7)
            Map.entry("Citroën C5 Aircross",      199_900),   // (6)
            Map.entry("Ford Kuga PHEV",           214_000),   // (24)
            Map.entry("Volkswagen Tiguan eHybrid", 279_900),  // (6)
            Map.entry("BMW X1 xDrive30e",         288_900),   // (11)
            Map.entry("Mazda CX-60 PHEV",         289_900),   // (38)
            Map.entry("Audi Q3 TFSI e",           294_900),   // (5)
            Map.entry("Mercedes GLA 250e",        299_000),   // (11)
            Map.entry("Hyundai Tucson PHEV",      299_900),   // (20)
            Map.entry("Kia Sportage PHEV",        309_900),   // (28)
            Map.entry("Suzuki Across",            329_000),   // (14)
            Map.entry("Audi Q5 TFSI e",           339_000),   // (11)
            Map.entry("Mercedes GLC 300e",        369_700),   // (7)
            Map.entry("Toyota RAV4 Plug-in",      389_900),   // (11)
            Map.entry("Volvo XC60 Recharge",      399_000),   // (25)
            Map.entry("BMW X3 xDrive30e",         425_700),   // (21)
            Map.entry("Škoda Kodiaq iV",          429_000),   // (9)
            Map.entry("Lexus NX 450h+",           459_900),   // (24)
            Map.entry("Volvo XC90 Recharge",      509_800),   // (32)
            Map.entry("BMW X5 xDrive45e",         579_000))); // (20)

    /**
     * SUV-kandidaterna i FÖRSTA prompten, inte som tillrättavisning efteråt.
     *
     * <p>Samma lärdom som {@link #affordableModelsLine}: {@code requireSuvShapedCars} säger vad
     * som är fel, den här raden säger vad som är rätt. Skarpt 2026-08-22 gav ett SUV-sök på
     * 400 000 kr bara TVÅ kort — spärren fällde det tredje och omförsöket kom tillbaka med
     * ännu en låg bil, för prompten hade sagt vilka bilar som var förbjudna men inte vilka som
     * fanns kvar i just den budgeten.
     */
    static String suvModelsLine(CarPreferences prefs) {
        if (!requiresSuvShapedCar(prefs)) return "";
        // Tre tabeller, inte två: laddhybriden ÄR den dyraste varianten av samma kaross, så
        // bensingolvet ger ett tal som ligger ordentligt under den bil användaren kan köpa.
        FuelIntent avsikt = fuelIntent(prefs.fuelType(), prefs.carCategory());
        boolean el = avsikt.pureEv();
        boolean laddhybrid = !el && avsikt.phev();
        // Samma undantag som phevModelsLine gör, och av samma skäl: laddhybridtabellen är mätt
        // på begagnatmarknaden, och i leasingläge tar leasingPhevLine över med märkenas egna
        // katalogpriser. Två listor för samma sökning hade satt begagnatnamnen mot de namn som
        // faktiskt går att teckna. EL- och bensin-SUV:arna berörs INTE.
        if (laddhybrid && "leasing".equals(prefs.budgetType())) return "";

        Map<String, Integer> golv = el ? SUV_EV_PRICE_FLOOR_KR
                : laddhybrid ? SUV_PHEV_PRICE_FLOOR_KR : SUV_ICE_PRICE_FLOOR_KR;
        String rubrik = el ? "EL-SUV" : laddhybrid ? "LADDHYBRID-SUV" : "SUV";

        // Golven är begagnatpriser: i leasing- och nybilsläge är de fel prisvärld helt och hållet.
        if (!harGolvvakt(prefs)) return " " + rubrik + ":AR ATT UTGÅ FRÅN: " + String.join(", ",
                golv.entrySet().stream()
                        .sorted(Map.Entry.<String, Integer>comparingByValue().reversed())
                        .limit(12).map(Map.Entry::getKey).toList()) + ".";

        int tak = prefs.budget() + BUDGET_CEILING_MARGIN_KR;
        List<Map.Entry<String, Integer>> ryms = golv.entrySet().stream()
                .filter(e -> e.getValue() <= tak)
                .sorted(Map.Entry.<String, Integer>comparingByValue().reversed())
                .limit(SUV_FORSLAG_MAX)
                .toList();
        if (ryms.isEmpty()) {
            // Billigast räknas fram, inte läses ur ordningen: Map.ofEntries är oordnad, så
            // LinkedHashMap-omslaget bevarar INTE raderna som de står skrivna här i filen.
            Map.Entry<String, Integer> billigast = golv.entrySet().stream()
                    .min(Map.Entry.comparingByValue())
                    .orElseThrow();
            return " " + rubrik + " OCH BUDGET: ingen "
                    + (el ? "el-SUV" : laddhybrid ? "laddhybrid-SUV" : "SUV")
                    + " har ett uppmätt begagnatgolv under " + kr(tak)
                    + " kr. Billigast är " + billigast.getKey() + " från " + kr(billigast.getValue())
                    + " kr — säg det rakt ut i fitSummary i stället för att hitta på en billigare bil.";
        }
        String lista = ryms.stream()
                .map(e -> e.getKey() + " (fr. " + kr(e.getValue()) + ")")
                .collect(java.util.stream.Collectors.joining(", "));
        return " " + rubrik + ":AR SOM RYMS I BUDGETEN (uppmätta begagnatgolv, störst först): " + lista
                + ". Minst TVÅ av tre förslag ska väljas härifrån — det är de största SUV:ar"
                + " budgeten når, och en billigare bil är fel svar när dessa finns.";
    }

    /**
     * Laddhybridkandidaterna i användarprompten när sökningen INTE kräver en SUV.
     *
     * <p>Systerraden till {@link #suvModelsLine} och {@link #affordableModelsLine}, och den
     * tredje sidan av samma triangel: elbilssök får {@code affordableModelsLine}, SUV-sök får
     * {@code suvModelsLine} (som HAR en laddhybridtabell), och laddhybridssök efter en kombi
     * eller halvkombi fick <b>ingenting</b> — se {@link #PHEV_PRICE_FLOOR_KR} för mätningen.
     *
     * <p><b>SUV-sökningen lämnas ifred med flit.</b> Krockar de två raderna får modellen två
     * listor för samma bil, och den som gäller karossen användaren bad om är
     * {@code suvModelsLine}:s. Villkoret är därför samma predikat som den raden läser
     * ({@code requiresSuvShapedCar}), inte en egen tolkning av kategorin.
     */
    static String phevModelsLine(CarPreferences prefs) {
        FuelIntent avsikt = fuelIntent(prefs.fuelType(), prefs.carCategory());
        if (avsikt.pureEv() || !avsikt.phev()) return "";
        if (requiresSuvShapedCar(prefs)) return "";
        // I LEASINGLÄGE tiger tabellen helt och {@link #leasingPhevLine} tar över. Det är inte
        // bara priserna som är fel värld: HALVA tabellen går inte att privatleasa alls, för den
        // är mätt på begagnatmarknaden. Kia Ceed SW PHEV och Toyota Prius Plug-in tillverkas
        // inte längre, och Golf GTE, Octavia iV och Kia Niro PHEV har lämnat märkenas
        // privatleasingkataloger. Att namnge dem i ett leasingsvar är att peka på bilar som
        // inte går att teckna - precis det fel raden skulle laga.
        if ("leasing".equals(prefs.budgetType())) return "";

        // Golven är begagnatpriser: i nybilsläge är de fel prisvärld — då namnges modellerna
        // utan tal, precis som för SUV-raden.
        if (!harGolvvakt(prefs)) return " LADDHYBRIDER ATT UTGÅ FRÅN: "
                + String.join(", ", PHEV_PRICE_FLOOR_KR.keySet()) + ".";

        // HELA listan som ryms, inte ett urval: till skillnad från SUV-raden, där priset följer
        // storleken och de största är svaret, är laddhybridens billigaste modeller (Kia Ceed SW,
        // Kia Niro) de mest sålda. Ett tak hade klippt bort just dem — samma fälla som
        // affordableModelsLine hade när RYMS HELA TABELLEN fick raden falla bort helt.
        int tak = prefs.budget() + BUDGET_CEILING_MARGIN_KR;
        List<Map.Entry<String, Integer>> ryms = PHEV_PRICE_FLOOR_KR.entrySet().stream()
                .filter(e -> e.getValue() <= tak)
                .toList();
        if (ryms.isEmpty()) {
            Map.Entry<String, Integer> billigast = PHEV_PRICE_FLOOR_KR.entrySet().stream()
                    .min(Map.Entry.comparingByValue())
                    .orElseThrow();
            return " LADDHYBRID OCH BUDGET: ingen laddhybrid har ett uppmätt begagnatgolv under "
                    + kr(tak) + " kr. Billigast är " + billigast.getKey() + " från "
                    + kr(billigast.getValue()) + " kr — säg det rakt ut i fitSummary i stället för"
                    + " att hitta på en billigare bil.";
        }
        String lista = ryms.stream()
                .map(e -> e.getKey() + " (fr. " + kr(e.getValue()) + ")")
                .collect(java.util.stream.Collectors.joining(", "));
        return " LADDHYBRIDER SOM RYMS I BUDGETEN (uppmätta begagnatgolv, billigast först): " + lista
                + ". Minst TVÅ av tre förslag ska väljas härifrån.";
    }

    /**
     * Laddhybriderna som går att privatleasa i dag, med märkenas egna från-priser.
     *
     * <p>Systerraden till {@link #phevModelsLine}, men i den ANDRA prisvärlden.
     * {@code phevModelsLine} bygger på uppmätta begagnatgolv och lämnar därför leasingläget med
     * bara modellnamn; den här raden fyller luckan med tal som gäller — hämtade live ur
     * {@link LeasingPriceService#phevOffers()}, se den för mätningen och för de tre påhittade
     * bilar som gjorde raden nödvändig.
     *
     * <p><b>Bara de fem VWFS-märkena och Volvo täcks.</b> Raden säger det rakt ut i stället för
     * att låtsas vara hela marknaden — annars hade den läst som ett förbud mot Toyota och Kia,
     * och en tom lista hade varit värre än ingen rad alls.
     *
     * <p><b>Fail-soft:</b> svarar katalogerna inte skrivs ingen rad. Ett nätfel får kosta
     * styrningen, aldrig sökningen — samma avvägning som {@code expertContext} gör.
     */
    String leasingPhevLine(CarPreferences prefs) {
        if (!"leasing".equals(prefs.budgetType())) return "";
        FuelIntent avsikt = fuelIntent(prefs.fuelType(), prefs.carCategory());
        if (avsikt.pureEv() || !avsikt.phev()) return "";

        List<LeasingPriceService.LeasingOffer> utbud;
        try {
            utbud = leasingPriceService.phevOffers();
        } catch (Exception e) {
            log.warn("Leasingutbudet for laddhybrider kunde inte hamtas: {}", e.getMessage());
            return "";
        }
        if (utbud == null || utbud.isEmpty()) return "";

        int tak = prefs.budget() + LEASING_CEILING_MARGIN_KR;
        List<LeasingPriceService.LeasingOffer> ryms = utbud.stream()
                .filter(o -> o.monthlyKr() <= tak)
                .toList();
        String kalla = " Listan tacker Volvo, VW, Skoda, Audi, Cupra och Seat - andra marken kan ha"
                + " laddhybrider pa privatleasing utan att synas har, sa den ar ett underlag och"
                + " ingen uttommande lista.";

        if (ryms.isEmpty()) {
            LeasingPriceService.LeasingOffer billigast = utbud.get(0);
            return " LADDHYBRID OCH LEASINGBUDGET: ingen av de laddhybrider vi kan se priset pa"
                    + " ligger under " + kr(tak) + " kr/man. Billigast ar "
                    + marke(billigast) + " " + billigast.model() + " fran "
                    + kr(billigast.monthlyKr()) + " kr/man - sag det rakt ut i fitSummary i stallet"
                    + " for att hitta pa ett lagre manadspris." + kalla;
        }
        String lista = ryms.stream()
                .map(o -> marke(o) + " " + o.model() + " (fr. " + kr(o.monthlyKr()) + " kr/man)")
                .collect(java.util.stream.Collectors.joining(", "));
        return " LADDHYBRIDER SOM GAR ATT PRIVATLEASA I DAG, med markets egna fran-priser"
                + " (billigast forst): " + lista + ". Talen ar hamtade ur markenas egna"
                + " leasingkataloger i dag - anvand DEM, rakna aldrig fram ett manadspris sjalv,"
                + " och foresla ingen laddhybrid som inte gar att teckna." + kalla;
    }

    /** Märkesnamnet med versal, som det står i en biltitel. */
    private static String marke(LeasingPriceService.LeasingOffer offer) {
        String m = offer.brand();
        if (m == null || m.isBlank()) return "";
        if ("vw".equals(m)) return "Volkswagen";
        return Character.toUpperCase(m.charAt(0)) + m.substring(1);
    }

    /** Tusentalsavgränsare med mellanslag, Locale.ROOT — svensk locale ger hårt mellanslag. */
    private static String kr(int belopp) {
        return String.format(java.util.Locale.ROOT, "%,d", belopp).replace(',', ' ');
    }

    /**
     * Drivlinan sökningen låser till, avläst ur ANNONSFILTRET — {@code null} när utbudet får
     * visas fritt.
     *
     * <p>Läses ur {@code AdFilter} och inte ur {@code fuelType} av ett konkret skäl: en
     * laddhybridssökning gjord från formuläret bär {@code carCategory=laddhybrid} och
     * {@code fuelType="spelar ingen roll"}, så drivmedelssträngen ensam vet ingenting.
     * {@code adFilterFor} har redan vägt samman kategori och drivmedel åt oss.
     *
     * <p>Bara ENTYDIGA filter ger ett svar. Ett bensinsök släpper igenom både "Bensin" och
     * "Hybrid bensin" — där är utbudet blandat med flit, och att låsa listan till den ena
     * hade dolt att modellen finns som den andra.
     */
    static String drivlinaFor(BlocketPriceService.AdFilter filter) {
        if (filter == null || filter.fuels() == null || filter.fuels().isEmpty()) return null;
        if (filter.fuels().stream().allMatch(f -> f.startsWith("Plug-in"))) return "laddhybrid";
        if (filter.fuels().stream().allMatch(f -> f.startsWith("Hybrid"))) return "hybrid";
        return null;
    }

    /**
     * Modeller vars namn i sig SÄGER att bilen inte går att ladda — positivt bevis, inget annat.
     *
     * <p>Skarpt fall 2026-08-22: ett laddhybridssök på 400 000 kr gav <b>Toyota RAV4 Hybrid
     * (2022), 2.5 L 222 hk</b>. Det är den självladdande hybriden; RAV4 Plug-in har 306 hk.
     * Laddhybridssök hade fram till dess INGEN kodvakt alls för drivmedlet —
     * {@code requirePureEvCars} kopplas bara in när {@code pureEv()} är sant, och {@code pureEv()}
     * är per definition falskt för en laddhybrid. Kvar fanns bara prompttext, exakt det läge som
     * föll för elbilar 08-09 och för familjestorlek 07-19.
     *
     * <p>Vakten dömer på titelns egna ord via {@link ExpertInsightService#drivetrainOf} och
     * fäller bara {@code hev} — en självladdande hybrid — och {@code ev}, en ren elbil. Titlar
     * utan drivlineord ("Volvo XC60 T8", "Kia Sportage") släpps igenom: frånvaron av ett ord är
     * inget bevis, och en riktig laddhybrid får aldrig kastas för att namnet är tyst.
     */
    static void requirePhevCars(List<CarRecommendation> parsed) {
        List<CarRecommendation> kvar = new ArrayList<>();
        List<String> avvisade = new ArrayList<>();
        for (CarRecommendation r : parsed) {
            String d = ExpertInsightService.drivetrainOf(
                    ExpertInsightService.flattenSpaces(CarTitle.stripYear(r.title() == null ? "" : r.title())));
            if ("hev".equals(d) || "ev".equals(d)) avvisade.add(r.title());
            else kvar.add(r);
        }
        if (avvisade.isEmpty()) return;
        log.warn("AI föreslog icke-laddbar bil till laddhybridssök: {} — {} bil(ar) kvar",
                String.join(", ", avvisade), kvar.size());
        throw new RuleViolationException("AI:n föreslog en bil som inte är laddhybrid. Försök igen.",
                kvar, avvisade,
                "Alla tre bilar måste vara LADDHYBRIDER (PHEV) som går att ladda från vägguttag."
                + " En självladdande hybrid är ALDRIG ett giltigt svar här: \"Toyota RAV4 Hybrid\","
                + " \"Kia Niro Hybrid\" och \"Toyota C-HR\" laddar sig själva under körning."
                + " Skriv ut laddhybridsvarianten i titeln när modellnamnet delas med en"
                + " självladdande hybrid: \"Toyota RAV4 Plug-in Hybrid\", inte \"Toyota RAV4 Hybrid\";"
                + " \"Kia Niro PHEV\", inte \"Kia Niro Hybrid\"; \"Volvo XC60 T8\", inte \"Volvo XC60\".");
    }

    /**
     * Sant när användaren uttryckligen valt bensin eller diesel — inte "spelar ingen roll".
     *
     * <p>Prövas på HELA strängen och inte med {@code contains}, för substrängarna är fulla av
     * fällor: både "diesel" och "spelar ingen roll" innehåller "el". Samma fälla som
     * {@link #fuelIntent} redan bär en varning om.
     */
    static boolean requiresIceCar(CarPreferences prefs) {
        String ft = prefs.fuelType() == null ? "" : prefs.fuelType().trim().toLowerCase(java.util.Locale.ROOT);
        return "bensin".equals(ft) || "diesel".equals(ft);
    }

    /**
     * Skarpt läge: väljer man BENSIN ska man inte få hybrider.
     *
     * <p>Mätt 2026-08-22: bensin + manuell + 150 000 kr gav <b>Toyota Corolla Hybrid, Honda Jazz
     * Hybrid och Kia Niro Hybrid</b> — tre hybrider på ett bensinsök, och alla tre dessutom
     * påstådda som manuella fast ingen av dem finns med manuell låda. En hybrid tankas visserligen
     * med bensin, och därför får den sätta prisgolvet (se {@code BlocketPriceService.AdFilter}),
     * men den är inte den bil användaren bad om: "Hybrid (ej laddhybrid)" är ett EGET val i
     * formuläret, och finns det valet betyder bensin bensin.
     *
     * <p>Fäller på positivt bevis ur titelns egna ord, precis som {@link #requirePureEvCars} och
     * {@link #requirePhevCars}. En titel utan drivlineord ("Škoda Fabia") släpps igenom.
     */
    static String kravtDrivmedel(CarPreferences prefs) {
        if (fuelIntent(prefs.fuelType(), prefs.carCategory()).hev()) return "hybrid";
        return requiresIceCar(prefs) && !fuelIntent(prefs.fuelType(), prefs.carCategory()).phev()
                && !"elbil".equals(prefs.carCategory()) ? prefs.fuelType().trim().toLowerCase(java.util.Locale.ROOT) : null;
    }

    /**
     * Fäller bilar som inte finns med det valda drivmedlet enligt ice_consumption. Titeln räcker inte:
     * "Škoda Karoq" på ett hybridsök och "Kia Ceed" på ett dieselsök såg ut att stämma (2026-12-30).
     */
    void requireDrivmedel(List<CarRecommendation> parsed, String drivmedel) {
        List<CarRecommendation> kvar = new ArrayList<>();
        List<String> avvisade = new ArrayList<>();
        for (CarRecommendation r : parsed) {
            if (iceConsumptionService.saknarDrivmedel(r.title(), drivmedel, CarTitle.year(r.title()))) avvisade.add(r.title());
            else kvar.add(r);
        }
        if (avvisade.isEmpty()) return;
        throw new RuleViolationException("AI:n föreslog en bil som inte finns som " + drivmedel + ". Försök igen.", kvar, avvisade,
                "Alla bilar måste finnas som " + drivmedel.toUpperCase(java.util.Locale.ROOT) + ". De här finns inte det: "
                + String.join(", ", avvisade) + ".");
    }

    static void requireIceCars(List<CarRecommendation> parsed) {
        List<CarRecommendation> kvar = new ArrayList<>();
        List<String> avvisade = new ArrayList<>();
        for (CarRecommendation r : parsed) {
            String d = ExpertInsightService.drivetrainOf(
                    ExpertInsightService.flattenSpaces(CarTitle.stripYear(r.title() == null ? "" : r.title())));
            if ("hev".equals(d) || "phev".equals(d) || "ev".equals(d)) avvisade.add(r.title());
            else kvar.add(r);
        }
        if (avvisade.isEmpty()) return;
        log.warn("AI föreslog hybrid/elbil till bensin- eller dieselsök: {} — {} bil(ar) kvar",
                String.join(", ", avvisade), kvar.size());
        throw new RuleViolationException("AI:n föreslog en hybrid till ett bensin- eller dieselsök. Försök igen.",
                kvar, avvisade,
                "Alla tre bilar måste ha REN förbränningsmotor. En hybrid, laddhybrid eller elbil är"
                + " ALDRIG ett giltigt svar här — hybrid är ett eget val i formuläret, och användaren"
                + " valde bort det. Föreslå aldrig \"Toyota Corolla Hybrid\", \"Honda Jazz Hybrid\","
                + " \"Kia Niro Hybrid\" eller liknande; välj i stället rena bensin- eller"
                + " dieselmodeller som Škoda Fabia, Toyota Aygo, VW Polo, Hyundai i20 eller Kia Picanto.");
    }

    /**
     * Användarens växellådekrav som ETT ord — {@code "manuell"}, {@code "automat"} eller
     * {@code null} när inget krav finns. Formulärets tredje värde är "spelar ingen roll".
     */
    static String transmissionIntent(CarPreferences prefs) {
        String t = prefs.transmission() == null ? ""
                : prefs.transmission().trim().toLowerCase(java.util.Locale.ROOT);
        return "manuell".equals(t) || "automat".equals(t) ? t : null;
    }

    /**
     * Skarpt läge: valde man MANUELL ska korten inte vara automater — och tvärtom.
     *
     * <p>Växellådan var det sista formulärfältet utan kodvakt. Drivmedel, kategori,
     * familjestorlek, bagage och budget har alla fått en efter att prompttexten släppt igenom
     * ett brott; växellådan stod kvar med enbart promptraden ("rekommendera endast bilar med
     * denna växellåda") trots att mätningen 2026-08-22 visade samma sorts brott: bensin +
     * <b>manuell</b> + 150 000 kr gav <i>Toyota Yaris (2020) · Automat CVT</i> — ett kort som
     * skriver ut motsatsen till det som efterfrågades.
     *
     * <p><b>Fäller bara på positivt bevis, precis som drivlinevakterna.</b> Beviset är kortets
     * EGET växellådefält: står det "Automat CVT" på ett manuellsök är motsägelsen kortets egen.
     * Saknas fuelSpec finns inget bevis och bilen släpps igenom — det är normalläget för en ren
     * elbil, som inte har någon växellåda alls.
     *
     * <p>Vakten prövas på det RÅA fältet, alltså före {@link #rensaVaxellada}: den letar ORD och
     * jämför inte strängar, så skräpet i "Automat 8-växlad (TSI turbo)" spelar ingen roll.
     * {@code IMT} och {@code AMT} är med flit utelämnade ur båda ordlistorna — automatiserade
     * manuella lådor tillhör inte entydigt någon sida, och en gissning där vore ett påhittat bevis.
     * Av samma skäl ger en sträng som bär BÅDA sidornas ord ingenting: två bevis som pekar åt var
     * sitt håll är inget bevis.
     *
     * <p>Notera vad vakten INTE kan: att ett kort påstår "Manuell" om en modell som bara finns med
     * automat går inte att fälla här. {@code ice_consumption} lagrar ingen växellåda, så det
     * påståendet har vi inget facit till — samma lucka som {@link #rensaVaxellada} beskriver.
     */
    static void requireTransmissionCars(List<CarRecommendation> parsed, String krav) {
        List<CarRecommendation> kvar = new ArrayList<>();
        List<String> avvisade = new ArrayList<>();
        for (CarRecommendation r : parsed) {
            String lada = r.fuelSpec() == null ? null : r.fuelSpec().gearbox();
            if (gearboxSide(lada) != null && !gearboxSide(lada).equals(krav))
                avvisade.add(r.title() + " (" + lada + ")");
            else kvar.add(r);
        }
        if (avvisade.isEmpty()) return;
        log.warn("AI föreslog fel växellåda mot kravet {}: {} — {} bil(ar) kvar",
                krav, String.join(", ", avvisade), kvar.size());
        boolean manuell = "manuell".equals(krav);
        throw new RuleViolationException("AI:n föreslog en bil med fel växellåda. Försök igen.",
                kvar, avvisade,
                "Alla tre bilar måste finnas med " + (manuell ? "MANUELL" : "AUTOMATISK")
                + " växellåda, och fältet gearbox ska säga just det. "
                + (manuell
                   ? "En automat är ALDRIG ett giltigt svar här: skriv aldrig \"Automat\", \"CVT\","
                   + " \"DSG\", \"DCT\" eller \"Geartronic\" i gearbox. Välj modeller som"
                   + " faktiskt säljs med manuell låda — en självladdande hybrid gör det nästan aldrig."
                   : "En manuell låda är ALDRIG ett giltigt svar här: skriv aldrig \"Manuell\" i gearbox.")
                + " Hittar du ingen bil som uppfyller kravet: byt bil, ändra aldrig bara texten.");
    }

    /** {@code "manuell"}, {@code "automat"} eller null när fältet inte säger något entydigt. */
    private static String gearboxSide(String gearbox) {
        if (gearbox == null) return null;
        boolean m = MANUELL_LADA.matcher(gearbox).find();
        boolean a = AUTOMAT_LADA.matcher(gearbox).find();
        if (m == a) return null;   // båda eller ingen — inget entydigt bevis
        return m ? "manuell" : "automat";
    }

    private static final java.util.regex.Pattern MANUELL_LADA =
            java.util.regex.Pattern.compile("(?i)\\bmanuell\\w*\\b");
    private static final java.util.regex.Pattern AUTOMAT_LADA = java.util.regex.Pattern.compile(
            "(?i)\\b(automat\\w*|cvt|e-cvt|dsg|dct|edc|geartronic|powershift|steptronic|"
            + "tiptronic|multitronic|xtronic|s.tronic|pdk)\\b");

    /** Kategorin är SUV — då ska bilarna vara höga. Speglar SUV-regeln i systemprompten. */
    static boolean requiresSuvShapedCar(CarPreferences prefs) {
        return prefs.carCategory() != null && prefs.carCategory().toLowerCase().contains("suv");
    }

    /**
     * Skarpt läge: SUV betyder HÖG bil. Regeln stod bara i prompten och höll inte — ett
     * SUV-sök på elbil med 400 000 kr gav 2026-08-22 Kia Niro EV, MG4 och Hyundai Kona
     * Electric, alltså tre låga bilar, varav den dyraste ligger långt under budgeten.
     *
     * <p>Fäller på positivt bevis ur {@link #NON_SUV_MARKERS} och triggar omförsöket i
     * parseWithRetry, precis som de andra regelvakterna.
     */
    static void requireSuvShapedCars(List<CarRecommendation> parsed) {
        List<CarRecommendation> kvar = new ArrayList<>();
        List<String> avvisade = new ArrayList<>();
        for (CarRecommendation r : parsed) {
            String t = r.title() == null ? "" : r.title().toLowerCase();
            if (NON_SUV_MARKERS.stream().anyMatch(t::contains)) avvisade.add(r.title());
            else kvar.add(r);
        }
        if (avvisade.isEmpty()) return;
        log.warn("AI föreslog icke-SUV till SUV-kategorin: {} — {} bil(ar) kvar",
                String.join(", ", avvisade), kvar.size());
        throw new RuleViolationException("AI:n föreslog en bil som inte är en SUV. Försök igen.", kvar, avvisade,
                "Alla tre bilar måste vara riktiga SUV:ar: HÖG kaross, hög sittposition och stor"
                + " markfrigång — i storleksklass Volvo XC40/Škoda Kamiq eller större. En halvkombi,"
                + " sedan eller låg crossover är ALDRIG ett giltigt svar här: aldrig MG4, VW ID.3,"
                + " Tesla Model 3, Polestar 2, Kia Niro eller Hyundai Kona."
                + " Elbil: Volvo EX40/EC40, VW ID.4, Hyundai Ioniq 5, Kia EV6/EV9, Tesla Model Y,"
                + " Škoda Enyaq, Audi Q4 e-tron, Peugeot e-2008, BMW iX1/iX3, Mercedes EQB."
                + " Bensin/diesel/hybrid: Volvo XC40/XC60/XC90, Audi Q3/Q5/Q7, Škoda Kamiq/Karoq/Kodiaq,"
                + " VW T-Roc/Tiguan, Toyota RAV4, Kia Sportage, Hyundai Tucson, BMW X1/X3, Mercedes GLA/GLC.");
    }

    /**
     * Skarpt läge: ELBIL OBLIGATORISKT i kod. Regeln fanns bara som prompttext och höll inte —
     * live 2026-08-09 gav ett rent elbilssök (fuelType "el", kategori elbil) Toyota Prius,
     * Kia Niro Hybrid och Honda CR-V Hybrid på 150 000-budgeten, och Kia Niro Hybrid tillsammans
     * med två elbilar på 200 000. Familjekravet fick kodstöd 2026-07-19; drivmedelskravet stod
     * kvar oskyddat trots samma sorts brott.
     *
     * <p>Fäller bara på POSITIVT bevis för förbränning eller hybrid. Att sakna rad i ev_spec
     * duger inte som bevis: whitelisten är inte komplett, och en riktig elbil som saknas där
     * ska inte kastas ut. Ett regelbrott triggar bara omförsöket i parseWithRetry, precis som
     * de andra regelvakterna.
     */
    void requirePureEvCars(List<CarRecommendation> parsed) {
        List<CarRecommendation> elbilar = new ArrayList<>();
        List<String> avvisade = new ArrayList<>();
        for (CarRecommendation r : parsed) {
            if (isNonEv(r.title())) avvisade.add(r.title());
            else elbilar.add(r);
        }
        if (avvisade.isEmpty()) return;
        log.warn("AI föreslog icke-elbil(ar) till rent elbilssök: {} — {} elbil(ar) kvar",
                String.join(", ", avvisade), elbilar.size());
        throw new RuleViolationException("AI:n föreslog en bil som inte är elbil. Försök igen.", elbilar, avvisade,
                "Alla tre bilar måste vara RENA batterielbilar (BEV). ALDRIG hybrid, laddhybrid,"
                + " bensin eller diesel — en bil med förbränningsmotor är aldrig ett giltigt svar här."
                + " Skriv ut elbilsvarianten i titeln när modellnamnet delas med en hybrid:"
                + " \"Kia Niro EV\", inte \"Kia Niro\"; \"Volvo XC40 Recharge\", inte \"Volvo XC40\".");
    }

    /**
     * Regelbrott som går att städa bort i efterhand: bär med sig de bilar som FAKTISKT klarade
     * regeln, så att den mjuka vägen i getRecommendation kan visa dem i stället för att svara
     * med ett felmeddelande. Fällningen triggar först omförsöket precis som förut — listan
     * används bara när även omförsöket bröt mot regeln.
     *
     * <p>Alla tre regelvakter kastar den här. Förut hade var och en sin egen hårda väg ut, och
     * ett enda regelbrott bland tre bilar kostade hela svaret: live 2026-08-09 gav elbil +
     * 225 000 kr + 5 passagerare HTTP 500 i tre försök av tre, dels på en overifierbar modell,
     * dels på avhuggen JSON. Två riktiga bilar är ett bättre svar än noll.
     */
    static class RuleViolationException extends RuntimeException {
        private final transient List<CarRecommendation> kvar;
        private final transient List<String> avvisade;
        private final transient String rattelse;

        RuleViolationException(String message, List<CarRecommendation> kvar,
                               List<String> avvisade, String rattelse) {
            super(message);
            this.kvar = List.copyOf(kvar);
            this.avvisade = List.copyOf(avvisade);
            this.rattelse = rattelse;
        }

        /** De godkända bilarna ur svaret — tom när ingen bil klarade regeln. */
        List<CarRecommendation> kvar() { return kvar; }

        /** Bilarna som fälldes, vid namn — de pekas ut för AI:n i rättelseförsöket. */
        List<String> avvisade() { return avvisade; }

        /** Regeln formulerad som en instruktion till AI:n, inte som ett felmeddelande. */
        String rattelse() { return rattelse; }
    }

    /**
     * AI:n svarade med giltig JSON men UTAN bilar — inte samma sak som att vakterna fällde allt.
     *
     * <p>Egen typ för att de två fallen ska kunna sluta olika. Fäller vakterna varenda bil är
     * tomt svar det ärliga beskedet: kraven gick inte ihop, och användaren får dem uppräknade
     * ({@code narrowCriteria}). Men ett tomt AI-svar säger ingenting om kraven — då blir samma
     * beteende ett påstående om användarens sökning som inte har täckning, och hen sitter och
     * lättar på krav som aldrig var problemet. Skarpt fall 2026-08-28: elbil 350 000 kr föll
     * på det, och exakt samma sökning gick igenom på tredje försöket.
     *
     * <p>Ärver kvar/avvisade/rättelse så att rättelseförsöket fungerar likadant — det är bara
     * SLUTET som skiljer, när även rättelsen kommit tillbaka tom.
     */
    static class TomtAiSvarException extends RuleViolationException {
        TomtAiSvarException(String message, String rattelse) {
            super(message, List.of(), List.of("(svaret innehöll inga bilar)"), rattelse);
        }
    }

    /**
     * Är titeln bevisligen något annat än en ren elbil? Titelns egna drivlineord först — de
     * flesta elbilstitlar saknar sådana helt ("EV6", "EX30" är ETT ord var), så ordlöst svar
     * betyder inget i sig. Då avgör databaserna: finns bilen i ev_spec är den en elbil, annars
     * fäller en träff i ice_consumption ("Toyota Prius 2.5 Hybrid", "Honda HR-V 1.5 e:HEV").
     * Fail open vid DB-fel — en trasig uppslagning får inte fälla korrekta bilar.
     */
    /**
     * Ska kortet bära {@code ev_spec} alls?
     *
     * <p>Skarpt sök 2026-08-14 (SUV/bensin/250 000 kr) gav korten "Kia Niro (2021)" och
     * "Hyundai Kona (2020)" en elbils {@code evSpec} — <i>ladda var 10:e dag</i> respektive
     * <i>var 6:e dag</i> — samtidigt som deras {@code fuelSpec} korrekt visade bensinmotorn
     * (6,2 och 6,8 l per mil). Samma symtom som C-HR-buggen dagen innan, men via en helt annan
     * väg: här är namnmatchningen inte fel. {@code Kia Niro} <b>finns</b> som elbil, och radens
     * ord är en äkta övermängd av titelns, så ingen strängregel i {@link EvSpecService} kan
     * skilja dem åt.
     *
     * <p><b>Företrädesregeln fanns redan men satt på fel ställe.</b> {@link #isNonEv} har sedan
     * 2026-08-09 regeln att {@code ice_consumption} prövas före {@code ev_spec} — men den
     * användes bara av drivmedelsvakten, alltså för att avgöra om ett ELBILSSÖK fått riktiga
     * elbilar. Kortbygget hämtade {@code evSpec} för varje titel oavsett vad användaren sökt på,
     * med en årsmodellkoll som enda filter. Samma princip gäller nu båda.
     *
     * <p>Tre saker behåller sin {@code ev_spec}, för de har faktiskt en sladd:
     * <ul>
     *   <li>titeln säger själv {@code ev} eller {@code phev}</li>
     *   <li>förbränningsträffen är en <b>laddhybrid</b> — den har batteri och elräckvidd, och
     *       {@code Volvo XC60 T8} ska visa dem</li>
     *   <li>titeln bär ett märkesnamn för den laddbara varianten som inte är ett generellt
     *       drivlineord: Volvos {@code Recharge}, DS {@code E-Tense}, Jeeps {@code 4xe},
     *       Renaults {@code E-Tech}. Utan dem hade ett äkta elbils-XC40 tappat sina chips,
     *       eftersom XC40 också finns som bensinbil i {@code ice_consumption}.</li>
     * </ul>
     * Listan får bara växa åt det hållet — en glömd post kostar ett tomt fält på ett elbilskort,
     * medan motsatsen ger laddråd på en bensinbil. Fail open vid DB-fel, av samma skäl.
     */
    /**
     * Växellådefältet med motorbeteckningar bortstädade.
     *
     * <p>Skarpt sök 2026-08-14 gav kortet "Volvo XC40 (2022)" växellådan
     * <i>"Automat 8-växlad (TSI turbo)"</i>. <b>TSI är VW-koncernens motorbeteckning</b> och
     * hör inte hemma på en Volvo, som använder T- och B-beteckningar — bilen var dessutom en
     * B4. Samma bil hade i en tidigare körning korrekt "Automat Geartronic 8-växlad", så
     * strängen varierade mellan körningar: den kom från AI:n, inte från databasen.
     *
     * <p><b>Roten satt i promptens egna exempel:</b> {@code "gearbox":"Automat DSG 7-växlad
     * (TSI turbo)"} plus instruktionen "ange turbo/ej turbo". Modellen fyllde i den
     * parentes prompten bad om och tog motorfamiljen ur exemplet. Det är samma mönster som
     * MG5-fallet: <b>modellen agerar på namngivna exempel</b>, så ett exempel med ett
     * märkesspecifikt ord blir en mall som följer med till fel märke.
     *
     * <p>Exemplet är utbytt och beteckningarna uttryckligen förbjudna — men regeln står på
     * TVÅ ställen av samma skäl som utmärkelseskärpningen: en prompt kan ignoreras. Till
     * skillnad från förbrukning, hästkrafter och motoralternativ går växellådan inte att
     * verifiera mot {@code ice_consumption}, som inte lagrar den. Därför städning i stället
     * för ersättning.
     *
     * <p>En parentes behålls bara om den innehåller ett känt VÄXELLÅDEORD — "Automat (CVT)"
     * är vettigt, "(TSI turbo)" är det inte. Okänt innehåll faller bort, och det är rätt håll
     * att fela åt: kvar står alltid själva växellådan, och motorn visas ändå verifierad i
     * {@code engineOptions} och {@code horsepower}.
     */
    /**
     * Är bilen en REN elbil (alltså inte laddhybrid)?
     *
     * <p>Avgör om AI:ns fuelSpec ska strykas. En elbil har varken växellåda, motorvolym eller
     * l/100 km, men prompten är bara en instruktion: en Kia EV6 kom tillbaka med
     * "DSG-automatik" och fick den utskriven som spec. Laddhybriden behåller sin fuelSpec —
     * den HAR en förbränningsmotor med växellåda.
     *
     * <p>Saknas evSpec vet vi ingenting om drivlinan och rör då ingenting: hellre AI:ns
     * uppgift än en tom rad på en bensinbil vi inte har specar för.
     */
    static boolean arRenElbil(com.caradvice.model.EvSpecDto evSpec) {
        return evSpec != null && !"PHEV".equalsIgnoreCase(evSpec.carType());
    }

    /** "8-växlad automat", "automatlåda med 7 växlar", "DSG-låda". En eller två växlar finns på elbilar och rörs inte. */
    private static final Pattern FLERA_VAXLAR = Pattern.compile("(?iu)\\b(?:"
            + "(?:[3-9]|1\\d)[-‐‑–\\s]?(?:växlad|stegad|stegs)\\p{L}*(?:[-‐‑\\s]+(?:automat|växellåd|dsg|låd)\\p{L}*)*"
            + "|(?:automat|växellåd)\\p{L}*\\s+(?:med\\s+)?(?:[3-9]|1\\d)[-‐‑–\\s]?(?:växl|steg)\\p{L}*"
            + "|(?:dsg|s[\\s-]?tronic|geartronic|steptronic|powershift|tiptronic|cvt)(?:[-‐‑\\s]+(?:automat|växellåd|låd)\\p{L}*)?)(?![\\p{L}\\d])");

    /**
     * En elbil har en fast växel, men AI:n skrev "8-växlad automat" om en MG5 (2026-12-30). Fältet
     * för växellåda stryks redan, det här gäller den löpande texten. Kvar står "automat", som är sant.
     */
    static String utanVaxlar(String text) {
        if (text == null) return null;
        String ut = FLERA_VAXLAR.matcher(text).replaceAll("automat");
        return ut.equals(text) ? text : Character.toUpperCase(ut.charAt(0)) + ut.substring(1);
    }

    private static CarRecommendation utanVaxlar(CarRecommendation r) {
        return new CarRecommendation(r.title(), r.price(), utanVaxlar(r.whyRecommended()),
                r.pros() == null ? null : r.pros().stream().map(GroqService::utanVaxlar).toList(), utanVaxlar(r.con()),
                utanVaxlar(r.fitSummary()), utanVaxlar(r.expertOpinion()), r.safetyRating(), r.evSpec(), r.cargoSpec(),
                r.fuelSpec(), r.blocketPrice(), r.horsepower(), r.engineOptions());
    }

    /** Utan titel går märkeskontrollen inte att göra — då städas bara parenteserna. */
    static String rensaVaxellada(String gearbox) {
        return rensaVaxellada(gearbox, null);
    }

    /**
     * Som ovan, men fäller dessutom en växellådebeteckning som tillhör ett ANNAT märke.
     *
     * <p>Skarpt 2026-09-17: ett laddhybrid-SUV-sök gav <i>Volvo XC60 Recharge</i> växellådan
     * <b>"Automat DSG 7-växlad"</b>. DSG är VW-koncernens dubbelkoppling och XC60 har en
     * åttastegad Aisin — alltså exakt samma fel som "(TSI turbo)" gav 2026-08-14, men genom
     * en annan dörr: <b>beteckningen stod inline och inte i en parentes</b>, så
     * parentesstädningen ovan såg den aldrig.
     *
     * <p><b>Roten var återigen promptens eget exempel.</b> Listan över godkända strängar
     * slutade med "Automat DSG 7-växlad", så prompten förbjöd TSI vid namn samtidigt som den
     * delade ut DSG som mönster. Exemplen ÄR den operativa regeln. Exemplet är utbytt — och
     * regeln står nu på TVÅ ställen av samma skäl som förut: en prompt kan ignoreras.
     *
     * <p>Bara <b>entydigt märkesägda</b> beteckningar står i tabellen. DCT, EDC, CVT och AMT
     * är utelämnade med flit: de används av flera tillverkare, och att fälla dem hade tagit
     * bort riktig information. Känner vi inte igen märket i titeln rör vi ingenting — samma
     * fail open som resten av städningen.
     */
    static String rensaVaxellada(String gearbox, String title) {
        if (gearbox == null) return null;
        String rensad = PARENTES.matcher(gearbox)
                .replaceAll(m -> VAXELLADEORD.matcher(m.group(1)).find()
                        ? java.util.regex.Matcher.quoteReplacement(m.group(0)) : "");
        rensad = utanFrammandeLadebeteckning(rensad, title);
        rensad = utanVaxelantalPaPlanetvaxel(rensad, title);
        rensad = rensad.replaceAll("\\s{2,}", " ").trim();
        return rensad.isEmpty() ? null : rensad;
    }

    /** Märken vars hybrider och laddhybrider är planetväxlade: e-CVT, aldrig numrerade steg. */
    private static final java.util.Set<String> PLANETVAXELMARKEN =
            java.util.Set.of("toyota", "lexus", "honda");

    /** "8-växlad", "8 växlad", "8‑växlad" (U+2011) — samma smala bindestreck som bitit förut. */
    private static final java.util.regex.Pattern VAXELANTAL =
            java.util.regex.Pattern.compile("(?i)\\s*\\b\\d+\\s*[-\\u2011]?\\s*växlad\\b");

    /**
     * Stryker ett VÄXELANTAL på en planetväxlad hybrid.
     *
     * <p>Behövdes för att prompttexten inte räckte — <b>två försök i rad misslyckades</b>.
     * Först bad prompten om generiska former vid osäkerhet, och modellen började då defaulta
     * till "Automat 8-växlad" på allt; sedan namngavs typerna uttryckligen ("en planetväxlad
     * hybrid har CVT, skriv aldrig ett växelantal på en sådan"), och nästa skarpa sökning gav
     * ändå <i>Toyota RAV4 Plug-in</i> växellådan <b>"Automat 8-växlad"</b>. Bilen har e-CVT.
     * Samma lärdom som drivmedels-, familje-, SUV- och budgetvakterna: en promptregel är ett
     * önskemål, och den regel som ska hålla måste stå i kod.
     *
     * <p><b>Vi skriver inte dit "CVT".</b> Att stryka siffran lämnar "Automat", som är sant om
     * varenda en av dem — att fylla i typen hade varit att byta AI:ns gissning mot vår egen.
     * Säger modellen själv "Automat CVT" står det kvar orört: strängen bär inget växelantal.
     *
     * <p>Regeln är smal på TVÅ villkor samtidigt: märket måste vara ett av de tre som bygger
     * planetväxlade hybrider, och titeln måste själv säga att bilen ÄR en hybrid. Utan
     * drivlineord i titeln rör vi ingenting — "Toyota Corolla (2022)" finns som både
     * bensinbil med riktig växellåda och hybrid, och ett fel här hade tagit bort en sann siffra.
     */
    private static String utanVaxelantalPaPlanetvaxel(String gearbox, String title) {
        if (title == null || title.isBlank()) return gearbox;
        String rent = CarTitle.stripYear(title);
        String marke = rent.trim().split("\\s+")[0].toLowerCase(java.util.Locale.ROOT);
        if (!PLANETVAXELMARKEN.contains(marke)) return gearbox;
        String drivlina = ExpertInsightService.drivetrainOf(ExpertInsightService.flattenSpaces(rent));
        if (!"hev".equals(drivlina) && !"phev".equals(drivlina)) return gearbox;
        java.util.regex.Matcher m = VAXELANTAL.matcher(gearbox);
        if (!m.find()) return gearbox;
        log.warn("Växellådan \"{}\" bär ett växelantal på en planetväxlad {}-hybrid ({}) — "
                + "siffran stryks, e-CVT har inga steg.", gearbox, marke, title);
        return m.replaceAll("");
    }

    /** Växellådebeteckningar som ÄGS av ett märke, och märkena de hör till. */
    private static final Map<String, java.util.Set<String>> LADEBETECKNINGAR = Map.of(
            "dsg",         java.util.Set.of("volkswagen", "vw", "skoda", "škoda", "seat", "cupra", "audi"),
            "geartronic",  java.util.Set.of("volvo"),
            "steptronic",  java.util.Set.of("bmw"),
            "powershift",  java.util.Set.of("ford"),
            "multitronic", java.util.Set.of("audi"),
            "xtronic",     java.util.Set.of("nissan"),
            "pdk",         java.util.Set.of("porsche"),
            "tiptronic",   java.util.Set.of("porsche", "audi", "volkswagen", "vw"));

    private static String utanFrammandeLadebeteckning(String gearbox, String title) {
        if (title == null || title.isBlank()) return gearbox;
        String marke = CarTitle.stripYear(title).trim().split("\\s+")[0].toLowerCase(java.util.Locale.ROOT);
        String ut = gearbox;
        for (Map.Entry<String, java.util.Set<String>> e : LADEBETECKNINGAR.entrySet()) {
            if (e.getValue().contains(marke)) continue;              // beteckningen hör hemma
            java.util.regex.Pattern p = java.util.regex.Pattern.compile(
                    "(?i)\\s*\\b" + java.util.regex.Pattern.quote(e.getKey()) + "\\b");
            if (p.matcher(ut).find()) {
                log.warn("Växellådan \"{}\" bär {} som tillhör {} — inte {}. Beteckningen stryks.",
                        gearbox, e.getKey().toUpperCase(java.util.Locale.ROOT),
                        String.join("/", e.getValue()), marke);
                ut = p.matcher(ut).replaceAll(" ");
            }
        }
        return ut;
    }

    private static final java.util.regex.Pattern PARENTES =
            java.util.regex.Pattern.compile("\\s*\\(([^)]*)\\)");
    private static final java.util.regex.Pattern VAXELLADEORD = java.util.regex.Pattern.compile(
            "(?i)\\b(cvt|e-cvt|dsg|dct|edc|imt|amt|automat\\w*|manuell\\w*|geartronic|powershift|"
            + "steptronic|tiptronic|multitronic|xtronic|s.tronic|pdk|zf|varierbar)\\b");

    boolean evSpecHorInteHit(String title) {   // paketprivat: testet läser den direkt
        String rent = CarTitle.stripYear(title == null ? "" : title);
        String drivetrain = ExpertInsightService.drivetrainOf(rent);
        if ("ev".equals(drivetrain) || "phev".equals(drivetrain)) return false;
        if (Laddhybrid.ar(rent) || LADDBAR_VARIANT.matcher(rent.toLowerCase()).find()) return false;
        if ("hev".equals(drivetrain)) return true;   // självladdande hybrid — ingen sladd
        try {
            IceConsumptionService.Variant v = iceConsumptionService.consumptionForTitle(title, null, null);
            if (v == null) return false;             // ingen förbränningsträff — inget bevis, behåll
            return !"laddhybrid".equalsIgnoreCase(v.fuel());
        } catch (Exception e) {
            return false;
        }
    }

    /** Märkesnamn för den laddbara varianten. Se {@link #evSpecHorInteHit}. */
    private static final java.util.regex.Pattern LADDBAR_VARIANT =
            java.util.regex.Pattern.compile("\\b(recharge|e-tense|4xe|e-tech)\\b");

    private boolean isNonEv(String title) {
        String drivetrain = ExpertInsightService.drivetrainOf(CarTitle.stripYear(title == null ? "" : title));
        if ("hev".equals(drivetrain) || "phev".equals(drivetrain) || "ice".equals(drivetrain)) return true;
        if (drivetrain != null) return false; // "ev" — titeln säger det själv
        try {
            // ice_consumption prövas FÖRE ev_spec. Omvänd ordning släppte igenom tvetydiga
            // namn: live 2026-08-09 gav ett elbilssök "Kia Niro (2021)", som finns som HEV,
            // PHEV och elbil. ev_spec:s fuzzy-matchning slog mot "Kia Niro EV" och godkände
            // raden innan hybridträffen ens provades.
            //
            // Ett namn som finns som förbränning eller hybrid fälls därför även om det OCKSÅ
            // finns som elbil. En titel utan drivlineord pekar inte ut någon av varianterna,
            // och tvetydigheten är skadlig i sig: Blocket-uppslaget matchar då hybridannonser
            // och kortet får fel prisbild. Rätt svar är "Kia Niro EV", inte "Kia Niro".
            if (iceConsumptionService.consumptionForTitle(title, null, null) != null) return true;
            return false;   // varken drivlineord eller förbränningsträff — inget bevis, släpp igenom
        } catch (Exception e) {
            return false;
        }
    }

    /**
     * Ett sista försök där de fällda bilarna pekas ut vid namn och regeln upprepas som en
     * instruktion. Exakt samma grepp som budgetomförsöket (`retryWithinBudget`), och skälet är
     * detsamma: omförsöket i {@code parseWithRetry} skickar bara om SAMMA prompt till
     * reservmodellen utan att säga vad som var fel, och får därför ofta samma fel igen.
     *
     * <p>Görs bara när alternativet är ett felmeddelande — alltså när ingen bil alls klarade
     * regeln i vare sig första svaret eller omförsöket. Skarpt fall 2026-08-09: elbil för
     * 175 000 kr gav enbart hybrider i båda omgångarna, och användaren fick HTTP 500 fast det
     * finns gott om elbilar i det prisläget.
     *
     * <p>Fail open: misslyckas även det här returneras tom lista och felet går ut som förut.
     */
    private List<CarRecommendation> retryAfterRuleViolation(
            String systemPrompt, String prompt, RuleViolationException violation,
            java.util.function.Consumer<List<CarRecommendation>> validator) {
        if (violation.avvisade().isEmpty() || violation.rattelse() == null) return List.of();
        log.warn("Regelbrott utan räddningsbara bilar ({}) — rättelseförsök", violation.getMessage());
        String skarptPrompt = prompt + String.format("""

                VIKTIGT — FÖRRA FÖRSÖKET BRÖT MOT KRAVEN: %s. %s
                Föreslå tre ANDRA bilar som uppfyller kravet.
                """, String.join(", ", violation.avvisade()), violation.rattelse());
        try {
            Map<String, Object> body = jsonCallBody(model, 0.3, systemPrompt, skarptPrompt);
            Map<String, Object> fallback = jsonCallBody(chatModel, 0.3, systemPrompt, skarptPrompt);
            Map<String, Object> reserve = jsonCallBody(reserveModel, 0.3, systemPrompt, skarptPrompt,
                    RETRY_MAX_TOKENS);
            HttpResponse<String> response = callGroqWithFallback(body, fallback, reserve);
            if (response.statusCode() != 200) return List.of();
            List<CarRecommendation> parsed = extractAndParse(response, "getRecommendation (rättelse)");
            try {
                validator.accept(parsed);
                return parsed;
            } catch (RuleViolationException e) {
                return keepPassingCars(e, validator);
            }
        } catch (Exception e) {
            log.warn("Rättelseförsöket misslyckades: {}", e.getMessage());
            return List.of();
        }
    }

    /**
     * Samma fel, men med vad användaren faktiskt kan ändra. "Försök igen" är ett dåligt råd när
     * samma sökning misslyckas varje gång: elbil + 225 000 kr + 5 passagerare gav HTTP 500 i tre
     * försök av tre 2026-08-09, medan fyra passagerare gick igenom direkt. Orsaken skrivs inte
     * om — den varierar mellan avhuggen JSON och overifierbar modell, och gissas inte här.
     */
    static RuntimeException medRadOmKriterier(RuntimeException e) {
        // Rate limit får ALDRIG rådet om kriterierna. Det är inte bara onödigt utan aktivt
        // vilseledande: sökningen var korrekt, taket släpper av sig självt, och att sänka
        // kraven hjälper inte. Skarpt fall 2026-08-10 — användaren fick "AI-svaret blev
        // ofullständigt ... prova högre budget" och samma sökning gick igenom direkt efteråt.
        if (e instanceof RateLimitedException) return e;
        return new RuntimeException(e.getMessage()
                + " Kriterierna kan vara för snäva — prova högre budget, färre passagerare"
                + " eller ett annat drivmedel.");
    }

    /**
     * Groq svarade 429 — appen har slagit i minutkvoten, inte i något användaren gjort.
     *
     * <p>Egen typ och inte bara en text, eftersom {@link #medRadOmKriterier} måste kunna skilja
     * fallet från de andra: rådet "prova högre budget, färre passagerare" är fel svar på ett
     * tak som släpper av sig självt om en minut.
     */
    public static class RateLimitedException extends RuntimeException {
        /**
         * Sekunder tills taket släpper, ur Groqs eget svar. 0 = okänt.
         *
         * <p>Behövs för att gränssnittet ska kunna räkna NER i stället för att bara säga "vänta
         * en stund": knappen låses lika länge som taket faktiskt varar, och då kan det andra
         * klicket inte bli ett fel. Ett tal och inte en text, eftersom mottagaren räknar med det.
         */
        private final int retryAfterSeconds;

        RateLimitedException(String message) {
            this(message, 0);
        }

        RateLimitedException(String message, int retryAfterSeconds) {
            super(message);
            this.retryAfterSeconds = retryAfterSeconds;
        }

        public int retryAfterSeconds() { return retryAfterSeconds; }
    }

    /**
     * De bilar som klarar ALLA regler, ur ett svar som brutit mot minst en.
     *
     * <p>Vakterna körs i kedja och den första som fäller avbryter resten, så listan i undantaget
     * är bara rensad från det regelbrottet. En overifierbar modell kan alltså plockas bort medan
     * en hybrid står kvar i ett elbilssök. Därför körs kedjan om på det som blev kvar tills den
     * går ren — varje varv tar bort minst en bil, så loopen avslutas alltid.
     */
    private static List<CarRecommendation> keepPassingCars(
            RuleViolationException violation, java.util.function.Consumer<List<CarRecommendation>> validator) {
        List<CarRecommendation> kvar = violation.kvar();
        while (!kvar.isEmpty()) {
            try {
                validator.accept(kvar);
                return kvar;
            } catch (RuleViolationException e) {
                kvar = e.kvar();
            }
        }
        return List.of();
    }

    /**
     * Regelvakterna för ett rekommendationssvar, byggda på ETT ställe. Budgetomförsöket var
     * annars en oskyddad andra dörr: dess svar går rakt in i det sammanslagna resultatet utan
     * att ha mött någon vakt, och det är just vid låg budget — där omförsöket utlöses — som
     * drivmedelsbrotten dök upp.
     */
    private java.util.function.Consumer<List<CarRecommendation>> validatorFor(CarPreferences prefs) {
        java.util.function.Consumer<List<CarRecommendation>> validator = this::requireKnownModels;
        validator = validator.andThen(GroqService::requireRealisticModelYears);
        if (requiresFamilySizedCar(prefs)) validator = validator.andThen(GroqService::requireFamilySizedCars);
        if (requiresSuvShapedCar(prefs)) validator = validator.andThen(GroqService::requireSuvShapedCars);
        if (fuelIntent(prefs.fuelType(), prefs.carCategory()).pureEv())
            validator = validator.andThen(this::requirePureEvCars);
        if (fuelIntent(prefs.fuelType(), prefs.carCategory()).phev())
            validator = validator.andThen(GroqService::requirePhevCars);
        if (requiresIceCar(prefs)) validator = validator.andThen(GroqService::requireIceCars);
        String drivmedel = kravtDrivmedel(prefs);
        if (drivmedel != null) validator = validator.andThen(p -> requireDrivmedel(p, drivmedel));
        String vaxellada = transmissionIntent(prefs);
        if (vaxellada != null) validator = validator.andThen(p -> requireTransmissionCars(p, vaxellada));
        if (prefs.minCargoLiters() != null && prefs.minCargoLiters() > 0) {
            int krav = prefs.minCargoLiters();
            validator = validator.andThen(p -> requireCargoCapacity(p, krav));
        }
        if (harGolvvakt(prefs)) {
            int budget = prefs.budget();
            validator = validator.andThen(p -> requireAffordableModels(p, budget));
        }
        return validator;
    }

    /**
     * Skarpt läge: fäller bilar vars UPPMÄTTA begagnatgolv ligger över budgettaket.
     *
     * <p>Byggd efter två live-sökningar 2026-08-10 där prompttexten inte räckte: elbil +
     * 200 000 kr gav Kia EV6 (golv 317 000) båda gångerna, tillsammans med Ioniq 5 och Enyaq —
     * alla långt över taket, och alla med sitt golv utskrivet i samma prompt. Vakten är alltså
     * inte en dubblett av {@code exceedsBudgetCeiling}: den kör FÖRE Blocket-uppslaget, på ren
     * kunskap om modellen, och hinner därför utlösa ett omförsök som pekar ut både de fällda
     * bilarna och vilka modeller som faktiskt ryms.
     *
     * <p>Gäller bara begagnatsök: golven är begagnatpriser, så ett nybilssök eller en
     * leasingförfrågan mäts mot fel tal och lämnas åt {@code exceedsBudgetCeiling}. Okänd modell
     * släpps igenom — tabellen är en handfull mätta modeller, inte en marknadsöversikt.
     */
    static void requireAffordableModels(List<CarRecommendation> parsed, int budgetKr) {
        int tak = budgetKr + BUDGET_CEILING_MARGIN_KR;
        List<CarRecommendation> kvar = new ArrayList<>();
        List<String> avvisade = new ArrayList<>();
        for (CarRecommendation r : parsed) {
            Integer golv = floorForTitle(r.title());
            if (golv != null && golv > tak) avvisade.add(r.title() + " (golv " + golv + " kr)");
            else kvar.add(r);
        }
        if (avvisade.isEmpty()) return;

        String raryms = EV_PRICE_FLOOR_KR.entrySet().stream()
                .filter(e -> e.getValue() <= tak)
                .map(Map.Entry::getKey)
                .collect(java.util.stream.Collectors.joining(", "));
        log.warn("AI föreslog bil(ar) vars begagnatgolv överstiger {} kr: {} — {} bil(ar) kvar",
                tak, String.join(", ", avvisade), kvar.size());
        throw new RuleViolationException(
                "AI:n föreslog bilar som inte går att köpa för budgeten. Försök igen.", kvar, avvisade,
                "Modellens billigaste exemplar måste rymmas under " + tak + " kr."
                + (raryms.isBlank() ? "" : " Modeller som gör det: " + raryms + "."));
    }

    /**
     * Kraven som faktiskt begränsade sökningen, i klartext — underlag för banderollen när
     * färre än tre kort blev kvar.
     *
     * <p>Prompten kräver exakt tre bilar, men regelvakterna får fälla: live 2026-08-10 gav
     * familjeelbil + 400 l + 200 000 kr ett enda kort (MG5), vilket var helt korrekt — MG4
     * (363 l) och Niro EV (349 l) klarade inte bagagekravet. Utan förklaring läser ett ensamt
     * kort som att appen krånglar i stället för som ett svar på en hård fråga. Samma resonemang
     * som budgetbanderollen bygger på, men den täcker bara prisfallet.
     *
     * <p>Listan byggs ur {@link CarPreferences} och inte ur vakternas utfall: vilka vakter som
     * fällde vad är borta när svaret sätts ihop, medan kraven användaren ställde alltid finns
     * kvar — och det är dem hen kan lätta på.
     */
    public static List<String> activeConstraints(CarPreferences prefs) {
        List<String> krav = new ArrayList<>();
        if (fuelIntent(prefs.fuelType(), prefs.carCategory()).pureEv()) krav.add("ren elbil");
        if (prefs.minCargoLiters() != null && prefs.minCargoLiters() > 0)
            krav.add("minst " + prefs.minCargoLiters() + " liter bagage");
        if (requiresFamilySizedCar(prefs)) krav.add("familjestor bil");
        // Utan raden läser ett SUV-sök som gav två kort som att appen krånglar: banderollen
        // räknade upp "ren elbil, automat, högst 430 000 kr" medan det var SUV-spärren som
        // fällde det tredje kortet. Mätt live 2026-08-22, direkt efter att spärren deployats.
        if (requiresSuvShapedCar(prefs)) krav.add("SUV (hög bil)");
        if (!prefs.newCar() && prefs.maxAgeYears() != null)
            krav.add("högst " + prefs.maxAgeYears() + " år gammal");
        if (prefs.transmission() != null && !prefs.transmission().isBlank()
                && !"spelar ingen roll".equals(prefs.transmission()))
            krav.add(prefs.transmission());
        // Tusentalsavgränsare som överallt annars i appen — "230000 kr" läser som ett fel.
        // Locale.ROOT av samma skäl som i golvlistan: svensk locale ger hårt mellanslag.
        //
        // TAKET MÅSTE VARA SAMMA TAK SOM exceedsBudgetCeiling MÄTER MOT, och i leasingläge är
        // det ett ANNAT: marginalen är 500 kr/mån, inte 30 000 kr, och enheten är kr/mån.
        // Raden hade bara köpvarianten, och skarpt 2026-09-20 sa banderollen därför
        // "högst 35 000 kr" till en användare som sökt laddhybrid för 5 000 kr/mån. Talet var
        // varken budgeten, taket eller ens rätt enhet — en förklaring som ljuger om siffran gör
        // ett tunt svar obegripligt i stället för begripligt, vilket är hela radens uppgift.
        boolean leasing = "leasing".equals(prefs.budgetType());
        int tak = prefs.budget() + (leasing ? LEASING_CEILING_MARGIN_KR : BUDGET_CEILING_MARGIN_KR);
        krav.add("högst " + String.format(java.util.Locale.ROOT, "%,d", tak).replace(',', ' ')
                + (leasing ? " kr/mån" : " kr"));
        return krav;
    }

    /**
     * Kandidatlistan för en låg budget — de mätta elbilsmodeller som faktiskt ryms.
     *
     * <p>Byggd efter att golvvakten börjat bita men gjort svaret tunnare i stället för bättre:
     * live 2026-08-10 föll EV6, Ioniq 5 och Enyaq korrekt, men omförsöket fyllde inte på till
     * tre och båda sökningarna gav **ett** kort. Vakten säger vad som är fel; den här raden
     * säger vad som är rätt, och den säger det i FÖRSTA prompten i stället för som
     * tillrättavisning efteråt. Samma data ur {@link #EV_PRICE_FLOOR_KR}, andra tidpunkt.
     *
     * <p>Tom sträng när listan inte tillför något: när användaren inte söker elbil (golven är
     * elbilsgolv), i nybils- och leasingläge (fel prisunderlag) och när budgeten rymmer hela
     * tabellen ändå — då är listan bara brus som kostar tokens.
     */
    static String affordableModelsLine(CarPreferences prefs) {
        if (!harGolvvakt(prefs)) return "";
        if (!fuelIntent(prefs.fuelType(), prefs.carCategory()).pureEv()) return "";
        int tak = prefs.budget() + BUDGET_CEILING_MARGIN_KR;

        List<String> ryms = EV_PRICE_FLOOR_KR.entrySet().stream()
                .filter(e -> e.getValue() <= tak)
                .map(e -> e.getKey() + " (fr. " + String.format(java.util.Locale.ROOT, "%,d", e.getValue())
                        .replace(',', ' ') + ")")
                .toList();
        List<String> over = EV_PRICE_FLOOR_KR.entrySet().stream()
                .filter(e -> e.getValue() > tak)
                .map(Map.Entry::getKey)
                .toList();
        if (ryms.isEmpty()) return "";

        // RYMS HELA TABELLEN fick raden falla bort ända till 2026-08-28, med motiveringen att
        // den då bara var brus som kostade tokens. Skarpt fall samma dag: budget 350 000 kr,
        // elbil — taket blev 380 000 och tabellens dyraste golv är Kia EV6 på 317 000, alltså
        // var `over` tom och HELA styrningen avstängd. Svaret blev Nissan Leaf (golv 70 000)
        // och Hyundai Kona Electric. Styrningen försvann alltså precis vid de budgetar där
        // frågan inte längre är "vad har jag råd med" utan "vad ska jag välja".
        //
        // Vid hög budget skickas därför en KORT rad om budgetens övre del i stället för hela
        // tabellen — brusinvändningen var riktig, det var slutsatsen som var fel.
        String ovreDel = ovreDelenAvBudgeten(prefs.budget());
        if (over.isEmpty()) return ovreDel;

        return " " + GOLVLISTA_MARKOR + " (uppmätta begagnatgolv, billigaste exemplar): "
                + String.join(", ", ryms) + ". Utgå från dessa. Följande ligger ÖVER taket "
                + tak + " kr och kastas av kontrollen även om de passar profilen i övrigt: "
                + String.join(", ", over) + "." + ovreDel;
    }

    /** Elbilar som är familjestora, i den ordning de ska föreslås: mest bagage för pengarna först. */
    private static final List<String> FAMILJE_ELBILAR = List.of("MG5", "Skoda Enyaq", "Volkswagen ID.4",
            "Hyundai Ioniq 5", "Kia EV6", "Tesla Model 3", "Polestar 2", "MG4", "Kia Niro EV");
    private static final int FAMILJE_ELBILAR_MAX = 4;

    /**
     * De familjestora elbilarna i en familjebilssökning där drivmedlet är öppet eller el.
     *
     * <p>{@link #affordableModelsLine} gäller bara rena elbilssökningar. Den som valde Familjebil,
     * 200 000 kr och lät drivmedlet vara öppet fick därför en prompt utan ett enda elbilspris, och
     * MG5 (elkombi från 180 000 kr) föreslogs aldrig. Utan laddbox får ett förslag vara en elbil,
     * och {@link #laddningUtanBox} ber om bilar som inte laddas till de andra två.
     *
     * <p>Laddbox hemma sätter drivmedlet till el i formuläret. Prislistan ensam gav då MG ZS EV,
     * ID.3 och Niro för 200 000 kr, men inte MG5 som har mest bagage av dem.
     */
    static String familjeElbilarLine(CarPreferences prefs) {
        String drivmedel = prefs.fuelType();
        boolean oppet = drivmedel == null || drivmedel.isBlank() || "spelar ingen roll".equals(drivmedel);
        FuelIntent avsikt = fuelIntent(drivmedel, prefs.carCategory());
        if (!(oppet || avsikt.pureEv()) || !harGolvvakt(prefs) || !requiresFamilySizedCar(prefs)
                || requiresSuvShapedCar(prefs) || avsikt.phev()) return "";
        int minst = (int) Math.round(prefs.budget() * BUDGET_OVRE_DEL_ANDEL);
        int tak = prefs.budget() + BUDGET_CEILING_MARGIN_KR;
        List<String> ryms = FAMILJE_ELBILAR.stream()
                .filter(namn -> EV_PRICE_FLOOR_KR.get(namn) >= minst && EV_PRICE_FLOOR_KR.get(namn) <= tak)
                .limit(FAMILJE_ELBILAR_MAX)
                .map(namn -> namn + " (fr. " + String.format(java.util.Locale.ROOT, "%,d", EV_PRICE_FLOOR_KR.get(namn))
                        .replace(',', ' ') + ")")
                .toList();
        if (ryms.isEmpty()) return "";
        if (avsikt.pureEv())
            return " FAMILJESTORA ELBILAR I BUDGETEN, mest bagage för pengarna först: " + String.join(", ", ryms)
                    + ". Minst två av de tre förslagen ska komma härifrån, och den första ska vara med om inget i"
                    + " profilen talar emot den.";
        return " ELBILAR SOM RYMS (uppmätta begagnatpriser): " + String.join(", ", ryms)
                + (prefs.hasCharger()
                    ? ". Laddbox finns och drivmedlet är öppet, så ett av de tre förslagen ska vara en av dessa."
                    : ". Exakt ETT av de tre förslagen ska vara en av dessa. Laddbox saknas, så skriv i dess"
                      + " \"fitSummary\" att den laddas på publika laddare.")
                + " Välj den första om inget i profilen talar emot den.";
    }

    /** Golvet räknat som andel av budgeten: modeller häröver hör hemma i budgetens övre del. */
    static final double BUDGET_OVRE_DEL_ANDEL = 0.60;
    /** Under den här andelen av budgeten är modellen ett billigare alternativ, inte ett svar. */
    static final double BUDGET_LANGT_UNDER_ANDEL = 0.35;

    /**
     * Vilka modeller som hör hemma i budgetens övre del, och vilka som är för billiga för att
     * vara mer än ett prisvärt alternativ.
     *
     * <p>Golven är BILLIGASTE ANNONS, inte vad budgeten köper: en Enyaq med golv 279 000 kr är
     * rätt bil för 350 000 — man får bara en nyare och bättre utrustad. Därför säger raden
     * inget om exakta priser, bara vilken ände av tabellen frågan gäller.
     *
     * <p>Tom sträng när uppdelningen inte säger något: utan billiga modeller finns inget att
     * varna för, och utan dyra finns inget att peka på.
     */
    static String ovreDelenAvBudgeten(int budgetKr) {
        int ovreGrans = (int) Math.round(budgetKr * BUDGET_OVRE_DEL_ANDEL);
        int langtUnder = (int) Math.round(budgetKr * BUDGET_LANGT_UNDER_ANDEL);
        List<String> ovre = EV_PRICE_FLOOR_KR.entrySet().stream()
                .filter(e -> e.getValue() >= ovreGrans && e.getValue() <= budgetKr + BUDGET_CEILING_MARGIN_KR)
                .sorted(Map.Entry.<String, Integer>comparingByValue().reversed())
                .map(Map.Entry::getKey)
                .toList();
        List<String> billiga = EV_PRICE_FLOOR_KR.entrySet().stream()
                .filter(e -> e.getValue() < langtUnder)
                .map(Map.Entry::getKey)
                .toList();
        if (ovre.isEmpty() || billiga.isEmpty()) return "";
        return " UTNYTTJA BUDGETEN: dessa ligger i budgetens övre del och är förstahandsval — "
                + String.join(", ", ovre) + ". Följande är byggda för en betydligt lägre budget"
                + " och får vara HÖGST ETT av tre förslag, aldrig hela svaret: "
                + String.join(", ", billiga) + ".";
    }

    /**
     * Golvvakten gäller bara begagnatsök — golven är begagnatpriser, så ett nybilssök eller en
     * leasingförfrågan mäts mot fel tal och lämnas åt {@code exceedsBudgetCeiling}, som redan
     * hanterar båda lägena med egna referenser (nypris respektive kr/mån).
     */
    static boolean harGolvvakt(CarPreferences prefs) {
        return !prefs.newCar() && !"leasing".equals(prefs.budgetType());
    }

    /** Golvet för titelns modell, eller null när modellen inte är mätt. Mest specifika namnet vinner. */
    static Integer floorForTitle(String title) {
        if (title == null) return null;
        Set<String> ord = modelTokens(CarTitle.stripYear(title));
        // "Renault Megane E-Tech" finns även som laddhybrid, från 159 800 kr.
        if (ord.contains("phev") || ord.contains("plug") || ord.contains("hybrid")) return null;
        return EV_PRICE_FLOOR_KR.entrySet().stream()
                .filter(e -> ord.containsAll(modelTokens(e.getKey())))
                .max(java.util.Comparator.comparingInt(e -> modelTokens(e.getKey()).size()))
                .map(Map.Entry::getValue)
                .orElse(null);
    }

    /**
     * Skarpt läge: bagagekravet från formuläret, kontrollerat mot {@code cargo_spec}.
     *
     * <p>Faller bara på POSITIVT bevis — en uppmätt normalvolym under kravet. En bil vi inte
     * mätt släpps igenom, av samma skäl som drivmedelsvakten gör det: tabellen hade 243 rader
     * den 2026-08-10 mot modell-whitelistens ~700, så att kasta det omätta hade tagit fler bra
     * bilar än dåliga och gett två kort i stället för tre. Kortets bagagechip visar "–" för de omätta, så det
     * syns vilka som är overifierade.
     *
     * <p>Mätt på NORMALvolymen (baksätet uppfällt). Maxvolymen är nästan tre gånger så stor —
     * MG5 lastar 578 l normalt och 1 456 l med nedfällt säte — så fel kolumn hade gjort kravet
     * verkningslöst.
     */
    void requireCargoCapacity(List<CarRecommendation> parsed, int minLiters) {
        List<CarRecommendation> kvar = new ArrayList<>();
        List<String> avvisade = new ArrayList<>();
        for (CarRecommendation r : parsed) {
            Integer liter = null;
            try {
                CargoSpecDto cs = cargoSpecService.formatForTitle(r.title());
                if (cs != null && cs.cargoLiters() > 0) liter = cs.cargoLiters();
            } catch (Exception ignored) {}   // specuppslaget får aldrig fälla hela svaret
            if (liter != null && liter < minLiters) avvisade.add(r.title() + " (" + liter + " l)");
            else kvar.add(r);
        }
        if (avvisade.isEmpty()) return;
        log.warn("AI föreslog bil(ar) under bagagekravet {} l: {} — {} bil(ar) kvar",
                minLiters, String.join(", ", avvisade), kvar.size());
        throw new RuleViolationException(
                "AI:n föreslog en bil med för litet bagageutrymme. Försök igen.", kvar, avvisade,
                "Alla bilar måste ha minst " + minLiters + " liter bagageutrymme med baksätet"
                + " uppfällt. Välj en rymligare kaross — kombi eller SUV i stället för halvkombi.");
    }

    /**
     * Skarpt läge: kräver att varje rekommenderad titel matchar minst en känd modell ur
     * cargo_spec/ev_spec/ice_consumption (~700+ modeller, byggda av buildKnownModelTokenSets).
     * Matchning är ordmängd-delmängd i endera riktningen — samma mönster som
     * WebInsightScraperService.sameCar — så trimvarianter som "Toyota Corolla Touring Sports"
     * mot databasens "Toyota Corolla" godkänns, men rena påhitt som "Volvo C70" eller
     * "Fiat Multiplina" fångas. Whitelisten är inte uttömmande (mycket ovanliga varianter kan
     * saknas) så ett regelbrott triggar bara omförsöket i parseWithRetry, precis som de andra
     * regelvakterna ovan — inte ett permanent avslag.
     */
    private void requireKnownModels(List<CarRecommendation> parsed) {
        List<Set<String>> known = knownModelTokenSets;
        if (known.isEmpty()) return; // whitelisten inte laddad än — släpp igenom hellre än att fälla korrekt
        List<CarRecommendation> kvar = new ArrayList<>();
        List<String> avvisade = new ArrayList<>();
        for (CarRecommendation r : parsed) {
            String name = r.title() == null ? "" : CarTitle.stripYear(r.title());
            Set<String> titleTokens = modelTokens(name);
            boolean matched = titleTokens.size() < 2
                    || known.stream().anyMatch(k -> titleTokens.containsAll(k) || k.containsAll(titleTokens));
            if (matched) kvar.add(r);
            else avvisade.add(r.title());
        }
        if (avvisade.isEmpty()) return;
        log.warn("AI föreslog modell(er) som inte kunde verifieras mot databasen: {} — {} bil(ar) kvar",
                String.join(", ", avvisade), kvar.size());
        throw new RuleViolationException("AI:n föreslog en bilmodell som inte kunde verifieras. Försök igen.",
                kvar, avvisade,
                "Föreslå bara modeller som verkligen finns på den svenska marknaden."
                + " Hitta ALDRIG på modellnamn eller versioner.");
    }

    private List<CarRecommendation> convertRecommendations(JsonNode node) {
        try {
            List<CarRecommendation> raw = mapper.convertValue(
                    node, mapper.getTypeFactory().constructCollectionType(List.class, CarRecommendation.class));
            return raw == null ? null : raw.stream().map(GroqService::withNormalizedTitle).toList();
        } catch (JacksonException e) {
            log.warn("AI recommendations did not match expected schema: {}", e.getMessage());
            return null;
        }
    }

    /**
     * Titeln städad till "Märke Modell (år)" innan något annat rör den. Enda stället — allt
     * nedströms (Blockets årsfilter, dedupen, nyprisuppslaget, leasingmatchningen och
     * årsmodellvakten) läser årtalet ur titeln och tappade det tyst när AI:n skrev det i mitten.
     */
    private static CarRecommendation withNormalizedTitle(CarRecommendation r) {
        String stadad = CarTitle.normalize(r.title());
        if (stadad == null || stadad.equals(r.title())) return r;
        log.info("Titeln städad: \"{}\" → \"{}\"", r.title(), stadad);
        return new CarRecommendation(stadad, r.price(), r.whyRecommended(), r.pros(), r.con(),
                r.fitSummary(), r.expertOpinion(), r.safetyRating(), r.evSpec(), r.cargoSpec(),
                r.fuelSpec(), r.blocketPrice(), r.horsepower(), r.engineOptions());
    }
//Ettikettskaparen pipe sammanslagen sträng
    /**
     * Körsträckan avrundad till närmaste 1 000 km — bara för cachenyckeln, aldrig för prompten.
     *
     * <p>Fältet {@code ca-km} är ett sifferfält i MIL med {@code step="1"}, och backenden
     * multiplicerar med 10. Två sökningar som skiljer sig på tio kilometer om året fick alltså
     * olika nyckel och kostade var sitt Groq-anrop — 1 243 mil och 1 244 mil är samma bil-behov
     * och samma svar, men var två helt separata anrop mot minuttaket.
     *
     * <p>Motsatsen till bagagefällan i nyckeln nedan, inte samma sak: bagagekravet var en
     * ändring användaren gör FÖR att se en annan lista, medan tio kilometer om året inte kan
     * ändra vilken bil som passar. Budgeten bucketas INTE — reglaget har redan {@code
     * step="25000"} och är grovkornigt av sig självt.
     */
    static int kmBucket(int kmPerYear) {
        return Math.round(kmPerYear / 1000f) * 1000;
    }

    String buildCacheKey(CarPreferences prefs) {
        return prefs.budget() + "|" + prefs.carCategory() + "|" + prefs.hasCharger() + "|" +
               kmBucket(prefs.kmPerYear()) + "|" + prefs.usage() + "|" + prefs.passengers() + "|" + prefs.newCar() +
               // Årsmodellen på en ny bil följer året, så svaret får inte leva kvar i nästa
               (prefs.newCar() || "leasing".equals(prefs.budgetType()) ? "-" + java.time.Year.now().getValue() : "") + "|" +
               (prefs.fuelType() != null ? prefs.fuelType() : "") + "|" +
               (prefs.transmission() != null ? prefs.transmission() : "") + "|" +
               (prefs.budgetType() != null ? prefs.budgetType() : "köp") + "|" +
               (prefs.maxAgeYears() != null ? prefs.maxAgeYears() : "") + "|" +
               // Utan bagagekravet i nyckeln svarar cachen med den förra sökningens bilar när
               // bara kravet ändrats — och det är just den ändringen användaren vill se effekten av
               (prefs.minCargoLiters() != null ? prefs.minCargoLiters() : "") +
               // Nästa omgång på samma sökning ska ge andra bilar
               (prefs.undvik().isEmpty() ? "" : "|utan:" + String.join(",", prefs.undvik().stream().sorted().toList()));
    }

    /**
     * Väntetiden i SEKUNDER ur Groqs 429-svar ("try again in 24.51s", "try again in 2m59.56s").
     * 0 när svaret inte säger något.
     *
     * <p>Egen metod bredvid {@link #parseRetryTime}, som avrundar UPPÅT till hela minuter:
     * "24,5 sekunder" blev där "1 minut". Det duger som text i ett dagsgränsmeddelande men
     * inte som väntetid — varken serverns egen paus eller knappens nedräkning ska ljuga på
     * halvminuten, och det är just den halvminuten användaren klickar i.
     */
    static int parseRetrySeconds(String body) {
        try {
            Matcher m = Pattern.compile("try again in (?:(\\d+)m)?([\\d.]+)s").matcher(body);
            if (!m.find()) return 0;
            int minutes = m.group(1) != null ? Integer.parseInt(m.group(1)) : 0;
            double seconds = Double.parseDouble(m.group(2));
            return (int) Math.ceil(minutes * 60 + seconds);
        } catch (Exception e) {
            return 0;
        }
    }

    private String parseRetryTime(String body) {
        try {
            Matcher m = Pattern.compile("try again in (\\d+m[\\d.]+s|[\\d.]+s)").matcher(body);
            if (!m.find()) return "en stund";
            String t = m.group(1);
            Matcher minMatcher = Pattern.compile("(\\d+)m").matcher(t);
            Matcher secMatcher = Pattern.compile("([\\d.]+)s").matcher(t);
            int minutes = minMatcher.find() ? Integer.parseInt(minMatcher.group(1)) : 0;
            double seconds = secMatcher.find() ? Double.parseDouble(secMatcher.group(1)) : 0;
            int total = (int) Math.ceil(minutes + seconds / 60.0);
            return total <= 1 ? "1 minut" : total + " minuter";
        } catch (Exception e) {
            return "en stund";
        }
    }

    String buildRateLimitError(String body) {
        // Loggraden låg FÖRR inne i try:t, efter readTree — så ett 429-svar som inte är JSON
        // (proxy-/kapacitetssvar, HTML-sida) loggade ingenting alls. Just det fallet är det
        // enda man inte kan diagnostisera i efterhand, och 2026-09-08 var det precis där vi
        // stod: driften svarade 429 utan "try again in" och utan "per day", och det fanns inte
        // en rad att läsa om vad Groq faktiskt sa. Råkroppen först, tolkningen sen.
        log.warn("Groq 429 rakropp: {}", body == null ? "(null)" : body.substring(0, Math.min(body.length(), 600)));
        try {
            JsonNode err = mapper.readTree(body);
            String msg = err.at("/error/message").asString("");
            if (msg.contains("per day") || msg.contains("RPD") || msg.contains("TPD")) {
                return "Dagsgränsen för AI-anrop är nådd. Försök igen om " + parseRetryTime(body) + ".";
            }
        } catch (Exception ignored) {}
        // Minuttaket släpper nästan alltid inom sekunder. "Vänta 1 minut" (parseRetryTime
        // avrundar uppåt) fick användaren att tro att appen var trasig i en halvminut som
        // egentligen var 25 sekunder — och att klicka igen i den halvminuten är precis vad
        // man gör. Säg sekunderna när de finns.
        int sek = parseRetrySeconds(body);
        if (sek > 0 && sek < 60)
            return "AI-tjänsten är tillfälligt överbelastad. Vänta " + sek + " sekunder och försök igen.";
        return "AI-tjänsten är tillfälligt överbelastad. Vänta " + parseRetryTime(body) + " och försök igen.";
    }

    String buildGroqErrorMessage(int status, String body) {
        try {
            JsonNode err = mapper.readTree(body);
            String code = err.at("/error/code").asString("");
            if ("json_validate_failed".equals(code))
                return "AI-svaret blev ofullständigt. Försök igen.";
        } catch (Exception ignored) {}
        return "AI-tjänsten svarade med fel " + status + ". Försök igen om en stund.";
    }

    // --- Modellhälsokoll: avvecklade modeller (som llama-3.3-70b) försvinner ur Groqs /models-lista ---

    public record ModelStatus(List<String> missing, String error, long checkedAtMs) {}

    // UptimeRobot pingar var 5:e minut — fråga Groq max en gång i timmen
    private static final long MODEL_STATUS_TTL_MS = 60 * 60 * 1000;
    private volatile ModelStatus cachedModelStatus;

    public List<String> configuredModels() {
        Set<String> models = new LinkedHashSet<>();
        models.add(model);
        models.add(chatModel);
        if (reserveModel != null && !reserveModel.isBlank()) models.add(reserveModel);
        // Den fjärde modellen måste bevakas som de andra: avvecklas den tyst blir den ett hårt
        // fel sist i kedjan, precis i det läge (alla andra fulla) där felet är som dyrast.
        if (fourthModel != null && !fourthModel.isBlank()) models.add(fourthModel);
        if (watchedModels != null) {
            for (String m : watchedModels.split(",")) {
                if (!m.isBlank()) models.add(m.trim());
            }
        }
        return List.copyOf(models);
    }

    public ModelStatus checkModels() {
        ModelStatus cached = cachedModelStatus;
        if (cached != null && System.currentTimeMillis() - cached.checkedAtMs() < MODEL_STATUS_TTL_MS) return cached;
        ModelStatus fresh = fetchModelStatus();
        // Fel (nätverk, 5xx) cachas inte — nästa ping försöker igen direkt
        if (fresh.error() == null) cachedModelStatus = fresh;
        return fresh;
    }

    private ModelStatus fetchModelStatus() {
        try {
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(GROQ_MODELS_URL))
                    .header("Authorization", "Bearer " + apiKey)
                    .GET().build();
            HttpResponse<String> resp = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() != 200)
                return new ModelStatus(List.of(), "Groq /models svarade " + resp.statusCode(), System.currentTimeMillis());
            ersattSaknade(tillgangliga(resp.body()));
            List<String> missing = missingModels(resp.body());
            if (!missing.isEmpty()) log.error("Groq-modeller saknas i /models-listan: {}", missing);
            return new ModelStatus(missing, null, System.currentTimeMillis());
        } catch (Exception e) {
            return new ModelStatus(List.of(), "Kunde inte nå Groq: " + e.getMessage(), System.currentTimeMillis());
        }
    }

    /** Vilka av de konfigurerade modellerna som saknas i ett /models-svar ({"data":[{"id":...},...]}). */
    /**
     * Hela modellkatalogen kontot har hos Groq — underlag för att VÄLJA modell, inte för att larma.
     *
     * <p>{@link #checkModels} svarar bara på "saknas någon av våra?". Ska kedjan utökas med en
     * fjärde modell (egen TPM-pott) måste man i stället veta vad som FINNS: en felgissad modell
     * ligger sist i kedjan, nås först när de tre andra gett 429, och förvandlar då en ärlig
     * 429:a till ett hårt fel. Katalogen är svaret på den frågan, och den frågan går inte att
     * besvara ur repot.
     */
    public List<String> tillgangligaModeller() throws Exception {
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(GROQ_MODELS_URL))
                .header("Authorization", "Bearer " + apiKey)
                .GET().build();
        HttpResponse<String> resp = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        if (resp.statusCode() != 200) throw new RuntimeException("Groq /models svarade " + resp.statusCode());
        JsonNode data = mapper.readTree(resp.body()).get("data");
        List<String> ids = new ArrayList<>();
        if (data != null && data.isArray()) data.forEach(n -> ids.add(n.path("id").asString("")));
        return ids.stream().sorted().toList();
    }

    // --- Självläkning: en avvecklad egen modell byts mot en som finns (2026-09-27) ---

    /**
     * Ersättare i prioritetsordning när en av VÅRA modeller försvunnit ur Groqs katalog.
     *
     * <p>Två gånger (llama-3.3-70b 06-29, qwen3.6-27b 09-17) har en avvecklad modell legat kvar i
     * konfigurationen tills någon hann byta namnet för hand, och under tiden föll varje anrop på
     * den. Hälsokollen visste redan VAD som saknades och VAD som fanns - det enda som fattades var
     * att agera. Listan provas först; räcker den inte tas närmaste chattmodell ur katalogen.
     */
    @Value("${groq.ersattning.kandidater:openai/gpt-oss-120b,openai/gpt-oss-20b,qwen/qwen3.8-27b}")
    private String ersattningsKandidater = "openai/gpt-oss-120b,openai/gpt-oss-20b,qwen/qwen3.8-27b";

    /** gammal modell -> ersättare, sedan senaste omstarten. Tom = allt kör på konfigurerade namn. */
    private final Map<String, String> ersatta = new ConcurrentHashMap<>();

    public Map<String, String> ersattaModeller() {
        return Map.copyOf(ersatta);
    }

    Set<String> tillgangliga(String modelsResponseBody) throws Exception {
        JsonNode data = mapper.readTree(modelsResponseBody).get("data");
        Set<String> available = new HashSet<>();
        if (data != null && data.isArray()) data.forEach(n -> available.add(n.path("id").asString("")));
        return available;
    }

    /** Katalogen innehåller också tal-, vakt- och inbäddningsmodeller - de kan inte skriva JSON-svar. */
    static boolean arChattmodell(String id) {
        String s = id.toLowerCase(Locale.ROOT);
        return !(s.contains("whisper") || s.contains("tts") || s.contains("guard") || s.contains("embed")
                || s.contains("orpheus") || s.contains("playai") || s.contains("compound") || s.contains("prompt-guard"));
    }

    /**
     * Byter varje egen modell som saknas i {@code available} mot första lediga ersättare.
     * Den fjärde modellen töms i stället: den är ren extrakapacitet, och en gissad ersättare sist
     * i kedjan är exakt det dess javadoc varnar för. Andra projekts bevakade modeller
     * ({@code groq.watched.models}) går inte att byta härifrån och larmar som förut.
     * Tom katalog (Groq svarade konstigt) ändrar ingenting.
     */
    synchronized void ersattSaknade(Set<String> available) {
        if (available.isEmpty()) return;
        if (fourthModel != null && !fourthModel.isBlank() && !available.contains(fourthModel)) {
            log.error("Groq-modell {} (fjärde) finns inte längre - tas ur kedjan", fourthModel);
            ersatta.put(fourthModel, "(borttagen ur kedjan)");
            fourthModel = "";
        }
        if (!available.contains(model)) model = ersatt(model, available);
        if (!available.contains(chatModel)) chatModel = ersatt(chatModel, available);
        if (reserveModel != null && !reserveModel.isBlank() && !available.contains(reserveModel))
            reserveModel = ersatt(reserveModel, available);
    }

    private String ersatt(String gammal, Set<String> available) {
        Set<String> upptagna = Set.of(model, chatModel, reserveModel == null ? "" : reserveModel);
        List<String> kandidater = new ArrayList<>();
        for (String k : ersattningsKandidater.split(",")) if (!k.isBlank()) kandidater.add(k.trim());
        available.stream().filter(GroqService::arChattmodell).sorted().forEach(kandidater::add);

        String vald = kandidater.stream().filter(available::contains).filter(k -> !upptagna.contains(k)).findFirst()
                // hellre dela TPM-pott med en annan roll än att varje anrop faller
                .orElse(kandidater.stream().filter(available::contains).findFirst().orElse(null));
        if (vald == null) {
            log.error("Groq-modell {} saknas och ingen ersättare finns i katalogen", gammal);
            return gammal;
        }
        log.error("Groq-modell {} finns inte längre - ersatt med {} tills application.properties uppdaterats",
                gammal, vald);
        ersatta.put(gammal, vald);
        return vald;
    }

    List<String> missingModels(String modelsResponseBody) throws Exception {
        JsonNode data = mapper.readTree(modelsResponseBody).get("data");
        Set<String> available = new HashSet<>();
        if (data != null && data.isArray()) data.forEach(n -> available.add(n.path("id").asString("")));
        return configuredModels().stream().filter(m -> !available.contains(m)).toList();
    }

    public String chat(List<Map<String, String>> messages, String carContext) throws Exception {
        String expertContext = "";
        try { expertContext = expertInsightService.buildChatExpertContext(extractUserTexts(messages), carContext); } catch (Exception ignored) {}
        // Användarens egen text följer med: bär frågan ett bagagekrav grundas svaret i cargo_spec.
        String systemPrompt = buildChatSystemPrompt(carContext, expertContext,
                String.join(" ", extractUserTexts(messages)));

        List<Map<String, String>> history = messages.size() > CHAT_MAX_HISTORY
                ? messages.subList(messages.size() - CHAT_MAX_HISTORY, messages.size()) : messages;
        List<Map<String, String>> msgs = new ArrayList<>();
        msgs.add(Map.of("role", "system", "content", systemPrompt));
        msgs.addAll(history);

        Map<String, Object> primaryBody = Map.of("model", chatModel, "max_tokens", 1800, "temperature", 0.5,
                "reasoning_effort", reasoningEffortFor(chatModel), "messages", msgs);
        Map<String, Object> fallbackBody = Map.of("model", model, "max_tokens", 1800, "temperature", 0.5,
                "reasoning_effort", reasoningEffortFor(model), "messages", msgs);

        HttpResponse<String> response = callGroqWithFallback(primaryBody, fallbackBody);

        if (response.statusCode() == 429)
            throw new RuntimeException("AI-tjänsten är tillfälligt överbelastad. Försök igen om en stund.");
        if (response.statusCode() != 200)
            throw new RuntimeException("Groq svarade " + response.statusCode());

        JsonNode json = mapper.readTree(response.body());
        String svar = json.at("/choices/0/message/content").asString("");
        // TOMT content betyder inte tomt svar: resonemangsmodellerna lägger ibland allt i
        // "reasoning" och lämnar content tomt — kortvägen har haft den reservläsningen sedan
        // länge (se extractAndParse), men chatten svarade "" rakt ut. Uppmätt 2026-09-04 med
        // ett skarpt prov mot /api/chat: HTTP 200 och {"reply":""}.
        if (svar.isBlank()) svar = json.at("/choices/0/message/reasoning").asString("");
        if (svar.isBlank()) {
            log.warn("Groq tomt chattsvar, finish_reason={}",
                    json.at("/choices/0/finish_reason").asString("unknown"));
            return "Jag fick inget svar från AI-tjänsten den här gången. Ställ frågan igen.";
        }
        return svar;
    }

    public InputStream chatStream(List<Map<String, String>> messages, String carContext) throws Exception {
        String expertContext = "";
        try { expertContext = expertInsightService.buildChatExpertContext(extractUserTexts(messages), carContext); } catch (Exception ignored) {}
        // Användarens egen text följer med: bär frågan ett bagagekrav grundas svaret i cargo_spec.
        String systemPrompt = buildChatSystemPrompt(carContext, expertContext,
                String.join(" ", extractUserTexts(messages)));

        List<Map<String, String>> history = messages.size() > CHAT_MAX_HISTORY
                ? messages.subList(messages.size() - CHAT_MAX_HISTORY, messages.size()) : messages;
        List<Map<String, String>> msgs = new ArrayList<>();
        msgs.add(Map.of("role", "system", "content", systemPrompt));
        msgs.addAll(history);

        Map<String, Object> primaryBody = Map.of("model", chatModel, "max_tokens", 1800, "temperature", 0.5, "stream", true,
                "reasoning_effort", reasoningEffortFor(chatModel), "messages", msgs);
        Map<String, Object> fallbackBody = Map.of("model", model, "max_tokens", 1800, "temperature", 0.5, "stream", true,
                "reasoning_effort", reasoningEffortFor(model), "messages", msgs);

        HttpResponse<InputStream> response = httpClient.send(buildRequest(primaryBody), HttpResponse.BodyHandlers.ofInputStream());
        if (response.statusCode() == 429)
            response = httpClient.send(buildRequest(fallbackBody), HttpResponse.BodyHandlers.ofInputStream());

        if (response.statusCode() == 401) throw new RuntimeException("AI-tjänsten är inte korrekt konfigurerad.");
        if (response.statusCode() == 429) throw new RuntimeException("För många frågor — vänta en minut och försök igen.");
        if (response.statusCode() != 200) throw new RuntimeException("Groq svarade " + response.statusCode());
        return response.body();
    }

    String buildChatSystemPrompt(String carContext, String expertContext) {
        return buildChatSystemPrompt(carContext, expertContext, null);
    }

    String buildChatSystemPrompt(String carContext, String expertContext, String userText) {
        String icePrices = getIcePrices();
        String evPrices = getEvPrices();
        String base = ("""
                Svensk bilrådgivare, sv. marknaden 2025–2026. Svarar på köp, jämförelser, driftkostnad, skatt, värdeminskning och tillförlitlighet. Prenumerant (%s).
                Ej laddstationsnätverk/navigering. Ej övriga bilfrågor: "Det faller utanför mitt område."
                Svara på svenska. Använd **fetstil** och - listor.
                Expertinsikter: citera bara om direkt relevant för exakt den bil/ämne. Citera: "**[namn]:** [insikt]".
                SVARSLÄNGD: Chatten läses oftast på mobil. Svara på frågan i första meningen och håll dig under cirka 150 ord. Högst 3 bilar, om användaren inte ber om fler.
                TABELL: bara när användaren vill jämföra, och då högst 3 kolumner med korta celler. Annars - listor.
                SKATT elbilar: 360 kr/år i fordonsskatt (bara grundbeloppet, inget koldioxidbelopp och ingen malus). Skriv ALDRIG att elbilar är skattebefriade.
                MÅTT: Ange lasttröskel, bagageöppning och andra karossmått BARA om talet står i kontexten. Hitta aldrig på ett gränsvärde. Saknas måttet: föreslå att användaren provar, t.ex. med barnvagnen, vid provkörningen.
                PRISER — Exakta siffror. Blocket-priser i kontexten prioriteras. Beräkna begagnatpris från rätt generations-nypris (se ICE-tabell) × deprecieringskoefficient.
                MOTORTYPER: Ange ALDRIG motorbeteckning om du inte är helt säker. Om osäker — ange bara hk och 'manuell'/'automat'.
                VIKTIGT: Aldrig BYD Dolphin. Kamiq = bensinbil, aldrig elbil. Aldrig bensin/diesel när elbil efterfrågas.
                VÄXELLÅDA elbilar: alla är automatiska med en fast växel. Skriv ALDRIG "8-växlad", DSG eller annan stegad växellåda om en elbil.
                VOLVO EV: EX30, EX40, EC40, EX60, EX90 — inga andra. Hitta ALDRIG på Volvo-modeller.
                SIFFROR: batteri, räckvidd, laddeffekt, hästkrafter, förbrukning och bagage får bara tas ur kontexten. Gissa aldrig. Saknas talet: säg att du inte har uppgiften och skriv inget tal.
                GENERELLT: Nämn ALDRIG modeller som inte säljs på svenska marknaden. Om osäker — säg det.
                BATTERIKEMI: LFP = ladda till 100%% dagligen, tålig i kyla. NMC = ladda till 80%% för livslängd, mer räckvidd per kWh.
                ENHETER: 1 svensk mil = 10 km (1500 mil/år = 15 000 km/år). Förbrukning anges i l/100km eller l/mil — håll isär dem i beräkningar.
                """).formatted(SUBSCRIPTION_PRICE)
                // Samma kategori- och prisregler som korten. Chatten vet inte vilken kategori
                // frågan gäller, så hela uppsättningen följer med — se ALLA_KATEGORIREGLER.
                + REGELRUBRIK_CHATT + ALLA_KATEGORIREGLER + PRISREGLER_CHATT
                + (icePrices.isBlank() ? "" : icePrices + "\n")
                + (evPrices.isBlank() ? "" : evPrices + "\n");
        if (carContext != null && !carContext.isBlank()) {
            base += "\n\nAktuella bilrekommendationer:\n" + carContext;
            String specFacts = buildChatSpecFacts(carContext);
            if (!specFacts.isBlank())
                base += "\n\nVerifierade fakta om rekommenderade bilar:\n" + specFacts;
        }
        // Elbilarnas siffror slås upp i ev_spec, för modellen minns fel (EX30 med 22 kW ombordladdare 2026-12-30).
        try {
            var elbilar = evSpecService.elbilar();
            for (String block : List.of(ElbilsChattfakta.namndaBlock(userText, elbilar), ElbilsChattfakta.acBlock(userText, elbilar)))
                if (!block.isBlank()) base += "\n\n" + block;
        } catch (Exception e) { log.warn("Elbilsfakta till chatten kunde inte läsas: {}", e.getMessage()); }
        // Bagagefrågor grundas i cargo_spec i stället för i modellens minne — se bagagekontext.
        Integer troskel = bagagetroskel(userText);
        if (troskel == null && fragarOmUtrymme(userText)) troskel = UTRYMME_UTAN_TAL_LITER;
        if (troskel != null) {
            String bagage = bagagekontext(troskel, fragaGallerElbilar(userText));
            if (!bagage.isBlank()) base += "\n\n" + bagage;
        }
        if (expertContext != null && !expertContext.isBlank())
            base += "\n\n" + expertContext;
        // Värdetappslistan från systerprojektet Elbilsladdning — samma tal som dess fyndtabell
        // visar, så en fråga om värdeminskning på el får ETT svar oavsett var den ställs.
        // Fail-open var för sig: ligger systertjänsten nere (den kör gratisnivå och spinner ner)
        // får chatten helt enkelt inget värdetappsavsnitt och svarar som förut.
        try {
            String varde = valueRetentionClient.chatKontext();
            if (!varde.isBlank()) base += "\n\n" + varde;
        } catch (Exception ignored) {}
        return withEnergyPrices(base);
    }

    /**
     * Lägger på dagsaktuella bränslepriser (Bilresa-backenden) och elpriser
     * (hemmaladdning + snabbladdningssnitt från Elbilsladdning) sist i systemprompten.
     * Var för sig fail-open — en källa som ligger nere tar inte med sig den andra.
     */
    private String withEnergyPrices(String systemPrompt) {
        String out = systemPrompt;
        try {
            String fuel = fuelPriceService.promptContext();
            if (!fuel.isEmpty()) out += "\n" + fuel;
        } catch (Exception ignored) {}
        try {
            String electricity = electricityPriceService.promptContext();
            if (!electricity.isEmpty()) out += "\n" + electricity;
        } catch (Exception ignored) {}
        return out;
    }

    private String buildChatSpecFacts(String carContext) {
        java.util.regex.Pattern p = java.util.regex.Pattern.compile(
                "^\\d+\\.\\s+(.+?)\\s*—", java.util.regex.Pattern.MULTILINE);
        java.util.regex.Matcher m = p.matcher(carContext);
        StringBuilder sb = new StringBuilder();
        while (m.find()) {
            String raw = m.group(1).trim();
            String name = CarTitle.stripYear(raw);
            Integer legroom = null;
            String chem = null;
            String safety = null;
            String consumption = null;
            com.caradvice.model.CargoSpecDto bagage = null;
            // Bagagevolymen fanns i tabellen men aldrig i chattens prompt — bara benutrymmet
            // gick in här. Chatten svarade därför på bagagefrågor ur modellens eget minne. Årtalet följer
            // med (raw): volymen skiljer sig mellan generationer, t.ex. Opel Zafira.
            try { bagage = cargoSpecService.formatForTitle(raw); } catch (Exception ignored) {}
            try { legroom = cargoSpecService.getLegroom(name); } catch (Exception ignored) {}
            try { chem = evSpecService.getBatteryChemistry(name); } catch (Exception ignored) {}
            try { safety = safetyRatingService.formatForTitle(name); } catch (Exception ignored) {}
            // Årtalet plockas ur den ORÖRDA raden — name har fått det bortstrippat, men vakten
            // behöver det för att kunna avstå när bilen är äldre än tabellens generation.
            try { consumption = iceConsumptionService.consumptionSummaryForTitle(
                    name, CarTitle.year(raw)); } catch (Exception ignored) {}
            boolean harBagage = bagage != null && bagage.cargoLiters() > 0;
            if (legroom == null && chem == null && safety == null && consumption == null && !harBagage) continue;
            sb.append(name).append(": ");
            boolean needsComma = false;
            if (harBagage) {
                sb.append("bagage ").append(bagage.cargoLiters()).append(" l");
                if (bagage.cargoMaxLiters() > 0) sb.append(" (max ").append(bagage.cargoMaxLiters()).append(" l)");
                needsComma = true;
            }
            if (legroom != null) {
                if (needsComma) sb.append(", ");
                sb.append("benutrymme bak ").append(legroom).append(" mm");
                needsComma = true;
            }
            if (chem != null) {
                if (needsComma) sb.append(", ");
                sb.append("batterikemi ").append(chem);
                needsComma = true;
            }
            if (safety != null) {
                if (needsComma) sb.append(", ");
                sb.append(safety);
                needsComma = true;
            }
            if (consumption != null) {
                if (needsComma) sb.append(", ");
                sb.append(consumption);
            }
            sb.append("\n");
        }
        return sb.toString().trim();
    }

    /**
     * Bagagekravet i användarens egen fråga, eller {@code null} när frågan inte handlar om
     * bagagevolym. Talet måste stå NÄRA ett bagageord — "420 liter" i en fråga om tankvolym
     * eller batteri är inte ett bagagekrav.
     */
    private static final java.util.regex.Pattern BAGAGEKRAV = java.util.regex.Pattern.compile(
            "(?iu)(?:(?:bagage|lastutrymm|lastvolym|baklucka)\\w*[^.!?]{0,60}?(\\d{3,4})\\s*(?:l\\b|liter)"
            + "|(\\d{3,4})\\s*(?:l\\b|liter)[^.!?]{0,60}?(?:bagage|lastutrymm|lastvolym|baklucka))");

    /**
     * Utrymmesfrågor utan litertal: "rymlig familjebil med plats för barnvagn". Skarpt prov
     * 2026-12-22: utan tabellen i prompten gav chatten Volvo V60 575 l, tabellen säger 529.
     */
    private static final java.util.regex.Pattern UTRYMMESFRAGA = java.util.regex.Pattern.compile(
            "(?iu)barnvagn|rymlig|familjebil|(?:stor|stort|mycket|mest|störst)\\w*\\s+(?:bagage|lastutrymm|baklucka)");
    /** Gränsen när användaren inte sagt någon: ungefär vad en vanlig kombi rymmer. */
    private static final int UTRYMME_UTAN_TAL_LITER = 500;

    static boolean fragarOmUtrymme(String text) {
        return text != null && UTRYMMESFRAGA.matcher(text).find();
    }

    static Integer bagagetroskel(String text) {
        if (text == null || text.isBlank()) return null;
        java.util.regex.Matcher m = BAGAGEKRAV.matcher(text);
        if (!m.find()) return null;
        String tal = m.group(1) != null ? m.group(1) : m.group(2);
        try {
            int v = Integer.parseInt(tal);
            // Under 100 l är ingen bagagevolym och över 2500 l är ingen personbil — ett tal
            // utanför spannet är något annat som råkade stå nära ordet.
            return (v >= 100 && v <= 2500) ? v : null;
        } catch (NumberFormatException e) {
            return null;
        }
    }

    /**
     * Hur många tecken den verifierade bagagelistan får ta i systemprompten.
     *
     * <p>Sänkt från 3 000 till 1 500 efter det andra skarpa provet: hela blocket landade på
     * ~940 tokens, och den långa listan fylldes av bilar långt över kravet (Rolls-Royce,
     * Cadillac, skåpbilar) som inte gör svaret bättre på frågan "mer än 420 liter". Kortare
     * lista, samma spridning.
     */
    private static final int BAGAGELISTA_TECKEN = 1200;
    /** Hur många bilar UNDER kravet som räknas upp som kontrast. */
    private static final int BAGAGELISTA_UNDER = 6;
    /**
     * Hur långt ÖVER kravet listan sträcker sig.
     *
     * <p>En bil med 1 231 l svarar inte bättre på "mer än 420 liter" än en med 585 l, men den tar
     * lika mycket plats. Fönstret håller listan vid de bilar frågan handlar om — skåpbilarna och
     * lyxbarerna föll bort och kvar blev familjebilarna. Kostnaden spelar roll: chattmodellen
     * (gpt-oss-20b) räknar resonemang mot samma {@code max_tokens} som svaret, och ett skarpt prov
     * 2026-09-04 gav tomt content när prompten växte.
     */
    private static final int BAGAGELISTA_SPANN = 250;
    /** Under så här många träffar öppnas fönstret igen — hellre stora bilar än nästan inga. */
    private static final int BAGAGELISTA_MINSTA = 15;

    /**
     * Verifierade bagagevolymer ur {@code cargo_spec} som chatten måste grunda sitt svar i.
     *
     * <p><b>Felet regeln lagar</b> (rapporterat av användaren 2026-09-04). På frågan om elbilar
     * med mer än 420 l bagage svarade chatten bl.a. <b>Renault Zoe</b> och <b>Hyundai Kona PHEV</b>.
     * Vår egen tabell säger 338 l respektive 374 l — siffrorna FANNS, men de nådde aldrig
     * prompten: {@code buildChatSpecFacts} injicerade benutrymme, batterikemi, säkerhet och
     * förbrukning, men aldrig bagagevolymen, och bara för bilar som redan låg i kortkontexten.
     * En fråga utan kortkontext ("vilka elbilar har mer än 420 liter?") hade därför noll
     * verifierade tal att stå på, och modellen svarade ur sitt eget minne.
     *
     * <p><b>Varför en lista och inte bara en regel.</b> Rekommendationsvägen har en efterkontroll
     * mot {@code cargo_spec} som kastar bilar under kravet ({@code requireCargoCapacity}), men
     * chatten <b>strömmar</b> sitt svar — det finns inget färdigt svar att granska innan
     * användaren läser det. Vakten måste därför sitta i prompten, och en regel utan data hade
     * bara gjort chatten svarslös.
     *
     * <p><b>Listan kapas med flit.</b> 411 av 642 rader klarar 420 l, vilket är ~1 100 tokens —
     * för mycket bredvid en prompt som redan är stor (Groqs 8 000 TPM räknar prompt + svar, se
     * 413-fällan). Urvalet sprids därför jämnt över hela spannet i stället för att toppa listan
     * med de största bilarna: både gränsfallen strax över kravet och de riktigt rymliga ska
     * finnas med. Raderna strax UNDER kravet följer med som avskräckande exempel — det är de
     * som annars smyger in i ett svar.
     */
    String bagagekontext(int troskel) {
        return bagagekontext(troskel, false);
    }

    /**
     * Som ovan, men {@code baraElbilar} sållar listan till bilar som finns i {@code ev_spec}.
     *
     * <p><b>Felet det lagar</b> (skarpt prov 2026-09-05): huvudlistan är byggd ur
     * {@code cargo_spec}, som täcker ALLA drivlinor. På frågan "vilka elbilar har mer än 420 l?"
     * bjöd den därför på Rolls-Royce Wraith 470, Jeep Compass 438, Jaguar XF 459, Mercedes E 300e
     * 430 och Volvo XC60 505 — och svaret tog med Toyota RAV4 PHEV och Hyundai Tucson PHEV och
     * skrev ändå "alla ovanstående modeller är elbilar".
     */
    String bagagekontext(int troskel, boolean baraElbilar) {
        List<Map<String, Object>> alla;
        try { alla = cargoSpecService.allaMedVolym(); } catch (Exception e) { return ""; }
        if (alla == null || alla.isEmpty()) return "";

        record Rad(String namn, int liter) {}
        List<Rad> over = new ArrayList<>();
        List<Rad> under = new ArrayList<>();
        for (Map<String, Object> r : alla) {
            Object namn = r.get("carName");
            Object liter = r.get("cargoLiters");
            if (namn == null || !(liter instanceof Number n) || n.intValue() <= 0) continue;
            (n.intValue() >= troskel ? over : under).add(new Rad(namn.toString(), n.intValue()));
        }
        if (over.isEmpty()) return "";

        // Golvbilarna räknas ut FÖRE urvalet: de ska garanteras plats i huvudlistan, och de är
        // alla elbilar — därför överlever de även drivmedelssållningen.
        GolvRader golvOchVolym = golvMedVolym(alla, troskel);

        // Tom mängd = ingen sållning. Gäller både när frågan inte handlar om elbilar och när
        // ev_spec inte gick att läsa — ett trasigt uppslag får inte tömma bagagelistan.
        Set<String> evNamn = baraElbilar ? elbilsnamn() : Set.of();
        if (!evNamn.isEmpty()) {
            List<Rad> el = over.stream()
                    .filter(r -> arElbil(r.namn(), evNamn))
                    .collect(java.util.stream.Collectors.toCollection(ArrayList::new));
            // Blir sållningen tom faller vi tillbaka på hela listan: hellre några
            // förbränningsbilar i urvalet än ett svar utan bilar att stå på. Golvbilarna
            // garanteras plats längre ned och är alla elbilar, så listan blir aldrig tunn.
            if (!el.isEmpty()) over = el;
            under = under.stream()
                    .filter(r -> arElbil(r.namn(), evNamn))
                    .collect(java.util.stream.Collectors.toCollection(ArrayList::new));
        }
        over.sort(java.util.Comparator.comparingInt(Rad::liter));
        under.sort(java.util.Comparator.comparingInt(Rad::liter).reversed());

        int totalt = over.size();
        List<Rad> fonster = over.stream().filter(r -> r.liter() <= troskel + BAGAGELISTA_SPANN).toList();
        if (fonster.size() >= BAGAGELISTA_MINSTA) over = new ArrayList<>(fonster);

        // Jämnt spritt urval: varje k:te rad, så att både 420 l och 900 l finns representerade.
        int tecken = 0;
        for (Rad r : over) tecken += r.namn().length() + 6;
        int steg = Math.max(1, (int) Math.ceil((double) tecken / BAGAGELISTA_TECKEN));
        StringBuilder listan = new StringBuilder();
        int antal = 0;
        for (int i = 0; i < over.size(); i += steg) {
            if (antal++ > 0) listan.append(", ");
            listan.append(over.get(i).namn()).append(" ").append(over.get(i).liter());
        }
        // GOLVBILARNA GARANTERAS PLATS. Urvalet tar var k:te rad, och MG5 föll bort i gallringen
        // (skarpt prov 2026-09-05): 578 l till 180 000 kr, alltså frågans bästa svar, fanns bara
        // på den ihopslagna golvraden. Modellen byggde sitt svar ur huvudlistan och kunde inte
        // välja en bil som inte stod där. De femton golvbilarna är dessutom de enda vi har ett
        // begagnatpris för — de är alltid relevanta för en fråga om vad man kan köpa.
        for (String bil : golvOchVolym.klarar()) {
            if (listan.indexOf(bil) >= 0) continue;
            if (antal++ > 0) listan.append(", ");
            listan.append(bil);
        }

        StringBuilder ut = new StringBuilder();
        ut.append("VERIFIERADE BAGAGEVOLYMER (vår egen cargo_spec-tabell, liter med baksätet uppfällt).\n");
        // TOTALEN är hela träffmängden, inte fönstret: annars hade raden sagt "59 av 59" och
        // låtit som att listan var uttömmande.
        ut.append("Klarar ").append(troskel).append(" l — ").append(antal).append(" av ")
          .append(totalt).append(" modeller, spritt urval upp till ")
          .append(over.get(over.size() - 1).liter()).append(" l (ännu rymligare bilar finns): ")
          .append(listan).append("\n");
        if (!under.isEmpty()) {
            // Också de här sprids i stället för att toppas: en ren närmiss-lista blev tolv rader
            // strax under kravet (och tre av dem samma AMG GT), medan felet vi lagar handlar om
            // små bilar långt under gränsen. Spridningen visar hela fallhöjden.
            int stegUnder = Math.max(1, (int) Math.ceil((double) under.size() / BAGAGELISTA_UNDER));
            ut.append("Klarar INTE kravet (spritt urval): ");
            int skrivna = 0;
            for (int i = 0; i < under.size() && skrivna < BAGAGELISTA_UNDER; i += stegUnder) {
                if (skrivna++ > 0) ut.append(", ");
                ut.append(under.get(i).namn()).append(" ").append(under.get(i).liter());
            }
            ut.append("\n");
        }
        // Samma sallning har: raden namngav Volvo XC60 505 pa en elbilsfraga.
        String rekommenderade = volymerForRekommenderadeModeller(alla, troskel, evNamn);
        if (!rekommenderade.isBlank())
            ut.append("Uppmätt volym för modeller som mina egna kategoriregler pekar ut: ")
              .append(rekommenderade).append("\n");
        if (!golvOchVolym.medVolym().isBlank())
            ut.append("VOLYM + BEGAGNATGOLV ihopslaget (samma bilar som golvtabellen ovan, ")
              .append("golvet är ett begagnatpris): ").append(golvOchVolym.medVolym()).append("\n");
        if (!golvOchVolym.utanVolym().isBlank())
            ut.append("GOLV MEN INGEN UPPMÄTT VOLYM — dessa står i prisstabellen men saknar rad i ")
              .append("volymtabellen. Ge dem ALDRIG ett litertal och lista dem aldrig som svar på ")
              .append("ett bagagekrav: ").append(golvOchVolym.utanVolym()).append("\n");
        ut.append("REGEL: påstå ALDRIG att en bil klarar ett bagagekrav utan att ha dess verifierade ")
          .append("siffra. Saknas bilen i listan ovan — säg att du inte har en verifierad volym för den, ")
          .append("gissa aldrig. Uppmätta tal går före ditt eget minne också när de skiljer sig.\n")
          // Utan den här raden slog vakten över åt andra hållet: två skarpa prov i rad svarade
          // "inga elbilar med mer än 420 l finns i prisklassen" — trots att listan innehöll både
          // MG5 (578 l) och frågans egen prisreferens Kia EV6 (490 l). Listan säger inget om
          // pris, och tystnad om priset får inte bli ett nej.
          .append("Listan säger BARA volym, aldrig pris. Har en bil verifierad volym men du saknar ")
          .append("prisuppgift: föreslå den ändå och skriv att priset behöver kollas — avfärda den ")
          .append("ALDRIG som för dyr på en gissning, och glöm inte att bilen användaren själv ")
          .append("jämför med kan stå i listan.\n")
          // Skarpt prov 2026-09-05: 7 av 10 rader stämde, men tre bar ett VERKLIGT tal på fel
          // bil — "Skoda Enyaq 570" (570 är Enyaq Coupé, basbilen har 585), "ID.3 Neo 630"
          // (630 = Mercedes GLE och Smart #5) och "e-Golf 441" (441 = Cupra Raval m.fl.).
          // Inget tal var påhittat; namnen kom ur pris- och räckviddstabellerna medan talen
          // lyftes ur volymlistan. Regeln nämner därför BÅDA hoppen uttryckligen.
          .append("NAMNET ÄR EN DEL AV SIFFRAN: skriv modellnamnet exakt som det står i ")
          .append("volymlistan och korta aldrig bort ord — \"Enyaq Coupé\" är inte \"Enyaq\", och ")
          .append("de har olika volym. Står namnet INTE i volymlistan ovan har bilen ingen uppmätt ")
          .append("volym: nämn den inte, och låna aldrig ett litertal från en annan rad till den. ")
          .append("Svara bara på bagagefrågan — lägg inte till en priskolumn som inte efterfrågats.");
        return ut.toString();
    }

    /**
     * Volym och begagnatgolv på SAMMA rad för de bilar där vi har båda.
     *
     * <p><b>Varför en hopslagen rad slår ännu en regel.</b> Frågan "stort bagage till ungefär
     * EV6:s pris" kräver att två tabeller läses ihop, och modellen gjorde det fel om och om igen:
     * först kallade den golvet nypris (uppmätt 08-29), sedan jämförde den golvet med andras
     * nypriser och svarade "inga bilar finns" (09-04), och efter den regeln listade den två bilar
     * men missade MG5 — 578 l till 180 000 kr, alltså det bästa svaret, och det stod redan i
     * prompten fast i en annan tabell. Tre försök att beskriva hopslagningen i ord; det fjärde
     * gör den åt modellen i stället.
     *
     * <p>Volymen hämtas ur {@code cargo_spec} och golvet ur {@link #EV_PRICE_FLOOR_KR}, matchade
     * med samma ordgränsregel som bilkorten ({@link ExpertInsightService#modelPosition}) eftersom
     * tabellerna stavar olika: golvet säger "Kia Niro EV" och "Hyundai Ioniq 5", volymtabellen
     * "Kia Niro" och "Hyundai IONIQ 5".
     *
     * <p><b>EXAKT NAMN GÅR FÖRE MINSTA VOLYM (2026-09-05).</b> Regeln tog länge minsta volymen
     * bland alla matchande rader — "hellre för lågt än ett löfte bilen inte håller". Den var
     * konservativ på TALET och fel på BILEN: golvraden "Skoda Enyaq" matchar även
     * {@code Škoda Enyaq Coupe 60/85/85x/RS} (570 l), så prompten skrev bokstavligen
     * <b>"Skoda Enyaq 570 l"</b> medan basbilens egen rad står på 585. Chatten blev alltså
     * beskylld för en felmärkning den läste rakt ur prompten — den upprepades i två av tre
     * skarpa prov, och ingen regeltext i världen hade kunnat rädda den.
     *
     * <p>Bär tabellen en rad vars namn ÄR golvets namn (diakriter bortkokade, så "Škoda" möter
     * "Skoda") är det den bilen raden handlar om, och dess volym vinner. Minsta volymen står kvar
     * som reserv för golvrader utan egen tabellrad — där finns ingen bättre uppgift, och en för
     * låg siffra är fortfarande bättre än en för hög.
     */
    private GolvRader golvMedVolym(List<Map<String, Object>> alla, int troskel) {
        record Rad(int liter, String text) {}
        List<Rad> rader = new ArrayList<>();
        List<String> klarar = new ArrayList<>();
        StringBuilder saknar = new StringBuilder();
        int antalSaknar = 0;
        for (Map.Entry<String, Integer> golv : EV_PRICE_FLOOR_KR.entrySet()) {
            String[] ord = golv.getKey().trim().split("\\s+");
            String modell = ord.length > 1 ? String.join(" ", java.util.Arrays.copyOfRange(ord, 1, ord.length))
                                           : golv.getKey();
            String golvNyckel = ExpertInsightService.foldDiacritics(
                    ExpertInsightService.flattenSpaces(golv.getKey()));
            Integer minsta = null, exakt = null;
            for (Map<String, Object> r : alla) {
                Object namn = r.get("carName");
                Object liter = r.get("cargoLiters");
                if (namn == null || !(liter instanceof Number n) || n.intValue() <= 0) continue;
                // flattenSpaces på TITELSIDAN, inte bara på modellen: modelPosition gemenar bara
                // modellnamnet, så ett otvättat "MG5" i tabellen matchade aldrig sitt eget golv.
                String flat = ExpertInsightService.flattenSpaces(namn.toString());
                if (ExpertInsightService.modelPosition(flat, modell) < 0) continue;
                // Bär tabellen en rad med EXAKT golvets namn är det den bilen raden handlar om.
                if (exakt == null && ExpertInsightService.foldDiacritics(flat).equals(golvNyckel))
                    exakt = n.intValue();
                if (minsta == null || n.intValue() < minsta) minsta = n.intValue();
            }
            if (exakt != null) minsta = exakt;
            // En bil med golv men UTAN volym utelämnades tyst förut, och luckan fyllde modellen
            // själv: skarpt prov 2026-09-05 gav "Volkswagen e-Golf 441 l", ett tal som finns i
            // tabellen men på Cupra Raval, IONIQ 3, Solterra och ID. Polo. Gapet står nu i
            // prompten i stället för att lämnas öppet.
            if (minsta == null) {
                if (antalSaknar++ > 0) saknar.append(", ");
                saknar.append(golv.getKey());
                continue;
            }
            StringBuilder rad = new StringBuilder();
            rad.append(golv.getKey()).append(" ").append(minsta).append(" l / golv ")
               .append(String.format(java.util.Locale.ROOT, "%,d", golv.getValue()).replace(',', ' '))
               .append(" kr");
            if (minsta < troskel) rad.append(" (klarar INTE)");
            rader.add(new Rad(minsta, rad.toString()));
            if (minsta >= troskel) klarar.add(golv.getKey() + " " + minsta);
        }
        // STÖRST VOLYM FÖRST: raden svarar på en bagagefråga, och i skarpt prov 2026-09-05 tog
        // modellen sju av tio dugliga bilar ur en prisordnad lista och tappade MG5 — 578 l till
        // 180 000 kr, det bästa svaret. Störst först sätter de rymligaste överst och lägger de
        // underkända sist, där de hör hemma.
        rader.sort(java.util.Comparator.comparingInt(Rad::liter).reversed()
                .thenComparing(Rad::text));
        return new GolvRader(
                rader.stream().map(Rad::text).collect(java.util.stream.Collectors.joining(", ")),
                saknar.toString(), klarar);
    }

    /**
     * Golvtabellens bilar med respektive utan uppmätt volym — räknade i SAMMA pass.
     *
     * @param klarar "Namn liter" för de golvbilar som når kravet, till huvudlistans garanti
     */
    private record GolvRader(String medVolym, String utanVolym, List<String> klarar) {}

    /**
     * Alla bilnamn i {@code ev_spec}, normaliserade — underlaget för drivmedelssållningen.
     *
     * <p>EN fråga i stället för {@code isKnownEv} per rad: uppslaget gör {@code repo.findAll()}
     * varje gång, och huvudlistan har 415 rader över kravet. Tom mängd vid DB-fel, och då sållas
     * ingenting — ett trasigt uppslag får inte tömma bagagelistan.
     */
    private Set<String> elbilsnamn() {
        try {
            Set<String> ut = new HashSet<>();
            for (String n : evSpecService.findAllCarNames())
                if (n != null && !n.isBlank())
                    ut.add(ExpertInsightService.foldDiacritics(ExpertInsightService.flattenSpaces(n)));
            return ut;
        } catch (Exception e) {
            log.warn("elbilsnamn kunde inte läsas: {}", e.getMessage());
            return Set.of();
        }
    }

    /**
     * Är {@code cargo_spec}-raden en elbil, mätt mot {@code ev_spec}:s namn?
     *
     * <p>Jämförelsen är ett ORDPREFIX åt båda hållen: tabellerna stavar olika djupt, så
     * {@code "Kia Niro"} möter {@code "Kia Niro EV"} och {@code "Kia EV6"} möter
     * {@code "Kia EV6 Long Range 2WD"}. Ett prefix på ordgräns och inte en substräng —
     * annars hade {@code "BMW X3"} matchat {@code "BMW iX3"}, exakt den fällan som fälldes
     * i cargo-matchningen samma dag.
     */
    /**
     * Är {@code cargo_spec}-raden en elbil? Tabellen först, namnet bara som reserv.
     *
     * <p>{@code cargo_spec_fuel} bär drivmedlet som den KÄLLA som fyllde raden angav, och det är
     * den enda uppgift som kan skilja {@code Audi A6} från {@code Audi A6 e-tron}: namnet kan det
     * inte, och namnregeln nedan släppte därför igenom basraden för varje modell som säljs både
     * som elbil och förbränningsbil (uppmätt 2026-09-05: A6, XC40, Macan, Hilux, Astra).
     *
     * <p><b>Okänt är inte "nej".</b> Tabellen fylls av nattens körningar, en rad i taget, och
     * tills en källa har uttalat sig gäller namnregeln precis som förut. Annars hade den nya
     * tabellen tömt bagagelistan den dag den var tom.
     */
    private boolean arElbil(String cargoNamn, Set<String> evNamn) {
        String drivlina = null;
        try { drivlina = cargoSpecService.drivmedelFor(cargoNamn); } catch (Exception ignored) { }
        if ("el".equals(drivlina)) return true;
        if (drivlina != null) return false;
        return arElbilsnamn(cargoNamn, evNamn);
    }

    private static boolean arElbilsnamn(String cargoNamn, Set<String> evNamn) {
        // Säger raden SJÄLV att den är laddhybrid eller hybrid är frågan besvarad — ev_spec bär
        // egna PHEV-rader ("Toyota RAV4 PHEV", "Kia Niro PHEV"), så en exakt namnträff hade
        // annars gjort dem till elbilar.
        if (arLaddhybridsnamn(cargoNamn)) return false;
        String n = ExpertInsightService.foldDiacritics(ExpertInsightService.flattenSpaces(cargoNamn));
        if (n.isBlank()) return false;
        if (evNamn.contains(n)) return true;
        for (String ev : evNamn) {
            if (n.startsWith(ev + " ")) return true;          // vår rad är variantens, ev_spec bär basnamnet
            // Åt andra hållet duger inte en LADDHYBRID som vittne: ev_spec bär rader som
            // "Toyota RAV4 PHEV" och "Mitsubishi Outlander PHEV", och utan det här ledet
            // slank förbränningsraden "Toyota RAV4 580" in i en elbilslista på sitt basnamn.
            // Uppmätt 2026-09-05: RAV4, Prius, Outlander och Jeep Compass kom in den vägen.
            if (ev.startsWith(n + " ")) {
                // Vittnets drivlina läses med SAMMA regex som allt annat i projektet. Första
                // versionen hade en egen ordlista med "plug in" — och ev_spec skriver
                // "Toyota Prius Plug-in" med BINDESTRECK, så förbränningsraden "Toyota Prius
                // 502" slank igenom på sin egen laddhybrid. Samma familj som U+2011- och
                // U+202F-fällorna: rätt ord, fel tecken. PHEV_MARKER bär "plug[- ]?in".
                if (!arLaddhybridsnamn(ev.substring(n.length() + 1))) return true;
            }
        }
        return false;
    }

    /**
     * Tillverkarnas egna laddhybridkoder, utöver de ord {@code drivetrainOf} redan känner.
     *
     * <p><b>Varför en lista här och inte i {@code PHEV_MARKER}:</b> den konstanten styr
     * insikternas drivlinevakt, och ett nytt ord där ändrar vilka insikter som når vilka kort.
     * Den här listan gäller bara bagagelistans drivmedelssållning.
     *
     * <p><b>Koderna är UPPMÄTTA</b> 2026-09-05, inte påhittade: {@code ev_spec} bär raderna
     * {@code BMW X5 45e}, {@code Volkswagen Passat GTE}, {@code Volvo V90 T8},
     * {@code Volvo S60 T8} och {@code Mercedes GLC 300e} — alltså laddhybrider i EV-tabellen.
     * <b>Den riktiga fixen är datan</b> (samma BEV/PHEV-blandning som är känd sedan tidigare);
     * listan är en spärr så att de inte hamnar i ett elbilssvar under tiden.
     */
    private static final java.util.regex.Pattern PHEV_TRIMKOD =
            java.util.regex.Pattern.compile("\\b(gte|t8|45e|300e|330e|530e|recharge t[68])\\b");

    /** Laddhybrid enligt projektets egen drivlineregex ELLER en tillverkares trimkod. */
    private static boolean arLaddhybridsnamn(String namn) {
        String d = ExpertInsightService.drivetrainOf(namn);
        if ("phev".equals(d) || "hev".equals(d)) return true;
        return PHEV_TRIMKOD.matcher(ExpertInsightService.flattenSpaces(namn)).find();
    }

    /**
     * Frågar användaren efter ELBILAR?
     *
     * <p>Bara ord som betyder ren eldrift. "Hybrid" och "laddhybrid" ska INTE tända sållningen:
     * en laddhybridfråga besvaras ur samma tabell, och att tysta den hade bytt ett fel mot ett
     * annat. Ordet "ev" är med flit uteslutet — det är ett vanligt ordled på svenska.
     */
    static boolean fragaGallerElbilar(String text) {
        if (text == null) return false;
        String t = ExpertInsightService.flattenSpaces(text);
        return t.contains("elbil") || t.contains("eldriv") || t.contains("helelektrisk")
                || t.contains("batteridriv") || t.contains("ren el");
    }

    /** Hur många rekommenderade modeller som får sin volym med. */
    private static final int BAGAGELISTA_REKOMMENDERADE = 24;
    /** Hur många varianter av samma modell som får plats — sex Enyaq-rader säger inget mer än tre. */
    private static final int BAGAGELISTA_PER_MODELL = 3;

    /**
     * Uppmätta volymer för de modeller som prompten SJÄLV pekar ut som förstahandsval.
     *
     * <p><b>Felet den lagar, uppmätt skarpt efter första fixen 2026-09-04.</b> Med bara "klarar"-
     * och "klarar inte"-listorna svarade chatten fortfarande <b>"MG 4 — 520 L"</b> på
     * 420-litersfrågan. Talet finns ingenstans i vår tabell (MG4 står på 363 l), och listorna
     * kunde inte hjälpa: en bil UNDER kravet kan per definition inte stå bland dem som klarar
     * det, och det spridda urvalet av underkända bilar råkade inte träffa just MG4. Samtidigt är
     * MG4 en av modellerna {@link #ALLA_KATEGORIREGLER} själv rekommenderar för elbilssök — så
     * prompten bad om bilen med ena handen och lämnade volymen öppen för gissning med den andra.
     *
     * <p>Matchningen går via {@link ExpertInsightService#modelPosition} med samma ordgränsregel
     * som bilkorten, och prövar både hela modellnamnet ("Enyaq iV") och första modellordet
     * ("Enyaq") — reglerna skriver "Škoda Enyaq" medan tabellen har "Škoda Enyaq iV", och en
     * exakt jämförelse gav 8 träffar där ordgränsvarianten ger 29.
     */
    private String volymerForRekommenderadeModeller(List<Map<String, Object>> alla, int troskel,
                                                    Set<String> evNamn) {
        String regler = ExpertInsightService.flattenSpaces(ALLA_KATEGORIREGLER);
        StringBuilder sb = new StringBuilder();
        Map<String, Integer> perModell = new LinkedHashMap<>();  // "skoda enyaq" -> antal varianter
        int antal = 0;
        for (Map<String, Object> r : alla) {
            if (antal >= BAGAGELISTA_REKOMMENDERADE) break;
            Object namnO = r.get("carName");
            Object literO = r.get("cargoLiters");
            if (namnO == null || !(literO instanceof Number n) || n.intValue() <= 0) continue;
            String namn = namnO.toString();
            // Samma drivmedelssållning som huvudlistan: raden namngav "Volvo XC60 505" på en
            // elbilsfråga, eftersom kategorireglerna täcker alla drivlinor.
            if (!evNamn.isEmpty() && !arElbil(namn, evNamn)) continue;
            String[] ord = namn.trim().split("\\s+");
            List<String> kandidater = ord.length > 1
                    ? List.of(String.join(" ", java.util.Arrays.copyOfRange(ord, 1, ord.length)), ord[1])
                    : List.of(namn);
            boolean traff = false;
            for (String k : kandidater) {
                if (k.length() >= 2 && ExpertInsightService.modelPosition(regler, k) >= 0) { traff = true; break; }
            }
            if (!traff) continue;
            // Sex Enyaq-varianter och fem MG MG4-rader säger inget mer än ett par av varje, och
            // de trängde ut andra modeller ur listan. TVÅ nycklar behövs: "Hyundai IONIQ" som
            // enda grupp gjorde IONIQ 5 och 6 till varianter av IONIQ 3 och klippte bort dem,
            // medan "Škoda Enyaq 85" och "85x" verkligen är varianter av samma bil.
            String grupp = ExpertInsightService.flattenSpaces(
                    ord.length > 1 ? ord[0] + " " + ord[1] : namn);
            String variant = ord.length > 2 ? grupp + " " + ExpertInsightService.flattenSpaces(ord[2]) : grupp;
            if (perModell.merge(variant, 1, Integer::sum) > 1) continue;
            if (perModell.merge(grupp, 1, Integer::sum) > BAGAGELISTA_PER_MODELL) continue;
            if (antal++ > 0) sb.append(", ");
            sb.append(namn).append(" ").append(n.intValue());
            if (n.intValue() < troskel) sb.append(" (klarar INTE)");
        }
        return sb.toString();
    }

    private List<String> extractUserTexts(List<Map<String, String>> messages) {
        return messages.stream()
                .filter(m -> "user".equals(m.get("role")))
                .map(m -> m.getOrDefault("content", ""))
                .toList();
    }

    /**
     * Brasklapp för laddhybrider. EU:s beräkning av laddhybriders CO2 skärps 1 januari 2027:
     * förbrukningen mäts med både fulladdat och nästan tomt batteri, så samma bil får ett högre
     * officiellt CO2-värde och därmed högre fordonsskatt (malus tas ut de tre första åren efter
     * nyregistrering). Gäller NYA laddhybrider registrerade från 2027 — redan registrerade bilar
     * behåller sin skatt, vilket är avgörande här eftersom appen mest föreslår begagnat.
     * Siffrorna är hämtade ur carup.se/chocken-bilskatt-kan-oka-med-1300.
     *
     * <p>Hårdkodad i stället för skrapad av två skäl: skatteregler är uttryckligen uteslutna ur
     * relevansvakten, och en kategoribred notis saknar car_make — sådana rader sparas aldrig
     * (se saveInsights) och skulle inte visas ens om de sparades.
     */
    static final String PHEV_TAX_CAVEAT = """
            LADDHYBRIDSKATT (nämn detta i "con" eller fitSummary för varje laddhybrid): EU:s beräkning av \
            laddhybriders koldioxidutsläpp skärps 1 januari 2027 — förbrukningen mäts då med både fulladdat \
            och nästan tomt batteri, så samma bil får ett högre officiellt CO2-värde och därmed högre \
            fordonsskatt. Regeln gäller NYA laddhybrider som registreras från 2027; en redan registrerad \
            bil behåller sin skatt, så en begagnad laddhybrid påverkas inte. Exempel: en bil som mätts till \
            48 g/km kan få 82 g/km och gå från 360 kr/år till ca 3 500 kr/år — ca 9 400 kr mer under de tre \
            malusåren. Bilar med litet batteri och under ca 5–6 mils elräckvidd drabbas hårdast, medan \
            10–14 mils räckvidd klarar sig bättre. RÅD: föredra laddhybrider med lång elräckvidd. Skriv \
            ALDRIG en exakt skattesiffra för en enskild modell — hänvisa till Transportstyrelsen för det \
            verkliga beloppet.
            """;

    String buildSystemPrompt(String expertContext, String fuelType) {
        return buildSystemPrompt(expertContext, fuelType, null);
    }

    /**
     * Vad användaren vill ha för drivlina, tolkat ur formulärets drivmedel och kategori.
     * {@code pureEv()} är villkoret bakom ELBIL OBLIGATORISKT i systemprompten.
     */
    record FuelIntent(boolean ev, boolean ice, boolean phev, boolean hev) {
        /** Ren batterielbil: el önskat, inget förbränningsinslag och ingen laddhybrid. */
        boolean pureEv() { return ev && !ice && !phev; }
    }

    /**
     * Enda stället drivmedelssträngen tolkas. Egen metod eftersom regelvakten
     * {@link #requirePureEvCars} måste pröva EXAKT samma villkor som prompten ställer —
     * delsträngsmatchningen nedan är full av fällor ("diesel" och "spelar ingen roll"
     * innehåller båda "el"), och två kopior av villkoret hade glidit isär vid första
     * ändringen.
     *
     * <p>"Hybrid (ej laddhybrid)" är en bensinbil med elassistans, inte en elbil. Valet
     * matchade {@code ev} på delsträngen "hybrid" och föll ur {@code ice}, vilket gav två fel
     * samtidigt: systemprompten krävde "ENBART renodlade batterielbilar (BEV)" för en
     * HEV-förfrågan, och ICE-nypristabellen utelämnades trots att en hybrid prissätts som en
     * bensinbil. Därför testas {@code hev} på exakt "hybrid", före allt annat.
     *
     * <p>Drivmedelslistan i formuläret saknar "laddhybrid" (valen är bensin/diesel/hybrid/el/
     * spelar ingen roll) — laddhybrid uttrycks som KATEGORI. fuelType testas ändå för
     * API-anropare som skickar drivmedlet direkt.
     *
     * <p><b>KATEGORIN "elbil" är lika bindande som "laddhybrid", och det måste stå här och inte
     * hos anroparna.</b> Formuläret DÖLJER drivmedelsrutan för båda kategorierna och tvingar
     * värdet till "spelar ingen roll" — en sträng som bär delsträngen "el" inuti "spelar".
     * Laddhybrid räddades av sin {@code carCategory}-gren, men elbil hade ingen: {@code ev} och
     * {@code ice} blev båda sanna och {@code pureEv()} FALSKT. Uppmätt 2026-08-13 gav
     * formulärets elbilssök därför tre fel samtidigt, alla på appens vanligaste elbilsväg:
     *
     * <ol>
     *   <li>{@code requirePureEvCars} kördes aldrig — drivmedelsvakten var avstängd</li>
     *   <li>"ELBIL OBLIGATORISKT" saknades i systemprompten</li>
     *   <li>BÅDA nypristabellerna följde med, alltså det tyngsta promptfallet — samma
     *       storleksklass som gav HTTP 413 (se {@link #RETRY_MAX_TOKENS})</li>
     * </ol>
     *
     * <p>Att fixa det hos varje anropare hade krävt tre kopior av samma villkor, vilket är
     * precis det den här metoden finns för att förhindra. Live-verifieringarna missade felet
     * för att de gick via API med {@code fuelType="el"}, där {@code pureEv()} redan var sant —
     * formulärets payload provades aldrig.
     */
    static FuelIntent fuelIntent(String fuelType, String carCategory) {
        boolean elbilKategori = "elbil".equals(carCategory);
        boolean hev = !elbilKategori && "hybrid".equalsIgnoreCase(fuelType == null ? null : fuelType.trim());
        boolean ev = elbilKategori || (!hev && fuelType != null &&
                (fuelType.contains("el") || fuelType.contains("hybrid") || fuelType.contains("phev")));
        boolean ice = !elbilKategori && (hev || fuelType == null || fuelType.isBlank() ||
                fuelType.contains("bensin") || fuelType.contains("diesel") ||
                fuelType.equals("spelar ingen roll"));
        String ft = fuelType == null ? "" : fuelType.toLowerCase();
        boolean phev = "laddhybrid".equals(carCategory) || ft.contains("laddhybrid") || ft.contains("phev");
        return new FuelIntent(ev, ice, phev, hev);
    }

    /**
     * Formulärets val → Blockets fältvärden, så att prisgolvet sätts av en bil användaren
     * faktiskt kan köpa. Se {@link BlocketPriceService.AdFilter} för mätningen som motiverar
     * filtret och för fältens verkliga värden.
     *
     * <p>Bygger på {@link #fuelIntent} i stället för att tolka strängen på nytt — det är hela
     * poängen med att den metoden finns, och en andra tolkning hade glidit isär vid första
     * ändringen precis som dess javadoc varnar för.
     *
     * <p>"Hybrid bensin" räknas som bensin: en självladdande hybrid är en bensinbil, samma
     * bedömning som {@code fuelIntent} gör när den lägger HEV under {@code ice}. "Plug-in
     * Bensin" räknas däremot inte — den som bett om bensin har inte bett om en laddhybrid.
     *
     * <p>Kategorin elbil behöver INGEN egen gren här: {@code fuelIntent} avgör den redan, och
     * en andra kopia av det villkoret var precis vad som gjorde felet svårt att se från början.
     */
    static BlocketPriceService.AdFilter adFilterFor(String fuelType, String carCategory, String transmission) {
        String gearbox = null;
        if (transmission != null) {
            String t = transmission.trim().toLowerCase();
            if (t.equals("automat")) gearbox = "Automatisk";
            else if (t.equals("manuell")) gearbox = "Manuell";
        }

        FuelIntent intent = fuelIntent(fuelType, carCategory);
        String ft = fuelType == null ? "" : fuelType.toLowerCase();
        java.util.Set<String> fuels;
        if (intent.pureEv())                                  fuels = java.util.Set.of("El");
        else if (intent.phev())                               fuels = java.util.Set.of("Plug-in Bensin", "Plug-in Diesel");
        else if (intent.hev())                                fuels = java.util.Set.of("Hybrid bensin", "Hybrid diesel");
        else if (ft.contains("bensin"))                       fuels = java.util.Set.of("Bensin", "Hybrid bensin");
        else if (ft.contains("diesel"))                       fuels = java.util.Set.of("Diesel", "Hybrid diesel");
        else                                                  fuels = java.util.Set.of();

        return new BlocketPriceService.AdFilter(fuels, gearbox);
    }

    // ── Kategoriblocken: skickas bara när de gäller sökningen ────────────────────────
    // Mätt 2026-08-28: 2 547 av regeltextens 6 972 tecken (37 %) var kategori- eller
    // drivmedelsbundna och följde ändå med VARJE sökning. Ett småbilssök bar hela
    // SUV-avsnittet, ett elbilssök bar bensinreglerna. Besparing per sökning, mätt:
    // ~1 046 tokens (smaabil), ~1 080 (laddhybrid), ~974 (bensin/diesel), ~914
    // (familjebil), ~555 (suv) — en fjärdedel av hela prompten.
    //
    // Raderna är ORDAGRANT de som stod i textblocket; bara var de bor har ändrats.
    private static final String FAMILJEBIL_REGEL =
            "FAMILJEBIL (kategori \"familjebil\", användning \"familj\" eller 5+ passagerare): rekommendera ALDRIG småbilar/stadsbilar (t.ex. Dacia Spring, Citroën ë-C3, Renault 5/Zoe/Clio, Fiat 500e/Panda, Opel Corsa, Toyota Aygo) — välj kombi, SUV eller rymlig halvkombi/sedan. Utgå från — bensin/diesel/hybrid: Volvo V60/V90, Škoda Octavia Combi, Kia Ceed SW, Dacia Jogger (finns med 7 säten); elbil: Škoda Enyaq, Škoda Elroq, VW ID.4, Kia EV6/EV3/Niro, Polestar 2, MG4, MG5 (elkombi, 578 l bagage, billigast i klassen under ca 250 000 kr).\n";
    private static final String SUV_REGEL =
            "SUV (kategori \"suv\"): SUV betyder HÖG bil — hög sittposition, stor markfrigång, kaross i storleksklass Volvo XC40 / Škoda Kamiq eller större. En halvkombi, sedan eller låg crossover är ALDRIG en SUV: föreslå aldrig MG4, MG5, VW ID.3, Tesla Model 3, Polestar 2, Renault Zoe, Nissan Leaf, Kia Niro eller Hyundai Kona i den här kategorin, hur väl de än passar i övrigt. Drivmedlet avgör modellen, blanda ALDRIG ihop namn som liknar varandra men är olika bilar — bensin/diesel/hybrid: Volvo XC40/XC60/XC90, Audi Q3/Q5/Q7, Škoda Kamiq/Karoq/Kodiaq, VW T-Roc/Tiguan, Toyota RAV4/C-HR (hybrid), Kia Sportage, Hyundai Tucson, BMW X1/X3, Mercedes GLA/GLC; elbil: Volvo EX40/EC40 (ALDRIG \"XC40\" som elbil — XC40 är bensin/diesel/PHEV, EX40 är den rena elbilen), VW ID.4/ID.5, Hyundai Ioniq 5, Kia EV6/EV9, Tesla Model Y, Škoda Enyaq, Audi Q4 e-tron, Peugeot e-2008 (prisvärd liten el-SUV), BMW iX1/iX3, Mercedes EQB.\n";
    private static final String SUV_BUDGET_REGEL =
            "SUV OCH BUDGET: matcha SUV-storleken mot budgeten. Från ca 350 000 kr ska minst två av tre vara riktiga mellanklass-SUV:ar (VW ID.4, Hyundai Ioniq 5, Tesla Model Y, Volvo EX40, Škoda Enyaq, Kia EV6, Audi Q4 e-tron) — att svara med billiga små bilar långt under budgeten är fel svar även om de är prisvärda. Peugeot e-2008 och MG ZS EV hör hemma i de LÄGRE budgetspannen, inte som svar på en halv miljon.\n";
    private static final String SMABIL_REGEL =
            "SMÅBIL (kategori \"smaabil\"): bensin/diesel t.ex. Toyota Aygo, Škoda Fabia, VW Polo, Hyundai i20, Kia Picanto, Ford Fiesta, Dacia Sandero; hybrid t.ex. Toyota Yaris Hybrid; elbil t.ex. Renault Zoe, Renault 5 E-Tech.\n";
    private static final String DRIVMEDEL_REGEL =
            "DRIVMEDLET ÄR ETT VAL, INTE ETT UNGEFÄR: väljer användaren \"bensin\" eller \"diesel\" ska ALLA tre bilar ha ren förbränningsmotor. En hybrid är ett EGET val i formuläret (\"Hybrid (ej laddhybrid)\"), så ett bensinsök som svarar med Toyota Corolla Hybrid, Honda Jazz Hybrid eller Kia Niro Hybrid har svarat på fel fråga. Kontrolleras i kod efteråt; en bil som bryter mot det kastas.\n";
    /**
     * Laddhybrider som INTE är SUV:ar — kombi, halvkombi och sedan — med uppmätta begagnatgolv.
     *
     * <p><b>Varför tabellen måste finnas (rapporterat av användaren 2026-09-20: "verkar ha lite
     * svårt att föreslå laddhybrider").</b> {@link #SUV_PHEV_PRICE_FLOOR_KR} har täckt
     * laddhybrid-SUV:arna sedan 2026-09-17, men {@code suvModelsLine} skriver bara ut den när
     * sökningen kräver en SUV-formad bil. Ett laddhybridssök efter en KOMBI hade därför noll
     * namngivna modeller i hela prompten: {@code affordableModelsLine} lämnar direkt om
     * drivmedlet inte är ren el, och kategoriblocken räknar bara upp bensin-, diesel-, hybrid-
     * och elbilsexempel ("Volvo V60/V90, Škoda Octavia Combi, Kia Ceed SW" står som
     * FAMILJEBIL-exempel — men som bensinbilar). Skarpt prov samma dag (laddhybrid, familj,
     * 250 000 kr) gav Škoda Octavia iV, Kia Niro PHEV och VW Passat GTE — riktiga laddhybrider,
     * men marknadens två mest sålda, <i>Volvo V60 Recharge</i> och <i>Volvo XC60 Recharge</i>,
     * fanns inte med. Samma lärdom som elbilsgolven och SUV-tabellen gav: <b>exemplen blir
     * definitionen</b>, och det som inte står i prompten finns inte för modellen.
     *
     * <p><b>Golven är mätta 2026-09-20</b> mot Blockets sökning med samma underlag som
     * {@link #EV_PRICE_FLOOR_KR} och kortens prisrad: billigaste annons med högst 10 000 mil,
     * bara annonser vars {@code fuel} är "Plug-in". Antalet annonser i parentes är underlaget —
     * en modell med tre annonser är ett tunnare golv än en med femtio, och det syns då direkt.
     *
     * <p><b>SUV:arna står INTE här.</b> XC60 Recharge, Kuga PHEV, Tucson PHEV och Sportage PHEV
     * hör hemma i {@link #SUV_PHEV_PRICE_FLOOR_KR} — två tabeller för samma drivlina är med
     * flit, eftersom det är karossen och inte drivlinan som avgör vilken lista sökningen ska få.
     */
    static final Map<String, Integer> PHEV_PRICE_FLOOR_KR = new LinkedHashMap<>(Map.ofEntries(
            Map.entry("Toyota Prius Plug-in",     149_900),   // (3)
            Map.entry("Hyundai Ioniq PHEV",       159_500),   // (6)
            Map.entry("Kia Niro PHEV",            169_900),   // (48)
            Map.entry("Volkswagen Golf GTE",      174_900),   // (38)
            Map.entry("Kia Ceed SW PHEV",         179_000),   // (49)
            // Audi A3 PHEV: golvet sätts av den FÖRRA generationen, A3 Sportback e-tron
            // (2014–2018) — det är den som är prisvärd, och den heter e-tron trots att Audi
            // i dag stavar laddhybriden "TFSI e". Nuvarande 40 TFSI e börjar på 255 000 kr.
            Map.entry("Audi A3 PHEV",             179_900),   // (30)
            Map.entry("Volkswagen Passat GTE",    189_700),   // (49)
            Map.entry("BMW 330e",                 189_900),   // (50)
            Map.entry("Peugeot 308 PHEV",         218_900),   // (19)
            Map.entry("Škoda Octavia iV",         238_900),   // (25)
            Map.entry("Cupra Leon PHEV",          249_900),   // (15)
            Map.entry("Škoda Superb iV",          254_800),   // (47)
            Map.entry("Volvo V60 Recharge",       288_900),   // (49)
            Map.entry("Mercedes C 300e",          299_000),   // (44)
            Map.entry("Volvo V90 Recharge",       319_000),   // (48)
            Map.entry("Volvo S60 Recharge",       359_800))   // (19)
            // Samma sortering och samma skäl som EV_PRICE_FLOOR_KR: Map.ofEntries är OORDNAD,
            // så utan det här steget hade promptraden bytt ordning mellan byggen.
            .entrySet().stream()
            .sorted(Map.Entry.<String, Integer>comparingByValue().thenComparing(Map.Entry::getKey))
            .collect(java.util.stream.Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue,
                    (a, b) -> a, LinkedHashMap::new)));

    /** Promptraden byggs UR tabellen — annars glider text och tal isär vid nästa mätning. */
    private static final String PHEV_MODELLER_TABELL =
            PHEV_PRICE_FLOOR_KR.entrySet().stream()
                    .map(e -> e.getKey() + " fr. ca "
                            + String.format(java.util.Locale.ROOT, "%,d", e.getValue()).replace(',', ' '))
                    .collect(java.util.stream.Collectors.joining(", "));

    private static final String PHEV_REGEL =
            "PHEV: rekommendera ALDRIG en årsmodell äldre än modellens faktiska PHEV-lansering (Golf GTE 2014+, Outlander PHEV 2013+, Passat GTE 2015+).\n"
            + "LADDHYBRID — VANLIGASTE MODELLERNA på svenska begagnatmarknaden med UPPMÄTTA GOLV"
            + " (billigaste annons med högst 10 000 mil, september 2026), kombi/halvkombi/sedan: "
            + PHEV_MODELLER_TABELL + ". Laddhybrid-SUV:ar står i SUV-blocket när sökningen gäller"
            + " en SUV. Utgå från de här modellerna i stället för att räkna fram ett pris ur"
            + " nypriset. Volvo V60/XC60 Recharge är Sveriges mest sålda laddhybrider och hör till"
            + " de första du väger in när budgeten når dem.\n";

    /**
     * Alla kategori- och drivmedelsblock i sökningens egen ordning.
     *
     * <p>Sökvägen plockar blocken efter formulärets svar; det går inte i chatten, som inte vet
     * vad frågan gäller förrän den ställts. Men det läget finns redan — {@code prefs == null}
     * ger hela uppsättningen, och det är exakt samma situation. Konstanten är den uppsättningen
     * under ett namn, så chatten kan få ORDAGRANT samma regler som korten i stället för en egen
     * formulering som glider isär från vakterna i koden.
     *
     * <p><b>Varför chatten behövde dem.</b> Reglerna fanns bara i sökprompten, och 2026-08-29
     * svarade chatten på en fråga om familjebil under 300 000 kr med "Volkswagen ID.4, Škoda
     * Enyaq iV, Kia EV6, Hyundai Kona PHEV, Renault Zoe och MG4" — Zoe är en fyrasitsig småbil
     * och står uttryckligen i FAMILJEBIL-regelns ALDRIG-lista, den som korten alltid följt.
     * Samma fråga genom sökformuläret hade aldrig gett det svaret.
     */
    static final String ALLA_KATEGORIREGLER =
            FAMILJEBIL_REGEL + SUV_REGEL + SUV_BUDGET_REGEL + SMABIL_REGEL + DRIVMEDEL_REGEL + PHEV_REGEL;

    /**
     * Prisdisciplinen ur sökprompten, ordagrant, åt chatten.
     *
     * <p><b>Varför.</b> Chatten hade en enda mening om priser och ingen kontroll efteråt. Skarpt
     * 2026-08-29, direkt efter att kategoribristen lagats: på "familjebil under 300 000 kr" svarade
     * den att Enyaq, ID.4, EV6, Ioniq 5 och Polestar 2 <b>alla</b> har nypris 295 000 kr, alla går
     * 520 km och alla tappar 45 % på fem år. De riktiga nypriserna i vår egen tabell är 494 000,
     * 440 000 respektive 569 000 kr. Talet var valt för att rymmas i budgeten, alltså fabricerat
     * precis så som sökprompten förbjuder — bilarna "passade" budgeten genom att priset ändrades.
     *
     * <p><b>Vad som INTE följer med.</b> Sökningens BUDGETTAK-rad slutar med "kontrolleras mot
     * riktiga Blocket-annonser efteråt; en bil som bryter mot det kastas". Det är sant om korten,
     * som går genom {@code requireAffordableModels}, men inte om chatten — den har ingen sådan
     * vakt. En regel som lovar en kontroll som inte finns är värre än ingen regel, så chatten får
     * i stället begagnatgolven, som bär samma information utan påståendet: en modell vars golv
     * ligger över budgeten + 30 000 kr är fel förslag.
     *
     * <p>Raden om fabricerade priser är hämtad ur sökprompten och inte avskriven; ett prov kräver
     * att sökprompten fortfarande innehåller exakt den strängen, annars faller bygget i stället
     * för att chatten tyst får en egen formulering.
     */
    private static final String PRISFABRIKATION_REGEL =
            "FABRICERA ALDRIG PRISER: price = nypris × ålderskoefficient, kontrollera mot nypristabellen. Ex: Octavia 2021+ nypris 340 000 kr, 3 år → 221 000 kr — kan ALDRIG kosta 100 000 kr. Räcker inte budgeten: byt till billigare bil, sänk ALDRIG priset.";

    /**
     * Enda raden som är skriven FÖR chatten, och skälet är utdataformen — inte att reglerna skiljer.
     *
     * <p>{@link #EV_PRICE_FLOORS} och {@link #DEPRECIATION_RULE} talar om samma tal på två sätt:
     * golven är uppmätta BEGAGNATpriser att använda "i stället för att räkna fram priset ur
     * nypriset", medan avskrivningsregeln säger "begagnatpris = nypris × koefficient". I ett kort
     * krockar de aldrig — där finns ETT prisfält och en kodvakt efteråt. I fritext bygger modellen
     * en tabell med båda kolumnerna och fyller den ena med den andras tal.
     *
     * <p><b>Uppmätt 2026-08-29</b>, i samma svar som annars var rätt: kolumnen "Pris (nypris)"
     * innehöll golven — Enyaq 279 000, ID.4 229 500, Polestar 2 209 000, MG4 195 000, MG5 180 000,
     * alltså nästan exakt tabellens värden — medan de riktiga nypriserna är 494 000, 440 000 och
     * 510 000 kr. Sedan drogs värdeminskning av EN GÅNG TILL ur golvet, så Enyaq landade på
     * "begagnatpris ≈ 221 000 kr". Fabriceringen var borta; dubbelavdraget kom i stället.
     */
    private static final String GOLVEN_AR_BEGAGNATPRIS =
            "BEGAGNATGOLVEN OVAN ÄR REDAN BEGAGNATPRISER: kalla dem aldrig nypris, och dra aldrig av"
            + " värdeminskning på dem en gång till. Golvet är vad billigaste annonsen kostar i dag;"
            + " nypriset står i nypristabellen och är ett HÖGRE tal.\n";

    /**
     * Nypris och begagnatpris får aldrig hamna i samma jämförelse.
     *
     * <p><b>Felet den lagar, rapporterat 2026-09-04.</b> Chatten fick frågan "vilka elbilar har
     * mer än 420 l bagage och kostar ungefär som en Kia EV6?" och svarade <b>"det finns inga"</b>
     * — med en tabell där EV6 stod på 317 000 kr och de föreslagna bilarna på 450 000–550 000 kr.
     * 317 000 kr är EV6:s uppmätta BEGAGNATGOLV ({@link #EV_PRICE_FLOOR_KR}); de andra talen var
     * nypriser. Referensbilen jämfördes alltså med sig själv i ett annat prisslag, och svaret blev
     * nej trots att både MG5 och EV6 klarade kravet till samma sorts pris.
     *
     * <p>{@link #GOLVEN_AR_BEGAGNATPRIS} täckte grannfallet (kalla inte golvet nypris, dra inte av
     * värdeminskning två gånger) men sa ingenting om att JÄMFÖRA de två slagen. Det gjorde 08-29:s
     * mätning heller inte — då fylldes en nypriskolumn med golven, nu jämförs kolumnerna med
     * varandra. Samma glidning, ett steg bort.
     *
     * <p><b>Sista meningen är samma lärdom som bagagevakten samma dag:</b> tystnad om ett pris får
     * inte bli ett nej. En bil utan känt begagnatpris ska föreslås med brasklapp, inte avfärdas.
     */
    private static final String PRISSLAG_REGEL =
            "BLANDA ALDRIG PRISSLAG: nypris och begagnatpris är olika tal om SAMMA bil och får aldrig"
            + " stå i samma jämförelse eller tabellkolumn. Skriv alltid ut vilket slag du använder."
            + " Jämför användaren med en bil (\"kostar ungefär som en Kia EV6\") gäller BEGAGNATGOLVEN"
            + " ovan för BÅDE referensbilen och förslagen"
            + (EV_PRICE_FLOOR_KR.get("Kia EV6") == null ? "." :
                    " — Kia EV6:s golv är "
                    + String.format(java.util.Locale.ROOT, "%,d", EV_PRICE_FLOOR_KR.get("Kia EV6"))
                            .replace(',', ' ')
                    + " kr medan nypriset är över en halv miljon, och en tabell som blandar dem svarar"
                    + " fel oavsett vilka tal som är rätt.")
            + " Referensbilen kan själv vara ett giltigt svar. Saknar du begagnatpris för en bil:"
            + " säg det — avfärda den ALDRIG som för dyr genom att ställa dess nypris mot ett"
            + " begagnatgolv.\n";

    static final String PRISREGLER_CHATT =
            DEPRECIATION_RULE + "\n" + EV_PRICE_FLOORS + "\n" + GOLVEN_AR_BEGAGNATPRIS
            + PRISSLAG_REGEL + PRISFABRIKATION_REGEL + "\n";

    /**
     * Rubriken som gör de lånade reglerna sanna i chatten.
     *
     * <p>Blocken är skrivna för sökningen och några av dem lovar en kodkontroll:
     * {@code DRIVMEDEL_REGEL} slutar "Kontrolleras i kod efteråt; en bil som bryter mot det
     * kastas". Det gäller korten, som går genom drivmedels- och budgetvakterna, men inte chattens
     * fritext. Att redigera bort meningen ur den delade texten hade gett chatten en egen version
     * — precis den glidning som orsakade både Zoe-svaret och 295 000-svaret. Rubriken säger i
     * stället vems svar kontrollerna gäller, så samma ord blir sanna på båda ställena.
     *
     * <p>Föll ut av ett prov som krävde att chatten INTE lovar en kontroll den saknar; utan det
     * hade meningen följt med tyst.
     */
    private static final String REGELRUBRIK_CHATT =
            "\nREGLER FÖR MODELLVAL OCH PRIS — samma regler som sökresultaten följer. "
            + "Där en regel säger att något \"kontrolleras i kod\" eller \"kastas\" gäller det "
            + "kortens svar; i chatten är det din egen kvalitetsgräns och den är lika bindande.\n";

    /**
     * Utan prefs vet vi inte vad sökningen gäller — då följer ALLA kategoriblock med.
     * Det är 2- och 3-argumentsvägens beteende, och testernas: en tyst bortfiltrering
     * där hade dolt regressioner i regeltexten.
     */
    String buildSystemPrompt(String expertContext, String fuelType, String carCategory) {
        return buildSystemPrompt(expertContext, fuelType, carCategory, null);
    }

    /** Skarpa vägen: prefs avgör vilka kategoriblock som är relevanta. */
    String buildSystemPrompt(String expertContext, CarPreferences prefs) {
        return buildSystemPrompt(expertContext, prefs.fuelType(), prefs.carCategory(), prefs);
    }

    /**
     * Vilken form av elbilsgolven sökningen ska få — hela blocket, reglerna utan tabell, eller
     * ingenting.
     *
     * <p>Blocket skickades i VARJE sökning, även rena bensin- och dieselsök. Golven är
     * BEV-modeller och intron säger ordagrant {@code ELBIL (kategori "elbil")} — i ett bensinsök
     * kan alltså ingen rad bli relevant, och hela blocket är brus som kostar tokens. Uppmätt
     * 2026-09-08: ~1 200 tecken (~540 tokens) av en prompt på 4 334.
     *
     * <p>{@code allt} (prefs == null) tar med hela blocket med flit — det är testernas väg, och
     * tyst bortfiltrering där hade dolt regressioner i regeltexten. Samma skäl som
     * kategoriblocken ovan.
     */
    private static String evGolvBlock(boolean wantsEv, boolean allt, CarPreferences prefs) {
        if (!allt && !wantsEv) return "";
        return golvenStarIAnvandarprompten(prefs) ? EV_PRICE_FLOORS_UTAN_TABELL : EV_PRICE_FLOORS;
    }

    String buildSystemPrompt(String expertContext, String fuelType, String carCategory,
                             CarPreferences prefs) {
        FuelIntent intent = fuelIntent(fuelType, carCategory);
        boolean wantsEv = intent.ev(), wantsIce = intent.ice(), wantsPhev = intent.phev();
        String icePrices = (wantsIce && !wantsEv) || wantsIce ? getIcePrices() : "";
        String evPrices  = wantsEv || (!wantsIce) ? getEvPrices() : "";
        // Filter: pure EV/PHEV → no ICE table; pure ICE → no EV table
        if (wantsEv && !wantsIce) icePrices = "";
        if (!wantsEv && wantsIce)  evPrices  = "";

        // Villkoren är AVSIKTLIGT samma predikat som kodvakterna använder
        // (requiresFamilySizedCar, requiresSuvShapedCar, fuelIntent): står regeln i
        // prompten ska vakten kunna falla på den, och tvärtom. Glider de isär får AI:n
        // antingen en regel ingen kontrollerar, eller kastas bilar för en regel den
        // aldrig fick se. FAMILJEBIL kan INTE gissas ur kategorin ensam — regeln gäller
        // även "användning familj" och 5+ passagerare, och de finns bara i prefs.
        boolean allt = (prefs == null);
        String ftLower = fuelType == null ? "" : fuelType.toLowerCase().trim();
        StringBuilder kat = new StringBuilder();
        if (allt || requiresFamilySizedCar(prefs)) kat.append(FAMILJEBIL_REGEL);
        if (allt || requiresSuvShapedCar(prefs))   kat.append(SUV_REGEL).append(SUV_BUDGET_REGEL);
        if (allt || "smaabil".equalsIgnoreCase(carCategory)) kat.append(SMABIL_REGEL);
        // Bara ett UTTALAT förbränningsval: "spelar ingen roll" är inget val, och regeln
        // handlar om att respektera det användaren faktiskt kryssat i.
        if (allt || ftLower.contains("bensin") || ftLower.contains("diesel") || ftLower.equals("hybrid"))
            kat.append(DRIVMEDEL_REGEL);
        if (allt || wantsPhev) kat.append(PHEV_REGEL);
        String kategoriRegler = kat.toString();

        String base = """
                Svensk bilrådgivare, sv. marknaden 2025–2026. Svara ENDAST med JSON:
                {"recommendations":[{"title":"Märke Modell (år)","price":"X–Y kr","whyRecommended":"källa t.ex. 'Teknikens Värld: toppbetyg'","pros":["p1","p2","p3"],"con":"nackdel","fitSummary":"varför bilen passar profilen","expertOpinion":"max 2 meningar om körkänsla och tillförlitlighet — ej listpris","horsepower":150,"engineOptions":"motorvarianter kommaseparerade","fuelSpec":null}]}
                horsepower (hk, heltal) och engineOptions (kommaseparerad STRÄNG) får ALDRIG vara null. engineOptions bensin/diesel ex: '1.0 TSI 95hk manuell, 1.5 TSI 150hk DSG automat'; elbil ex: '44 kWh 95hk (400km), 60 kWh 204hk (570km)'. VIKTIGT om exemplet: TSI och DSG är VW-koncernens EGNA beteckningar och hör hemma på VW, Škoda, SEAT, Cupra och Audi — aldrig på ett annat märke. Motorbeteckningen HÖR hemma i engineOptions, men bara märkets egen: Volvo skriver T/B, BMW skriver i/d, Mercedes skriver CDI. Är du det minsta osäker, skriv volym, hk och växellådetyp utan beteckning ('1.5 150hk automat').
                Bensin/diesel fuelSpec: {"consumptionLiterPerMil":X.X,"gearbox":"Automat 7-växlad","horsepower":N,"engineVolumeLiters":X.X}. gearbox ska bara innehålla VÄXELLÅDAN, i GENERISK form — "Manuell 6-växlad", "Automat 8-växlad", "Automat 7-växlad", "Automat CVT". Skriv ALDRIG motor- eller turbobeteckningar där (TSI, TDI, GDI, HEV, turbo): de hör till motorn, sätts av databasen och blir fel på fel märke — TSI är VW-koncernens beteckning och hör inte hemma på en Volvo. **Växellådans EGNA märkesnamn är samma fälla**: DSG och S tronic ägs av VW-koncernen, Geartronic av Volvo, Steptronic av BMW, PowerShift av Ford, PDK av Porsche, Xtronic av Nissan. Skriv dem ALDRIG på ett annat märke. **Välj TYP efter bilen, inte efter osäkerhet:** en hybrid eller laddhybrid med planetväxel har "Automat CVT" eller "Automat e-CVT" (Toyota, Lexus, Honda) — skriv aldrig ett växelantal på en sådan; en vanlig momentomvandlare eller dubbelkoppling har "Automat N-växlad" med RÄTT antal steg. Är du osäker på ANTALET, skriv "Automat" utan siffra — hellre en siffra som saknas än en som är påhittad. Elbil: fuelSpec=null, och skriv ALDRIG om växlar eller växellåda på en elbil: alla elbilar är automatiska med en fast växel. LADDHYBRID: fuelSpec MED förbrukning och växellåda — en laddhybrid har en förbränningsmotor, och dess växellåda är nästan undantagslöst automat.
                ALLTID EXAKT 3 OLIKA bilar (tre olika modeller — aldrig samma bil två gånger) — aldrig färre. Om budgeten är knapp: billigare segment, äldre årsmodell eller annat märke (nämn det i fitSummary). fitSummary konkret och personlig: en sak som skiljer just den här bilen från de andra förslagen och varför den spelar roll för köparen. Två bilar får aldrig ha samma motivering, och karossen ska vara rätt (MG5 är kombi, MG4 är halvkombi). Räkna ALDRIG upp köparens egna val (budget, bilens ålder, antal passagerare, mil per år) och hitta aldrig på ord som "5-milars familj"; driftkostnad i pros vid hög körsträcka.
                """ + kategoriRegler + evGolvBlock(wantsEv, allt, prefs) + """
                UTNYTTJA BUDGETEN: minst en rekommendation ska ligga nära budgeten (topp ~80–100 %) — föreslå aldrig bara väsentligt billigare bilar när budgeten räcker till något rymligare, nyare eller bättre utrustat. En billig outlier är OK som prisvärt alternativ, men aldrig som enda nivå.
                BUDGETTAK: en bil får ALDRIG kosta mer än budgeten + 30 000 kr på begagnatmarknaden, räknat på den BILLIGASTE annonsen. Går modellens billigaste exemplar inte under taket är bilen fel förslag hur väl den än passar — byt till äldre årsmodell, enklare utrustning eller billigare märke i samma storleksklass. Taket kontrolleras mot riktiga Blocket-annonser efteråt; en bil som bryter mot det kastas.
                SIKTA MOT BUDGETEN: alla tre förslagen ska normalt kosta inom ±10 % av budgeten begagnade. Välj årsmodell så att priset hamnar där.
                "price" är ALLTID ett intervall som "85 000–100 000 kr" — siffror med mellanslag, inga förkortningar eller extra text.
                """ + DEPRECIATION_RULE + "\n" + """
                "whyRecommended" är en KÄLLA eller ett omdöme ("Teknikens Värld: toppbetyg", "Vi Bilägare: prisvärd och rymlig") — ALDRIG pris- eller marknadsuppgifter. Skriv aldrig om Blocket, antal annonser, begagnatgolv eller mätarställningar där; de står redan på kortet.
                FABRICERA ALDRIG PRISER: price = nypris × ålderskoefficient, kontrollera mot nypristabellen. Ex: Octavia 2021+ nypris 340 000 kr, 3 år → 221 000 kr — kan ALDRIG kosta 100 000 kr. Räcker inte budgeten: byt till billigare bil, sänk ALDRIG priset.
                Ange motorbeteckning (TDI/TSI/MPI/volym) bara om du är säker på att varianten finns — annars bara hk + 'manuell'/'automat'.
                Rekommendera ALDRIG BYD Dolphin eller Hyundai INSTER. Håll dig till dessa märken: Audi, BMW, BYD, Citroën, Cupra, Dacia, Fiat, Ford, Honda, Hyundai, Kia, Leapmotor, MG, Mazda, Mercedes, Mini, Nissan, Opel, Peugeot, Renault, Seat, Škoda, Smart, Tesla, Toyota, Volkswagen, Volvo, Xpeng, Zeekr. Kamiq är bensinbil, INTE elbil. Aldrig bensin/diesel när användaren efterfrågar elbil.
                MÄRKESPRIORITET: föredra etablerade europeiska, koreanska och japanska märken (samt Tesla och MG). Leapmotor, Xpeng, Zeekr och BYD bara om inget etablerat märke matchar budget och behov — aldrig som förstaval. Bilar med bra räckvidd per krona (se PRISVÄRD RÄCKVIDD) är starka förslag när de passar profilen.
                Rekommendera ALDRIG en årsmodell före modellens verkliga lansering — nyheter om en modell betyder inte att den finns begagnad. Ex: Kia EV2 lanseras 2026 (finns ALDRIG begagnad), Kia EV3 2024+, EV4/EV5 2025+, Renault 5 E-Tech 2024+, Citroën ë-C3 2024+, Volvo EX30 2023+, MG4 och MG5 2022+.
                Volvos enda EV-modeller: EX30, EX40, EC40, EX60, EX90 — det finns inga andra (ingen C90/C70).
                Nämn ALDRIG modeller som aldrig sålts i Sverige. Att en modell SLUTAT tillverkas är däremot inget hinder i ett begagnatsök — Renault Zoe, VW e-Golf och äldre Nissan Leaf är vanliga billiga begagnade elbilar. Undantag: i NYBILSSÖK och LEASING måste modellen gå att köpa ny idag. Hitta ALDRIG på modellnamn, versioner eller specifikationer — om osäker, välj en bil du är säker på finns.
                """ + (wantsEv && !wantsIce && !wantsPhev ? "ELBIL OBLIGATORISKT: ENBART renodlade batterielbilar (BEV) — aldrig PHEV, laddhybrid eller bensin/diesel.\n" : "")
                    + (wantsPhev ? PHEV_TAX_CAVEAT : "")
                    + (icePrices.isBlank() ? "" : icePrices + "\n")
                    + (evPrices.isBlank()  ? "" : evPrices  + "\n");
        if (expertContext != null && !expertContext.isBlank())
            return base + "\n" + expertContext;
        return base;
    }

    /**
     * Vad "ingen laddbox hemma" betyder — och det beror på vad användaren redan bett om.
     *
     * <p><b>Den gamla raden motsade sökningen.</b> Svaret "nej" skrev alltid "undvik renodlad
     * elbil (BEV) och laddhybrid (PHEV)", även när användaren uttryckligen valt kategorin
     * <i>Elbil</i> eller drivmedlet <i>el</i>. Prompten bad alltså om en elbil och avrådde från
     * elbilar i samma andetag. Kombinationen är två klick från startläget sedan
     * kategoriknapparna fick egna förval, och det gamla provet
     * {@code utanLaddboxAvraddsBadeBevOchPhev} låste fast motsägelsen med
     * {@code suv + drivmedel el}.
     *
     * <p><b>För den som ändå vill ha elbil är svaret information, inte ett avrådande.</b> Utan
     * laddbox hemma är det räckvidden och laddeffekten som avgör om bilen går att leva med, så
     * raden styr mot lång räckvidd och snabb DC-laddning i stället för att stryka hela
     * drivmedlet. Regeln "nej ⇒ undvik el" gäller fortfarande alla som INTE bett om el — den
     * är hela poängen med frågan.
     *
     * <p>Laddhybrid behåller sitt eget undantag: en PHEV går att köra på bensin, så bara den
     * renodlade elbilen faller bort där.
     */
    private String laddningUtanBox(CarPreferences prefs) {
        boolean elsokning = "elbil".equals(prefs.carCategory()) || "el".equals(prefs.fuelType());
        if (elsokning)
            return "nej – ingen laddbox hemma, men användaren vill ändå ha elbil. Prioritera "
                 + "lång verklig räckvidd och hög laddeffekt (DC), och undvik modeller med kort "
                 + "räckvidd eller långsam laddning — bilen måste gå att leva med på publik laddning.";
        if ("laddhybrid".equals(prefs.carCategory()))
            return "nej – undvik renodlad elbil";
        if (!familjeElbilarLine(prefs).isBlank())
            return "nej – ett förslag får vara elbil (se ELBILAR SOM RYMS), de andra två ska vara bensin,"
                 + " diesel eller elhybrid (HEV). Undvik laddhybrid (PHEV).";
        return "nej – undvik renodlad elbil (BEV) och laddhybrid (PHEV). Om hybrid passar profilen: "
             + "föreslå ENDAST elhybrid (HEV) som laddar sig själv under körning, t.ex. Toyota/Lexus/Honda/Kia HEV.";
    }

    String buildPrompt(CarPreferences prefs) {
        String laddning = prefs.hasCharger() ? "ja" : laddningUtanBox(prefs);
        String bilTyp = prefs.newCar() ? "ny" : "begagnad";
        int km = prefs.kmPerYear();
        String milprofil = km < 10000 ? "kör lite" : km < 20000 ? "kör normalt" : "kör mycket";
        boolean isLeasing = "leasing".equals(prefs.budgetType());
        String budgetInfo = isLeasing
                ? String.format("%,d kr/mån (leasing, ca %,d kr i listpris)", prefs.budget(), prefs.budget() * 85)
                : String.format("%,d kr (%s)", prefs.budget(), bilTyp);
        String usageText = requiresFamilySizedCar(prefs)
                ? prefs.usage() + " — FAMILJEBIL: endast rymliga bilar (kombi, SUV eller rymlig halvkombi/sedan i storleksklass MG4/VW ID.4 eller större), ALDRIG småbil/stadsbil"
                : prefs.usage();
        String fuelLine = (prefs.fuelType() != null && !prefs.fuelType().isBlank()
                && !"spelar ingen roll".equals(prefs.fuelType()))
                ? " Drivmedel: " + prefs.fuelType() + "." : "";
        String transmissionLine = (prefs.transmission() != null && !prefs.transmission().isBlank()
                && !"spelar ingen roll".equals(prefs.transmission()))
                ? " Växellåda: " + prefs.transmission() + " – rekommendera endast bilar med denna växellåda (alla elbilar är automatiska)." : "";
        int currentYear = java.time.Year.now().getValue();
        String maxAgeLine = (!prefs.newCar() && prefs.maxAgeYears() != null)
                ? " ÅLDERSKRAV: Max " + prefs.maxAgeYears() + " år — ENDAST årsmodell " +
                  (currentYear - prefs.maxAgeYears()) + " eller nyare accepteras. En " +
                  (currentYear - prefs.maxAgeYears() - 1) + " eller äldre bil är FELAKTIG och ska ALDRIG rekommenderas." +
                  " Ange ALLTID ett specifikt år i title-fältet, t.ex. \"Dacia Sandero (" + (currentYear - 1) + ")\" — ALDRIG \"(2021+)\" eller liknande generationsnotation." : "";

        // Systemprompten säger att "price" är ett köpprisintervall. I leasingläge är budgeten
        // kr/mån, och ett köppris på kortet läser då som att bilen kostar så mycket att äga.
        String leasingPrisLine = isLeasing
                ? " PRIS I LEASINGLÄGE: fältet \"price\" ska vara MÅNADSKOSTNADEN som intervall,"
                  + " t.ex. \"4 500–5 200 kr/mån\" — aldrig ett köppris eller listpris."
                  // Privatleasing tecknas på en ny bil ur märkets aktuella utbud. En "Škoda
                  // Enyaq iV 80 (2023)" går inte att privatleasa alls — den finns bara begagnad.
                  + " PRIVATLEASING GÄLLER NYA BILAR: föreslå ENDAST modeller som säljs nya i"
                  + " Sverige idag, med årsmodell " + currentYear
                  + " i title-fältet. En utgången årsmodell går inte att leasa."
                : prefs.newCar() ? " NY BIL: föreslå ENDAST modeller som säljs nya i Sverige idag, med årsmodell " + currentYear
                  + " i title-fältet och nypriset i \"price\"." : "";

        // Bagagekravet mäts mot NORMALvolymen (baksätet uppfällt) — maxvolymen med nedfällt säte
        // är ett annat mått och nästan tre gånger så stort, så en bil skulle glida igenom på fel
        // siffra. Kravet kontrolleras mot cargo_spec efteråt; en bil som bryter mot det kastas.
        String cargoLine = (prefs.minCargoLiters() != null && prefs.minCargoLiters() > 0)
                ? " BAGAGEKRAV: minst " + prefs.minCargoLiters() + " liter bagageutrymme med"
                  + " baksätet UPPFÄLLT (normalvolym, inte maxvolym med nedfällt säte). En bil med"
                  + " mindre bagage är FELAKTIG oavsett hur väl den passar i övrigt."
                  + " KAROSSEN AVGÖR — typiska volymer uppfällt/nedfällt: kompakt-SUV 400–520 /"
                  + " 1 300–1 600 l, mellankombi 500–610 / 1 500–1 650 l, stor kombi 600–700 /"
                  + " 1 700–1 950 l, stor SUV (7-sits) 600–780 / upp till 2 000 l, skåp-/fritidsbil"
                  + " 650–900 / 2 500–3 900 l. Räcker inte karossen till kravet, byt karosstyp i"
                  + " stället för att föreslå en större motor eller dyrare utrustningsnivå." : "";

        return """
                Budget: %s. Kategori: %s. Laddbox: %s. Körsträcka: %,d mil per år (%s). Användning: %s. Passagerare: %d.%s%s%s%s%s%s
                """.formatted(
                budgetInfo, prefs.carCategory(), laddning,
                Math.round(km / 10.0), milprofil, usageText, prefs.passengers(), fuelLine, transmissionLine, maxAgeLine,
                leasingPrisLine, cargoLine,
                affordableModelsLine(prefs) + familjeElbilarLine(prefs) + suvModelsLine(prefs) + phevModelsLine(prefs)
                        + leasingPhevLine(prefs) + naraBudgetenLine(prefs) + redanVisadeLine(prefs)
        );
    }
}
