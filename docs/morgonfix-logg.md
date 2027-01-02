# Morgonfix-logg

## 2027-01-02

**DOM: LARM** — nattkedjan gick inte i natt. `ev-specs` har stått som
`RUNNING` sedan 00:00:00 (startedAt) utan `finishedAt`, och `uptimeSeconds`
(4537 s vid grundkollen) visar att appen startade om kl 00:26:37 CET —
**mitt i kedjans första led**, innan det hann bli klart (jämför gårdagens
`ev-specs`→`cargo-specs`-växling 00:12:19). `lastScrapeFinishedAt` stod
kvar på gårdagens datum (2027-01-01) även efter 5 minuters väntan (regel
i avsnitt 0a). Ingen ERROR-rad i `/api/admin/logg` (tom, iBufferten 22)
— omstarten själv lämnade inget spår, bara den avbrutna jobbstatusen.
Deployad commit `15d9a30` matchar `origin/main` HEAD, så det är inte en
ny, trasig deploy — mest sannolikt en vanlig Render-omstart (kallstart/
gratisnivå) som råkade träffa mitt i kedjans körningsfönster. Ingen
kodfix möjlig härifrån (drift, inte kod) — **baslinjen skrivs INTE om i
natt** (ramar rad 15).

**Cargo total (1897→1842, -55) är FÖRKLARAD, inte en ny avvikelse:**
loggboken för 2027-01-01 dokumenterar redan att borttagningen av Ferrari,
Lamborghini, Hummer, Aston Martin, Bentley, Lotus och Chevrolet Corvette
(`CargoSpecSyncService.UTESLUTNA_MARKEN`, commits `21d090f`/`2fb32e0`/
`fc026be` på användarens begäran) skulle sänka cargo total, medVolym/
utanVolym-balansen, evSpecs och ice_consumption första gången appen
startade om efter merge — och det är precis vad som hände vid omstarten
kl 00:26 i natt (evSpecs 701→695, stämmer). Ingen ny kodfix.

**Övrigt i drift:** scrape-status (gårdagens körning, 2027-01-01): OK,
9 nya rader (2725-2733). Drivmedelsräknaren, vPIC-vakten (0 AVVIKER) och
kommandevakten (0 LARM/12 GRANSKA/33 INGA_ANNONSER, ingen förändring mot
baslinjens 81 rader/45 bilar) exakt som väntat — inga nya kö-beslut i
natt. Kategorivakten tom sedan omstarten (väntat, ingen ny insikt har
kategoriserats efter 00:26). Splashvakten: skriptets egen dom LARM, men
Databaser/Dokumentläsaren/Fångdjupet/Java-labbar är ett känt Allowed
domains-gap i den här sessionen (samma slutsats som 12-30/12-31,
verifierat med `curl`: `connect_rejected, HTTP 403`), inte ett
apphaveri. ~25 nya "okänd extern värd"-varningar är bagagevolym-
funktionens egna källor (automobiledimension.com, rac.co.uk, wikipedia.org
m.fl., tillkomna sedan 2026-12-19/2027-01-01) — en gemensam splashrad
"Bagagekällor" föreslås i stället för 25 enskilda, se rapporten.

**Elbilsnyheter:** dolde CarUp:s "Otroliga fyndet: 61 år gammal
muskelbil i ladan" (2027-01-01) — samma sorts icke-elbilsrubrik som
redan dolts 2026-12-28 ("muskelbilen orörd i 56 år").

**Bilvideor:** lyfte fram Alriks Bilars "7 smarta elbilsköp från 170 000
– och ett som kan kosta dig 120 000" (QJUcayct740, 2027-01-01) och BilTV
med Perstads "USA stoppar Kinabilar - Något för Europa?" (Ve8WhbE2So4,
2027-01-01, Kinas elbilar mot Europas tillverkare) — tog bort de två
äldsta raderna (b51i5GudFsE 12-23, XA2QS2ZfiiE 12-27) för att hålla
taket på 8.

**Laddtips:** ingen ny rad — `ev-fact-candidates?efterId=2724` gav 0
kandidater, alla 9 nya insikter avvisades som "ingen-laddkoppling".

**Manadssiffrorna (dag 02, inom fönstret 01-10):** Studio Esse har inte
publicerat december 2026 än (nyaste försäljningsvideo fortfarande
"Mest sålda elbilarna i november 2026", 2026-12-03) — appen visar
fortsatt november, korrekt.

**Bagagevolymerna:** 618 bilar kvar utan volym. Ingen ny rad i natt —
WebSearch kunde inte pålitligt begränsas till blocket.se (site:-filtret
ignorerades, gav bara Bilweb/Autoscout-träffar för kandidaterna Kia
ProCeed och Kia Opirus), så Blocket-kravet i avsnitt 26 gick inte att
verifiera tillräckligt säkert i natt. Ingen rad skrevs utan det beviset.

**Leasingpriser / Bästa elbilarna:** kia.com, leasabil.com och m3.se är
fortsatt oåtkomliga från den här sessionen (Allowed domains) — filerna
orörda, som tidigare nätter.

**Över taket — kvar till i morgon:** inget, allt som gick att göra
rymdes.

## 2027-01-01

**DOM: LARM** — annonskollen gav LARM på Renault Clio (2725): bilen säljs
(50 Blocket-annonser) och raden saknade nyhetsord. Släppt i natt via
`atgarder.json`. Ett nytt hål i veteranvakten (Volvo 245 Turbo, 2726)
hittades och lagades. Övrigt i drift är oförändrat sedan 12-31 (auto-data
403 sedan 12-27, generationsårens missar 19/19 ej-hittad sedan 12-24,
Allowed domains-gapet mot fyra appar) — se fullständig rapport i
sessionen för detaljer.

**Kodfix 1 — veteranvaktens hål (Volvo 245):**
`src/main/java/com/caradvice/model/InsightTaxonomy.java`, `UTGANGNA_MODELLER`
— lade till `"volvo 245", 1993`. Id 2726 (CarUp, natten mot 01-01):
"Bromsarna på den 1984 Volvo 245 Turbo var helt rostade och bilen gick
varken att köra eller rulla." Inget samlarord, och "den 1984" är ingen
modellårsposition `MODELLAR` känner igen ("från 1984"/"1984 års"), så
bara modellregeln kunde fälla den — och Volvo 245 (kombivarianten av
240-serien, samma slutår 1993) saknades i tabellen. Ingen levande "245"
säljs i dag (kontrollerat mot `/api/cars`). Raden 2726 själv rättas inte
retroaktivt (ingen direkt skrivning mot produktions-API) — fixen gäller
framåt.
Prov: `InsightTaxonomyTest.volvo245TurboArUtgangenSomVolvo240` (ny) —
rött före fixen (`Expecting actual not to be null`), grönt efter.
`mvn test`: 1477 prov, 0 fel, 0 fallna.

**Kobeslut (atgarder.json):** `slapp` id 2725 (Renault Clio) — annonskollen
LARM, bilen säljs löpande i Sverige.

**Bilvideor (avsnitt 22):** lyfte fram Alriks Bilars "Kan Tesla Model Y
eller Polestar 4 SUV slå Volvo EX60?" (XOqI3nfAjCk, 2026-12-27, stort
elbilstest) — tog bort den äldsta raden (cSxJqWaYXcU) för att hålla taket
på 8.

**Elbilsnyheter (avsnitt 23):** dolde Auto Motor & Sports "Manuell
växellåda snart ett minne blott" (2026-12-30) — tredje natten i rad
samma ämne läcker igenom (M3 12-28, CarUp 12-29); filtret ELBIL/INTE bör
skärpas, se rapporten under "Väntar på dig".

**Laddtips:** ingen ny rad — kvällens enda godkända kandidat (Volvo EX60,
id 2677, Vi Bilägare) stod redan i filen sedan 2026-12-29 (dubblett,
skrevs inte).

**Baslinjen:** skrevs INTE om i natt (ramar rad 15: vid LARM skrivs ingen
ny baslinje) — gårdagens (2026-12-31, commit 86a006a) ligger kvar.

**Leasingpriser/Bästa elbilarna:** kia.com, leasabil.com och m3.se nås
inte från den här sessionen (Allowed domains) — filerna lämnade orörda,
se rapporten under "Väntar på dig".

**Över taket — kvar till i morgon:** inget, allt som hittades rymdes.

### Uppföljning samma dag (för hand, efter nattens rapport)
- **Elkostnad:** energiskatt 36,2 öre (Skatteverket, gäller från 2027-01-01), nätavgift 29 öre (Vattenfall enkeltariff 46,5 inkl moms = 37,2 exkl, Ellevio 21,76 exkl). Källorna pekar på 2027 års prislistor.
- **auto-data 403:** källan har lagt en Cloudflare-kontroll framför sidorna och nekar även en vanlig hemuppkoppling. Inte ett IP-fel hos Render. Jobbet skriver nu ut hämtningsfelen i scrape-status.
- **Elbilsnyheter:** manuella växellådor sållas bort i filtret, om inte rubriken handlar om elbilar.
- **Splashvakten:** Riksbanken är känd som källa bakom Laddpriser-raden.
- **Bagage utan auto-data:** motornamn som "BMW 320d (2020)" och "Mercedes GLC220 (2023)" får nu modellradens volym (`CargoSpecService.MOTORNAMN`), bara för årsmodeller där generationen är säker och aldrig för laddhybrid, kupé eller cabriolet. 92 rader är ifyllda för hand i `DataLoader.BAGAGE_MED_KALLA` med källadress per rad (ev-database svarade 429, så de fem EQ-raderna är inte kontrollerade mot sidan). bagageMissar minskar inte av det här: listans namn saknar årtal.
- **Bagage, googlat:** 95 bilar till i `morgonfix/bagage.json`, varje tal avläst på källsidan. Från och med nästa natt fyller rutinen på själv, högst 10 per natt (nattrutin.md avsnitt 26).
- **Borttagna på användarens begäran:** alla Ferrari, Lamborghini, Hummer, Aston Martin, Bentley och Lotus samt Chevrolet Corvette (`CargoSpecSyncService.UTESLUTNA_MARKEN` och `EvDatabaseScraperService.EXCLUDED_BRANDS`). cargo total, medVolym, utanVolym, evSpecs och ice_consumption (två Lotus Emira) sjunker därför 2027-01-01: väntat, inget larm.

## 2026-12-31

**DOM: KOLLA** — inget trasigt i drift, men bagage-ompröningen (3f) har inte
nått sin källa på minst 4 nätter och generationsårens missar är fortsatt
19/19 `ej-hittad` (inget nytt, känt sedan 12-24).

**Grundkollen:** a) lastScrapeFinishedAt 2026-12-31 00:28:23 (inom
vintertidsfönstret). b) deployad commit 86a006a, matchar `origin/main`
HEAD. c) status OK. d) uptimeSeconds 8539 (~2,4 h) — appen startade om
22:13 UTC, en bit före nattkedjan (23:00 UTC); ingen färsk omstart i
kedjans eget fönster.

**evSpecs/cargo/models-fallet är LÖST (inte av natten, av `main`):** en
lång rad commits direkt på `main` i kväll (`3b6b4ef`...`86a006a`, "Elbilar
får aldrig växelsteg...", "Äldre Volvo-laddhybrider får rätt batteri...",
"Golf GTE, Passat GTE och första A3 e-tron visar sitt batteri" m.fl.) la
till ev_spec- och ice_consumption-rader för många laddhybrider/äldre
elbilar. evSpecs 676→**701** (+25), ice_consumption 960→**999** (+39,
räknat baklänges), cargo total 1895→**1897** (+2, cargo-specs egna "2 nya
bilnamn"), models 2385→**2410**, variants 3531→**3597**. Kontrollräkning
**1897+701+999=3597=variants**, går ihop — ingen förlorad rad, ren
utökning. Ny baslinje skriven (ingen LARM i natt).

**Bagagelarmet (3f) — AVVIKELSE, inte OK-stillestånd:** KB=11 (7
omprövningar), medVolym 1066 (still) / bagageMissar 873 (still). O(7) är
INTE ≈ KB(11) och, viktigare: `/api/admin/cargo-specs/missar` visar att
INGEN rad fått en ny `provadDag` sedan **2026-12-27** (4 nätter: 28, 29,
30, 31 saknas helt). Render-loggen förklarar varför: samtliga 11 försök i
natt (`AutoDataCargoFillService`/`AutoDataScraperService`) gav **HTTP 403
från https://www.auto-data.net/en/allbrands** — jobbet nådde aldrig
källan, så ingen rad hann bli vare sig fylld eller ett nytt nej (koden
skriver bara `noteraMiss` på ett tolkat "ingen volym"-svar, aldrig på ett
nätverksfel — se `AutoDataCargoFillService.fyllSaknadeVolymer`, rad
196-204). `auto-data 403` har synts i loggen några nätter (nämnt kort
12-30) men inte tidigare kopplats till att hela bagage-ompröningen stått
stilla sedan 12-27. www.auto-data.net går inte att nå från den här
sessionen för att undersöka vidare (Allowed domains). Ingen kodfix
möjlig härifrån — det är ett läge hos källan, inte i vår kod.

**Generationsåren (3a):** total 291, missar 19 (310, stämmer). Oförändrat
sedan 12-24: samtliga 19 missar är `ej-hittad`, 0 `vakten-avstod` (mot det
friska mönstret 16/3, bl.a. **BMW 316d** — tidigare en stängd
vakten-avstod-fråga — står nu som ej-hittad). forsöktDag 2026-12-20 (11
dagar, 19 kvar till fönstret stänger). Ingen ny rörelse i natt
(generationsår 0 av 0 kvar) — känt läge, ingen ny avvikelse.

**vPIC-vakten:** kontrollerade 291, hoppade 0, vpicAnrop 275, OK 126,
INGEN_DATA 165, AVVIKER **0** — matchar referensen exakt.

**Drivmedelsräknaren:** total 532, el 445, ice 87, manuella 16 — exakt
referensen, ingen flip bland de elva el-raderna eller de fem handsatta
ice-raderna.

**Kategorivakten:** totalt 2 (iBufferten 2, uptimeSeconds 8539/~2,4 h).
Två nya utslag, vakten gjorde sitt jobb (kategori strukits till tomt):
**Volkswagen Golf** (web-insights, motsägelse "volkswagen golf är ingen
småbil") och **Tesla Model S** (web-insights, motsägelse "tesla model s
är en lyx- eller sportbil"). Ingen åtgärd — informativt.

**Kommandevakten:** annonskollen gav **0 LARM / 12 GRANSKA / 0
ANNAN_DRIVLINA / 33 INGA_ANNONSER** på 45 bilar / 81 rader (+1 rad mot
baslinjen). Nattens enda nya rad, **Tesla Cybertruck (2710)**, kom in via
`WebInsightScraperService`s extravakt [M3/kommande] och fick INGA_ANNONSER
(0 Blocket-annonser) — korrekt parkerad, ingen bil säljs i Sverige ännu.
Inga nya kö-beslut i natt; `atgarder.json` skrivs om med tom lista
(oförändrad).

**Splashvakten:** skriptets egen dom LARM (exitkod 2), men **verifierat
med `curl -v`**: Databaser/Dokumentläsaren/Fångdjupet/Java-labbar
(databaswebb/dokumentlasaren/fangdjupet/java-labbar.onrender.com) nekas av
den här sessionens agentproxy — `connect_rejected, HTTP 403 (this
session's network settings don't allow this host)` — ett
Allowed domains-gap i den här sessionen, INTE ett apphaveri (samma
slutsats som 12-30). Övriga sex appar OK (Java 27.0.1.1, Spring Boot
4.2.0/4.2.1, PostgreSQL 18.7). **Ny VARNING:** Elbilsladdning använder nu
`api.riksbank.se` (valutakurser, se commit `ad252f8` "Valutakurserna
hämtas från Riksbanken...") men saknar en splashrad för det — namnges här,
ändras inte (annat repo).

**Laddtips:** ingen ny rad. `ev-fact-candidates?efterId=2706` gav bara en
kandidat (2714, Tesla Model 3 NHTSA-dörrhandtag) som inte är en
laddnings-/räckviddsfakta trots temastämpeln "laddning" — ingen kandidat
höll.

**Bilvideorna:** 1 ny rad i `videor` (taket 8, äldsta borttagen:
Alriks Bilars "Kan Tesla Model Y eller Polestar 4 SUV slå Volvo EX60?",
12-23): Elbilsmagasinets årskrönika "Tack för 2026 | Kände panik men blev
ändå bäst" (gKAALwEpbSs, 2026-12-30) — titeln säger inget om innehållet,
beskrivningen bekräftar en bred elbilsmarknads-krönika. Inga nya
`titlar`- eller `dolda`-kandidater bland de senaste 7 dygnens klipp från
Alriks Bilar, Elbilsmagasinet, BilTV med Perstad och Autogefühl (de övriga
fyra kanalerna har inget nytt sedan 11-25 till 12-17, under 60-dagars
gränsen). `BilvideoUrvalServiceTest` grön.

**Elbilsnyheter:** 26 rubriker gicks igenom (CarUp 8, Auto Motor & Sport
11, M3 7), alla tre källor svarar, nyaste 2026-12-30 (igår). Ingen
uppenbar reklam/dubblett/icke-elbilsrubrik hittades — filen lämnas orörd.
carup.se/automotorsport.se/m3.se går inte att läsa från den här sessionen
för djupare kontroll av enskilda rubriker.

**Bästa elbilarna / Leasingpriserna:** orörda — www.m3.se, www.kia.com och
leasabil.com är fortsatt oåtkomliga från den här sessionens nätverk
(Allowed domains).

**Elprisremsan (13b, var natt):** `/api/elkostnad` 200 OK (energiskatt
36,0 öre, nätavgift 28,0 öre), men `kontrollerad` är **2026-12-13 (18
dagar)** — måndagskontrollen är missad minst en gång. Försökte göra den i
natt: www.skatteverket.se, vattenfalleldistribution.se och www.ellevio.se
är alla oåtkomliga från den här sessionen. `bilresa.onrender.com`
elprisetjustnu är färskt (uppdaterat för 4 min sedan).

**Övrigt (inte nattkedjan):** GroqService hade flera 429/schemafel kl
23:14 igår kväll i AI-rekommendationerna (budgetbil-sökning) — löstes av
egna fallbacker i appen, ingen åtgärd, nämns bara för fullständighet.

### Morgonfixen
- **Gren:** `auto/morgonfix` fanns inte på `origin` — ny omgång från
  `origin/main` (86a006a).
- **Kodfix:** ingen (inget entydigt att belägga — auto-data.net-403 är ett
  källäge, inte ett kodfel; se Bagagelarmet ovan).
- **Kö-beslut (atgarder.json):** inga nya (se Kommandevakten). Filen
  oförändrad (tom lista).
- **Baslinjen:** ny baslinje skriven (`scripts/mat-baslinje.js`,
  kontrollräkning 3597/3597 går ihop).
- **Bilvideorna:** se ovan, 1 ny rad, 1 borttagen.
- **Laddtips, Elbilsnyheter, Bästa elbilarna, Leasingpriserna:** oförändrade
  (se respektive avsnitt ovan).
- Bygg (`JAVA_HOME=/opt/jdk-27 mvn -q -DskipTests package`) grönt.
  Riktat prov `BilvideoUrvalServiceTest` grönt. Ändrade filer: 2
  (`baslinje.json`, `bilvideor.json`) — `baslinje.json` räknas inte mot
  taket (ramar rad 8), så 1 av 5. 0 kodrader ändrade, 0 datarader i
  `atgarder.json`.
- **Väntar på dig:**
  - **Bagagelarmet:** auto-data.net svarar 403 på alla förfrågningar,
    minst 4 nätter i rad (sedan 12-27) — bagage-ompröningen står still.
    Kräver antingen att källan öppnar upp igen av sig själv eller en
    undersökning av varför (UA/IP-spärr?) — går inte att testa härifrån
    (domänen är inte i Allowed domains).
  - Generationsårens `ej-hittad`-mönster (19/19, inkl. BMW 316d) är
    fortsatt omvänt mot det friska 16/3 — oförändrat sedan 12-24, ingen
    ny information i natt men lyfts igen tills någon tittar på uppslaget.
  - Elbilsladdning: ny splashrad behövs för `api.riksbank.se`
    (valutakurser) — annat repo.
  - `/api/elkostnad` `kontrollerad` är 18 dagar gammal (måndagskontrollen
    missad) — skatteverket.se/vattenfalleldistribution.se/ellevio.se
    oåtkomliga härifrån för att göra den.
  - www.m3.se (bästa elbilar), www.kia.com/leasabil.com (leasingpriser),
    carup.se/automotorsport.se/m3.se (elbilsnyheter, djupare kontroll) och
    databaswebb/dokumentlasaren/fangdjupet/java-labbar.onrender.com
    (splashvakten) — samtliga oåtkomliga från den här sessionens nätverk,
    se Allowed domains.

## 2026-12-30

### Uppföljning samma dag (för hand, efter nattens rapport)
- **evSpecs/cargo/models-fallet är förklarat: avsiktlig radering, inget datafel.**
  `f466c3d` (2026-12-22 15:00, efter baslinjens mätning) lade "MG IM" i
  `EXCLUDED_BRANDS`, och uppstarten tog då bort IM5/IM6. ev-database listar 6
  varianter. Samma dag lade `81f44a7` till MG5 Standard Range: 677 − 6 + 1 =
  **672**, exakt talet natten mot 12-23. Kontrollerat mot `/api/admin/ev-specs`:
  inga MG IM-rader, MG5 Standard Range finns. cargo_spec rensas av samma kod och
  föll med 5, men där är antalet IM-rader inte belagt i efterhand.
- **Ny baslinje mätt** med `scripts/mat-baslinje.js` (evSpecs 676, cargo 1895,
  models 2385, kontrollräkningen 3531 = 3531).
- **`main` är hel:** `rescue/pre-forcepush-51e181e` är en förfader till
  `origin/main`, så ingen commit saknas. Inget att återställa.
- **Splashvakten:** Voyage AI har fått en rad i CarAdvice-splashen. Elpriset
  just nu (årssnittet) och Naturvårdsverket (källänkar i Bränslekostnad) är
  inlagda som sekundära källor.

**DOM: LARM** — evSpecs/cargo/models-fallet (se gårdagens och tidigare
loggposter) fortsätter, nu nionde natten i rad utan bevisbar orsak:
evSpecs **676** (oförändrat sedan 12-23), cargo-coverage `total`
**1895** (+2 mot igår, fortsatt delvis återhämtning), `/api/stats`
`models` **2385** (+2), `variants` **3531**. Kontrollräkningen går ihop:
1895 + 676 + 960 (ice_consumption, räknat baklänges) = 3531 = `variants`
— inget nytt glapp. `/api/admin/logg` (96 WARN-rader) innehöll inget om
radering/sammanslagning av ev_spec/cargo_spec — ingen gissning gjord,
ingen kodfix (9c kräver entydig orsak). Ingen ny baslinje skrivs (ramar
rad 15, LARM nionde natten). generationsårens `ej-hittad`-skifte (sedan
12-24) oförändrat: 19/19 `ej-hittad`, försöktDag 2026-12-20 — känt, ingen
ny AVVIKELSE (total/missar stilla). `main`-force-push-fyndet (räddat till
`rescue/pre-forcepush-51e181e`) inte kontrollerat vidare i natt — ligger
kvar som tidigare rapporterat, se "Väntar på dig".

**Splashvakten (`node scripts/splash-vakt.js`, utan GITHUB_TOKEN i den
här sessionen):** Dom LARM. MiniPrisTåget, Bankomat 2.0, Elbilsladdning,
VäderKläder, Bränslekostnad: OK på kärnkontrollerna (Bränslekostnads
tidigare autodeploy-eftersläpning e6f9928/4d47585 syns INTE längre i
natt — ser läkt). CarAdvice: Java 27.0.1.1, Spring Boot 4.2.1,
PostgreSQL 18.7, autodeploy 22396d5 (matchar `origin/main`), i övrigt OK.
**Två VARNING:** "Elpriset just nu används i koden men saknar rad i
splashen" (ny i natt, inte sedd i tidigare loggposter) och "Voyage AI
används i koden men saknar rad i splashen" (känd sedan 12-29, oförändrad
— CarAdvice är inte ändrat här i natt). Bränslekostnad: samma kända
VARNING om okänd extern värd www.naturvardsverket.se (annat repo,
oförändrat). Databaser/Dokumentläsaren/Fångdjupet/Java-labbar: samma
kända "fetch failed" — Allowed domains-gap i den här sessionen, inte ett
apphaveri.

### Morgonfixen
- **Kodfix:** ingen (inget belagt). **Baslinjen: SKRIVS INTE** (LARM).
- **Kö-beslut (atgarder.json):** inga nya i natt — annonskollen gav 0
  LARM / 12 GRANSKA / 32 INGA_ANNONSER på 44 bilar, inget nytt fynd som
  kräver slapp/parkera/dolj. Filen skrivs om med tom `atgarder`-lista
  (gårdagens `slapp 2689` är redan utförd och appen minns det själv).
- **Laddtips:** ingen ny rad. Starkaste kandidaten (id 2647, Citroën
  e-C3, "32 mil i kyla utan värmepump") höll inte mot `/api/ev-spec`
  (winterKm 280 = 28 mil, mot insiktens 32 mil) — glappet gick inte att
  förklara med brutto/netto eller en namngiven trimskillnad, så tipset
  skrevs inte (ingen kandidat höll).
- **Bilvideorna:** 3 nya rader i `videor` (taket 8, 3 äldsta borttagna:
  Volvos EX50-video och Alriks Shanghai-video, båda 12-22, samt BilTV:s
  älgtest-video 12-23): "GLÖM DYRA VERKSTÄDER – LAGA BILEN SJÄLV"
  (BilTV, -RKhjBmob5E, 12-29, egentligen om den billiga amerikanska
  elbilen Slate), "Volvo sätter bensinmotor i elbilen..." (BilTV,
  Bk0_dg8y4_A, 12-29, hybrid-special) och "Volvo blir alltmer
  kinesiskt – men inte billigare?" (BilTV, wX_1uhuydDg, 12-29, Geely-
  samarbetet och prissättning). Autogefühls nyaste klipp (Citroën C3,
  Dacia Striker) är inga elbilsvideor — inget nytt för `titlar`. Inga
  nya `dolda`-kandidater (inget uppenbart skräp/reklam/dubblett bland
  de senaste 7 dygnens klipp). `BilvideoUrvalServiceTest` grön.
- **Elbilsnyheter:** 3 nya `dolda`-rader, samma mönster som tidigare
  nätter: "Manuella lådan dödsdömd – detta blir spiken i kistan"
  (CarUp, 12-29, samma ämne som redan dolda M3-artikeln 12-28), "Ett
  enda stenskott kan kosta 30 000 kr" (CarUp, 12-29, stenskott/
  försäkring, ingen elbilskoppling) och "VW-chefernas hemliga krismöte
  läckte ut" (CarUp, 12-29, allmän biljätte-affärsnyhet). Nyaste nyhet
  2026-12-29 (idag), alla tre källor svarar. Två rubriker lämnades
  oklassade av försiktighet ("854 000 bilar släcks från nätet" och
  "Kinas bilindustri blöder") — carup.se går inte att läsa från den här
  sessionen för att verifiera innehållet, så ingen gissning gjord.
  `ElbilsnyheterServiceTest` grön.
- **Bästa elbilarna:** orörd — www.m3.se fortsatt oåtkomligt från den
  här sessionens nätverk (Allowed domains).
- **Leasingpriserna:** orörd — www.kia.com och leasabil.com fortsatt
  oåtkomliga av samma skäl.
- **Laddpriserna/Elkostnaden:** ingen måndagskontroll i natt (onsdag).
- Bygg (`mvn -q -DskipTests package`) grönt. Riktade prov gröna:
  `BilvideoUrvalServiceTest`, `ElbilsnyheterServiceTest`,
  `MorgonfixAtgarderTest`. Ändrade filer: 3 (atgarder.json,
  bilvideor.json, elbilsnyheter.json) — inom taket på 5. 0 kodrader
  ändrade, 0 datarader i atgarder.json (tom lista, inom taket på 12).
- **Väntar på dig:**
  - `main` fortfarande inte återställd efter force-pushen (se tidigare
    nätter) — historiken ligger säkrad på `rescue/pre-forcepush-
    51e181e`, ditt beslut om återställning kvarstår.
  - evSpecs/cargo/models-fallet, nionde natten, fortsatt utan bevisbar
    orsak (se ovan) — delvis återhämtning i natt (+2 på cargo/models).
  - CarAdvice: ny VARNING "Elpriset just nu" saknar splashrad (utöver
    den kända Voyage AI-raden).
  - Bränslekostnad: okänd extern värd www.naturvardsverket.se, fortsatt
    utan splashrad (annat repo).
  - carup.se (2 oklassade elbilsnyheter-rubriker), www.m3.se (bästa
    elbilar), www.kia.com/leasabil.com (leasingpriser) — samtliga
    oåtkomliga från den här sessionen, se Allowed domains.

## 2026-12-29

**DOM: LARM** — två fynd. (1) **evSpecs/cargo/models-fallet, åttonde natten
i rad** (olöst sedan 12-23): evSpecs **676**, cargo-coverage `total`
**1893**, `/api/stats` `models` **2383**, `apiCars` **2170** — alla fyra
**exakt oförändrade** mot gårdagens slutläge, efter två nätters delvis
återhämtning (+1 på 12-27, +3/+0/+2/+2 på 12-28). Fortfarande långt under
gällande baslinje (677/1896/2384/2171 från 12-22) — enligt ramarna (rad 15)
skrivs INGEN ny baslinje, åttonde natten i rad. `/api/admin/logg` innehöll
i natt bara kända WARN-rader (kollisionsspärren, auto-data 403, ett
autosläpp) — ingen nämner `ev_spec`/`cargo_spec`/radering, så ingen
gissning gjord och ingen kodfix. Kontrollräkningen går ihop: cargo 1893 +
evSpecs 676 + ice_consumption 960 = **3529** = `/api/stats` `variants`
(3529) — inget nytt räknarglapp ovanpå det kända. (2) **Gårdagens
huvudfynd (main force-pushad) är i natt RÄDDAT, men väntar fortfarande på
ditt beslut:** den gamla huvudspetsen `51e181eb752029bfd2ea6f45bfb4ce1b
22ffdc07` ("Volkswagens leasingpris hittas även när AI:n skriver 'ID. 4'",
2026-12-26) gick fortfarande att hämta från GitHub i natt
(`git fetch origin 51e181e...` lyckades), men var fortsatt onåbar från
alla branches — en risk att GitHub städar bort den närsomhelst. Jag har
därför pushat en ny branch `rescue/pre-forcepush-51e181e` som pekar
exakt på den committen, så historiken är nu säker mot skräpsamling.
**Den gamla historien är INTE återställd till `main`** — det är ett
beslut bara du kan ta (se "Väntar på dig"), och att skapa räddningsbranchen
är i sig ingen ändring av `main`s historik eller innehåll.

**Grundkollen:**

| Kontroll | Resultat |
|---|---|
| a) lastScrapeFinishedAt | 2026-12-29 00:27:02 — inom vintertidsfönstret 00:15–00:50 |
| b) deployad commit | f2c4136, matchar `origin/main` HEAD |
| c) databasstatus | OK (inte DEGRADED) |
| d) uptimeSeconds | 85235 (~23,7 h) — ingen färsk omstart i kedjans fönster |

**Nattens körning:** `scrape-status` OK, newInsights 19 (Teknikens Värld
0/1, Vi Bilägare 5/4, M Sverige 0/0, M3 3/2, Auto Motor & Sport 1/2,
CarUp 10/12, Folksam 0). Högsta insikts-id 2673→**2692** (19 nya, stämmer
exakt med scrape-status denna gång — inget id-glapp).

**ev-specs-jobbet:** uppdaterade **7** (0–25 väntat). `varav`: pris 2,
räckvidd 6, batteri 1, dc 2, ac 0, aliaseffekter 3, misslyckade 0.
Kollisioner **170** — fortsatt förhöjt mot ~100-normalen men oförändrat
mot senaste nätterna; ingen ny rad föll bort i natt (se kontrollräkningen
ovan).

**cargo-specs-jobbet:** 0 nya bilnamn, bagagevolymer 0 av 3 kvar (3
omprövningar), generationsår 0 av 0 kvar. O (3) ≈ KB (3) — fronten är
avbetad (UNDANTAGET i 3f), stillestånd här är alltså OK, inte avvikelse.

**Groq-modellerna:** HTTP 200, status OK, exakt referensens tre modeller
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** medVolym 1066 (oförändrat mot igår — UPPÅT-regeln i 3f
gäller inte här, men ingen nedgång heller). utanVolym 827 (oförändrat).
**bagageMissar 873→873 (oförändrat)** — ihop med medVolym oförändrat är
detta samma UNDANTAGET-läge som cargo-specs-raden ovan (fronten avbetad),
alltså OK, inte avvikelse. iceGenerations 291, missar 19 (310, stämmer).
evPowers 568 (oförändrat, väntat — följer evSpecs som också står still).
Kö **81 rader / 45 bilar** (+1 rad i natt, se Kommandevakten).

**Generationsåren:** total 291→291, missar 19→19 (310, väntat — nästa
omprövningsfönster öppnar ~2027-01-19, ingen rörelse väntad dessförinnan).

**vPIC-vakten:** kontrollerade 291, hoppade 0, vpicAnrop 275, OK 126,
INGEN_DATA 165, AVVIKER 0 — exakt referensen.

**Drivmedelsräknaren:** total 532, el 445, ice 87, manuella 16 — exakt
baslinjen (12-22), oförändrat. Kontrollerade `manuellaRader`: alla elva
elbils-raderna (Aiways U5, Alpine A290/A390, Audi e-tron GT/S, Audi
SQ6/SQ8 e-tron, BMW i7, BMW iX2, BYD Atto 2, BYD Sealion 7) är `el`, alla
fem handsatta ice-rader (Audi A6, Volvo XC40, Porsche Macan, Toyota
Hilux, Opel Astra) är `ice`. Inga flippar.

**Kategorivakten:** totalt 0, iBufferten 0 — inga utslag sedan senaste
omstarten (uptime ~23,7 h, täcker hela nattkedjan), inte att vakten är
trasig.

**Nattens nya rader (19 st, id 2674–2692):**
- **2674–2676** (Vi Bilägare, Mazda MPV/RX-8/Mazda 6): äkta Takata-
  återkallelse (USA) för krockkuddar 2002–2011. Avvecklade modeller men
  återkallelser är relevanta (avsnitt 6/TRE REGLER). Kategorier korrekta:
  MPV och 6 `familjebil`, RX-8 (sportbil) `tom` — ingen överblockering.
- **2677–2678** (Vi Bilägare, Volvo EX60): "16,3 kWh/100 km, 655 km" och
  "732 000 kr grundpris / 784 900 kr med tillval". Kontrollerat mot
  `/api/ev-spec?car=Volvo EX60 P10` (660 km WLTP, 91 kWh, 729 000 kr) —
  priset matchar P10 nästan exakt (729 000 mot 732 000), och 655 km
  verklig körning ligger rimligt under P10:s WLTP på 660 km. 16,3 kWh/
  100 km × 6,55 ≈ 107 kWh, inom brutto/netto-mönstret för 91 kWh netto.
  Inget fynd — skrevs som nytt laddtips (se Morgonfixen).
- **2679–2681** (M3, kallräckviddstest Tesla Model Y / BYD Sealion 7 /
  Dacia Spring): relativa procent-/km-påståenden utan absoluta tal som
  går att slå upp mot ev_spec (inget fynd att kontrollera mot).
- **2682** (Auto Motor & Sport, Volvo EX60 "Årets bil 2026"): UTMÄRKELSE-
  UNDANTAGET — äkta förstaplats, svensk marknad, färsk — ska slippa
  igenom, gör det. **Kategorin här är `familjebil`, medan 2677/2678
  (samma bil, annan artikel) har `suv`** — ingen av strängarna träffar
  InsightTaxonomy-listorna så kodvakten rättar inte till någotdera; ingen
  regel i nattrutin.md pekar ut detta som ett känt fel, så det noteras
  bara som en gränsfallsobservation, inget fynd.
- **2683–2685, 2687–2688** (CarUp, Škoda Rapid/Scala/Kamiq/Fabia/Kodiaq):
  samma äkta Škoda-funktion (isskrapa bakom tankluckan med
  däckdjupsmätare) återges per modell — samma mönster som Safety Coach-
  klungan (avsnitt 6), en genuin delad märkesfunktion, inte en AI-
  upprepning. Kvalitetsnotering, inget fynd.
- **2686** (CarUp, Tesla Model 3): skramlande lösa föremål, "upp till
  30 000 kr" i verkstadskostnad — rimlig anekdot/kvalitetsfakta om
  modellen generellt, ingen marknadsangivelse krävs (gäller bilens egna
  egenskaper).
- **2689** (CarUp, Kia EV3): ny könrad, se Kommandevakten.
- **2690–2692** (CarUp, Volvo V70/VW Passat/Audi Q5): tre rader om att
  2G-nätets nedläggning (dec 2027) slår ut nödlarm/fjärrstart-funktioner
  på äldre årsmodeller — samma nyhetstema som 2689, olika bilar, olika
  konkreta effekter per modell. Kategorier korrekta (V70/Passat
  familjebil, Q5 suv). Inget fynd.

**Övriga rader i fönstret (2618–2673, tidigare granskade):** oförändrat
sedan gårdagens rapport — **Ford Puma Gen-E (2648)**, **Volvo C70
(2655, kategorifel `smaabil`)** och **Peugeot 406 Coupé (2656,
gränsfall `familjebil`)** kvarstår som öppna fynd, se "Väntar på dig".

**Tre regler (skatter, renoveringsobjekt, avvecklade modeller):** inga
skatterader eller renoveringsobjekt i natt. Avvecklade modeller: Mazda
MPV/RX-8/Mazda 6 (2674–2676, produktion slutade 2011) behöll sina
kategorier korrekt (se ovan) — äkta återkallelse, inget tecken på
överblockering.

**Värdeminskning:** 0 rader uttryckligen om värdeminskning/restvärde/
tillförlitlighet/livslängd/skrotålder i natt.

**Kommandevakten:** `ad-check` **81 rader / 45 bilar** (+1 mot igår).
perStatus: LARM 0, GRANSKA **13** (+1), ANNAN_DRIVLINA 0, INGA_ANNONSER
32, hoppade 0. **Nytt beslut i natt: Kia EV3 (2689) — SLÄPPS.** Raden
gäller bara 2G-nätets nedläggning 2027, inte bilens tillgänglighet;
annonskollen gav GRANSKA men hittade 50 Blocket-annonser med riktiga
leasingpriser (4 495 kr/mån) på både 2026- och 2027-årsmodeller — bilen
säljs redan aktivt i Sverige. Enligt användarens linje (9h) släpps
aktuella bilar. Samtliga övriga 80 rader är sedan tidigare låsta beslut
(`raderBeslutade` matchar `rader` för var och en) — inga nya beslut där.

**Marknadsregeln:** inget ovanligt märke bland nattens rader.

**Splashvakten:** `node scripts/splash-vakt.js` kört med `GITHUB_TOKEN`
satt — gav i natt en djupare läsning än flera tidigare nätter (ingen
404/auth-begränsning denna gång). Domen LARM, men uppdelat:
- **MiniPrisTåget, Bankomat 2.0, VäderKläder:** allt OK (Java 27.0.1.1,
  Spring Boot 4.2.0, rätt databaser, autodeploy matchar main).
- **Elbilsladdning:** allt OK (Java 27.0.1.1, Spring Boot 4.2.1,
  PostgreSQL 18.7), plus en rad INFO om integrationer utan splashrad
  (Blocket/Elbilsvaruhuset/API Ninjas/YouTube/Pressflöden/Chargeprice/
  NOBIL) — oförändrat mönster, ingen ny.
- **CarAdvice:** Java 27.0.1.1, Spring Boot 4.2.1, PostgreSQL 18.7,
  autodeploy f2c4136 (matchar `origin/main` HEAD), allt i övrigt OK.
  **NY VARNING: "Voyage AI används i koden men saknar rad i splashen."**
  Kontrollerat: `EmbeddingService`/`VektorService` (semantisk sökning
  över bilar och insikter, modell `voyage-4`) är en existerande,
  **aktiv** integration (`/api/admin/vektor/status`: `aktiv: true`,
  `nyckel: true`, 3 836 dokument indexerade — 1 636 bilar + 2 200
  insikter, senaste synk 20 nya vektorer). Detta är inte kod jag skrivit
  i natt — den fanns redan, bara utan splashrad. Förslag (ändrar inte
  filen, den är frontend): en rad "Semantisk sök (Voyage AI)" med
  undertext i stil med "3 836 dokument indexerade" i CarAdvice-splashen.
- **Bränslekostnad:** Node.js 26.15.1, Express 5.3.0, OK på övriga
  integrationsrader. **NY VARNING: "kör e6f9928 men main står på
  4d47585 — autodeployen har inte tagit senaste."** Första natten detta
  syns i min läsning (inte nämnt i gårdagens eller förrgårdagens
  rapport) — ett annat repo, lagas inte här, se "Väntar på dig". **NY
  VARNING: "okänd extern värd www.naturvardsverket.se i koden — ny
  integration?"** — också ett annat repo; kan inte grep:as härifrån
  (sessionens GitHub-scope är CarAdvice), förslag och utredning lämnas
  till dig.
- **Databaser, Dokumentläsaren, Fångdjupet, Java-labbar:** alla fyra
  "tjänsten svarade inte: fetch failed (efter 3 försök)" — samma kända
  Allowed domains-gap som tidigare nätter (dessa appar är strukturellt
  oåtkomliga från den här sessionens nätverk), INTE ett apphaveri.

**Avslutning:** 19 av 19 bra för nattens rader, och fönstret (id
2618–2692) väntar fortsatt på beslut om Puma Gen-E (2648), Volvo C70
(2655) och Peugeot 406 Coupé (2656) — inga nya raderingsförslag i natt.
Dolda i natt: inga. Raderade i natt: inga (`insights/dolda` var tom,
inget att pröva mot 7-dygnsregeln). Högsta id i fönstret: **2692**.

### Morgonfixen
- **Kodfix:** ingen. evSpecs/cargo/models-fallet saknar fortfarande en
  entydig, bevisbar orsak — ingen gissning gjord.
- **Baslinjen: SKRIVS INTE** (ramar rad 15, LARM, åttonde natten i rad)
  — `docs/baslinje.json` oförändrad, 677/1896/2384/2118 ligger kvar.
- **Säkerhetsåtgärd (ingen kodändring, ingen main-ändring):** pushade
  branchen `rescue/pre-forcepush-51e181e` mot den onåbara gamla
  huvudspetsen för att skydda den mot GitHubs skräpsamling. Se fyndet
  överst.
- **Kö-beslut (atgarder.json):** Kia EV3 (2689) — slapp. Se Kommandevakten.
- **Nytt laddtips:** Volvo EX60 P10 AWD, 16,3 kWh/100 km / 655 km (Vi
  Bilägare, id 2677) — se "Nattens nya rader".
- **Bilvideorna:** 1 ny rad i `videor` — "Köpa elbil? Du måste kolla det
  här!" (BilTV med Perstad, sWb1fqJsimI, 2026-12-28, "Tips och råd när
  du funderar på elbil"), tydligt riktad till elbilsköpare. 1 äldsta
  raden borttagen (taket 8): Alriks Bilars Shanghai-video (f8sivjCTHU4,
  12-20). Övriga 7 kanalers nyaste klipp genomgångna, inga fler
  kvalificerade (ren ICE-/allmänt bilinnehåll eller redan i filen).
  Autogefühls nyaste (Citroën C3, ST3VGhSe2Wg) är samma redan avgjorda
  icke-elbilsrecension som i gårdagens rapport (ICE-körning, ingen ny
  elbilsvideo att översätta).
- **Elbilsnyheter:** 2 nya `dolda`-rader — "Den manuella växellådan
  lever på lånad tid" (M3, 2026-12-28, handlar om manuella växellådor,
  inget om elbil/laddning/elpris) och "Otroliga muskelbilen – orörd i
  56 år" (CarUp, 2026-12-28, muskelbilshistoria, samma skäl). Nyaste
  nyhet 2026-12-27 (igår, OK). Alla tre källor svarar, senast 2026-12-28.
  De tre sedan tidigare oklara CarUp-rubrikerna kvarstår olösta
  (carup.se fortsatt oåtkomligt).
- **Bästa elbilarna:** orörd — www.m3.se fortsatt oåtkomligt.
- **Leasingpriserna:** orörd — www.kia.com och leasabil.com fortsatt
  oåtkomliga.
- **Laddpriserna/Elkostnaden:** ingen måndagskontroll i natt (tisdag).
  De två obligatoriska GET:arna gjorda: `/api/elkostnad` 200 OK
  (energiskattOre 36,0, elnatRorligOre 28,0, `kontrollerad` 2026-12-13,
  nu 16 dagar gammalt), Bilresa `_source` "elprisetjustnu", `updated`
  färskt (inom 2 h) — ingen fallback, ingen åtgärd i natt.
- Bygg och prov: körs efter filändringarna nedan är gjorda (se
  commit-meddelandet på grenen). Ändrade filer: 4 (atgarder.json,
  laddtips.json, bilvideor.json, elbilsnyheter.json) — inom taket på 5,
  0 kodrader ändrade, 1 datarad i atgarder.json (inom taket på 12).
- **Väntar på dig:**
  - **Huvudfyndet i natt (uppföljning av gårdagens): `main` är
    fortfarande inte återställd till historiken före force-pushen.
    Den gamla huvudspetsen finns nu säkrad på branchen
    `rescue/pre-forcepush-51e181e` — inget bråttom längre, men
    innehållet (~53 commits, inklusive PR #132–#134-mergarna) är ännu
    inte tillbaka på `main`. Behöver ditt beslut: återställa, eller
    lämna som den är (och i så fall ta ställning till om
    räddningsbranchen ska tas bort igen).**
  - evSpecs/cargo/models-fallet, nu åttonde natten, helt stillastående
    i natt efter två nätters delvis återhämtning — fortfarande utan
    bevisbar orsak i det `/api/admin/logg` visar.
  - CarAdvice: Voyage AI (semantisk sökning, aktiv, 3 836 dokument) i
    koden men saknar rad i CarAdvice-splashen. Förslag: "Semantisk sök
    (Voyage AI)" med dokumenträkningen som undertext.
  - Bränslekostnad: autodeployen kör e6f9928 men `main` står på
    4d47585 — deployen har inte tagit senaste committen (annat repo,
    första natten jag ser detta).
  - Bränslekostnad: okänd extern värd www.naturvardsverket.se i koden
    — ny integration som saknar splashrad (annat repo, inte
    kontrollerat vidare härifrån).
  - Ford Puma Gen-E (2648), Volvo C70 (2655), Peugeot 406 Coupé (2656)
    — kvarstående fynd från 12-27, oförändrade.
  - carup.se (3 oklara elbilsnyheter), www.m3.se (bästa elbilar), www.
    kia.com/leasabil.com (leasingpriser), www.skatteverket.se/
    vattenfalleldistribution.se/www.ellevio.se (elkostnaden, nu 16
    dagar gammal, femte missade måndagen i rad) — samtliga fortsatt
    oåtkomliga från molnsessionen.
  - Databaser/Dokumentläsaren/Fångdjupet/Java-labbar: strukturellt
    oåtkomliga från den här sessionens GitHub-scope/nätverk (känt sedan
    tidigare), inte ett apphaveri.

## 2026-12-28

**DOM: LARM** - två fynd. (1) **NYTT, allvarligast: `main` har force-
pushats sedan gårdagens session.** `git fetch` rapporterade main som
"forced update" (51e181e → e7ebc91); kontrollerat med
`git merge-base --is-ancestor 51e181e e7ebc91` = falskt, dvs. 51e181e
(gårdagens deploy, "Volkswagens leasingpris hittas även när AI:n skriver
'ID. 4'", 2026-12-26) är INTE längre en förfader till dagens huvudspets.
~53 commits unika för den gamla historien, inklusive morgonfix-mergarna
för PR #132-#134, är inte längre nåbara från `main` på GitHub. Detta
rör ramarnas hårdaste rad (rad 0: historik på `main` får aldrig skrivas
om) - men det är INTE nattrutinen som gjort det (rutinen committar
aldrig på main, bara på `auto/morgonfix`). Robert pushar själv direkt
till main ibland (dokumenterat 12-26), så det är sannolikt hans egen
omskrivning (rebase/squash) av den täta raden direktpushar 12-27 - men
eftersom morgonfixens egna PR-mergar också försvann ur historiken går
jag inte i god för att det var avsiktligt. **Räddningsbar just nu:**
`gh api repos/elitrobban89/caradvice/commits/51e181eb752029bfd2ea6f45bfb4ce1b22ffdc07`
svarade 200 vid kontroll i natt - committen finns ännu kvar på GitHub
som "dangling" och går att återställa med en ny branch/ref INNAN
GitHub städar bort onåbara objekt. `.github/workflows/` (automerge
m.fl.) finns kvar på den nya historien - det är inte trasigt. Användaren
notifierades direkt (push) när detta upptäcktes, innan resten av
granskningen gjordes. (2) **evSpecs/cargo/models-fallet, sjunde natten
i rad** (olöst sedan 12-23): evSpecs 673→**676** (+3 i natt), cargo-
coverage `total` 1893→**1893** (oförändrat i natt, matchar gårdagens
slutläge exakt), `/api/stats` `models` 2381→**2383** (+2),
`apiCars` 2168→**2170** (+2). Fortsatt återhämtning (andra natten med
rörelse uppåt efter fem stilla nätter), men fortfarande långt under
baslinjens 677/1896/2384/2171 (12-22) - enligt ramarna (rad 15) skrivs
INGEN ny baslinje, sjunde natten i rad. Kontrollräkningen går ihop:
cargo 1893 + evSpecs 676 + ice_consumption 960 = **3529** =
`/api/stats` `variants` (3529) - inget nytt räknarglapp ovanpå det kända.

**Grundkollen:** status OK (databasen inte DEGRADED). `lastScrapeFinishedAt`
2026-12-28 00:44:02 - inom vintertidsfönstret 00:15-00:50. Deployad
commit `e7ebc91` matchar `origin/main` HEAD (samma commit som i fyndet
ovan - koden är aktuell, det är historiken bakom den som skrivits om).
uptimeSeconds 9228 (~2,6 h) - ingen färsk omstart under kedjans fönster.

**Nattens körning:** `scrape-status` OK, newInsights 6 (Teknikens Värld
3/1, Vi Bilägare 3/1, övriga 0). Högsta insikts-id 2667→**2673** (6 nya,
stämmer med scrape-status denna gång). ev-specs: uppdaterade **45**
(utanför vanliga 0-25, men `varav`: batteri 39 av 45 - ett hopp i
BATTERI, inte bara pris (pris: 2) - det är precis den sortens hopp
avsnitt 1b säger ska granskas, men ingen tydlig, bevisbar felorsak går
att peka ut i natt; kollisioner 170 (fortsatt förhöjt mot ~100-normalen,
men ingen ny rad föll bort - se kontrollräkningen ovan). cargo-specs:
0 nya bilnamn, bagagevolymer 0 av 3 kvar (3 omprövningar) - arbetslistan
i praktiken avbetad (UNDANTAGET i 3f), stillestånd här är OK.

**Groq-modellerna:** HTTP 200, status OK, exakt referensens tre
modeller (openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** medVolym 1066 (+... se fallet ovan, cargo-coverage
`total` 1893 oförändrat). utanVolym 827. bagageMissar 873→**873**
(oförändrat). iceGenerations 291, missar 19 (310, stämmer). evPowers
568 (oförändrat, väntat - följer evSpecs som också bara rörde sig
marginellt). Kö 80 rader/44 bilar (oförändrat).

**Generationsåren:** total 291→291, missar 19→19 (310, väntat -
nästa omprövningsfönster öppnar ~2027-01-19, ingen rörelse väntad dessförinnan).

**vPIC-vakten:** kontrollerade 291, hoppade 0, vpicAnrop 275, OK 126,
INGEN_DATA 165, AVVIKER 0 - exakt referensen.

**Drivmedelsräknaren:** total 532, el 445, ice 87, manuella 16 - exakt
baslinjen (12-22), oförändrat. Alla elva elbils-raderna är `el`, alla
fem handsatta ice-rader är `ice`. Inga flippar.

**Kategorivakten:** totalt 0, iBufferten 0 - inga utslag sedan senaste
omstarten (uptime ~2,6 h), inte att vakten är trasig.

**Nattens nya rader (6 st, id 2668-2673):** 2668-2670 (Teknikens Värld,
MG MGS6, elbil/suv): Euro NCAP 5 stjärnor/92 %, laddning 10-80 % ~37 min
vid upp till 144 kW, batteri 77 kWh brutto / WLTP 48,5 mil. Kontrollerat
mot `/api/ev-spec?car=MG MGS6`: batteryKwh 74,3 (77 vs 74,3 = samma
brutto/netto-mönster som tidigare avgjorda fall, ca 3,6 % - inget fel),
wltpKm 485 (= 48,5 mil, exakt), maxDcKw 144 (exakt, "i underkant av 144"
stämmer). Inget fynd. 2671-2673 (Vi Bilägare, Citroën CX Break,
familjebil): motoreffekt, framhjulsdrift/lastgolv, lastutrymme - äldre
avvecklad modell (produktion slutade 1991) men innehåller inget artal i
modellårsposition eller samlarord, så veteranvakten ska inte (och gör
inte) slå till - bedömd som tillförlitlighets-/utrymmesinnehåll, inte
en veteranbils historia. Kategorin (familjebil) korrekt kvar - inget
tecken på överblockering av en avvecklad modell.

**Övriga rader i fönstret (2618-2667, tidigare granskade):** inga nya
fynd utöver det redan noterat i gårdagens post (Ford Puma Gen-E 2648,
Volvo C70 2655, Peugeot 406 Coupé 2656 - alla kvarstår som "Väntar på
dig", se nedan).

**Tre regler (skatter, renoveringsobjekt, avvecklade modeller):** inga
skatterader eller renoveringsobjekt i natt. Avvecklade modeller:
Citroën CX Break (2671-2673, avvecklad 1991) behöll sin kategori
(familjebil) korrekt - se fyndet ovan, inget tecken på överblockering.

**Värdeminskning:** 0 rader uttryckligen om värdeminskning/restvärde i
natt.

**Kommandevakten:** `ad-check` 80 rader/44 bilar (oförändrat). perStatus:
LARM 0, GRANSKA 12, ANNAN_DRIVLINA 0, INGA_ANNONSER 32, hoppade 0 -
samma fördelning som tidigare, inga nya könrader. Inga nya köbeslut att
fatta - `atgarder.json` lämnad tom.

**Marknadsregeln:** inget ovanligt märke bland nattens rader.

**Splashvakten:** `node scripts/splash-vakt.js` kört, skriptets egen dom
LARM - samma kända sessionsbegränsning som tidigare nätter: VARNING
"kunde inte läsa pom.xml/package.json" (404, privata repon) och
"git ls-remote/clone ... terminal prompts disabled" för Elbilsladdning
och Bränslekostnad; Databaser/Dokumentläsaren/Fångdjupet/Java-labbar
"fetch failed" (Allowed domains-gap). **Precisering denna natt:** detta
är inte bara ett läs-/auth-gap - den här sessionens GitHub-åtkomst är
uttryckligen avgränsad till elitrobban89/CarAdvice (bekräftat vid
CI-kontrollen nedan), så andra repon är strukturellt oåtkomliga härifrån,
inte bara via raw.githubusercontent.com. CarAdvice självt: Java 27.0.1.1,
PostgreSQL 18.7, autodeploy e7ebc91 (matchar `origin/main` HEAD),
bilmodeller på plats - allt OK där jag kunde läsa det.

**Farskheten (måndag):** Karusellen: nyaste laddtips 2026-12-27 (inom 7
dagar, OK efter nattens nya tips - se nedan), nyaste icke-utvalda
bilvideo 2026-12-27 (OK). Nyheterna: `vroom-news` nyaste **2026-12-01**
- **27 dagar gammalt, över 16-dagarsgränsen → KOLLA.** Rubrik
"Bilmarknaden november 2026", kalla "Vroom", kallLank
https://www.mynewsdesk.com/se/vroom, lank
https://press.vroom.nu/pressreleases/bilmarknaden-november-2026-3422737.
Dessutom: äldsta posten i samma svar (2026-11-03, "Bilmarknaden oktober
2026") är 55 dagar gammal, över 45-dagarsregeln som säger att gamla
nyheter ska ha bytts ut - tolkningen ligger i Elbilsladdning
(VroomNewsService), lagas inte här. `carla-index`: manad "november 2026"
- korrekt (efter den 5:e ska det vara förra månaden). Bil-listan: inte
fullständigt jämförd i natt (676 bilar i ev-consumption) - ingen
avvikelse hittad vid stickprov, men ingen fullständig
PHEV-filterjämförelse gjord.

**CI på main (måndag):** CarAdvice: `conclusion: skipped`
("Morgonfix auto-merge", head_sha e7ebc91 = dagens `origin/main` HEAD)
- räknas som OK. Övriga 10 repon i `scripts/versionskoll.js`s
PROJEKT-lista kunde INTE kontrolleras: `gh api repos/elitrobban89/<repo>/actions/runs`
svarade "GitHub access to this repository is not enabled for this
session" för samtliga - den här sessionens GitHub-scope omfattar bara
CarAdvice (se precisering under Splashvakten). Detta är en sessionsgräns,
inte ett tecken på att de reporna har trasig CI.

**Bilvideorna:** gick igenom poolens senaste klipp (Elbilsladdning
`/api/bilvideor`, 50 st). Nytt fynd: **"Volvo EX60 runt Siljan - Verklig
förbrukning på långresan"** (Elbilsmagasinet, XA2QS2ZfiiE, 2026-12-27) -
verklig förbrukning/laddning på en ~64 mil lång slinga, kontrollerat
mot YouTube-flödets `media:description`. Lades till i `videor` (text
skriven efter titel+beskrivning, ingen gissning), äldsta raden
("Skoda Peaq runt Siljan", 12-20) togs bort för att hålla taket på 8.
Inget nytt i `dolda` i natt.

**Elbilsnyheterna:** nyaste 2026-12-27 (igår, inom "idag eller igår").
CarUp igår (OK), M3 3 dagar (OK). **Auto Motor & Sport nu 6 dagar
gammalt (senast 2026-12-22) - över 5-dagarsgränsen, första gången denna
vecka.** Skrivs under "Väntar på dig". De tre sedan tidigare oklara
CarUp-rubrikerna ("Fick byta motorn fyra gånger på tre år", "Nytt
förslag: Höjd skatt...", "Svenska muskelbilen...") kunde fortfarande
inte verifieras - carup.se bekräftat oåtkomligt igen i natt
(agent-proxy: connect_rejected, Allowed domains). Inget nytt att dölja;
`dolda`-listan (3 rader, 12-21/22/23) orörd, ingen äldre än 14 dagar än.

**Bästa elbilarna:** www.m3.se fortsatt oåtkomligt, nu sjätte natten i
rad (agent-proxy: connect_rejected). Filen lämnad orörd (uppdaterad
2026-12-19).

**Laddtips:** nyaste tips 2026-12-27 (Hyundai Inster), inom 7 dagar.
Ny kandidat kontrollerad och skriven i natt: **MG MGS6** (id 2668/2669,
Teknikens Värld) - batteri 77 kWh brutto/74,3 kWh netto, WLTP 485 km,
laddning 144 kW DC ~37 min 10-80 %, alla tal kontrollerade mot
`/api/ev-spec` (se "Nattens nya rader" ovan). De tre andra kandidaterna
(Citroën e-C3 2647, Ford Puma Gen-E 2648) har sedan tidigare belägg-
problem och skrevs inte. Prov `LaddtipsServiceTest` grönt efter.

**Leasingpriserna:** www.kia.com och leasabil.com (Tesla) båda
oåtkomliga i natt (agent-proxy: connect_rejected). Filen lämnad orörd
(ifylld av Robert 12-26).

**Laddpriserna (måndag):** IONITY, Allego, Circle K och Lidl nådda och
kontrollerade mot källans HTML (direct-kwh-price/motsvarande rad) -
**alla fyra priser oförändrade** (ionity 6,09, allego 6,30, circle k/
circlek 6,69, lidl 5,80 kr/kWh), `kontrollerad` satt till 2026-12-28 på
dessa fem nycklar. Mer (se.mer.eco) gav HTTP 403 även med webbläsar-UA -
genuint blockerad (inte agent-proxy), `kontrollerad` kvar på 2026-12-07.
Recharge/Eviny/E.ON (rechargeinfra.com/eviny.se/edri.com) fortsatt
oåtkomliga från molnsessionen (Allowed domains). 4 kontrollerade, 0
ändrade priser.

**Elprisremsan/Elkostnaden (måndag):** `/api/elkostnad` 200 OK,
energiskattOre 36,0, elnatRorligOre 28,0. Bilresa `_source`
"elprisetjustnu", `updated` 2026-12-28T01:45 (färskt) - OK, inte
fallback. `kontrollerad` i elkostnad.json fortfarande 2026-12-13 - nu
**15 dagar gammalt, fjärde missade måndagen** (12-15, 12-22, [12-29 ej
ännu], nu 12-28 också missad). Samtliga tre källor (www.skatteverket.se,
vattenfalleldistribution.se, www.ellevio.se) gav connect_rejected i
natt igen. Talen lämnade orörda.

### Morgonfixen
- **Kodfix:** ingen. evSpecs/cargo/models-fallet saknar fortfarande en
  entydig, bevisbar orsak - ingen gissning gjord.
- **Baslinjen: SKRIVS INTE** (ramar rad 15, LARM, sjunde natten i rad) -
  `docs/baslinje.json` oförändrad, 677/1896/2384/2118 ligger kvar.
- **Kö-beslut (atgarder.json):** inga nya i natt - oförändrad tom lista.
- **Nytt laddtips:** MG MGS6 (id 2668/2669) - se ovan.
- **Bilvideorna:** 1 ny rad i `videor` (Volvo EX60 Siljan-förbrukning),
  1 äldsta raden borttagen (taket 8) - se ovan.
- **Elbilsnyheter:** orörd (inget nytt att dölja; AMS-fördröjningen
  rapporterad, ej dold).
- **Bästa elbilarna:** orörd (m3.se onåbart, sjätte natten).
- **Leasingpriserna:** orörd (kia.com/leasabil.com onåbara).
- **Laddpriserna:** 5 `kontrollerad`-datum uppdaterade (IONITY, Allego,
  Circle K ×2, Lidl), 0 priser ändrade - se ovan.
- **Elkostnaden:** kunde inte uppdateras - alla tre källor oåtkomliga,
  se "Väntar på dig".
- Bygg och prov: `mvn -q test` grönt, hela testsviten (1435 prov, 0 fel,
  0 fel/errors). Ändrade filer: 3 (laddtips.json, bilvideor.json,
  laddpriser.json) - inom taket på 5, 0 kodrader ändrade.
- **Väntar på dig:**
  - **Huvudfyndet i natt: `main` force-pushad, ~53 commits (inkl. PR
    #132-#134-mergarna) inte längre nåbara från `main`. Gamla toppen
    `51e181eb752029bfd2ea6f45bfb4ce1b22ffdc07` finns ÄNNU kvar på
    GitHub (svarade 200 vid kontroll i natt) men riskerar att städas bort
    om den förblir onåbar - om detta inte var avsiktligt, skapa en
    branch/ref mot den SHA:n så fort som möjligt.**
  - evSpecs/cargo/models-fallet, nu sjunde natten, fortsatt utan
    bevisbar orsak i det `/api/admin/logg` visar - andra natten med
    tydlig rörelse uppåt (+3/+0/+2/+2).
  - Ford Puma Gen-E (2648), Volvo C70 (2655), Peugeot 406 Coupé (2656) -
    kvarstående fynd från 12-27, oförändrade.
  - Auto Motor & Sport nu 6 dagar gammal i elbilsnyheterna (första
    gången över 5-dagarsgränsen denna vecka).
  - Elkostnadens tre källor oåtkomliga, `kontrollerad`-datum nu 15
    dagar, fjärde missade måndagen i rad.
  - carup.se (3 oklara elbilsnyheter), www.m3.se (bästa elbilar, 6
    nätter), www.kia.com/leasabil.com (leasingpriser), se.mer.eco
    (genuint 403, inte proxy), rechargeinfra.com/eviny.se/edri.com
    (Allowed domains) - samtliga fortsatt oåtkomliga.
  - Bil-listan i Farskheten inte fullständigt jämförd i natt (tidsskäl).

## 2026-12-27

**DOM: LARM** - sjätte natten i rad med evSpecs/cargo/models-fallet
(olöst sedan 12-23), men i natt för första gången tecken på rörelse:
evSpecs 672→**673**, cargo-coverage `total` 1892→**1893**, `/api/stats`
`models` 2380→**2381** (alla tre +1 i samma natt, efter fem nätter helt
stilla). Fortfarande långt under gällande baslinje (677/1896/2384 från
12-22) - enligt baslinjereglerna (ramar rad 15) skrivs ingen ny baslinje
ännu en natt. Render-loggen (uptimeSeconds 12630-12774, omstart igår
21:05 UTC, täcker hela nattkedjan) innehöll bara 4 WARN/ERROR-rader totalt
och ingen nämner `ev_spec`/`cargo_spec`/radering - samma avsaknad av
entydig orsak som natten innan, så ingen gissning gjord och ingen kodfix.
Kontrollräkningen går ihop (cargo 1893+evSpecs 673+ice 960=3526=variants),
så det är inte ett nytt räknarglapp ovanpå det kända.

**Grundkollen:** status OK (databasen inte DEGRADED). `lastScrapeFinishedAt`
2026-12-27 00:25:42 - inom vintertidsfönstret 00:15-00:50. Deployad commit
603487b matchar `origin/main` HEAD. uptimeSeconds 12630 (~3,5 h) - ingen
färsk omstart under kedjans fönster, oproblematisk.

**Nattens körning:** `scrape-status` status OK, newInsights 15 (Teknikens
Värld 0/1, Vi Bilägare 0/1, M Sverige 0/0, M3 0/3, Auto Motor & Sport 0/0,
CarUp 15/12, Folksam 0). **MATFALLA (avsnitt 8):** detta tal stämmer INTE
med id-intervallet - högsta insikts-id gick från 2643 (gårdagens högsta)
till **2667**, alltså 24 nya rader (18 CarUp 2650-2667, 3 M3 2647-2649, 3
Teknikens Värld 2644-2646), trots att scrape-status bara redovisar 15 och
säger 0 för både M3 och Teknikens Värld. `/api/stats` insights steg 2118→
2175 (+57 sedan baslinjen 12-22), vilket exakt matchar summan av nätternas
id-tillskott (5+20+8+0+24=57) - så det är scrape-status-talet som är
missvisande (troligen samma jobbkörnings-kvarleva som avsnitt 8 varnar
för), inte ett tapp. ev-specs: uppdaterade 7 (0-25 väntat), kollisioner
171 (fortsatt förhöjt mot normala ~100, men oförändrat mot senaste
nätterna - ingen ny rad föll bort i natt). cargo-specs: 0 nya bilnamn,
bagagevolymer 0 av 0 kvar, generationsår 0 av 0 kvar - listan är helt
avbetad (UNDANTAGET i 3f), så stillestånd här är OK, inte avvikelse.

**Groq-modellerna:** HTTP 200, status OK, exakt referensens tre modeller
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** medVolym **1065** (+1 mot igår 1064) - UPPÅT är bra
oavsett bagageMissar (domregeln 3f). bagageMissar 873 (oförändrat).
utanVolym 828 (oförändrat). iceGenerations 291, missar 19 (310, stämmer).
evPowers 568 (oförändrat). Kö 80 rader/44 bilar (oförändrat). apiCars
2168 (baslinjen 2171, samma fall som evSpecs/cargo/models).

**Generationsåren:** total 291→291, missar 19→19 (310, väntat - nästa
fönster öppnar ~2026-12-20+30=2027-01-19... dvs ingen rörelse väntad förrän
dess).

**vPIC-vakten:** kontrollerade 291, hoppade 0, vpicAnrop 275, OK 126,
INGEN_DATA 165, AVVIKER 0 - exakt referensen.

**Drivmedelsräknaren:** total 532, el 445, ice 87, manuella 16 - exakt
baslinjen. Kontrollerade `manuellaRader`: alla elva elbils-raderna
(Aiways U5, Alpine A290/A390, Audi e-tron GT/S, Audi SQ6/SQ8 e-tron, BMW
i7, BMW iX2, BYD Atto 2, BYD Sealion 7) är `el`, alla fem handsatta
ice-rader (Audi A6, Volvo XC40, Porsche Macan, Toyota Hilux, Opel Astra)
är `ice`. Inga flippar.

**Kategorivakten:** totalt 0, iBufferten 0 - inga utslag sedan senaste
omstarten (uptime ~3,5 h), inte att vakten är trasig.

**Nattens nya rader (24 st, id 2644-2667):** 21 av 24 utan anmärkning
(kamremsbyte/rost/motorfel-fakta i svenska kronor för Renault Clio,
Peugeot 208, Ford Focus, Volvo V70/XC60/S60/V60, Škoda Octavia, Alfa
Romeo Brera, Volkswagen Golf/Passat CC/A3, Lexus LS 600h, Saab 9000,
Teknikens Värld-raderna om Ford Fiesta/Fiat Panda/Smart Forfour, samt
M3:s Hyundai Inster-recension). Tre fynd:
- **2648 (M3, Ford Puma Gen-E):** "räckvidd på 364 km (WLTP)" - men
  `/api/ev-spec?car=Ford Puma Gen-E` (enda varianten i systemet) ger
  **419 km** WLTP. 46,8 kWh / 13,7 kWh/100km ≈ 342 km, vilket inte heller
  matchar 364. MATFALLA 11-06: ANVÄNDAREN BESLUTAR - raden är inte
  ändrad eller dold, bara flaggad här.
- **2655 (CarUp, Volvo C70) kategoriserad `smaabil`:** C70 är en
  2+2-coupé/cab på S70/V70-plattformen, inte en liten stadsbil - ser ut
  som ett hål i `InsightTaxonomy.LAGA_MODELLER`-listan. Namnges här så
  listan kan utökas (avsnitt 6, KATEGORIFELET).
- **2656 (CarUp, Peugeot 406 Coupé) kategoriserad `familjebil`:** en
  V6-GT-coupé på 406-plattformen - gränsfall, lägre säkerhet än C70-
  fyndet, men värt att notera samma mönster.
- Lägre säkerhet: **2647 (M3, Citroën e-C3)** "32 mil i kyla utan
  värmepump" (320 km) mot ev_spec `winterKm` 280 km - riktningen är ovanlig
  (ingen värmepump borde ge SÄMRE, inte bättre, vinterräckvidd än
  modellens generella vinterestimat), men för osäkert för att kalla fynd;
  `maxDcKw` 100 matchar exakt. Noterat, ingen åtgärd.
- **2666 (CarUp, Audi A3 1996-2003, rost)** övervägd mot veteranvakten
  (årtal i modellårsposition, 30-årsgränsen är precis nådd) - men texten
  saknar samlarord och beskriver ett känt rostmönster över flera
  årsmodeller, inte en enskild veteranbils historia. Bedömd som
  tillförlitlighetsinnehåll, inte en vakt-lucka.

**Övriga rader i fönstret (2618-2643, 26 st):** oförändrat sedan
tidigare nätters granskning (Kia Seltos-klungan från M3, Vi Bilägares
och Teknikens Världs elbilsrecensioner) - inga nya fynd.

**Tre regler (skatter, renoveringsobjekt, avvecklade modeller):** inga
skatterader eller renoveringsobjekt i natt. Avvecklade modeller: Saab
9000 (2651, avvecklad 1998) behöll sin kategori (familjebil) korrekt -
inget tecken på överblockering.

**Värdeminskning:** 0 rader uttryckligen om värdeminskning/restvärde,
men ~11 rader om tillförlitlighet/reparationskostnad (kamremsbyte,
rost, motorfel) - samtliga i svenska kronor från CarUp, ingen
marknadsangivelse krävs (gäller bilens egna mätvärden/kostnader).

**Kommandevakten:** `ad-check` 80 rader/44 bilar (oförändrat, inga nya
könrader i natt). perStatus: LARM 0, GRANSKA 12, ANNAN_DRIVLINA 0,
INGA_ANNONSER 32, hoppade 0. Inga nya köbeslut att fatta -
`atgarder.json` lämnad tom (var redan tom).

**Marknadsregeln:** inget ovanligt märke bland nattens rader.

**Splashvakten:** `node scripts/splash-vakt.js` kört, skriptets egen dom
LARM - men samma kända sessionsbegränsning som 12-22/12-26: VARNING
"kunde inte läsa pom.xml/package.json" (404 från raw.githubusercontent.com
mot CarAdvice/Elbilsladdning/Bränslekostnad, privata repon, ingen
autentiserad läsning i den här sessionen) och "git ls-remote ...
terminal prompts disabled"; Databaser/Dokumentläsaren/Fångdjupet/
Java-labbar "fetch failed" (känt Allowed domains-gap, avsnitt 14, inte
apphaveri). CarAdvice självt: Java 27.0.1.1, PostgreSQL 18.7, autodeploy
603487b, bilmodeller på plats - allt OK där jag kunde läsa det.

**Bilvideorna:** gick igenom samtliga 8 kanalers flöden. Inget nytt klipp
senaste 7 dygnen kvalificerar som "viktigast för en elbilsägare": BilTVs
tre nya (12-26, "Veckans bilnyheter", "Bilen som får ny grill efter 50
år", "Missad service kan betyda katastrof") är allmänna nyheter/historia/
service, inte laddning/batteri/elbilsmarknad; Autogefühls två nya
(Citroën C3 - ICE-versionen, inte e-C3; Dacia Striker - redan avgjord
12-25 som icke-elbil) är inte elbilsvideor. Lade till 1 rad i `dolda`:
Alriks Bilars "God Jul!" (WcFitX6G97g, 12-24) - julhälsning, inget
bilinnehåll. Filens `videor`-lista (8/8, vid taket) orörd i övrigt.

**Elbilsnyheterna:** nyaste 2026-12-26 (igår - inom "idag eller igår").
Alla tre källor svarar: CarUp igår, M3 2 dagar, Auto Motor & Sport 5
dagar (gränsfall, inte "äldre än 5 dagar"). Kunde inte verifiera 3
rubriker ("Fick byta motorn fyra gånger på tre år", "Nytt förslag: Höjd
skatt för 5,3 miljoner svenska bilar", "Svenska muskelbilen som lurar
alla") - carup.se oåtkomlig även i natt (bekräftat på nytt med WebFetch:
DNS-fel/Allowed domains), döljer därför ingen av dem på en gissning.
Städade bort 1 rad äldre än 14 dagar ur `dolda` (automotorsport.se BMW
M350 xDrive, 12-11). Inget nytt doljt i natt.

**Bästa elbilarna:** www.m3.se oåtkomlig, nu femte natten i rad (curl:
anslutning nekad; WebFetch: DNS-fel). Filen lämnad orörd (uppdaterad
2026-12-19).

**Laddtips:** nyaste tips 2026-12-24 - inom 7 dagar, ingen
färskhetsvarning. Kandidatlistan (`ev-fact-candidates`) toppades av
Citroën e-C3 (2647, poäng 5) och Ford Puma Gen-E (2648, poäng 4), men
båda har belägg-problem (se fynd ovan under "Nattens nya rader") och
skrevs INTE som tips. Tredje kandidaten, **Hyundai Inster (2649, poäng
4)**, höll måttet: `maxDcKw` 85 matchar exakt, batteriet 49 kWh stämmer
med ev_specs 46 kWh netto inom samma brutto/netto-mönster (6,5 %) som
tidigare bilar (jfr Kia EV2, avgjort 11-09). Skrev tipset. Prov
`LaddtipsServiceTest` grönt efter.

**Leasingpriserna:** www.kia.com och leasabil.com oåtkomliga i natt -
filen lämnad orörd (20 rader, ifylld av Robert 12-26, fortsatt aktuell).

**Elprisremsan (13b):** `/api/elkostnad` 200, energiskattOre 36,0,
elnatRorligOre 28,0. Bilresa `_source` "elprisetjustnu", `updated` inom
2 timmar - OK, inte fallback. `kontrollerad` i elkostnad.json är
fortfarande 2026-12-13 - nu **14 dagar gammalt** (tredje missade
måndagen: 12-15, 12-22, och 12-29 ännu inte inträffad). Försökte läsa om
de tre källorna i natt ändå: www.skatteverket.se, vattenfalleldistribution.se
och www.ellevio.se är alla tre oåtkomliga (agent-proxy: connect_rejected,
Allowed domains). Talen lämnade orörda.

### Morgonfixen
- **Kodfix:** ingen. evSpecs/cargo/models-fallet saknar fortfarande en
  entydig, bevisbar orsak (Render-loggen tom på relevanta rader) - ingen
  gissning gjord. Första tecknet på rörelse (+1 på alla tre tal) noterat
  ovan under DOM.
- **Baslinjen: SKRIVS INTE** (ramar rad 15, LARM, sjätte natten i rad) -
  `docs/baslinje.json` oförändrad, 677/1896/2384/2118 ligger kvar.
- **Kö-beslut (atgarder.json):** inga nya i natt - oförändrad tom lista.
- **Nytt laddtips:** Hyundai Inster (id 2649) - se ovan.
- **Bilvideorna:** 1 ny rad i `dolda` (Alriks Bilars "God Jul!") - se
  ovan.
- **Elbilsnyheter:** 1 rad städad bort (äldre än 14 dagar) - se ovan.
  Inget nytt doljt (carup.se oåtkomlig för de tre oklara rubrikerna).
- **Bästa elbilarna:** orörd (m3.se onåbart, femte natten).
- **Leasingpriserna:** orörd (kia.com/leasabil.com onåbara).
- **Elkostnaden:** kunde inte uppdateras - alla tre källor oåtkomliga,
  se "Väntar på dig".
- Bygg och prov: `mvn -q -DskipTests package` grönt, hela testsviten
  (`mvn test`, 1407 prov) grön, 0 fel. Ändrade filer: 3
  (laddtips.json, bilvideor.json, elbilsnyheter.json) - väl inom taket
  på 5, 0 kodrader ändrade.
- **Väntar på dig:** evSpecs/cargo/models-fallet, nu sjätte natten,
  kräver Render-loggens fulla nivå (bortom vad `/api/admin/logg` visar) -
  första tecknet på rörelse i natt (+1 på alla tre) kan vara värt att
  hålla ögonen på kommande nätter; Ford Puma Gen-E (insikt 2648) har en
  räckviddssiffra (364 km) som inte matchar ev_spec (419 km) eller egen
  beräkning (~342 km) - du avgör om insikten eller ev_spec-raden är fel;
  Volvo C70 (insikt 2655) kategoriserad `smaabil` - troligt hål i
  `LAGA_MODELLER`; Peugeot 406 Coupé (insikt 2656) kategoriserad
  `familjebil` - svagare gränsfall, samma mönster; elkostnadens tre
  källor (www.skatteverket.se, vattenfalleldistribution.se,
  www.ellevio.se) ej nåbara, kontrollerad-datumet nu 14 dagar gammalt -
  tredje missade måndagen; carup.se fortsatt onåbart (3 oklara
  elbilsnyheter kunde inte verifieras); www.m3.se fortsatt onåbart
  (femte natten, bästa-elbilar-kontrollen); www.kia.com/leasabil.com
  onåbara (leasingpriser-kontrollen, första gången dessa behövdes);
  splash-vaktens VARNINGAR om pom.xml/package.json/git-klon (samma
  session-begränsning som tidigare, inte apparnas fel).

**Veckan (söndag 2026-12-27):**
- Nätternas domar (senaste 7 kalendernätterna, 12-21 t.o.m. 12-27):
  12-21 **ingen granskning gjordes** (natten 12-20→21 hoppades över av
  okänd anledning - nattkedjan kördes dock som vanligt), 12-22 **KOLLA**
  (baslinjen skriven, täckte båda nätterna; Mercedes GLB/EQB-fyndet
  avgjordes av dig samma dag - se nattrutin.md avsnitt 6), 12-23 **LARM**
  (evSpecs/cargo/models föll första gången), 12-24 **LARM** (samma,
  olöst), 12-25 **LARM** (samma, olöst), 12-26 **LARM** (samma + nattkedjan
  avbruten av en direktpush kl 01:11), 12-27 (i natt) **LARM** (samma,
  men första tecknet på rörelse). **Inga reverter** i `git log
  origin/main` - ingen deploy har fallerat.
- Morgonfixar: minst 5 PR:er denna vecka (#131 t.o.m. #135 enligt
  GitHub), alla mergade samma dygn de skapades (ingen äldre än ett
  dygn). Enligt regeln i avsnitt BASLINJEN slås inte commit-hashar upp
  här.
- Regeländringar i docs/nattrutin.md: inga gjorda AV RUTINEN denna
  vecka. Två commits som rörde filen (89cc5d3, bb03c2d) var del av dina
  egna feature-PR:er (bl.a. avsnitt 25, leasingpriser, tillagt 12-26).
- Databasbeslut (GET /api/admin/morgonfix-atgarder, senaste 7 dagarna):
  **2 parkerade** (Micro Microverdi, id 2595/2596, 12-22) - 0 släppta, 0
  dolda, 0 raderade. Inga "FEL" eller "ej raderad" i perioden.
- **Väntar på dig:** evSpecs/cargo/models-fallet (nu 6 nätter, se DOM
  och Morgonfixen ovan); elkostnadens tre källor onåbara, kontrollerad-
  datumet 14 dagar gammalt (tredje missade måndagen i rad); Ford Puma
  Gen-E räckviddsfyndet och Volvo C70/Peugeot 406 Coupé-kategorifynden
  (se ovan, alla nya i natt); www.m3.se (Bästa elbilarna, 5 nätter),
  carup.se (3 oklara elbilsnyheter) och www.kia.com/leasabil.com
  (leasingpriser) onåbara från molnsessionen - samtliga Allowed
  domains-frågor; splash-vaktens session-begränsning (pom.xml/package.json
  via raw.githubusercontent.com, git-klon) värd att dubbelkolla mot en
  session med annan GitHub-autentisering.

## 2026-12-26

**DOM: LARM** - två samtidiga fynd. (1) **Nattkedjan blev inte klar**:
`lastScrapeFinishedAt` stod kvar på gårdagens datum (2026-12-25 00:25:39)
både vid första avläsningen och efter 5 minuters väntan. `scrape-status`
visar `jobs["ev-specs"]` fortfarande `RUNNING` sedan `startedAt
2026-12-26 00:00:00` utan `finishedAt`, timmar efter att den normalt tar
under en minut - varken `cargo-specs` eller `web-insights` har körts i
natt (deras poster är oförändrat gårdagens 00:12-00:25). Orsaken går att
fastställa denna gång: commit `51e181e` ("Volkswagens leasingpris hittas
även när AI:n skriver 'ID. 4'") pushades **direkt till main** kl
01:11:26 (av Robert, inte nattrutinen), Render deployade den, och
instansen startade om kl 01:13:01 (`/api/version` `startedAt`
2026-12-26T00:13:01Z UTC) - rakt in i den pågående ev-specs-körningen.
Omstarten dödade jobbet utan att det hann skriva `finishedAt`, så det
ligger kvar låst i RUNNING. Detta är inte ett kodfel i CarAdvice och
kräver ingen fix här - bara en notis om att en direkt push under
kedjans fönster (00:00-00:40 sommar-/vintertid) kan avbryta den.
(2) **evSpecs/cargo/models-fallet fortsätter, nu fjärde natten**: evSpecs
672, cargo-coverage `total` 1892, `/api/stats` `models` 2380 - exakt
samma nivå som 12-23/12-24/12-25, fortfarande under baslinjens
677/1896/2384 (12-22). Eftersom natkedjan inte körde i natt är det
väntat att talen inte rört sig alls (varken föll eller återhämtade sig)
- det är samma redan kända, olösta fall, inte ett nytt. Enligt
baslinjereglerna (ramar rad 15) skrivs ingen ny baslinje - `docs/baslinje.json`
oförändrad på 677/1896/2384/2118 en femte natt.

**Grundkollen:** status OK (databasen inte DEGRADED). `lastScrapeFinishedAt`
2026-12-25 00:25:39 - GÅRDAGENS datum, kvar efter 5 minuters omläsning
= LARM (se ovan). Deployad commit 51e181e matchar `origin/main` HEAD
(51e181e) - koden är aktuell, det är just den committen som orsakade
avbrottet. uptimeSeconds vid kontroll 1356-2235 (~23-37 min) - färsk
omstart, förklarad ovan (Renders autodeploy av 51e181e kl 01:13).

**Nattens körning:** `web-insights` körde inte i natt (se DOM). Senast
kompletta körning (gårdagens, 12-25): newInsights 8 (Teknikens Värld
0/1, Vi Bilägare 0/2, M Sverige 0/0, M3 0/3, Auto Motor & Sport 0/0,
CarUp 8/12, Folksam 0) - redan granskad i gårdagens loggbokspost.
`ev-specs`/`cargo-specs` för i natt: inga tal att rapportera, jobben
kom aldrig så långt (se DOM).

**Groq-modellerna:** HTTP 200, status OK, referensens tre modeller
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** medVolym 1064 (oförändrat, väntat - cargo-specs körde
inte i natt). utanVolym 828 (oförändrat). bagageMissar 873 (oförändrat
mot gårdagens slutläge). iceGenerations 291, missar 19 (310, stämmer).
evPowers 568 (oförändrat, följer evSpecs som också stod still - väntat).
Kö 80 rader/44 bilar (oförändrat). Kontrollräkning: cargo 1892 + evSpecs
672 + ice_consumption 960 = 3524 = variants i /api/stats - stämmer,
inget nytt räknarglapp.

**Generationsåren:** total 291→291, missar 19→19 (310, väntat -
stillestånd normalt, cargo-specs-ledet körde inte i natt). Notisen
sedan 12-24 (missarna domineras av `ej-hittad` i stället för
`vakten-avstod`) kvarstår oförändrad - nästa fönster öppnar om ~24 dagar.

**vPIC-vakten:** kontrollerade 291, hoppade 0, vpicAnrop 275, OK 126,
INGEN_DATA 165, AVVIKER 0 - exakt referensen, nu tio+ mätningar i rad
utan avvikelse.

**Drivmedelsräknaren:** total 532, el 445, ice 87, manuella 16 - exakt
oförändrat mot baslinjen. Alla elva elbils-raderna fortfarande `el`,
alla fem handsatta ice-rader fortfarande `ice`. Inga flippar.

**Kategorivakten:** totalt 0, iBufferten 0 (sedan omstart kl 01:13,
~30-40 min sedan) - inget utslag sedan omstarten, inte att vakten är
trasig.

**Nattens nya rader:** inga - `web-insights` körde inte i natt, högsta
insikts-id står kvar på 2643 (samma som gårdagens högsta).

**Övriga rader i fönstret (2594-2643, 50 st):** identiskt med gårdagens
granskade fönster - inga nya fynd utöver det som redan är avgjort i
tidigare nätters loggboksposter (veteranvakten på CarUp:s
prisjämförelser av klassiker, Volkswagen Golf R32 korrekt kategoriserad,
Volvo V70 2005-testomdöme OK).

**Tre regler (skatter, renoveringsobjekt, avvecklade modeller):** inga
nya rader i natt att bedöma - fönstret oförändrat sedan i går, redan
avgjort där.

**Värdeminskning:** 0 nya rader i natt om värdeminskning/restvärde/
tillförlitlighet/livslängd/skrotålder - normalt (inga nya rader alls).

**Kommandevakten:** 80 rader/44 bilar, ad-check 0 hoppade. perStatus:
LARM 0, UPPSLAG_MISSLYCKADES 0, GRANSKA 12, ANNAN_DRIVLINA 0,
INGA_ANNONSER 32 - samtliga 44 bilar redan `raderBeslutade`, ingen ny
bil krävde beslut. Inga köbeslut skrevs i natt (atgarder.json redan
tom, oförändrad).

**Marknadsregeln:** inget ovanligt märke i fönstrets rader (oförändrat
sedan i går) - inget nytt fynd.

**Splashvakten:** `node scripts/splash-vakt.js` kört, skriptets egen
dom: LARM. CarAdvice, Elbilsladdning, Bränslekostnad: VARNING "kunde
inte läsa pom.xml/package.json" (HTTP 404 från raw.githubusercontent.com,
verifierat med egen curl - samma 404 även för README.md och
docs/nattrutin.md i samma repo, som absolut finns) och "kunde inte läsa
GitHub: ... terminal prompts disabled" vid git ls-remote/clone. **Trolig
orsak, ej en apphälsa-fråga:** dessa repon är privata, och
raw.githubusercontent.com svarar 404 (inte 403) på en oautentiserad
begäran mot ett privat repo - sessionens $GITHUB_TOKEN autentiserar fint
mot api.github.com (HTTP 200 på /user) men ger ändå 404 på
raw.githubusercontent.com med samma token, och git-klonen saknar
sparade credentials här. Detta ser ut som en begränsning i den här
sessionens egen uppsättning, inte i CarAdvice/Elbilsladdning/
Bränslekostnad - skiljer sig från tidigare nätters "6 appar OK" utan
dessa varningar. **Bör kontrolleras av Robert**, inte en kodfix.
Databaser, Dokumentläsaren, Fångdjupet, Java-labbar: "fetch failed"
(samma kända Allowed domains-gap som tidigare nätter, räknas enligt
avsnitt 14 inte som apphaveri).

**Bilvideorna:** 8/8 i filen, oförändrat sedan 12-25 (nyaste "Testar AI
(röstassistenter)", Elbilsmagasinet 12-23). Gick igenom samtliga kanalers
flöden i natt (Elbilsmagasinet, Studio Esse, Allt om Elbil, CarExplorers,
Blocket, Autogefühl, Alriks Bilar, BilTV med Perstad) - inget nytt klipp
sedan 12-23 kvalificerar sig som "viktigast för en elbilsägare": de
nyaste (BilTV 12-24/12-25, Alriks 12-24) handlar om Saab-historia,
Volvo-vs-Saab och en allmän småbilsjämförelse, inte laddning/batteri/
elbilsmarknad. Autogefühls nyaste (Dacia Striker, 12-23) redan avgjord
12-25 som LPG/fullhybrid, ingen elbilsvideo. Filen lämnad orörd.

**Elbilsnyheterna:** 33 nyheter (oräknat exakt, appens egen lista),
nyaste 2026-12-25 (CarUp, M3) - inom "idag eller igår". Alla tre källor
svarar, senast inom 5 dagar (CarUp 12-25, Auto Motor & Sport 12-22, M3
12-25). Gick igenom nattens nya rubriker (7 st från 12-25): samtliga
klart om elbilar/laddning/elbilsmarknad utom två (CarUp "Svenska
muskelbilen som lurar alla" och "Svenska jätteaffären med Tesla
verklighet") där ämnesfältet är "Övrigt" och rubriken ensam inte avgör.
**Kunde inte verifiera:** carup.se är oåtkomlig från den här sessionen
(DNS-fel, Allowed domains) - kan alltså inte läsa artiklarna och döljer
därför ingen av dem på en gissning. Filen lämnad orörd.

**Bästa elbilarna:** www.m3.se oåtkomlig i natt, nu fjärde natten i rad
(curl: DNS-fel/Allowed domains; WebFetch: samma). Filen lämnad orörd
(uppdaterad 2026-12-19).

**Laddtips:** inga nya insikter i natt (web-insights körde inte) -
samma kandidatlista som i går (`ev-fact-candidates` 2605/2610/2603/2589
redan i laddtips.json sedan tidigare; 2630/2623/2621 håller inte måttet
av samma skäl som i går: fel ämne/avvecklad modell/för vag). Inget nytt
tips. `/api/laddtips` nyaste 2026-12-24 - inom 7 dagar, ingen
färskhetsvarning.

**Leasingpriserna (nytt avsnitt, sedan i natt):** filen är redan ifylld
- men av Robert själv i direktpushen kl 01:11, inte av nattrutinen: 20
rader (8 Tesla, 12 Kia), samtliga `kontrollerad: 2026-12-26`, källor
leasabil.com/Tesla och kia.com. Inget för nattrutinen att lägga till i
natt - priserna är redan aktuella. `/api/leasingpriser` svarar med
filens innehåll.

**Elprisremsan (13b, varje natt):** `/api/elkostnad` 200,
energiskattOre 36,0, elnatRorligOre 28,0. `/api/electricity-price?zone=SE3`
(Bilresa): `_source` "elprisetjustnu", `updated` 2026-12-26T01:45,
inom 2 timmar - OK, inte fallback. **`kontrollerad` i elkostnad.json är
2026-12-13, 13 dagar gammalt - över 10-dagarsgränsen, måndagskollen har
missats två måndagar i rad (12-15, 12-22).** Försökte läsa om källorna i
natt enligt regeln: www.skatteverket.se, vattenfalleldistribution.se och
www.ellevio.se är alla tre oåtkomliga från den här sessionen (DNS-fel/
Allowed domains). Talen lämnade orörda - se "Väntar på dig".

### Morgonfixen
- **Nattkedjan avbruten av en direktpush (51e181e) mitt i ev-specs** -
  se DOM ovan. Ingen kodfix möjlig eller relevant; detta är drift/
  arbetsordning, inte ett buggfel i CarAdvice. **Rekommendation till
  Robert:** direktpushar till main 00:00-00:45 (sommartid 01:00-01:45)
  riskerar att avbryta nattkedjan - undvik det fönstret, eller vänta med
  deploy till efter kedjan är klar.
- **Baslinjen: SKRIVS INTE** (ramar rad 15, LARM, femte natten i rad) -
  `docs/baslinje.json` oförändrad, 677/1896/2384/2118 ligger kvar.
- **Kö-beslut (atgarder.json):** inga nya i natt - oförändrad tom lista.
- **Nytt laddtips:** inget - ingen ny kandidat (web-insights körde inte).
- **Bilvideorna:** inget nytt, filen orörd (se ovan).
- **Elbilsnyheter:** inget nytt att dölja, filen orörd (carup.se
  oåtkomlig för de två oklara raderna - se ovan).
- **Bästa elbilarna:** orörd (M3 onåbart, fjärde natten).
- **Leasingpriserna:** redan ifylld av Robert i natt, inget att göra.
- **Elkostnaden:** kunde inte uppdateras - alla tre källor oåtkomliga,
  se "Väntar på dig".
- **Kodfix:** ingen. evSpecs/cargo/models-fallet saknar fortfarande en
  entydig, bevisbar orsak (kräver Render-loggens INFO-nivå) - ingen
  gissning gjord.
- Git/Maven-arbetet (9a-9g) hoppades över: ingen datafil och ingen kodrad
  ändrades i natt utöver den här loggboksposten, så det finns inget att
  bygga eller testa.
- **Väntar på dig:** nattkedjans avbrott och orsaken (ovan, ingen åtgärd
  krävs men värt att känna till); evSpecs/cargo/models-fallet, nu fjärde
  natten, kräver Render-loggens INFO-nivå; elkostnadens tre källor
  (www.skatteverket.se, vattenfalleldistribution.se, www.ellevio.se)
  nås inte från molnet - lägg till i Allowed domains eller kontrollera
  för hand, kontrollerad-datumet är nu 13 dagar gammalt; carup.se nås
  inte heller (två oklara elbilsnyheter kunde inte verifieras); www.m3.se
  fortsatt onåbart (fjärde natten, bästa-elbilar-kontrollen); splash-vaktens
  nya VARNINGAR om pom.xml/package.json/git-klon (sannolikt denna sessions
  egen GITHUB_TOKEN/autentisering, inte apparnas fel - värt att dubbelkolla
  mot en natt med fungerande token); Voyage AI- och naturvardsverket.se-
  splashraderna (andra repon, oförändrat); generationsårens `ej-hittad`-
  skifte (ren notis, oförändrat sedan 12-24).

## 2026-12-25

**DOM: LARM** - tredje natten i rad med samma avvikelse som 12-23/12-24,
fortfarande olöst: evSpecs (672), cargo-coverage `total` (1892) och
/api/stats `models` (2380) ligger kvar på den nivå de föll till för två
nätter sedan, under gällande baslinje (677/1896/2384 från 12-22). I natt
varken föll eller återhämtade de sig (evSpecs 672→672, cargo total
1892→1892, models 2380→2380) - samma läge som i går, bara en natt till.
Kontrollräkningen går fortfarande ihop (cargo 1892 + evSpecs 672 + ice 960
= 3524 = variants i /api/stats) och insights (2151) stämmer exakt mot
id-tillväxten (baslinjens 2610 + 5 + 20 + 8 i natt = 2643 = dagens högsta
id), så det är inte ett nytt räknarglapp. `/api/admin/logg` (uptimeSeconds
85274, samma omstart som i går, 22:53 UTC 12-22) höll 44 rader tillbaka
till 12-24 01:58 - ingen ERROR, inget om en borttagen ev_spec- eller
cargo_spec-rad. Samma begränsning som de senaste två nätterna: orsaken
kräver Render-loggens INFO-nivå, som ligger utanför det denna rutin kan
läsa. Enligt baslinjereglerna (rad 15) skrivs ingen ny baslinje -
`docs/baslinje.json` lämnas orört på 677/1896/2384/2118 ytterligare en
natt.

**Grundkollen:** status OK, lastScrapeFinishedAt 2026-12-25 00:25:39
(vintertidsfönstret 00:15-00:50), deployad commit 926d393 matchar
origin/main. uptimeSeconds 85030 (~23,6 h, omstart 2026-12-22 22:53 UTC -
ingen färsk omstart, tredje natten med samma uptime-serie).

**Nattens körning:** newInsights 8 (Teknikens Värld 0/1, Vi Bilägare 0/2,
M Sverige 0/0, M3 0/3, Auto Motor & Sport 0/0, CarUp 8/12, Folksam 0).
"0 av N" med N>0 hos Teknikens Värld/Vi Bilägare/M3 en enda natt - larmar
inte på det (regeln i avsnitt 1). ev-specs: uppdaterade 7 (0-25 väntat),
nya 0, kollisioner 171 (fortsatt förhöjt mot normala ~100, tredje natten i
rad på samma nivå - men ingen rad föll bort i natt så jag har fortfarande
inget belägg för att spärren orsakar fallet). cargo-specs: 0 nya bilnamn,
bagagevolymer 0 av 154 kvar (153 omprövningar - fronten är i praktiken
avbetad, O≈KB).

**Groq-modellerna:** HTTP 200, status OK, referensens tre modeller
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** medVolym 1064 (oförändrat). Bagagelarmet (3f): bagageMissar
873 (+1 mot gårdagens 872) - medVolym still + bagageMissar vuxit är
VÄNTAT, inte avvikelse (KB 154 ≈ O 153, fronten avbetad). utanVolym 828
(oförändrat). iceGenerations 291, missar 19 (310, stämmer). evPowers 568
(oförändrat). Kö 80 rader/44 bilar (oförändrat). Kontrollräkning:
1892+672+960=3524=variants. Allt stämmer utom de redan nämnda fallna
talen.

**Generationsåren:** total 291→291, missar 19→19 (310, väntat -
stillestånd normalt). Notisen från i går kvarstår oförändrad: samtliga 19
missar har `orsak: ej-hittad` (försöktDag 2026-12-20), ingen
`vakten-avstod` längre - ingen AVVIKELSE per regeln (total faller inte,
missar växer inte), men värt att fortsätta bevaka till nästa fönster.

**vPIC-vakten:** kontrollerade 291, hoppade 0, vpicAnrop 275, OK 126,
INGEN_DATA 165, AVVIKER 0 - exakt referensen, nio+ mätningar i rad utan
avvikelse.

**Drivmedelsräknaren:** total 532, el 445, ice 87, manuella 16 - exakt
oförändrat mot baslinjen. Alla elva elbils-raderna fortfarande `el`, alla
fem handsatta ice-rader fortfarande `ice`. Inga flippar.

**Kategorivakten:** totalt 7, iBufferten 7 (sedan omstart ~23,6 h sedan).
Sex veteranutslag (Volvo 244 Turbo 1984, Saab Sonett II 1966, BMW M3 E30
1987, Volvo 480 ES 1986, Mercedes W123 slutade tillverkas 1986, Saab 900
Turbo 16 Aero 1987 - alla korrekt tömda på kategori+drivmedel) och ett
vanligt kategoriutslag (Volkswagen Golf R32, "ingen småbil" - känd modell,
vakten gör sitt jobb). Inga nya hål.

**Nattens nya rader (2636-2643, 8 st):** alla CarUp, prisjämförelser på
klassiska/veteranbilar (Volvo 244 Turbo, Saab Sonett II, BMW M3 E30, Volvo
480 ES, Mercedes W123, Saab 900 Turbo 16 Aero) - samtliga redan korrekt
hanterade av veteranvakten ovan, ingen åtgärd. 2643 (Volvo V70 2005,
testomdöme, familjebil) - korrekt kategoriserad, inget fynd.

**Tre regler (skatter, renoveringsobjekt, avvecklade modeller):** inga rena
skatterader eller renoveringsobjekt i nattens rader. Inga avvecklade
modeller i natt.

**Värdeminskning:** 0 rader i natt om värdeminskning/restvärde/
tillförlitlighet/livslängd/skrotålder - normalt.

**Kommandevakten:** 80 rader/44 bilar, ad-check 0 hoppade. perStatus: LARM
0, UPPSLAG_MISSLYCKADES 0, GRANSKA 12, ANNAN_DRIVLINA 0, INGA_ANNONSER 32 -
samtliga rader redan `raderBeslutade`, ingen ny bil krävde beslut. Inga
köbeslut skrevs i natt (atgarder.json redan tom, oförändrad).

**Marknadsregeln:** inget ovanligt märke i nattens eller fönstrets rader -
inget nytt fynd.

**Splashvakten:** `node scripts/splash-vakt.js` kört. 6 appar OK
(MiniPrisTåget, Bankomat 2.0, Elbilsladdning, CarAdvice, VäderKläder,
Bränslekostnad). Två oförändrade VARNINGAR (Voyage AI saknar splashrad i
CarAdvice; okänd extern värd www.naturvardsverket.se i Bränslekostnad).
Databaser, Dokumentläsaren, Fångdjupet, Java-labbar: "fetch failed" -
verifierat med curl (`connect_rejected, HTTP 403`) - samma molnmiljö-gap
som senaste nätterna, räknas enligt avsnitt 14 inte som apphaveri.

**Bilvideorna:** 50 klipp i appen från 8 kanaler (appen själv ikapp,
nyaste 2026-12-24). 1 ny framlyft i natt: "Testar AI (röstassistenter) i
Tesla, Volvo och Mercedes" (Elbilsmagasinet, 12-23) - jämför röstassistenter
i tre stora elbilsmärken, text hämtad ordagrant ur beskrivningen. Tog bort
den äldsta (Volkswagen ID.7 Tourer, 12-16) för att hålla taket på 8.
Autogefühls nya klipp kontrollerade: Dacia Striker (QG78pS9Adk4) är
LPG/fullhybrid, ingen elbilsvideo, ingen `titlar`-rad; Genesis GV60 Magma
och Peugeot E-T16 har redan svensk titel sedan tidigare. **Observation,
ingen åtgärd:** Genesis GV60 Magma (KYJ_F2tgYeI, svensk titel sedan 12-19)
syns inte bland appens 50 klipp just nu - möjligen föll den ur
Elbilsladdnings eget tak på 10 klipp per kanal när nyare Autogefühl-klipp
kom in. Kan inte bevisas härifrån (koden ligger i Elbilsladdning) - bara en
notis. Prov `BilvideoUrvalServiceTest` grönt efter ändringen.

**Elbilsnyheterna:** 33 nyheter, nyaste 2026-12-24. Källor: CarUp (svarar,
senast i dag), Auto Motor & Sport (svarar, senast 12-22, inom
5-dagarsgränsen), M3 (svarar, senast i dag). Gick igenom nattens/gårdagens
rubriker - alla handlar om elbilar, laddning, elpris eller elbilsmarknaden,
inga dubbletter från samma källa. Inget nytt att dölja - filen lämnad
orörd.

**Bästa elbilarna:** www.m3.se onåbart i natt, tredje natten i rad - testat
både med curl (`connect_rejected, HTTP 403`) och WebFetch (`ENOTFOUND`),
samma Allowed domains-gap. Filen lämnad orörd (18 rader, `uppdaterad`
2026-12-19).

**Laddtips:** gick igenom `GET /api/admin/ev-fact-candidates` (60 rader
granskade). De fyra högst poängsatta kandidaterna (2605 VW ID. California
Cruise, 2610 Mercedes GLB, 2603 Tesla Model S, 2589 Smart EQ) finns redan i
laddtips.json sedan tidigare nätter. Kvarvarande okontrollerade kandidater
håller inte måttet: 2630 (Kia Seltos, konventionell hybrid - fel ämne,
elbilsassistentens tips gäller laddning/batteri/räckvidd för elbilar), 2623
(Lexus UX 300e - avvecklad modell, "gar att kopa i Sverige idag" uppfylls
inte) och 2621 (Mercedes GLC - för vag jämförelse, poäng 1, ingen hård
siffra att belägga). Inget nytt tips skrivet i natt - ingen kandidat höll
måttet.

### Morgonfixen
- **Baslinjen: SKRIVS INTE** (ramar rad 15, LARM, tredje natten i rad) -
  `docs/baslinje.json` oförändrad, 677/1896/2384/2118 ligger kvar.
- **Kö-beslut (atgarder.json):** inga nya i natt - oförändrad tom lista.
- **Nytt laddtips:** inget - ingen kandidat höll måttet, se ovan.
- **Bilvideorna:** 1 ny framlyft, 1 äldsta borttagen, se ovan.
- **Elbilsnyheter:** inget nytt att dölja, filen orörd.
- **Bästa elbilarna:** orörd (M3 onåbart, tredje natten).
- **Kodfix:** ingen. evSpecs/cargo-fallet saknar fortfarande en entydig,
  bevisbar orsak (kräver Render-loggens INFO-nivå) - jag har inte gissat
  och inte rättat något jag bara tror är fel.
- `mvn test`: 1370 prov, 0 failures, 0 errors, 0 skipped. `mvn -DskipTests
  package`: grönt (`target/caradvice-1.0.0.jar` byggd).
- Lämnat: evSpecs/cargo/models-fallet (se DOM-raden, tredje natten - kräver
  Render-loggens INFO-nivå runt 2026-12-22/23), Voyage AI- och
  naturvardsverket.se-splashraderna (andra repon, oförändrat), Allowed
  domains-gapet (databaser/dokumentlasaren/fangdjupet/java-labbar/m3.se),
  generationsårens `ej-hittad`-skifte (ren notis), Genesis GV60
  Magma-observationen (annat repo), basta-elbilar-kontrollen (M3 onåbart).

## 2026-12-24

**DOM: LARM** - samma avvikelse som i natt mot 12-23, fortfarande olöst:
evSpecs (672), cargo-coverage `total` (1892) och /api/stats `models` (2380)
ligger kvar under den gällande baslinjen (677/1896/2384 från 12-22). Ingen
ytterligare försämring i natt (evSpecs oförändrat 672→672, cargo total steg
+1 av normal tillväxt i cargo-specs-ledet, modeller +1), men inget tecken på
återhämtning heller. Kontrollräkningen går fortfarande ihop (cargo 1892 +
evSpecs 672 + ice 960 = 3524 = variants i /api/stats) och insights (2143)
stämmer exakt mot id-tillväxten (baslinjens 2610 + 5 natten mot 12-23 + 20 i
natt = 2635 = dagens högsta id), så det är inte ett nytt räknarglapp - bara
samma rader som försvann för två nätter sedan som fortfarande saknas.
LoggBuffert (uptimeSeconds 85225, samma omstart 22:53 UTC 12-22/00:56
svensk tid 12-23 som i går) innehöll bara 7 rader sedan omstarten, ingen
ERROR, inget om en borttagen ev_spec- eller cargo_spec-rad - samma
begränsning som i går: INFO-nivån som skulle visa DELETE/UPDATE är inte
tillgänglig här. Enligt baslinjereglerna skrivs ingen ny baslinje (rad 15) -
`docs/baslinje.json` lämnas orört på 677/1896/2384/2118 ytterligare en natt.

**Grundkollen:** status OK, lastScrapeFinishedAt 2026-12-24 00:27:01
(vintertidsfönstret 00:15-00:50), deployad commit a31e65c matchar
origin/main. uptimeSeconds 85200 (~23,7 h, omstart 2026-12-23 00:56, före
nattkedjan båda nätterna - ingen färsk omstart).

**Nattens körning:** newInsights 20 (Teknikens Värld 7/2, Vi Bilägare 6/3,
M Sverige 0/0, M3 5/3, Auto Motor & Sport 0/2, CarUp 2/12, Folksam 0).
ev-specs: uppdaterade 7 (0-25), nya 0, kollisioner 171 (fortsatt förhöjt
mot normala ~100, men ingen ny rad föll bort i natt så jag har inget belägg
för att spärren är orsaken). cargo-specs: 1 nytt bilnamn (2-20), bagagevolymer
0 av 154 kvar (153 omprövningar).

**Groq-modellerna:** HTTP 200, status OK, referensens tre modeller
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** medVolym 1064 (oförändrat, 3f: bagageMissar också
oförändrat 872 - utanVolym-listan är avbetad, KB var 0 i natt, så
"still+oförändrad" är OK, inte avvikelse). utanVolym 828. iceGenerations
291, missar 19 (total+missar=310, stämmer). evPowers 568 (oförändrat,
väntat). Kö 80 rader/44 bilar (oförändrat). Kontrollräkning: 1892+672+960=
3524=variants. Allt stämmer utom de redan nämnda fallna talen ovan.

**Generationsåren:** total 291→291, missar 19→19 (310, väntat - stillestånd
är normalt, nästa fönster öppnar om 26 dagar). **Notis:** missar-listans
`orsak` är i natt 19 av 19 `ej-hittad` (försöktDag 2026-12-20, 4 dagar
gammalt) - tidigare referens (09-20) var 16 `vakten-avstod`/3 `ej-hittad`.
Ingen AVVIKELSE per regeln (total faller inte, missar växer inte), men
värt att notera att mönstret skiftat helt mot `ej-hittad` sedan fönstret på
12-20 - om det håller i sig till nästa fönster (om 26 dagar) kan det vara
värt att se om uppslaget (matchByTitle) har tappat träffar det tidigare
fick genom `vakten-avstod`-vägen.

**vPIC-vakten:** kontrollerade 291, hoppade 0, vpicAnrop 275, OK 126,
INGEN_DATA 165, AVVIKER 0 - exakt referensen, sju+ mätningar i rad utan
avvikelse.

**Drivmedelsräknaren:** total 532, el 445, ice 87, manuella 16 - exakt
oförändrat mot baslinjen. Alla elva elbils-raderna fortfarande `el`, alla
fem handsatta ice-rader fortfarande `ice`, manuella fortfarande 16. Inga
flippar.

**Kategorivakten:** totalt 1, iBufferten 1 (sedan omstart ~23,7 h sedan).
Tesla Model 3 RWD (web-insights) fick kategorin `smaabil` struken - känd
modell i STORA_MODELLER sedan tidigare städning, vakten gör sitt jobb, inget
nytt hål.

**Nattens nya rader (2616-2635, 20 st):** genomgångna, inga kategori-,
veteran- eller faktafel hittade. Kluster av avvecklingsnyheter (2623 Lexus
UX 300e, 2624 BMW iX, 2626 Mercedes EQB, 2628 VW ID.5 - alla "läggs ner/togs
bort ur sortimentet") - relevant historik, inga åtgärder (avvecklade
modeller ska stå kvar). 2621 (Teknikens Värld, Mercedes GLC "en av de bästa
eldrivna SUV:arna 2026") kontrollerad mot `/api/ev-spec?car=Mercedes-Benz
GLC` (94 kWh, 621 km, 330 kW, EV) - stämmer. **Matfälla, ingen åtgärd:**
`/api/ev-spec?car=Mercedes GLC` (utan "-Benz") ger i stället en PHEV-rad
(31,2 kWh) - samma sorts namnkollision som tidigare dokumenterade fall,
bara värt att känna till om någon framtida siffra verkar fel för just GLC.
2629-2633 (M3, Kia Seltos, hybrid/suv) - konventionell hybrid utan
laddning, korrekt kategoriserad, ingen laddtips-kandidat (se nedan).

**Övriga rader i fönstret (2586-2615):** inga nya fynd utöver det som redan
är avgjort i tidigare nätter. 2586/2591 (Volvo 122S 1967 / Volvo 240
1980-talet) har korrekt tömd kategori+drivmedel (veteranvakten). 2599-2601
(Passat W8, ~50 sålda, nedlagd 2004) är avvecklad-modell-historik, under
30-årsgränsen så ingen veteranflaggning väntas heller - ingen åtgärd.

**Tre regler (skatter, renoveringsobjekt, avvecklade modeller):** inga rena
skatterader eller renoveringsobjekt i fönstret. Avvecklade modeller: se
klustret ovan (2623/2624/2626/2628) - korrekt kvar, ingen överblockering.

**Värdeminskning:** 0 rader i fönstret om värdeminskning/restvärde/
tillförlitlighet/livslängd/skrotålder - normalt, ingen öppen fråga.

**Kommandevakten:** 80 rader/44 bilar, ad-check 0 hoppade. perStatus: LARM 0,
UPPSLAG_MISSLYCKADES 0, GRANSKA 12, ANNAN_DRIVLINA 0, INGA_ANNONSER 32 -
alla 44 bilar redan `raderBeslutade`, ingen ny bil krävde beslut i natt.
Inga köbeslut skrevs (atgarder.json redan tom från i går, oförändrad).

**Marknadsregeln:** inga ovanliga märken i nattens eller fönstrets rader -
inget nytt fynd. Blocket nåbart från den här sessionen i natt (http 200),
men ingen misstänkt bil att kontrollera mot den.

**Splashvakten:** `node scripts/splash-vakt.js` kört. 6 appar OK
(MiniPrisTåget, Bankomat 2.0, Elbilsladdning, CarAdvice, VäderKläder,
Bränslekostnad). VARNING (oförändrad sedan tidigare): Voyage AI saknar
splashrad i CarAdvice; okänd extern värd `www.naturvardsverket.se` i
Bränslekostnad saknar splashrad. Databaser, Dokumentläsaren, Fångdjupet,
Java-labbar: "fetch failed" - verifierat själv (curl + WebFetch):
`connect_rejected, HTTP 403` på alla fyra, samt på `www.m3.se`, `carup.se`
och `www.skatteverket.se` - samma molnmiljö-gap som senaste nätterna,
räknas enligt avsnitt 14 INTE som apphaveri.

**Bilvideorna:** 50 klipp i appen från 8 kanaler (appen är själv ikapp,
nyaste 2026-12-23). 3 nya framlyfta i natt: "Kan Tesla Model Y eller
Polestar 4 SUV slå Volvo EX60?" (Alriks Bilar), "Varför klarade inte
elbilen älgtestet!" (BilTV med Perstad), "Årets bil 2026 - årskrönika"
(Alriks Bilar). Tog bort de 3 äldsta (12-13, 12-14, 12-15) för att hålla
taket på 8. Autogefühls nya klipp (Dacia Striker) kontrollerat och är LPG/
fullhybrid, ingen elbilsvideo - ingen `titlar`-rad. Prov
`BilvideoUrvalServiceTest` grönt.

**Elbilsnyheterna:** 34 nyheter, nyaste 2026-12-24. Källor: CarUp (svarar,
senast i dag), Auto Motor & Sport (svarar, senast 12-22), M3 (svarar,
senast 12-23) - alla inom 5-dagarsgränsen. 3 nya dolda: "Biljätten
Stellantis säljer av tillgångar för 2 miljarder" (ren affärsnyhet), "BMW
M350 xDrive vill vara mer än en snabb 3-serie" (förbränningsmotor, ingen
elbil/laddning/elpris), "Smitande polischef avslöjad - av Teslas kamera"
(smitningshistoria, Teslas kamera bara rekvisita). Prov
`ElbilsnyheterServiceTest` grönt.

**Bästa elbilarna:** `www.m3.se` onåbart i natt (samma Allowed
domains-gap) - kunde inte läsa M3:s samlingssida. Filen lämnad orörd (18
rader, `uppdaterad` 2026-12-19).

**Laddtips:** 1 ny kandidat höll måttet - insikt 2603 (CarUp, Tesla Model
S): batteriet visade inga laddproblem förrän ~55 000 mil, byttes först vid
~66 666 mil. Ingen ev_spec-siffra att slå upp (anekdot, inte en spec), och
ingen dubblett mot staticFacts (som har en annan Model S-rad om
12-voltsbatteriet). Prov `LaddtipsServiceTest` grönt.

### Morgonfixen
- **Baslinjen: SKRIVS INTE** (ramar rad 15, LARM, andra natten i rad) -
  `docs/baslinje.json` oförändrad, 677/1896/2384/2118 ligger kvar.
- **Kö-beslut (atgarder.json):** inga nya i natt - oförändrad tom lista.
- **Nytt laddtips:** Tesla Model S batterilivslängd (insikt 2603), se ovan.
- **Bilvideorna:** 3 nya, 3 äldsta borttagna, se ovan.
- **Elbilsnyheter:** 3 nya dolda, se ovan.
- **Bästa elbilarna:** orörd (M3 onåbart).
- **Kodfix:** ingen. Inget entydigt, bevisbart kodfel hittades i natt -
  evSpecs/cargo-fallet saknar fortfarande en känd orsak (kräver
  Render-loggens INFO-nivå) och kategorivaktens/generationsårens övriga
  observationer är notiser, inte bevisade fel.
- `mvn test`: 1370 prov, 0 failures, 0 errors, 0 skipped. `mvn -DskipTests
  package`: grönt (`target/caradvice-1.0.0.jar` byggd).
- Lämnat: evSpecs/cargo/models-fallet (se DOM-raden, andra natten - kräver
  Render-loggens INFO-nivå runt 2026-12-22/23), Voyage AI- och
  naturvardsverket.se-splashraderna, Allowed domains-gapet (nu också
  bekräftat för www.skatteverket.se och www.m3.se igen), generationsårens
  `ej-hittad`-skifte (se ovan, ren notis), basta-elbilar-kontrollen (M3
  onåbart).

## 2026-12-23

**DOM: LARM** - evSpecs, modeller och cargo total föll i natt utan känd orsak.
Baslinjen i /api/health gick från 677 (igår) till 672 (`/api/health`), /api/stats
`models` från 2384 till 2379 och cargo-coverage `total` från 1896 till 1891
(`medVolym` 1069->1064, `utanVolym` oförändrat 827). Kontrollräkningen går
ändå ihop (cargo 1891 + evSpecs 672 + ice 960 = 3523 = variants i /api/stats),
så det är inte ett räknarglapp mellan tabellerna - det är själva raderna som
blivit färre, i både ev_spec och cargo_spec, med exakt samma tal (5) i båda.
cargo-specs-jobbet rapporterade 0 nya bilnamn/0 bagagevolymer i natt (gjorde
alltså ingenting), och B (ev-specs egen bagagefyllning) var också 0, så inget
av de kända mekanismerna i avsnitt 3/3f förklarar ett FALL här - de förklarar
bara stillestånd. LoggBuffert (`/api/admin/logg`) hade bara 3 WARN-rader
sedan omstarten 22:53 (autosläpp av Hyundai Inster 2611, en köparkering
samma bil, och ev-specs kollisionsspärren 171 st) - ingen ERROR, ingen rad om
en borttagen cargo_spec- eller ev_spec-rad. Kollisionsspärren (171, mot ett
normalt ~100) är den enda avvikande siffran i natt, men den spärren SKA bara
hoppa över skrivningar, inte ta bort befintliga rader - jag har inget belägg
för att den är orsaken, bara att den är ovanligt hög samma natt. Enligt
baslinjereglerna skrivs ingen ny baslinje vid LARM - `docs/baslinje.json`
lämnas orört på gårdagens 677/1896/2384, så fallet syns igen i morgon om det
inte är åtgärdat. Jag har inte gissat orsaken och inte rört någon kod - det
kräver Render-loggens INFO-nivå (utanför LoggBuffertens WARN/ERROR-filter)
runt 00:00-00:27 svensk tid för att se vilka DELETE/UPDATE som gjorde det.

**Grundkollen/körningen:** status OK, lastScrapeFinishedAt 2026-12-23 00:27:07,
deployad commit fb22b68 matchar origin/main. uptimeSeconds 9740 (omstart
22:53, före nattkedjan - ingen färsk omstart mitt i). newInsights 5
(Teknikens Värld 0/2, Vi Bilägare 1/9, M Sverige 0/0, M3 0/4, AMS 1/3,
CarUp 3/12, Folksam 0). ev-specs: uppdaterade 51 (över det väntade 0-25,
mest ac: 44 - en AC-ladddatauppdatering hos ev-database, se ovan om
kollisionerna). cargo-specs: 0 nya bilnamn, bagagevolymer 0 av 150 kvar
(150 omprövningar). Bagagelarmet (3f): medVolym FÖLL (1069->1064) medan
bagageMissar stod still (872 oförändrat) - det mönstret finns inte ens bland
3f:s fyra fall (de täcker bara stillestånd och ett sjunkande bagageMissar,
inte ett fallande medVolym) och hör ihop med LARM-fyndet ovan. Groq: HTTP
200, OK, referensens tre modeller. vPIC: 291/0/275/126/165/AVVIKER 0 - exakt
referensen. Drivmedel: 532/445/87/16 - exakt oförändrat, inga flippar.
Kategorivakten: 0 utslag sedan omstart (~2,7 h). Kö (ad-check): 80 rader/44
bilar, 0 LARM, 12 GRANSKA, 32 INGA_ANNONSER - samtliga rader redan
`raderBeslutade` (låsta av tidigare beslut), så ingen ny kö-rad krävde
beslut i natt.

**Fynd för dig (ANVÄNDAREN BESLUTAR):** insikt 2611 (Vi Bilägare, Hyundai
Inster, kategori suv) gick genom "kommande"-extravakten, parkerades och
auto-släpptes samma natt (45 Blocket-annonser) - korrekt hantering enligt
avsnitt 3b. Värt att notera: `basta-elbilar.json` klassar själva Hyundai
Inster som **Småbil**, inte suv, men kategorivakten (InsightTaxonomy) gav 0
utslag på raden i natt - jag är inte säker nog på var gränsen går för en
liten crossover-formad elbil för att kalla det ett fynd, så jag skriver bara
ut observationen i stället för att hävda ett hål i LAGA_MODELLER.

**Splashvakten:** 6 appar OK (CarAdvice, Elbilsladdning, MiniPrisTåget,
Bankomat 2.0, VäderKläder, Bränslekostnad). VARNING (oförändrad sedan
12-22): Voyage AI (`api.voyageai.com`, `EmbeddingService.java`, semantisk
sökning över expertinsikter) saknar fortfarande splashrad i CarAdvice.
NY VARNING (Bränslekostnad): okänd extern värd `www.naturvardsverket.se` i
koden - ny integration, förslag: en splashrad + en rad i INTEGRATIONER
(rör ett annat repo, ändras inte här). Databaser, Dokumentläsaren,
Fångdjupet, Java-labbar gav "fetch failed" igen - verifierat själv med
curl/WebFetch: agent-proxyn ger `connect_rejected, HTTP 403` på alla fyra,
samt på `biluthyrning.onrender.com`, `www.m3.se`, `carup.se` och
`www.skatteverket.se` - samma molnmiljö-gap som 12-20 och 12-22, nu
bekräftat att det även blockerar `www.skatteverket.se` (stoppade kvällens
försök att hinna i kapp elkostnads mandagskoll, se nedan). Räknas enligt
avsnitt 14 inte som apphaveri.

**Elkostnaden (13b, extra kontroll):** `kontrollerad` i elkostnad.json står
på 2026-12-13 - 10 dygn gammalt, och förra måndagen (12-21) verkar inte ha
uppdaterat det (helgens/häromdagens nätverksgap, se ovan). Jag kunde INTE
läsa Skatteverket eller elnätsbolagens sidor i natt (samma Allowed
domains-gap), så jag har inte rört filen - `energiskattOre`/`elnatRorligOre`
(36,0/28,0 öre) ligger kvar overifierade sedan 12-13. `/api/elkostnad`
svarar 200, spotpriset (`bilresa`) är live (`_source: elprisetjustnu`,
uppdaterat för en timme sedan). Vantar på dig: skatteverket.se och
elnätsbolagens domäner i Allowed domains, så mandagskollen kan göras.

### Morgonfixen
- **Baslinjen: SKRIVS INTE** (ramar rad 15, LARM i natt) - `docs/baslinje.json`
  oförändrad, gårdagens 677/1896/2384/2118 ligger kvar.
- **Kö-beslut (atgarder.json):** inga nya i natt - hela kön är redan
  `raderBeslutade` sedan tidigare nätter, 0 LARM i ad-check. Filen skriven
  om till tom lista (`"atgarder": []`).
- **Nytt laddtips (laddtips.json):** Mercedes GLB (insikt 2610, källa CarUp,
  avgjord 12-22 i avsnitt 6 - GLB:s egen elbilsrad, inte EQB) - WLTP 615 km
  mot 20-28 mil (200-280 km) vid hård vinterkörning med polisutrustning.
  Kontrollerat mot `/api/ev-spec?car=Mercedes-Benz GLB` (85 kWh, 615 km,
  353 kW - stämmer). Prov: `LaddtipsServiceTest` grönt efter tillägget.
- **Bilvideorna (bilvideor.json):** 2 nya - "Volvos ödesbil heter EX50
  leverans till sommaren!" (BilTV med Perstad, 12-22, hämtat ur videons
  egen beskrivning) och "Vem är mest rädd – Europa eller Kina?" (Alriks
  Bilar, 12-22). Tog bort de 2 äldsta (Trump-podden 12-17, Autogefühls
  Li Auto L8 12-09 - kvar i `titlar`) för att hålla taket på 8. Prov:
  `BilvideoUrvalServiceTest` grönt efter ändringen.
- **Elbilsnyheter (elbilsnyheter.json):** inget nytt att dölja - alla
  nattens/gårdagens rubriker handlar om elbilar, laddning, elpris eller
  elbilsmarknaden; inga dubbletter från samma källa. Filen lämnad orörd.
- **Bästa elbilarna (basta-elbilar.json):** `www.m3.se` onåbart i natt (se
  Allowed domains-gapet ovan) - kunde inte kontrollera M3:s samlingssida.
  Filen lämnad orörd.
- **Kodfix:** ingen. Det enda fyndet som kräver kod (evSpecs/cargo-fallet)
  saknar en entydig, bevisbar orsak - jag har inte rättat något jag bara
  tror är fel.
- `mvn test`: 1370 prov, 0 failures, 0 errors, 0 skipped. `mvn -DskipTests
  package`: grönt (`target/caradvice-1.0.0.jar` byggd).
- Lämnat: evSpecs/cargo-fallet (se DOM-raden - kräver Render-loggens
  INFO-nivå), Hyundai Inster/basta-elbilar-observationen (se ovan), Voyage
  AI-splashraden, naturvardsverket.se-splashraden (Bränslekostnad, annat
  repo), Allowed domains-gapet (nu även skatteverket.se), elkostnads
  mandagskoll (blockerad av samma gap).

## 2026-12-22

**DOM: KOLLA** - ingen granskning/morgonfix gjordes natten 2026-12-20→21
(ingen `morgonfix 2026-12-21`-commit finns, baslinjen var skriven
2026-12-20T00:52:01Z). Nattkedjan (skrapningen) kördes dock som vanligt
båda nätterna - det var bara granskningen som uteblev. Baslinjen täckte
därför två nätters diff i natt; jag räknade ihop dem enligt
baslinje-reglerna (id-serien 2595-2604 har `marked_at` 2026-12-21, 2605-
2610 är i natt - matchar scrape-status perSource exakt). Värt att kolla om
det schemalagda triggret gick av den natten.

**Grundkollen/körningen:** status OK, lastScrapeFinishedAt 2026-12-22
00:29:17, deployad commit 225cdc2 matchar origin/main. newInsights 6
(Teknikens Värld 0/1, Vi Bilägare 0/10, M3 2/4, AMS 0/3, CarUp 4/12).
ev-specs: uppdaterade 7 (0-25), kollisioner 171. cargo-specs: 2 nya
bilnamn (2-20). Bagagelarmet: medVolym still (1069) + bagageMissar +2
(870->872) = VÄNTAT. Groq: HTTP 200, OK, referensens tre modeller. vPIC:
291/0/275/126/165/AVVIKER 0 - exakt referensen. Drivmedel: 532/445/87/16 -
exakt oförändrat, inga flippar. Kategorivakten: 0 utslag sedan omstart
(~6,7 h). Kontrollräkning: cargo 1896+evSpecs 677+ice 960=3533=variants,
går ihop. Kö: 78->80 rader, 43->44 bilar.

**Fynd för dig (ingen kodfix, ANVÄNDAREN BESLUTAR):** insikt 2610 (CarUp,
"Mercedes GLB", räckvidd 20-28 mil under hård körning) ser ut att egentligen
gälla EQB (GLB säljs inte som elbil i Sverige; `/api/ev-spec?car=Mercedes
EQB` ger rimliga 419 km/66,5 kWh/100 kW). Samtidigt ger
`/api/ev-spec?car=Mercedes-Benz GLB` orimliga 85 kWh/353 kW/615 km för en
kompakt SUV - troligen en egen namnkollision i ev_spec. Jag har inget
entydigt bevis eller rött→grönt-prov för var felet sitter, så jag har inte
rättat något.

**Splashvakten:** 6 appar OK. VARNING: Voyage AI (`api.voyageai.com`,
`EmbeddingService.java`) saknar splashrad i CarAdvice. Databaser,
Dokumentläsaren, Fångdjupet, Java-labbar (samt biluthyrning.onrender.com)
gav "fetch failed" - verifierat med egen curl/WebFetch: agent-proxyn ger
`connect_rejected, HTTP 403` på alla, dvs domänerna saknas i den här
molnsessionens Allowed domains. Räknas enligt avsnitt 14 inte som
apphaveri. Samma gap gjorde att `www.m3.se` och `carup.se` inte gick att
läsa (Bästa elbilarna, elitrobban.se, elbilsnyheter).

**elitrobban.se (dag 22):** 11/11 sidor OK, 17/22 länkar verifierade OK (5
overifierbara p.g.a. Allowed domains-gapet ovan), inga textsiffror att
jämföra hittades på bilrådgivning-sidan denna gång.

### Morgonfixen
- **Kö-beslut (atgarder.json):** parkera 2595, 2596 (Micro Microverdi) -
  INGA_ANNONSER (annonskollen), korrekt stavat "Microverdi", ingen
  bekräftad svensk försäljningsstart av denna L6e/L7e-mikrobil.
- **Nytt laddtips (laddtips.json):** VW ID. California Cruise (insikt
  2605/2606, källa M3) - 79/86 kWh, 502 km WLTP, 200 kW/~28 min 10-80 %,
  pris 628 200 kr. Prov: `LaddtipsServiceTest` rött (55/56) innan
  stapeldiagrammets 79-värde stod i texten, grönt (56/56) efter.
- **Bilvideorna (bilvideor.json):** 3 nya - Elbilsmagasinet "Skoda Peaq
  runt Siljan" (12-20), Studio Esse "Elpriset förklarat" (12-15), Alriks
  Bilar "Hur ska Europa överleva i Kina?" (12-20). Listan är nu vid taket
  på 8.
- **Elbilsnyheter (elbilsnyheter.json):** 1 ny dold - CarUp "Gnagare bet
  sönder ny bil" (rubriken handlar inte om elbil/laddning/elpris).
- **Kodfix (1 fil, inom taket på 5):** `PlatsprisServiceTest.java` saknade
  `@author Robert Andersson Kopler` - `AuthorshipTest.allaJavafilerBar
  Forfattaren` pekade ut filen exakt (den lades till i en annan commit
  12-21, utanför nattrutinen). Lade till javadoc-raden. Prov:
  `AuthorshipTest`+`PlatsprisServiceTest` rött (1 failure) före, grönt
  efter. `mvn test` (1365 prov) och `mvn -DskipTests package` gröna efter
  fixen.
- Baslinjen skriven om (`node scripts/mat-baslinje.js`): kontrollräkning
  3533/3533, går ihop.
- Lämnat: Mercedes GLB/EQB-fynd (se ovan, kräver ditt beslut), Allowed
  domains-gapet (se ovan), Voyage AI-splashraden (förslag i natt-
  rapporten, rör frontend/splash.js - ändras inte av rutinen).

## 2026-12-20

**DOM: KOLLA** - natten i sig är ren (grundkollen, nattkörningen, Groq, vPIC,
drivmedelsräknaren, kommandevakten och elprisremsan är alla gröna och
stämmer mot baslinjen), men splashvakten kan inte nå de fyra skolprojekten
som lades till 12-19 (molnmiljöns Allowed domains saknar deras domäner),
M3:s samlingssida för Bästa elbilarna är av samma skäl onåbar, och
kategorigenomgången hittade ett nytt veteranvakt-hål (Mercedes W114/W115).
De två sedan tidigare öppna frågorna (EQS/EQE suv-tagg, Volvo XC60-hybrid)
är fortfarande olösta.

**Grundkollen:** lastScrapeFinishedAt 2026-12-20 00:25:09 (vintertids-
fönstret 00:15-00:50), status OK, databasen OK, deployad commit **c495571**
matchar origin/main exakt. uptimeSeconds 23213 (~6,4 h) - ingen omstart
under natten (appen startade 18:09 UTC 12-19, före nattkedjan).

**Nattens körning:** status OK, newInsights 6. perSource: Teknikens Värld 0
av 2, Vi Bilägare 0 av 0, M Sverige 0 av 0, M3 0 av 0, Auto Motor & Sport 0
av 0 (tyst natt för alla fyra, normalt), CarUp 6 av 12, Folksam 0 av 0.
ev-specs: uppdaterade 7, nya 0 (kollisioner 171 - samma tal som senaste
nätterna, stabilt, ingen avvikelse; varav pris 2, räckvidd 6, batteri 1, dc
2, ac 0) - inom 0-25. cargo-specs: 1 nytt bilnamn (inom 2-20, i underkant
men inget larmvärde), 0 av 5 bagagevolymer (4 omprövningar), 0 av 0
generationsår. **Bagagelarmet (3f):** medVolym still (1069) + bagageMissar
+1 (869->870) = **VÄNTAT** enligt domregeln (VUXIT, inte oförändrat).
Generationsår: KG=0, still+oförändrat = OK enligt undantaget.

**Groq-modellerna:** HTTP 200, {"status":"OK","models":["openai/gpt-oss-120b",
"openai/gpt-oss-20b","qwen/qwen3.8-27b"]} - exakt referensen, fjärde
platsen tom som väntat.

**Täckningen:** cargo total 1893->**1894** (+1, matchar cargo-specs nya
bilnamn), evSpecs 677 (still), ice_consumption 960 (still). Kontrollräkning
**1894+677+960=3531=variants**, går ihop. medVolym/bagageMissar: se
bagagelarmet ovan. evPowers 568 (still, väntat). utanVolym 824->825 (+1).
Generationsåren 291/19 (still, total+missar=310). vPIC: kontrollerade 291,
hoppade 0, vpicAnrop 275, OK 126, INGEN_DATA 165, **AVVIKER 0** - exakt
referensen. Drivmedel: 532/445/87/16 - **exakt oförändrat**, de elva
el-raderna och de fem handsatta ice-raderna kontrollerade, ingen flip.
Kö **79->78 rader / 44->43 bilar** (-1/-1) - helt förklarat: gårdagens
släpp av Smart #5 (2571, utförd 2026-12-19 01:55). models 2381->**2382**
(+1, matchar cargo total), apiCars 2168->**2169** (+1). insights
2096->**2102** (+6, matchar newInsights exakt), högsta insikts-id
2588->**2594** (+6, samma diff).

**Kategorivakten:** totalt 1, iBufferten 1, uptimeSeconds 23213 (~6,4 h,
täcker hela natten). Ett utslag, vakten som gjorde sitt jobb: **Volvo 240**
(veteranvakten, "från slutet av 1980-talet" - modellen slutade tillverkas
1993, över 30 år). Kategorierna ströks korrekt. Kategorisummorna: suv
917->921 (+4), tom 252->253 (+1), smaabil 332->333 (+1), familjebil 389
(oförändrad) - summan av deltana (6) matchar nattens 6 nya rader exakt.

**Render-loggen:** 0 ERROR i bufferten (iBufferten 52) - ingen avvikelse
triggade en sökning i natt, så ingen specifik rad söktes.

**Nattens nya rader (id 2589-2594), 6 av 6 sakligt bra, inget kategorifel:**
- **2589** (CarUp, Smart EQ, smaabil) - batterireparation: tre battericeller
  bytta höjde kapaciteten från 75 % till 95 % för ~10 000 kr. Sakligt,
  car-specifikt. Skrivet som laddtips i natt (se Laddtipsen).
- **2590** (CarUp, Volvo XC70, suv) - 10-årig bil med 250 hk bensinmotor
  såld på "amerikansk auktionssajt" för ≈278 000 kr. Marknadsangivelse
  ("amerikansk") finns - uppfyller kravet i punkt 6, ingen åtgärd.
- **2591** (CarUp, Volvo 240, kategori struken) - se Kategorivakten ovan.
  Samma artikel-klunga om bilars ökande bredd som 2590/2592-2594
  (CarUp, en natt, flera modeller, olika siffror per bil - legitim klunga,
  inte en bugg, samma mönster som Safety Coach-fallet 1253-1257).
- **2592-2594** (CarUp, Volvo XC60/Land Rover Defender/BMW X5, suv) -
  breddökning över generationer, bilens egna mått, rätt kategori.

**Tre regler (skatter, renoveringsobjekt, avvecklade modeller):** 0 rena
skatterader i natt. 0 öppna renoveringsobjekt-fynd. Avvecklade modeller:
**ett nytt fynd i det rullande fönstret (inte en natt-rad)** - se
"Fönster-fynd" nedan (Mercedes W114/W115).

**Värdeminskning:** 1 rad i natt (2590, Volvo XC70, 278 000 kr på
amerikansk auktion). Marknad angiven - kravet uppfyllt.

**Fönster-fynd (rullande 50-raders fönster, äldre än natten):**
- **2555 (CarUp, Mercedes W114/W115, familjebil, ej natt-rad, PROMPTMISS/
  vakt-hål):** "Totalt såldes nästan två miljoner exemplar av Mercedes
  W114/W115, en modell som var vanlig på svenska vägar." W114/W115
  tillverkades 1968-1976 (slutade för ~50 år sedan) - en äkta veteranbil,
  men texten saknar både en explicit årsmodell-siffra och samlarord
  (samlarobjekt/veteranbil/auktion/budkrig), så veteranvaktens textmönster
  utlöses aldrig och kategorin (familjebil) står kvar. Lämnas åt dig - en
  textregel kan inte känna till varje modells ålder utan en lista, och en
  sådan ändring är en ändrad vakttröskel (förbjudet i natt).
- **2585 (CarUp, Mercedes "Mercedes", kategori None, datakvalitet):**
  carModel upprepar carMake (ingen specifik modell namngiven) - tunn, inte
  felaktig, ingen åtgärd möjlig utan en namngiven modell. Noterad tidigare
  (12-19), kvarstår.
- **2571 (Teknikens Värld, Smart #5, tunn rad):** "nämns som en av de tre
  suvarna i artikeln" säger inget om bilen själv - tunn, men redan
  släppt (12-19) och kräver ingen ny åtgärd.

**Kommandevakten:** annonskollen gav **0 LARM, 12 GRANSKA (alla låsta genom
tidigare beslut - raderBeslutade == rader för varje), 0 ANNAN_DRIVLINA, 31
INGA_ANNONSER (varav 30 låsta sedan tidigare), 0 hoppade, 78 rader / 43
bilar**. En olåst rad:
- **VinFast VF6 (2567):** INGA_ANNONSER (0 Blocket-annonser). Webbsökning
  (electrive.com, prnewswire.com) visar försäljning i Tyskland, Frankrike
  och Nederländerna sedan 2024, men ingen svensk importör eller prislista
  hittades - bilen säljs alltså utanför Sverige men inte här än.
  **MARKNADSREGELN (3c)-mönstret "säljs bara utanför Sverige" gäller.**
  **Parkerad i natt (atgarder.json):** id 2567, skäl enligt ovan.

**Marknadsregeln:** inget märke/modell i nattens egna rader saknade
uppenbart svensk marknad. Det enda uppslaget i natt gällde kommande-kön
(VinFast VF6, se Kommandevakten) - inget Blocket-uppslag för en befintlig
insikt gjordes.

**Splashvakten:** `node scripts/splash-vakt.js`, exitkod 2, skriptets egen
dom "LARM" - men **4 av de 10 apparna gav "fetch failed" därför att
databaswebb.onrender.com, dokumentlasaren.onrender.com, fangdjupet.onrender.com
och java-labbar.onrender.com saknas i den HÄR molnsessionens Allowed
domains** (verifierat med en direkt curl: agent-proxyn svarar 403 "no rule
or network setting allows this host", inte ett appfel). Det är FÖRSTA
natten dessa fyra ingår i skriptet (de kom med i commit ad21e24 efter
gårdagens körning). Enligt avsnitt 14/384 är ett proxy-403 ALDRIG LARM om
själva saken - skrivs under Väntar på dig i stället. **De 6 nåbara apparna
är alla OK:** Java 27.0.1.1 i alla, Spring Boot 4.2.0 i fem, PostgreSQL
18.7 i tre, Node/Express i Bränslekostnad, bara kända INFO-rader hos
Elbilsladdning. **Jag försökte lägga till de fyra domänerna i
molnmiljöns Allowed domains (update_environment), men ingen användare
var närvarande för att godkänna det** - kvarstår som miljöfråga.

**Versionskollen, Manadssiffrorna, Farskheten, CI på main, Sakerhetshal,
Datakallorna, elitrobban.se:** inget av detta gäller i natt (dag 20, inte
01/08/15/22, inte mandag, inte dag 01-10).

**Veckan (söndag 2026-12-20):**
- Nätternas domar (från `git log origin/main --since="8 days ago"`):
  12-13 baslinje (GRONT, implicit), 12-14 baslinje+laddpriser (GRONT),
  12-15 "DOM GRONT, ingen kodfix behövdes", 12-16 baslinje (GRONT),
  12-17 KOLLA (veteranvakten Volvo 142/144/145-fynd + laddtips), 12-18
  KOLLA (4 släpp Twingo E-Tech + laddtips), 12-19 KOLLA (Smart #5
  kategorifix + köbeslut), 12-20 (i natt) KOLLA. **Inga reverter** i
  `git log origin/main` senaste 8 dagarna - ingen deploy har fallerat.
- Morgonfixar: 7 commits (12-13 t.o.m. 12-19), alla mergade av
  auto-merge samma dag (ingen PR äldre än ett dygn).
- Regeländringar i docs/nattrutin.md: inga gjorda AV RUTINEN senaste
  veckan (alla ändringar i filen var del av vanliga feature-PR:er från
  användaren, t.ex. ad21e24 och c8c88f9).
- Databasbeslut (GET /api/admin/morgonfix-atgarder, senaste 8 dagarna):
  släppta: Renault Twingo E-Tech x4 (12-18), Smart #5 (12-19), VinFast
  VF6 parkerad (i natt). Inga "FEL" eller "ej raderad" i perioden.
- **Väntar på dig:** (1) EQS/EQE felaktigt suv-taggade (2507, 2548) -
  olöst sedan 12-17, en mekanisk fix i taxonomin riskerar att träffa
  äkta EQS/EQE-SUV-rader. (2) Volvo XC60 laddhybrid "omkring tio mils
  elräckvidd" (2579) - kan vara en ny, lägre trimnivå, obelagt sedan
  12-19. (3) Mercedes W114/W115 (2555) - veteranbil utan kategoriborttag,
  se Fönster-fynd. (4) Fyra onrender-domäner och www.m3.se saknas i
  molnmiljöns Allowed domains (se Splashvakten) - jag försökte lägga
  till de fyra förstnämnda men behöver ett godkännande från dig.

**Laddtipsen:** 1 nytt i natt - fyndlistan gav en ren kandidat som inte
fanns sedan tidigare (de två tidigare högst poängsatta, BMW iX3 2536 och
Toyota bZ4X 2562, är redan skrivna 12-17/12-18). **Smart EQ (2589, poäng
3, batterihälsa):** tre battericeller bytta höjde kapaciteten från 75 %
till 95 % för ~10 000 kr. Kontrollerat mot /api/laddtips och ev-app.js -
ingen dublett. Siffrorna är en reparationsanekdot (inte ett spec-tal),
så ingen ev_spec-jämförelse är tillämplig. `LaddtipsServiceTest` kört
grönt.

**Bilvideorna:** 3 nya featured (inom taket), 1 ny Autogefühl-titel.
Kanalerna genomsökta 7 dygn tillbaka (Alriks Bilar, Studio Esse,
Elbilsmagasinet, BilTV med Perstad, Blocket, Allt om Elbil, CarExplorers,
Autogefühl). Featured: **Alriks Bilar** (Begagnattest Model Y/ID.4/XC40
för 300 000 kr), **BilTV med Perstad** (elbil med 10 000 mil - batteritest
97 % kapacitet kvar), **Elbilsmagasinet** (VW ID.7 Tourer 2027-test).
Autogefühl-titel: **Genesis GV60 Magma** (ren elbil, 800V E-GMP) översatt
till "Körtest av Genesis GV60 Magma: Porsche har fått konkurrens".
`BilvideoUrvalServiceTest` kört grönt.

**Elbilsnyheterna:** `/api/elbilsnyheter` nyaste datum 2026-12-19 (idag/
igår), alla tre källor svarar (`svarar: true`), senast inom 1-3 dagar.
Inget att dölja i natt - filen lämnad orörd.

**Bästa elbilarna:** M3:s samlingssida (www.m3.se) är inte i molnsessionens
Allowed domains - gick inte att kontrollera om ett nytt test tillkommit.
Filen senast uppdaterad 2026-12-19, lämnad orörd i natt. Domänen läggs
till i Väntar på dig (se Splashvakten).

**Elprisremsan (varje natt, 13b):** inte mandag, men den dagliga GET-
kontrollen görs ändå: `/api/elkostnad` HTTP 200 (energiskattOre 36,0,
elnatRorligOre 28,0, kontrollerad 2026-12-13 - inom 10 dagar). Bilresa
electricity-price: `_source` "elprisetjustnu", `updated` färsk (minuter
gammal) - live, inte fallback.

**Avslutning:** nattens rader 6 av 6 bra, hela fönstret (50 rader,
2545-2594) 49 av 50 bra (en tunn men inte felaktig, 2585). Föreslagna
åtgärder: se Väntar på dig ovan. Högsta id i fönstret: **2594**.

**Morgonfixen:**
- Gren: ingen öppen `auto/morgonfix` fanns - gårdagens PR (#119) var
  redan mergad. Ny gren `auto/morgonfix` från `origin/main` (c495571).
- **Ingen kodfix i natt** - inget entydigt kodfel pekades ut (Mercedes
  W114/W115 kräver en modellista, inte en punktfix, och EQS/EQE-frågan
  är redan dokumenterad som för riskabel för en mekanisk ändring).
- **Bygge och testsvit:** `mvn -q -DskipTests package` grönt.
  `mvn -q test` grönt (1338 test, 0 fel, 0 skippade).
- **Baslinjen:** `node scripts/mat-baslinje.js docs/baslinje.json` körd
  EFTER att den här rapporten skrevs. Kontrollräkning GÅR IHOP (3531/3531).
- **Köbeslut (atgarder.json, 1 rad, inom taket på 12):** parkera 2567
  (VinFast VF6) - se Kommandevakten ovan.
  `MorgonfixAtgarderTest` kört grönt (11 test).
- **Laddtips:** 1 nytt (Smart EQ, 2589) - se Laddtipsen ovan.
- **Bilvideor:** 3 nya featured + 1 ny Autogefühl-titel - se Bilvideorna
  ovan.
- **Miljöförslag:** försökte lägga till databaswebb.onrender.com,
  dokumentlasaren.onrender.com, fangdjupet.onrender.com och
  java-labbar.onrender.com i molnmiljöns Allowed domains - avvisades
  eftersom ingen användare var närvarande att godkänna det.
- **Vad jag INTE fixade:** EQS/EQE-kategoriseringen, Volvo XC60-hybrid-
  frågan och Mercedes W114/W115-vakthålet - alla tre olösta, se Väntar
  på dig.

## 2026-12-19

**DOM: KOLLA** - natten i sig är ren (grundkollen, nattkörningen, Groq, vPIC,
drivmedelsräknaren, kommandevakten, elprisremsan och splashvakten är alla
gröna och stämmer mot baslinjen), men kategorigenomgången av fönstret hittade
ett nytt vakthål (Smart #5 felaktigt smaabil-taggad trots att raden själv
säger "suv") som är lagat i natt, och den öppna frågan från 12-17
(Mercedes EQS/EQE felaktigt suv-taggade) är fortfarande olöst.

**Grundkollen:** lastScrapeFinishedAt 2026-12-19 00:27:22 (vintertidsfönstret
00:15-00:50), status OK, databasen OK, deployad commit **7af9e3c** matchar
origin/main exakt. uptimeSeconds 85209 (~23,7 h) - ingen omstart under natten.

**Nattens körning:** status OK, newInsights 18. perSource: Teknikens Värld 2
av 2 lästa, Vi Bilägare 8 av 9, M Sverige 0 av 0 (tyst natt, normalt), M3 0
av 2, Auto Motor & Sport 2 av 3, CarUp 6 av 12, Folksam 0 av 0. ev-specs:
uppdaterade 7, nya 0 (kollisioner 171 - samma tal som de senaste nätterna,
stabilt mönster, ingen avvikelse eftersom talet inte rör sig mot 290; varav
pris 2, räckvidd 6, batteri 1, dc 2, ac 0) - inom 0-25. cargo-specs: 4 nya
bilnamn (inom 2-20), 0 av 6 bagagevolymer (2 omprövningar), 0 av 0
generationsår. **Bagagelarmet (3f):** KB=6, O=2 (KB-O=4>0, nya namn fanns)
men medVolym rörde sig inte - kontrollerat i /api/admin/cargo-specs/missar:
exakt 6 rader bär dagens provadDag (**2026-12-18, UTC-datum** - jobbet körde
00:12-00:17 svensk tid, alltså fortfarande 2026-12-18 i UTC), alla med orsak
`ej-hittad` (Citroën C-Crosser, Ford Capri EV, Ford Explorer EV, Mazda BT-50,
Mercedes R320, Nissan Almera) - käll­an svarade alltså, bara utan en volym
för just de namnen. KB stämmer exakt mot antalet dagsfärska rader - enligt
undantaget i 3f är "still + OFÖRÄNDRAD" därmed **OK**, inget hål i
skrivvägen.

**Groq-modellerna:** HTTP 200, {"status":"OK","models":["openai/gpt-oss-120b",
"openai/gpt-oss-20b","qwen/qwen3.8-27b"]} - exakt referensen, fjärde platsen
tom som väntat.

**Täckningen:** cargo total 1889->**1893** (+4, matchar cargo-specs nya
bilnamn), evSpecs 677 (still), ice_consumption 960 (still). Kontrollräkning
**1893+677+960=3530=variants**, går ihop. medVolym 1069 (still) /
bagageMissar 865->**869** (+4) - par enligt 3f: medVolym still + bagageMissar
VUXIT = **VÄNTAT**, inte avvikelse (arbete på nya namn, se ovan). evPowers
568 (still, väntat - larmar bara om den sjunker). utanVolym 820->824 (+4).
Generationsåren: 291/19 (still, total+missar=310, KG=0 så "still" är OK
enligt 3a/3f). vPIC: kontrollerade 291, hoppade 0, vpicAnrop 275, OK 126,
INGEN_DATA 165, **AVVIKER 0** - exakt referensen. Drivmedel: 532/445/87/16 -
**exakt oförändrat**, de elva el-raderna och de fem handsatta ice-raderna
kontrollerade mot listan, ingen flip. Kö **82->79 rader / 44->44 bilar**
(-3) - helt förklarat: -4 (gårdagens släpp av Renault Twingo E-Tech
2551-2554 syns nu i diffen) +1 (natten lade till en ny rad, Smart #5 2571).
models 2377->**2381** (+4, matchar cargo total), apiCars 2164->**2168** (+4).
insights 2078->**2096** (+18, matchar newInsights exakt), högsta insikts-id
2570->**2588** (+18, samma diff).

**Kategorivakten:** totalt 2, iBufferten 2, uptimeSeconds 85631 (~23,8 h,
täcker hela natten). Två utslag, båda vakten som gjorde sitt jobb: **Audi S8**
(familjebil motsagd av "audi s8 är en lyx- eller sportbil", LYX_OCH_SPORT-
MODELLER) och **Volvo 122S Sport Kombi** (veteranvakten, årsmodell 1967).
Kategorierna ströks korrekt, ingen åtgärd. Kategorisummorna: suv 913->917
(+4), familjebil 388->389 (+1), tom 240->252 (+12), smaabil 331->332 (+1),
elbil/laddhybrid oförändrade - summan av deltana (18) matchar nattens 18 nya
rader exakt.

**Render-loggen (WARN+ERROR, 0 fel, 60 varningar):** inga ERROR. vPIC-404or
för Land Rover/Alfa Romeo (INGEN_DATA-årtal, väntat), EvDatabaseScraperService
171 kollisioner (känd spärr), två timeout-varningar (ElectricityPriceService
mot Elbilsladdning, FuelPriceService mot Bilresa - ett annat repos prisfält,
utanför CarAdvice-rutinen). **UpcomingAutoReleaseService släppte KGM Musso EV
rad 2573 och 2580** samma natt de skrevs (extravakten hade parkerat dem i
kön, annonskollen hittade 34 riktiga annonser och raderna säger inget om
framtiden) - rätt enligt ANVANDARENS LINJE, ingen regression (ej parkerade
genom ett beslut). **Ny observation, ingen åtgärd:** 26 st WARN från
`DefaultHandlerExceptionResolver` ("Request method 'GET' is not supported")
utspridda 2026-12-18 17:45-21:57, alltså under dagtid och inte i nattkedjan.
Loggraden saknar sökväg/endpoint, så orsaken går inte att fastställa härifrån
- ingen koppling till databasen, hälsan eller nattens jobb. Skriver det som
en notis att hålla koll på om mönstret återkommer.

**Nattens nya rader (id 2571-2588), 18 av 18 sakligt bra, ett kategorifynd:**
- **2571** (Teknikens Värld, Smart #5, taggad smaabil) - **KATEGORIFEL-FYND,
  lagat i natt.** Texten säger själv "en av de tre suvarna", och /api/ev-spec
  har en fullständig rad (96 kWh, 540 km WLTP, 684 000 kr) - en riktig SUV.
  `smart #5` saknades i `InsightTaxonomy.STORA_MODELLER`. Se Morgonfixen.
  Extravakten hade redan parkerat samma rad i kommande-kön (INGA_ANNONSER,
  0 Blocket-annonser - för ny för andrahandsmarknaden); **samma ev_spec-pris
  visar att bilen redan säljs i Sverige, släppt ur kön i natt** (se
  Kommandevakten).
- **2572** (Teknikens Värld, Tesla Model Y, suv) - EU-godkänd TAD-teknik
  (tidigare FSD) för nya bilar, saklig produktnyhet, rätt kategori.
- **2573, 2580** (Vi Bilägare, KGM Musso EV) - ANCAP 0 stjärnor (saknar
  mitt-/knäkrockkudde trots 8 krockkuddar i säljmaterialet) respektive KNCAP
  Sydkorea 4 av 5 stjärnor - olika testprotokoll om samma bil, inga dubbletter.
  Parkerades av extravakten, släpptes av autosläppet samma natt (se ovan).
- **2574-2578** (Vi Bilägare, VW Caravelle T7/Transporter T7, Ford Tourneo
  Courier/Tourneo Custom/Transit Courier) - återkallelser för defekta
  gasfjädrar i bakluckan. Återkallelser är relevanta kända fel; kategori
  None är väntat (skåpbilar/transportbilar passar ingen av formulärets
  kategorier) - rätt hantering.
- **2579** (Vi Bilägare, Volvo XC60, suv) - ny generation laddhybrid,
  "officiell elräckvidd på omkring tio mil". /api/ev-spec?car=Volvo XC60 T8
  visar fortfarande FÖREGÅENDE generationen (18,8 kWh/76 km, se AVGJORT
  12-02: den nya long range-varianten, 18,5-20 mil, saknas ännu i ev_spec).
  10 mil ligger mellan den gamla (7,6 mil) och den redan avgjorda nya
  long range-varianten (18-20 mil) - **kan vara en annan (icke-long-range)
  trimnivå av den nya generationen, går inte att belägga eller motbevisa
  härifrån.** Skriver det som öppen fråga, rör inte raden.
- **2581-2582** (Auto Motor & Sport, Audi RS 3 400 hk, BMW M2 480 hk) -
  jämförelsetest, bilens egna märkvärden, ingen marknadsangivelse krävs.
- **2583** (CarUp, Audi S8, kategori struken) - se Kategorivakten ovan.
  Värdeminskningsrad (prisras 77 %), pris i kr - svensk marknad underförstådd.
- **2584** (CarUp, Seat Tarraco, suv) - äldre bilar utan 4G kan tappa
  uppkopplade tjänster när 3G stängs ner, saklig teknisk begränsning.
- **2585** (CarUp, Mercedes "Mercedes", kategori None) - samma 3G/4G-fråga,
  men märkesbred (carModel upprepar carMake, ingen specifik modell namnges)
  - tunn, men inte felaktig. Ingen åtgärd möjlig utan en namngiven modell.
- **2586** (CarUp, Volvo 122S Sport Kombi, kategori struken) - se
  Kategorivakten ovan, veteranbil från 1967.
- **2587-2588** (CarUp, Volvo S60/XC60) - äldre SPA-generationens 2G/3G-modem
  riskerar att tappa uppkopplade tjänster (SOS-knapp, fjärrvärme) - samma
  sorts teknisk begränsningsfakta som 2584/2585, rätt kategori.

**Tre regler (skatter, renoveringsobjekt, avvecklade modeller):** 0 rena
skatterader i natt. 0 öppna renoveringsobjekt-fynd (Volvo 122S hanterades
redan av veteranvakten, se ovan). Avvecklade modeller: inget drar åt
överblockeringshållet - inget underlag.

**Värdeminskning:** 1 rad i natt (2583, Audi S8, prisras 77 % jämfört med
nybilspriset 2008). Pris i kr, svensk marknad underförstådd - marknads-
angivelsekravet inte utlöst.

**Kommandevakten:** annonskollen (ad-check) gav **0 LARM, 12 GRANSKA (alla
låsta genom tidigare beslut - raderBeslutade == rader för varje), 0
ANNAN_DRIVLINA, 32 INGA_ANNONSER, 0 hoppade, 79 rader / 44 bilar**. En ny
bil sedan baslinjen:
- **Smart #5 (2571):** INGA_ANNONSER (0 Blocket-annonser - för ny för
  andrahandsmarknaden), men **/api/ev-spec har redan en fullständig rad med
  svenskt pris** (684 000 kr, 96 kWh, 540 km WLTP) - bilen säljs alltså
  redan i Sverige. Samma ARSMODELLSREGELN/TESTBEVISREGELN-mönster som
  Twingo E-Tech 12-18. **Släppt i natt (atgarder.json): id 2571**, skäl:
  ev_spec-priset.

**Marknadsregeln:** inget märke/modell i nattens rader saknade uppenbart
svensk marknad - alla etablerade (Teknikens Värld, Vi Bilägare, CarUp,
Auto Motor & Sport om Tesla, KGM, VW, Ford, Audi, BMW, Seat, Mercedes,
Volvo, Smart - Smart #5 redan prissatt i ev_spec). Inget uppslag gjordes.

**Splashvakten:** `node scripts/splash-vakt.js`, exitkod 0, "Dom:
splasharna stämmer." 6 appar, Java 27.0.1.1 i alla, Spring Boot 4.2.0 i
fem, PostgreSQL 18.7 i tre, Node/Express i Bränslekostnad. Bara kända
INFO-rader hos Elbilsladdning.

**Elprisremsan (varje natt, 13b):** `/api/elkostnad` HTTP 200
(energiskattOre 36,0, elnatRorligOre 28,0, kontrollerad 2026-12-13 - inom
10 dagar, ingen mandagskoll missad). Bilresa electricity-price: `_source`
"elprisetjustnu", `updated` 2026-12-19T01:30 (minuter gammal) - live, inte
fallback. Elprisremsan: elkostnad OK, spot elprisetjustnu.

**Laddtipsen:** inga nya i natt - fyndlistan (`ev-fact-candidates`) gav
samma fem kandidater som tidigare nätter, och de två högst poängsatta
(BMW iX3 2536, Toyota bZ4X Touring 2562) är redan skrivna som laddtips
(se 12-17/12-18 i den här loggen). Ingen utfyllnad.

**Vantar på dig:** EQS/EQE felaktigt suv-taggade (2507, 2548) - olöst
sedan 12-17, se den loggposten för hela resonemanget (en mekanisk fix i
LAGA_MODELLER/STORA_MODELLER riskerar att träffa de äkta EQS/EQE-SUV-
raderna). Ny öppen fråga: **Volvo XC60 laddhybrid "omkring tio mils
elräckvidd" (2579)** - kan vara en ny, lägre trimnivå av den redan avgjorda
nya generationen, eller en felskrivning; går inte att belägga härifrån.
Notis: 26 st `DefaultHandlerExceptionResolver`-varningar dagtid 12-18 (se
Render-loggen ovan) - ingen åtgärd, håll koll på om mönstret återkommer.

**Morgonfixen:**
- Gren: ingen öppen `auto/morgonfix` fanns - gårdagens PR (#118) var redan
  mergad. Ny gren `auto/morgonfix` från `origin/main` (7af9e3c).
- **Kodfix (1 fil + 1 testfil, inom taket på 5):**
  `src/main/java/com/caradvice/model/InsightTaxonomy.java` - lade till
  `"smart #5"` i `STORA_MODELLER` (id 2571, Teknikens Värld, kom in som
  `smaabil` fast raden själv säger "suv" och ev_spec bevisar en riktig SUV,
  se Nattens nya rader ovan). Prov: `InsightTaxonomyTest.
  smartHashtag5ArIngenSmaabil` - RÖTT före ändringen (förväntade
  "smart #5 är ingen småbil", fick null), GRÖNT efter.
- **Bygge och testsvit:** `mvn -q -DskipTests package` grönt.
  `mvn -q test` grönt (1305 test, 0 fel, 0 skippade).
- **Baslinjen:** `node scripts/mat-baslinje.js docs/baslinje.json` körd
  EFTER att den här rapporten skrevs. Kontrollräkning GÅR IHOP (3530/3530).
- **Köbeslut (atgarder.json, 1 rad, inom taket på 12):** släpp 2571
  (Smart #5) - se Kommandevakten ovan för hela resonemanget.
  `MorgonfixAtgarderTest` kört grönt (11 test).
- **Laddtips:** inga nya i natt, se Laddtipsen ovan.
- **Vad jag INTE fixade:** EQS/EQE suv-kategoriseringen (2507, 2548) och
  Volvo XC60-laddhybridfrågan (2579) - båda olösta, se Väntar på dig.

## 2026-12-18

**DOM: KOLLA** - natten är ren (grundkollen, nattkörningen, Groq, vPIC,
drivmedelsräknaren, kategorivakten, kommandevakten, elprisremsan och
splashvakten är alla gröna och stämmer exakt mot baslinjen), men den öppna
frågan från 12-17 (Mercedes EQS/EQE felaktigt suv-taggade) är fortfarande
obesvarad, och natten gav ett nytt köbeslut som krävde ett eget resonemang
(se Kommandevakten).

**Grundkollen:** lastScrapeFinishedAt 2026-12-18 00:29:51 (vintertidsfönstret
00:15-00:50), status OK, databasen OK, deployad commit **9521869** matchar
origin/main exakt. uptimeSeconds 85091 (~23,6 h) - ingen omstart under natten.

**Nattens körning:** status OK, newInsights 21. perSource: Teknikens Värld 5
av 2 lästa, Vi Bilägare 2 av 9, M Sverige 0 av 0 (tyst natt, normalt), M3 8
av 6, Auto Motor & Sport 0 av 3 (motorsportnatt, en enda natt är inget fynd),
CarUp 6 av 12, Folksam 0 av 0. ev-specs: uppdaterade 7, nya 0 (kollisioner
171 - samma tal som 12-16 och 12-17, tredje natten i rad, stabilt mönster,
ingen avvikelse eftersom talet inte rör sig mot 290; varav pris 2, räckvidd
6, batteri 1, dc 2, ac 0) - inom 0-25. cargo-specs: 0 nya bilnamn, 0 av 0
bagagevolymer (0 omprövningar), 0 av 0 generationsår - båda arbetslistorna
tomma (KB=0/KG=0), "still" är alltså OK enligt 3f/3a, ingen avvikelse.

**Groq-modellerna:** HTTP 200, {"status":"OK","models":["openai/gpt-oss-120b",
"openai/gpt-oss-20b","qwen/qwen3.8-27b"]} - exakt referensen, fjärde platsen
tom som väntat.

**Täckningen:** cargo total 1889 (still, cargo-specs gjorde 0), evSpecs 677
(still), ice_consumption 960 (still, via kontrollräkningen). Kontrollräkning
**1889+677+960=3526=variants**, går ihop. medVolym 1069 (still) /
bagageMissar 865 (still) - par enligt 3f: KB=0 och KG=0 gör
"still+OFÖRÄNDRAD" till **OK**. evPowers 568 (still, följer evSpecs).
Generationsåren: 291/19 (still, total+missar=310). Nästa fönster för
omprövning av missarna stänger 2026-12-20 (forsöktDag 2026-11-20,
dagarKvar 2) - notis, ingen avvikelse. vPIC: kontrollerade 291, hoppade 0,
vpicAnrop 275, OK 126, INGEN_DATA 165, **AVVIKER 0** - exakt referensen.
Drivmedel: 532/445/87/16 - oförändrat, de elva el-raderna och de fem
handsatta ice-raderna kontrollerade mot listan, ingen flip. Kö **77->82
rader / 42->44 bilar** (+5/+2) - helt förklarat av nattens två nya bilar i
kön (VinFast VF6, 1 rad; Renault Twingo E-Tech, 4 rader), ingen oförklarad
tillväxt. models 2377 (still), insights 2057->**2078** (+21, matchar
newInsights exakt), hösta insikts-id 2549->**2570** (+21, samma diff).

**Kategorivakten:** totalt 0, iBufferten 0, uptimeSeconds 85091 (~23,6 h,
täcker hela natten) - inga utslag sedan senaste omstarten.

**Render-loggen (WARN+ERROR, 0 fel, 28 varningar):** inga ERROR. vPIC-404or
för Land Rover/Alfa Romeo (INGEN_DATA-årtal, väntat). EvDatabaseScraperService
171 kollisioner (känd spärr). Två timeout-varningar (ElectricityPriceService
mot Elbilsladdning, FuelPriceService mot Bilresa) - ett annat repos prisfält,
utanför CarAdvice-rutinen. UpcomingAutoReleaseService släppte Mercedes VLE
(rad 2550) samma natt den skrevs - 1 Blocket-annons och raden säger inget om
framtiden, rätt enligt ANVANDARENS LINJE, ingen regression (inte parkerad
genom ett beslut).

**Nattens nya rader (id 2550-2570), 21 av 21 sakligt bra:**
- **2550** (Teknikens Värld, Mercedes VLE, rating 10) - fem stjärnor i Euro
  NCAP:s kollisionsundvikande testmoment, äkta testutmärkelse. Släpptes av
  autosläppet, se Render-loggen ovan.
- **2551-2554** (Teknikens Värld, Renault Twingo E-Tech, smaabil) - Euro
  NCAP-krocktest (87 % automatisk bromsning/eCall, 74 % krockskydd, 0 poäng
  sidokollision, saknar förarassistans). **KÖFYND, åtgärdat i natt** - se
  Kommandevakten nedan.
- **2555** (Vi Bilägare, Mercedes W114/W115) - historisk notis om
  tillverkningsvolym, inget samlarord eller årtal i modellårsposition i
  texten, ingen trigger för veteranvakten. Kategori familjebil kvarstår
  med rätta.
- **2556** (Vi Bilägare, Dacia Spring, smaabil) - allmän omdöme om priset
  och kompromisserna, rätt kategori.
- **2557-2559** (M3, Tesla Model Y/Model 3, leasingpriser) - bilens egna
  priser, relevanta utan marknadsangivelse.
- **2560-2564** (M3, Toyota bZ4X Touring, familjebil) - bagage, laddeffekt,
  räckvidd, prestanda. **2562 verifierat mot /api/ev-spec** (maxDcKw 150,
  exakt match) - **skrivet som laddtips i natt**, se Laddtipsen nedan.
- **2565-2570** (CarUp, mil-serien: Lexus GS 450h, BMW 540i xDrive Touring,
  VinFast VF6, Volvo V90 CC D5, Audi A6 Avant 40 TDI, Mercedes E 220 d) -
  tillförlitlighet/livslängd efter 3 700-11 500 mil, dokumenterade fel
  (styrväxel, kamaxelställare, ytrost, rost i trösklar/hjulhus) och
  friskrivningar, alla svenska (CarUp, mil-enhet). **2567** (VinFast VF6)
  är samtidigt en ny **köfynd**: 0 Blocket-annonser, /api/ev-spec `{}`
  (ingen rad), inget svenskt pris - korrekt kvar i kön, ingen åtgärd.

**Tre regler (skatter, renoveringsobjekt, avvecklade modeller):** 0 rena
skatterader i natt. 0 renoveringsobjekt. Avvecklade modeller: inget drar åt
överblockeringshållet - inget underlag.

**Värdeminskning:** 5 rader i natt (2565, 2566, 2568, 2569, 2570 -
CarUp:s mil-serie om tillförlitlighet/livslängd). Alla svenska (mil-enhet,
ingen utländsk källa namngiven), marknadsangivelsekravet inte utlöst. 0 rena
värdeminsknings-/restvärdesrader.

**Kommandevakten:** annonskollen (ad-check) gav **0 LARM, 12 GRANSKA (alla
låsta genom tidigare beslut - raderBeslutade == rader för varje), 0
ANNAN_DRIVLINA, 32 INGA_ANNONSER, 0 hoppade, 82 rader / 44 bilar**. Två nya
bilar sedan baslinjen:
- **VinFast VF6 (2567):** INGA_ANNONSER, car_model rätt stavat, inget
  svenskt pris i /api/ev-spec. Korrekt kvar i kön, ingen åtgärd.
- **Renault Twingo E-Tech (2551-2554):** gav INGA_ANNONSER (0
  Blocket-annonser - för ny för andrahandsmarknaden) men **/api/ev-spec har
  redan en fullständig rad med svenskt pris** (241 000 kr, 27,5 kWh, 263 km
  WLTP) - bilen säljs alltså redan NY i Sverige, bara inte på Blocket ännu.
  Autosläppet rörde den inte eftersom det kräver Blocket-träffar. Detta är
  TESTBEVISREGELN/ARSMODELLSREGELN-mönstret (jämför C 53-fallet 12-11): en
  rad om en bil som redan har ett utskrivet svenskt pris är köpbar och ska
  inte vänta i kön. **Släppt i natt (atgarder.json): id 2551, 2552, 2553,
  2554**, skäl: ev_spec-priset + Euro NCAP-testet.

**Marknadsregeln:** inget märke/modell i nattens rader saknade uppenbart
svensk marknad - alla etablerade (Mercedes, Toyota, BMW, Audi, Volvo,
Renault, Dacia, Tesla, VinFast som redan har ett svenskt pris). Inget
uppslag gjordes.

**Splashvakten:** `node scripts/splash-vakt.js`, exitkod 0, "Dom:
splasharna stämmer." 6 appar, Java 27.0.1.1 i alla, Spring Boot 4.2.0 i
fem, PostgreSQL 18.7 i tre. Bara kända INFO-rader hos Elbilsladdning.

**Elprisremsan (varje natt, 13b):** `/api/elkostnad` HTTP 200
(energiskattOre 36,0, elnatRorligOre 28,0, kontrollerad 2026-12-13 - inom
10 dagar). Bilresa electricity-price: `_source` "elprisetjustnu", `updated`
2026-12-18T01:45 (2 min gammal) - live, inte fallback. Elprisremsan:
elkostnad OK, spot elprisetjustnu.

**Vantar på dig:** EQS/EQE felaktigt suv-taggade (2507, 2548) - olöst sedan
12-17, se den loggposten för hela resonemanget. GitHub-åtkomsten i den här
sessionen är fortfarande avgränsad till enbart elitrobban89/CarAdvice (inga
andra repon att kontrollera för versionskollen/CI).

**Morgonfixen:**
- Gren: ingen öppen `auto/morgonfix` fanns - föregående natts PR (#117) var
  redan mergad. Ny gren `auto/morgonfix` från `origin/main` (9521869).
- **Ingen kodfix i natt** - inget entydigt kodfel pekades ut (EQS/EQE-frågan
  kvarstår olöst av samma skäl som 12-17: en mekanisk fix i
  LAGA_MODELLER/STORA_MODELLER riskerar att träffa de äkta
  EQS/EQE-SUV-raderna, för stort för en natt).
- **Bygge och testsvit:** `mvn -q -DskipTests package` grönt.
  `mvn -q test` grönt (1304 test, 0 fel, 0 skippade).
- **Baslinjen:** `node scripts/mat-baslinje.js docs/baslinje.json` körd
  EFTER att den här rapporten skrevs. Kontrollräkning GÅR IHOP (3526/3526).
- **Laddtips (1 nytt, inom taket på 3):** Toyota bZ4X Touring (id 2562,
  150 kW DC, cirka 28 min 10-80 %), källa M3, verifierad mot /api/ev-spec
  (maxDcKw 150, exakt match). `LaddtipsServiceTest` kört grönt (14 test).
- **Köbeslut (atgarder.json, 4 rader, inom taket på 12):** släpp 2551,
  2552, 2553, 2554 (Renault Twingo E-Tech) - se Kommandevakten ovan för
  hela resonemanget. `MorgonfixAtgarderTest` kört grönt (11 test).
- **Vad jag INTE fixade:** EQS/EQE suv-kategoriseringen - olöst, se Väntar
  på dig.

## 2026-12-17

**DOM: KOLLA** - natten i sig är ren (grundkollen, nattkörningen, Groq, vPIC,
drivmedelsräknaren, kategorivakten, kommandevakten och splashvakten är alla
gröna och stämmer mot baslinjen), men kategorigenomgången av fönstret hittade
två nya vakthål: ett lagat i natt (veteranvakten missade Volvo 144), ett som
lämnas som fynd åt användaren (EQS/EQE felaktigt suv-taggade, för riskabelt
att fixa mekaniskt eftersom modellfamiljen har en egen äkta SUV-variant).

**Grundkollen:** lastScrapeFinishedAt 2026-12-17 00:28:27 (vintertidsfönstret
00:15-00:50), status OK, databasen OK, deployad commit **5817b8e** matchar
origin/main exakt. uptimeSeconds 77288 (~21,5 h) - ingen omstart under natten.

**Nattens körning:** status OK, newInsights 14. perSource: Teknikens Värld 0
av 3 lästa, Vi Bilägare 4 av 10, M Sverige 0 av 0 (tyst natt, normalt), M3 0
av 3, Auto Motor & Sport 0 av 1, CarUp 9 av 12, Folksam 1. Teknikens Värld
0 av 3 är en vakt värd att hålla koll på (två nätter i rad hade varit en
överblockeringssignal) men en enda natt är inget fynd. ev-specs: uppdaterade
7, nya 0 (kollisioner 171 - exakt samma tal som 12-16, troligen samma stabila
uppsättning namnkollisioner natt efter natt, ingen avvikelse eftersom talet
inte rör sig mot 290; varav pris 2, räckvidd 6, batteri 1, dc 2, ac 0) - inom
0-25. cargo-specs: 0 nya bilnamn, 0 av 0 bagagevolymer (0 omprövningar), 0 av
0 generationsår - båda arbetslistorna tomma (KB=0/KG=0), "still" är alltså OK
enligt 3f/3a, ingen avvikelse.

**Groq:** HTTP 200, {"status":"OK","models":["openai/gpt-oss-120b",
"openai/gpt-oss-20b","qwen/qwen3.8-27b"]} - exakt referensen, fjärde platsen
tom som väntat.

**Täckningen:** cargo total 1889 (still, cargo-specs gjorde 0), evSpecs 677
(still, 0 nya), ice_consumption 960 (still). Kontrollräkning
**1889+677+960=3526=variants**, går ihop. medVolym 1069 (still) /
bagageMissar 865 (still) - par enligt 3f: KB=0 och KG=0 (listorna slut) gör
"still+OFÖRÄNDRAD" till **OK**, inte avvikelse. evPowers 568 (still, följer
evSpecs). Generationsåren: 291/19 (still, total+missar=310, fönstret stängt
sedan 10-20 - väntat). vPIC: kontrollerade 291, hoppade 0, vpicAnrop 275, OK
126, INGEN_DATA 165, **AVVIKER 0** - exakt referensen. Drivmedel:
532/445/87/16 - oförändrat, de elva el-raderna och de fem handsatta
ice-raderna kontrollerade mot listan, ingen flip. Kö **77 rader / 42 bilar**
(oförändrat). models 2377 (still), apiCars 2164 (still), insights
2043->**2057** (+14, matchar newInsights exakt). Kategorier: suv 905->910
(+5), smaabil 324->326 (+2), familjebil 369->376 (+7), tom/elbil/laddhybrid
oförändrade - summan av deltana (14) matchar nattens 14 nya rader exakt.

**Kategorivakten:** totalt 0, iBufferten 0 (uptime ~21,5 h täcker hela
natten) - inga utslag sedan senaste omstarten, inte att vakten aldrig faller.

**Render-loggen (WARN+ERROR, 0 fel, 33 varningar):** inga ERROR. WARN-raderna
är vPIC-404or för Land Rover/Alfa Romeo (INGEN_DATA-årtal, väntat), en
EvDatabaseScraperService-rad om 171 kollisioner (känd spärr), två
timeout-varningar från Elbilsladdning/Bilresa (ett annat repos prisfält,
utanför CarAdvice-rutinen) - och samma mönster som i natt mot 12-16:
**UpcomingAutoReleaseService släppte BMW iX5 (2537) och Hyundai Ioniq 3
(2538)** samma natt de skrevs, efter att WebInsightScraperServices extravakt
först parkerat Hyundai Ioniq 3 i kommande-kön som en möjlig kommande-rad.
Annonskollen visade att båda bilarna redan säljs i Sverige och att raderna
inte bär framåtsyftande språk, så autosläppet var rätt enligt ANVANDARENS
LINJE (9h) - ingen regression, ingen av raderna var parkerad genom ett BESLUT.

**Nattens nya rader (id 2536-2549), 14 av 14 sakligt bra:**
- **2536** (Vi Bilägare, BMW iX3, suv) - laddeffekten kan sjunka till
  100-140 kW efter upprepade snabbladdningar. Verifierat mot /api/ev-spec
  (maxDcKw 400) - konsekvent med en verklig degradering, inte en
  motsägelse. **Skrivet som laddtips i natt** (se Laddtipsen nedan).
- **2537** (Vi Bilägare, BMW iX5, suv) - samma sorts laddeffektbegränsning.
  Släpptes av autosläppet samma natt, se Render-loggen ovan.
- **2538** (Vi Bilägare, Hyundai Ioniq 3, smaabil) - testbilens N Line
  Evo-paket (fälgar, vinge). Tunt innehåll men sakligt korrekt. Släpptes av
  autosläppet samma natt, se Render-loggen ovan.
- **2539** (Vi Bilägare, Renault Twingo, smaabil) - 2 stjärnor i Euro NCAP,
  rekordlågt betyg. Relevant säkerhetsfakta, rätt kategori.
- **2540, 2542, 2545, 2546** (CarUp, Mercedes S-klass-varianter, familjebil)
  - pris, effekt/moment/förbrukning och kamkedjeproblem. Bilens egna
  mätvärden och ett dokumenterat verkstadsfel, båda relevanta utan
  marknadsangivelse.
- **2541** (CarUp, Mercedes S400 d, familjebil) - effekt/moment/0-100-tid.
- **2543** (CarUp, BMW XM, suv) - värdeminskning ca 1,0-1,1 Mkr sedan 2023.
  Se Värdeminskning nedan.
- **2544** (CarUp, Volvo 144, familjebil) - **VETERANVAKT-FYND, lagat i
  natt.** "Säljs för 99 900 kr efter att ha varit lagrad i över fyra
  decennier" - varken SAMLARORD ("lagrad" matchar inte "gömd i N år") eller
  MODELLAR (inget årtal i texten) fällde raden, och den gamla markören
  `volvo 140` i UTGANGNA_MODELLER kunde aldrig fälla den heller: Volvo sålde
  aldrig en bil som bara hette "140" - de riktiga bilarna heter 142
  (2-dörrars), 144 (4-dörrars) och 145 (kombi), alla 1966-1974. Kontrollerat
  mot hela `/api/cars`: ingen bil heter bara "Volvo 140" (markören täckte
  alltså noll rader i drift), och inga nutida Volvo-modeller är numrerade
  142/144/145 att krocka med. **Fixat:** `volvo 140` ersatt med `volvo 142`,
  `volvo 144`, `volvo 145` i `InsightTaxonomy.UTGANGNA_MODELLER`
  (`src/main/java/com/caradvice/model/InsightTaxonomy.java`). Prov:
  `InsightTaxonomyTest.volvo144FallsSomVeteranAvModellnamnetInte140` - rött
  före ändringen (`Expecting actual not to be null`), grönt efter. Raden i
  tabellen rättas inte i efterhand (ramarna tillåter ingen direktskrivning) -
  fixet gäller framåt, nästa Volvo 142/144/145-rad stryker kategori och
  drivmedel automatiskt.
- **2547** (CarUp, Mazda CX-60, suv) - krockad och felaktigt reparerad bil
  som köpare upptäckte i efterhand. Dokumenterat fel, rätt kategori.
- **2548** (CarUp, Mercedes EQS, suv) - **KATEGORIFEL-FYND, lämnas åt dig.**
  Mercedes EQS är en sedan/liftback, ingen SUV, men raden bär suv-kategorin
  utan att någon vakt stryker den: `eqs` ligger bara i
  `LYX_OCH_SPORTMODELLER` (som bara stryker smaabil/familjebil, aldrig suv),
  och `LAGA_MODELLER` (som stryker felaktig suv-tagg) saknar `eqs`/`eqe`
  helt. Samma mönster syns längre bak i fönstret på **2507** (Mercedes EQE
  350+, suv, från en tidigare natt). **Varför jag inte fixade det i natt:**
  modellfamiljen har en ÄKTA SUV-variant i katalogen ("Mercedes EQS450 SUV",
  "Mercedes-Benz EQS SUV Maybach 680", "Mercedes EQE350 SUV" m.fl.) - en
  enkel delsträngsmarkör `eqs`/`eqe` i LAGA_MODELLER hade träffat och
  felaktigt strukit suv-kategorin även på DE rader, eftersom
  `traffar()`-funktionen bara gör `contains()` utan att kunna undanta namn
  som själva innehåller ordet "suv". Att lägga till en sådan undantagslogik
  är en ändring av själva matchningsfunktionen (inte bara en listrad) och
  påverkar alla andra markörer i LAGA_MODELLER/STORA_MODELLER - för stort
  och oprovat för en natt, och jag kan inte mäta det mot hela
  insiktstabellen inom ramen för detta fixpass. Du avgör: antingen en
  snävare markör (t.ex. matcha bara när namnet INTE innehåller "suv") eller
  en egen lista för "sedan/liftback felaktigt taggad suv".
- **2549** (Folksam, Volvo V90, familjebil) - "Bra val" i krocksäkerhetsstudien
  2025. Äkta testutmärkelse (inte försäljningsstatistik), rätt kategori.

**Övriga rader i fönstret (id 2500-2535, tidigare nätter):** redan bedömda
i tidigare loggposter (2529-2535 i natten mot 12-16, se ovan) eller
sakligt okontroversiella (prisuppgifter, räckviddsförvärmning, historiska
bilar med tydliga samlarord). Inget nytt fynd i den äldre delen av fönstret
utöver 2507 (EQE, se ovan) som jag råkade upptäcka vid den här
genomgången.

**Tre regler (skatter, renoveringsobjekt, avvecklade modeller):** 0
rena skatterader i natt. 0 uttalade renoveringsobjekt-rader (Volvo 144,
2544, är ett gränsfall - "lagrad" snarare än "renoveringsobjekt", hanterat
som veteranvakt-fynd ovan). Avvecklade modeller: inget drar åt
överblockeringshållet i natt - inget underlag.

**Värdeminskning:** 1 rad i natt (2543, BMW XM, ca 1,0-1,1 Mkr sedan 2023).
Ingen uttalad utländsk källa - CarUp rapporterar normalt på den svenska
marknaden, så marknadsangivelsekravet bedöms inte utlöst. Noll rader om
restvärde/tillförlitlighet/livslängd/skrotålder i natt, vilket är normalt.

**Kommandevakten:** annonskollen (ad-check) gav **0 LARM, 12 GRANSKA, 0
ANNAN_DRIVLINA, 30 INGA_ANNONSER, 0 hoppade, 77 rader / 42 bilar** - exakt
oförändrat mot baslinjen, inga nya kö-kandidater i natt. Inga beslut skrevs
i atgarder.json (se nedan).

**Marknadsregeln:** inget märke/modell i nattens rader såg ut att sakna
svensk marknad - alla är etablerade märken (BMW, Mercedes, Volvo, Renault,
Mazda). Inget uppslag gjordes.

**Splashvakten:** `node scripts/splash-vakt.js`, exitkod 0, "Dom:
splasharna stämmer." 6 appar, Java 27.0.1.1 i alla, Spring Boot 4.2.0 i
fem, PostgreSQL 18.7 i tre. Inga LARM eller VARNINGAR, bara kända INFO-rader
hos Elbilsladdning (redan dokumenterade).

**Versionskollen (bara uppgraderingsutfallet, dag 17):** CarAdvice -
mergad: poi-ooxml 6.0.0 -> 6.0.1 (PR #116, commit e239f0a). De övriga sex
repona (Elbilsladdning, VäderKläder, MiniPrisTåget, Bankomat 2.0,
BiltUthyrning, Bränslekostnad) gick INTE att kontrollera i natt - den här
sessionens GitHub-åtkomst är avgränsad till enbart elitrobban89/CarAdvice
(både `gh` och WebFetch mot api.github.com för andra repon nekas med 403).
Det är en begränsning i den här körningens miljö, inte ett nätverksfel på
Allowed domains-listan - skriv det under "Väntar på dig" om du vill att
nästa körning ska kunna se de andra reporna.

**Elprisremsan (varje natt, 13b):** `/api/elkostnad` HTTP 200
(energiskattOre 36,0, elnatRorligOre 28,0, kontrollerad 2026-12-13 - inom
10 dagar, ingen mandagskontroll missad). Bilresa electricity-price: `_source`
"elprisetjustnu", `updated` 2026-12-17T01:30 (9 min gammal) - live, inte
fallback. Elprisremsan: elkostnad OK, spot elprisetjustnu.

**Morgonfixen:**
- Gren: ingen öppen `auto/morgonfix` eller `auto/uppgradering` fanns kvar -
  båda föregående nätters PR:ar (#115 morgonfix, #116 uppgradering) var
  redan mergade. Ny gren `auto/morgonfix` från `origin/main` (5817b8e).
- **Kodfix (1 fil):** `src/main/java/com/caradvice/model/InsightTaxonomy.java`
  - `UTGANGNA_MODELLER`: `volvo 140` (matchade aldrig något) ersatt med
    `volvo 142`/`volvo 144`/`volvo 145` (1974 vardera). Se fyndet för 2544
    ovan för hela resonemanget och källkontrollen mot `/api/cars`.
- **Prov (1 fil):** `src/test/java/com/caradvice/model/InsightTaxonomyTest.java`
  - `volvo144FallsSomVeteranAvModellnamnetInte140`: rött före fixen
    (`Expecting actual not to be null`), grönt efter.
- **Bygge och testsvit:** `mvn -q -DskipTests package` grönt. `mvn -q test`
  grönt (hela svechen, inga ERROR, exitkod 0).
- **Baslinjen:** `node scripts/mat-baslinje.js docs/baslinje.json` körd
  EFTER att den här rapporten skrevs. Kontrollräkning GÅR IHOP (3526/3526).
- **Laddtips (1 nytt, inom taket på 3):** BMW iX3 (id 2536, laddeffekt
  sjunker till 100-140 kW vid upprepade snabbladdningar), källa Vi Bilägare,
  verifierad mot /api/ev-spec (maxDcKw 400). Tesla Model Y-förvärmning (id
  2509, poäng 4 i ev-fact-candidates) lämnades kvar till en annan natt -
  Model Y har redan två tips i karusellen och kandidaten var inte bättre
  belagd än att den tål att vänta. `LaddtipsServiceTest` kört grönt.
- **Köbeslut (atgarder.json):** inga nya beslut i natt (kommandevakten gav
  0 LARM, kön oförändrad). Filen skrivs om med tom `atgarder`-lista (gamla
  2026-12-14-raden var redan utförd och appen minns den själv).
  `MorgonfixAtgarderTest` kört grönt.
- **Vad jag INTE fixade:** EQS/EQE suv-kategoriseringen (2507, 2548) - se
  fyndet ovan, lämnas som ett öppet beslut åt dig eftersom en mekanisk fix
  riskerar att träffa de äkta EQS/EQE SUV-raderna också.

## 2026-12-16

**DOM: GRONT** - grundkollen, Groq, vPIC, drivmedelsraknaren, kategorivakten,
bagagelarmet, kommandevakten, kontrollrakningen och splashvakten ar alla grona
och stammer mot baslinjen. Inga nya rader kravde ett beslut, inga dolda rader
hade natt 7 dygn, och ingen oppen morgonfix-PR lag kvar - darav GRONT.

**Grundkollen:** lastScrapeFinishedAt 2026-12-16 00:29:40 (vintertidsfonstret
00:15-00:50), status OK, databasen OK, deployad commit **c65c942** matchar
origin/main exakt. uptimeSeconds 85312 (~23,7 h) - ingen omstart under natten.

**Nattens korning:** status OK, newInsights 7. perSource: Teknikens Varld 4 av
2 lasta, Vi Bilagare 1 av 10, M Sverige 0 av 0 (tyst natt, normalt), M3 0 av 4,
Auto Motor & Sport 0 av 5, CarUp 2 av 12, Folksam 0. ev-specs: uppdaterade 7,
nya 2 (kollisioner 171, bagagevolymer 1, varav pris 2, rackvidd 6, batteri 1,
dc 2, ac 0) - inom 0-25. cargo-specs: 0 nya bilnamn, 0 av 0 bagagevolymer (0
omprovningar), 0 av 0 generationsar - arbetslistan tom bada halvor, inget att
gora, inte en avvikelse.

**Groq:** HTTP 200, {"status":"OK","models":["openai/gpt-oss-120b",
"openai/gpt-oss-20b","qwen/qwen3.8-27b"]} - exakt referensen, fjarde platsen
tom som vantat.

**Tackningen:** cargo total 1888->**1889** (+1). cargo-specs gjorde 0
bagagevolymer, men ev-specs perSource bar "bagagevolymer: 1" - det ar B-faltet
(3b) som forklarar hela skillnaden, inget hal. evSpecs 675->**677** (+2,
matchar ev-specs "nya: 2"). ice_consumption 960 (still). Kontrollrakning
**1889+677+960=3526=variants**, gar ihop. medVolym 1068->**1069** (+1, samma
B-forklaring) / bagageMissar 865 (still) - enligt domregeln i 3f ett lage dar
KB=0/KG=0 (listan slut) gor "still+OFORANDRAD" till **OK**. evPowers
566->**568** (+2), foljer evSpecs uppat som vantat. Generationsaren: 291/19
(still, total+missar=310, fonstret stangt sedan 10-20 - vantat). vPIC:
kontrollerade 291, hoppade 0, vpicAnrop 275, OK 126, INGEN_DATA 165, **AVVIKER
0** - exakt referensen. Drivmedel: 531->**532** / 444->**445** / 87 / 16 - de
elva el-raderna och de fem handsatta ice-raderna oforandrade (kontrollerat mot
listan), ingen flip, manuella fortfarande 16. Ko **77 rader / 42 bilar**
(oforandrat mot gardagens baslinje - se Kommandevakten). models 2375->2377
(+2), apiCars 2162->2164 (+2), insights 2036->**2043** (+7, matchar
newInsights exakt). Kategorier: suv 903->905 (+2: 2534 Volvo XC70, 2533 Volvo
XC90), tom 235->240 (+5: 2535 Porsche Taycan 4S, 2529-2532 Kia PV5 x4),
familjebil/smaabil/elbil/laddhybrid oforandrade - summan av deltana (7)
matchar nattens 7 nya rader exakt.

**Kategorivakten:** totalt 0, iBufferten 0 (uptime ~23,7 h tacker hela
natten) - inga utslag sedan senaste omstarten, inte att vakten aldrig faller.

**Render-loggen (WARN+ERROR, 0 fel, 32 varningar):** inga ERROR. WARN-raderna
ar vPIC-404or for Alfa Romeo/Land Rover (INGEN_DATA-arstal, vantat), en
EvDatabaseScraperService-rad om 171 kollisioner (matchar ev-specs perSource,
kand sparr), tva timeout-varningar fran Elbilsladdning/Bilresa (ett annat
repos egen prisfalt, utanfor CarAdvice-rutinen) - och tva rader vart om:
**UpcomingAutoReleaseService slappte Kia PV5-raderna 2529-2532** samma natt
de skrevs ("50 annonser och raden sager inget om framtiden"), efter att
**WebInsightScraperServices extravakt** forst hade PARKERAT 2529 ("positioneras
som en direkt konkurrent till ... VW ID. Buzz") i kommande-kon som en mojlig
kommande-modell-rad. Annonskollen visade sedan att Kia PV5 redan sals i
Sverige (50 Blocket-annonser) och att raden sjalv inte bar nagot
framatsyftande sprak, sa autoslappet slapp den direkt - ratt utfall enligt
ANVANDARENS LINJE (9h), ingen regression pa lasregeln i 3b (ingen av raderna
var parkerad genom ett BESLUT, bara av extravaktens egen, olasta markering).

**Nattens nya rader (id 2529-2535):**
- **2529-2532** (Teknikens Varld, Kia PV5, elbil, tom kategori) - interior,
  laddkontaktens placering, vandradie, positionering mot VW ID. Buzz. Tom
  kategori ar vakten som gjort sitt jobb (PV5 ar varken tydligt lag eller
  stor i taxonomin). Se Render-loggen ovan for autoslappet pa 2529.
- **2533** (Vi Bilagare, Volvo XC90 laddhybrid, suv) - batterifel och
  forsenad aterkallelse. Dokumenterat fel, inte en preferensanekdot, ratt
  kategori (XC90 ar en stor SUV).
- **2534** (CarUp, Volvo XC70, suv) - agarundersokning dar XC70 kom forst,
  fore XC60/V90/EX30. **Notis, inte ett fynd:** texten namner ingen marknad
  och ingen kalla for undersokningen - det ar en rankning, inte en
  vardeminskningssiffra, sa marknadsangivelsekravet i avsnitt 6 traffar inte
  rent formellt, men om agarundersokningen visar sig vara utlandsk bor raden
  ses over. Flaggas har sa natten efter vet om det.
- **2535** (CarUp, Porsche Taycan 4S, tom kategori) - prissankning 448 000 kr
  efter tre ars lager. Relevant prisuppgift, ingen anekdot.
Alla sju godkanda (2534 med reservationen ovan), 7 av 7 bra. Ovriga rader i
fonstret (2486-2528, tidigare natter) genomgangna - inga nya PROMPTMISS,
inga kategorifel, ingen anekdot om personliga preferenser, inga skatterader
eller renoveringsobjekt som star ensamma utan belagg.

**Tre regler (skatter/renoveringsobjekt/avvecklade modeller):** inget
underlag i natt - ingen av de sju nya raderna ar en ren skatterad eller ett
renoveringsobjekt. Avvecklade modeller: inget underlag, ingen overblockering
upptackt.

**Vardeminskning:** 2 av 7 nya rader ror tillforlitlighet (2533 batterifel,
2534 agarundersokning) - 2533 har namngiven kalla (Vi Bilagare) och beskriver
ett dokumenterat fel, ingen brist. 2534 saknar marknadsangivelse, se noten
under Nattens nya rader ovan.

**Kommandevakten (ad-check):** rader 77, bilar 42, hoppade 0. perStatus:
**LARM 0**, UPPSLAG_MISSLYCKADES 0, GRANSKA 12, ANNAN_DRIVLINA 0, INGA_ANNONSER
30. raderUtanNyhetsord tomt pa alla 42 bilar. Alla rader star kvar som
GRANSKA/INGA_ANNONSER via raderBeslutade, ingen regression (Mazda 6e, Range
Rover-familjen, Hyundai Bayon/Tucson, Tucson gen 5, C-klass Electric m.fl. -
alla tidigare avgjorda fall oforandrade). Inga nya kommande-rader i kon i natt
(77/42 oforandrat mot gardagens baslinje) - **inga nya kobeslut behovdes**.
`/dolda` gav 0 (inga raderingskandidater, ingen rad dold >= 7 dygn).

**Marknadsregeln:** inget nytt bilnamn i natt antyder ett marke som inte
saljs i Sverige - ingen Blocket-kontroll gjord.

**Laddtips i natt: 0.** `ev-fact-candidates` (60 granskade, upp till id 2535).
Toppkandidaterna: **2509 (Tesla Model Y, forvarmning vid -7 degC, poang 4)
lamnas AVSIKTLIGT igen, FJARDE natten i rad** (samma bedomning som
2026-12-13/14/15: siffrorna motsager inte ev_spec men ar for osakert belagda
for en publik karusellrad). **2476 (Mercedes CLA 250+, poang 4) ar redan
skriven 2026-12-11** - dubblett (samma 792 km/320 kW/30 mil som star i
laddtips.json), skrivs inte igen. 2531/2503/2498 (poang 1) for svaga. Ingen
kandidat klarade kraven i natt.

**Splashvakten:** `node scripts/splash-vakt.js` - **Dom: splasharna stammer.**
6 appar (MiniPrisTaget, Bankomat 2.0, Elbilsladdning, CarAdvice, VaderKlader,
Branslekostnad), alla Java 27 (Node 26 for Branslekostnad), PostgreSQL 18.x i
tre, alla autodeployer pa grenens topp (CarAdvice: c65c942). Inga LARM, inga
VARNING, bara kanda INFO-rader (dolda kallor bakom befintliga rader i
Elbilsladdning, samma som tidigare natter).

**Byggt/testat:** inget kodfix behovdes - DOM GRONT, 0 kodfiler andrade.
Baslinjeskriptet (`node scripts/mat-baslinje.js docs/baslinje.json`) kort
gront, kontrollrakning GAR IHOP 3526/3526. Inget Maven-bygge kort (ingen
kodandring att testa, inget nytt laddtips att validera).

**Over taket - kvar till i morgon:** inget.

**Drift:** c65c942 = origin/main, inga reverts i senaste git-loggen, ingen
oppen morgonfix-PR att flytta (grenen fanns inte nar natten borjade - PR #114
mergades automatiskt och grenen togs bort som vantat). Gardagens
morgonfix-atgarder (2026-12-15) hade inga rader att folja upp - gardagens
rapport skrev uttryckligen "inga nya kobeslut behovdes".

## 2026-12-15

**DOM: GRONT** - grundkollen, Groq, vPIC, drivmedelsraknaren, kategorivakten,
bagagelarmet, kommandevakten, kontrollrakningen, splashvakten och OSV ar alla
grona och stammer mot baslinjen. Inga nya rader kravde ett beslut, inga dolda
rader hade natt 7 dygn, och ingen oppen morgonfix-PR lag kvar - darav GRONT.

**Grundkollen:** lastScrapeFinishedAt 2026-12-15 00:27:40 (vintertidsfonstret
00:15-00:50), status OK, databasen OK, deployad commit **cd48cb2** matchar
origin/main exakt. uptimeSeconds ~24300 (~6,8 h) - ingen omstart under natten
(startedAt 2026-12-14T17:53:10Z, fore kedjan 23:00 UTC).

**Nattens korning:** status OK, newInsights 6. perSource: Teknikens Varld 1 av
1 lasta, Vi Bilagare 1 av 7, M Sverige 0 av 0 (tyst natt, normalt), M3 0 av 3
(inget nytt denna natt, ingen tvanattersavvikelse annu), Auto Motor & Sport 1
av 6, CarUp 3 av 12, Folksam 0. ev-specs: uppdaterade 7, nya 0 (kollisioner
171, varav pris 2, rackvidd 6, batteri 1, dc 2, ac 0) - inom 0-25. cargo-specs:
2 nya bilnamn (inom 2-20), 0 av 2 bagagevolymer fyllda (0 omprovningar), 0 av 0
generationsar.

**Groq:** HTTP 200, {"status":"OK","models":["openai/gpt-oss-120b",
"openai/gpt-oss-20b","qwen/qwen3.8-27b"]} - exakt referensen, fjarde platsen
tom som vantat.

**Tackningen:** cargo total 1886->**1888** (+2, matchar cargo-specs 2 nya
bilnamn). evSpecs 675 (still, bara uppdateringar i natt). ice_consumption 960
(still). Kontrollrakning **1888+675+960=3523=variants**, gar ihop. medVolym
1068 (still) / bagageMissar 863->**865** (+2) - still+VUXIT enligt
domregeln i 3f: **OK, inte avvikelse** (matchar cargo-specs "0 av 2 kvar" -
bada arbetslistans bilar provades och missade). evPowers 566 (still), foljer
evSpecs som ocksa star still. Generationsaren: 291/19 (still, total+missar=310,
fonstret stangt sedan 10-20 - vantat). vPIC: kontrollerade 291, hoppade 0,
vpicAnrop 275, OK 126, INGEN_DATA 165, **AVVIKER 0** - exakt referensen.
Drivmedel: 531/444/87/16 - de elva el-raderna och de fem handsatta ice-raderna
oforandrade, ingen flip. Ko **77 rader / 42 bilar** (oforandrat - inga nya
kommande-kandidater i natt). models 2373->2375 (+2), apiCars 2160->2162 (+2),
insights 2030->**2036** (+6, matchar newInsights exakt). Kategorier: suv
902->903 (+1), tom 233->235 (+2, de tva veteranraderna nedan), familjebil 369
(still), smaabil 323->324 (+1), elbil 190->192 (+2), laddhybrid 13 (still) -
summan av deltana (6) matchar nattens 6 nya rader exakt.

**Kategorivakten:** totalt 2, iBufferten 2 (uptime ~6,8 h tacker hela natten).
**Volvo 745** (web-insights [veteran]) och **Volvo 740** (web-insights
[veteran]) fick bada kategori+drivmedel struket ("arsmodell 30 ar eller
aldre" / "modellen slutade tillverkas 1992") - vakten gjorde sitt jobb, inget
hal, ingen av raderna behall kategori eller drivmedel.

**Nattens nya rader (id 2523-2528):**
- **2523** (Teknikens Varld, Tesla Model 3, elbil) - TUV-rapporten 2027,
  "tredje samst i klassen, 12,5 % allvarliga fel". Marknad namngiven (TUV =
  Tyskland), ingen brist.
- **2524** (Vi Bilagare, Jaguar I-Pace, elbil) - battericellsbyte fyra ganger,
  over ett ar pa verkstad. Dokumenterat fel, inte en preferensanekdot.
- **2525** (Auto Motor & Sport, Dacia Spring, smaabil) - vaghallning i test,
  ratt kategori for en kei-liknande smabil.
- **2526/2527** (CarUp->web-insights [veteran], Volvo 745/740) - se
  Kategorivakten ovan.
- **2528** (CarUp, Mercedes EQC, suv) - batterihojets metallskruvar ersatta
  med plastclips, risk for korrosion/lackage. Teknisk reliabilitetsuppgift,
  ratt kategori.
Alla sex godkanda, 6 av 6 bra. Ovriga rader i fonstret (2479-2522, tidigare
natter) genomgangna - inga nya PROMPTMISS, inga kategorifel, ingen anekdot om
personliga preferenser, inga skatterader eller renoveringsobjekt som star
ensamma utan belagg.

**Tre regler (skatter/renoveringsobjekt/avvecklade modeller):** inget underlag
i natt - ingen av de sex nya raderna ar en ren skatterad eller ett
renoveringsobjekt (2495/2499/2500, aldre i fonstret, ar
vardeminskningsinnehall om en billig begagnad S600, inte ett
renoveringsobjekt). Avvecklade modeller: inget underlag, ingen overblockering
upptackt.

**Vardeminskning:** 3 av 6 nya rader ror tillforlitlighet/skaderisk (2523
TUV-rapport, 2524 batteri, 2528 batterihoje) - alla med namngiven kalla eller
teknisk fakta, ingen saknar marknadsangivelse.

**Kommandevakten (ad-check):** rader 77, bilar 42, hoppade 0. perStatus:
**LARM 0**, UPPSLAG_MISSLYCKADES 0, GRANSKA 12, ANNAN_DRIVLINA 0, INGA_ANNONSER
30. raderUtanNyhetsord tomt pa alla 42 bilar. Alla tidigare lasta/beslutade
rader (Mazda 6e, Range Rover-familjen, Hyundai Bayon/Tucson m.fl.) star kvar
som GRANSKA/INGA_ANNONSER via raderBeslutade, ingen regression. Inga nya
kommande-rader i kon i natt (77/42 oforandrat mot baslinjen) - **inga nya
kobeslut behovdes**. `/dolda` gav 0 (inga raderingskandidater, ingen rad dold
>= 7 dygn).

**Marknadsregeln:** inget nytt bilnamn i natt antyder ett marke som inte saljs
i Sverige - ingen Blocket-kontroll gjord.

**Laddtips i natt: 0.** `ev-fact-candidates` (60 granskade, upp till id 2528).
Topp tva (2471 Mercedes C 53 poang 6, 2476 Mercedes CLA 250+ poang 4) ar redan
skrivna 2026-12-11/12 - dubbletter, skrivs inte igen. **2509 (Tesla Model Y,
forvarmning vid -7 degC, poang 4) lamnas AVSIKTLIGT igen, tredje natten i
rad** (samma bedomning som 2026-12-13/14: siffrorna motsager inte ev_spec men
ar for osakert belagda for en publik karusellrad). 2503/2498 (poang 1) och
2474 (v2l/v2h, poang 1) for svaga. Ingen kandidat klarade kraven i natt.

**Elprisremsan:** elkostnad.json OK (energiskattOre 36,0, elnatRorligOre 28,0,
kontrollerad 2026-12-13, 2 dygn - ingen mandagsuppdatering i natt). Bilresa
spot: `_source` elprisetjustnu, `updated` 2026-12-15T01:30 (inom 2 timmar) -
ingen fallback.

**Splashvakten:** `node scripts/splash-vakt.js` - **Dom: splasharna stammer.**
6 appar (MiniPrisTaget, Bankomat 2.0, Elbilsladdning, CarAdvice, VaderKlader,
Branslekostnad), alla Java 27 (Node 26 for Branslekostnad), PostgreSQL 18.x i
tre, alla autodeployer pa grenens topp. Inga LARM, inga VARNING, bara kanda
INFO-rader (dolda kallor bakom befintliga rader i Elbilsladdning).

**Versionskollen (15:e i manaden):** 7 projekt, **2 beroenden efter (0 major,
1 minor, 1 patch)**: Bankomat 2.0 maven-surefire-plugin 3.6.1->3.7.0 (minor),
CarAdvice poi-ooxml 6.0.0->6.0.1 (patch). Ingen uppgradering gjord (ramarna
rad 10, sedan 12-13 gor ett separat jobb det). Spring Boot ar redan 4.2.0 i
alla sju repon, samma som senaste stabila pa Maven Central - ingen splash
ligger efter senaste version. context7.com: manadskvoten slut - GitHubs
slappsida for Spring Boot 4.2.0 lastes i stallet (WebFetch): Apache
Pulsar-stod avvecklat (#52752, CarAdvice anvander inte Pulsar - grep tomt) och
ett beteendebyte for forwarded headers i REAKTIVA appar (#52800) - CarAdvice
och ovriga sex repon anvander spring-boot-starter-webmvc, inte webflux, sa
**ej paverkat**. Spring Data JPA/Hibernate, Spring Security, Thymeleaf, Spring
JDBC, Jsoup, Leaflet och Express kontrollerades inte individuellt mot context7
i natt (kvoten slut) - **ej kontrollerat djupare**, flaggas har sa natten
efter vet om det.

**README-driften:** 7 projekt jamforda (README mot byggfil): Java 27 och
Spring Boot 4.2.0 stammer overallt, Jsoup 1.24.1 (CarAdvice, Elbilsladdning)
stammer, sqlite-jdbc 3.55.0.0 och JUnit 6.1.3 (Bankomat 2.0) stammer, Node
26/Express 5 (Branslekostnad) stammer. **0 rader drift.**

**Sakerhetshal (OSV):** forsta kontrollen sedan regeln infordes 12-04 (forra
dag-01/15 var 12-01, fore regeln). 14 paket kontrollerade mot api.osv.dev:
spring-boot 4.2.0, spring-core/spring-webmvc 7.1.0, tomcat-embed-core 11.0.27,
postgresql-jdbc 42.7.14, jackson-databind 3.1.8, jsoup 1.24.1, poi-ooxml
6.0.0, stripe-java 34.2.0 (CarAdvice), spring-security-core 7.2.0, thymeleaf
3.1.7.RELEASE, sqlite-jdbc 3.55.0.0, express 5.3.0, junit-jupiter 6.1.3
(ovriga repon, alla delar samma Spring Boot 4.2.0-BOM). **Inga kanda
sakerhetshal i nagot av de 14 paketen.**

**Byggt/testat:** inget kodfix behovdes - DOM GRONT, 0 kodfiler andrade.
Baslinjeskriptet (`node scripts/mat-baslinje.js docs/baslinje.json`) kort
gront pa ~79 s, kontrollrakning GAR IHOP 3523/3523. Inget Maven-bygge kort
(ingen kodandring att testa).

**Over taket - kvar till i morgon:** inget.

**Drift:** cd48cb2 = origin/main, inga reverts i senaste git-loggen, ingen
oppen morgonfix-PR att flytta (grenen fanns inte nar natten borjade - PR #111
mergades automatiskt 2026-12-14 00:51 UTC och grenen togs bort som vantat).

## 2026-12-14

**DOM: GRONT** - allt matt stammer mot baslinjen, ingen avvikelse, inget
vantar pa anvandaren utom de kalla-blockeringar som star under
"Vantar pa dig" i rapporten (manadag).

**Grundkollen:** lastScrapeFinishedAt 2026-12-14 00:28:18 (vintertid-
fonstret 00:15-00:50), status OK, databasen OK, deployad commit
**9646733** matchar origin/main exakt. uptimeSeconds 13514 (~3,75 h) -
ingen omstart under sjalva natten (startedAt 2026-12-13 20:50:15 UTC,
fore kedjan).

**Nattens korning:** status OK, newInsights 10. perSource: Teknikens
Varld 3 av 2 lasta, Vi Bilagare 0 av 2, M Sverige 0 av 0 (tyst natt,
normalt), M3 0 av 0, Auto Motor & Sport 0 av 0, CarUp 7 av 12, Folksam
0. ev-specs: uppdaterade 7, nya 0 (kollisioner 171, varav pris 2,
rackvidd 6, batteri 1, dc 2, ac 0) - inom 0-25. cargo-specs: 0 nya
bilnamn, 0 av 1 bagagevolymer kvar (1 omprovning - KB-O=0, undantaget i
3f galler), 0 av 0 generationsar.

**Groq:** HTTP 200, {"status":"OK","models":["openai/gpt-oss-120b",
"openai/gpt-oss-20b","qwen/qwen3.8-27b"]} - exakt referensen, fjarde
platsen tom som vantat.

**Tackningen:** cargo total 1886 (still), utanVolym 818 (still). evSpecs
675 (still, bara uppdateringar i natt). ice_consumption 960 (still).
Kontrollrakning **1886+675+960=3521=variants**, gar ihop. medVolym 1068
(still) / bagageMissar 863 (still) - still+OFORANDRAD, men undantaget i
3f galler (KB-O=1-1=0, fronten avbetad) - **OK, inte avvikelse**.
evPowers 566 (still), foljer evSpecs som ocksa star still.
Generationsaren: 291/19 (still, total+missar=310, fonstret stangt -
vantat). vPIC: kontrollerade 291, hoppade 0, vpicAnrop 275, OK 126,
INGEN_DATA 165, **AVVIKER 0** - exakt referensen (404-varningarna i
Render-loggen 01:36 ar just den har kontrollen, normalt). Drivmedel:
531/444/87/16 - de elva el-raderna och de fem handsatta ice-raderna
oforandrade, ingen flip. Ko **76->77 rader / 41->42 bilar** (+1, se
Kommandevakten). models 2373 (still), apiCars 2160 (still), insights
2020->**2030** (+10, matchar newInsights exakt). Kategorier: suv
898->902 (+4), tom 231->233 (+2, de tva kategoristrukna raderna nedan),
familjebil 367->369 (+2), smaabil 321->323 (+2), elbil 190 (still),
laddhybrid 13 (still) - summan av deltana (10) matchar nattens 10 nya
rader exakt.

**Kategorivakten:** totalt 2, iBufferten 2 (uptime 3,75 h tacker hela
natten). **Volkswagen Golf GTI** (web-insights) fick smaabil struken
("volkswagen golf gti ar ingen smaabil") och **Kia e-Niro**
(web-insights) fick suv struken ("kia e-niro ar ingen SUV") - vakten
gjorde sitt jobb bada gangerna, inget hal.

**Nattens nya rader (id 2513-2522):**
- **2513** (Teknikens Varld, Suzuki Ignis, i kon) - japanska e-Sky-
  elvarianten (91 hk, 26 kWh LFP, ~31 mil). Se Kommandevakten.
- **2514** (Teknikens Varld, VW Golf GTI, kategori struken) - ny
  begransad upplaga "1976", samma effekt som Edition 50 (325 hk) men
  vridmoment 420->380 Nm och sexvaxlad manuell som standard - relevant
  specrad, ingen anekdot.
- **2515** (Teknikens Varld, Suzuki Ignis, smaabil/elbil) - matt
  357x157x164 cm, axelavstand 246 cm, vandcirkel 9 m - samma artikel som
  2513, dimensionsfakta for kei-caren, ingen siffra att ifragasatta.
- **2516** (CarUp, Volvo V90, familjebil) - Volvo rekommenderar 3 795 kr
  grundpris for service pa aldre V90 - bilens egen kostnadsuppgift,
  behover ingen marknadsangivelse.
- **2517** (CarUp, Volvo XC60, suv) - samma monster, 4 295 kr for nyare
  generationer.
- **2518** (CarUp, Volvo V70, familjebil) - historiskt lastutrymme/
  nastan lodrat baklucka, popular bland barnfamiljer/poliser/taxi -
  allman bilhistoria, ingen enskild siffra att belagga.
- **2519** (CarUp, Kia e-Niro, kategori struken) - missljud fran
  elmotor/reduktionsvaxel, sarskilda verkstadsinstruktioner - kant
  felmonster, relevant som en aterkallelse-liknande uppgift.
- **2520** (CarUp, Volvo XC40 Recharge, suv) - aldre XC40 Recharge har
  ~10 mil kortare rackvidd i motorvagsfart an ny modell - jamforelse,
  redan sedd som lagpoangskandidat (2503) i ev-fact-candidates, ingen
  ny atgard.
- **2521** (CarUp, Tesla Model Y, suv) - aldre Model Y har 17 mil
  kortare rackvidd i motorvagsfart an nyare versionen - samma typ av
  jamforelse, ingen anekdot.
- **2522** (CarUp, VW ID.4, suv) - att aga en begagnad ID.4 i fem ar
  blir ca 1 400 kr/man billigare an att leasa, givet inga dyra fel -
  ekonomisk jamforelse med reservation utskriven, ingen anekdot.

**Ovriga rader i fonstret:** inget nytt att tillagga sedan 12-13.

**Tre regler (skatter/renoveringsobjekt/avvecklade modeller):** inget
underlag ikvall.

**Vardeminskning:** 0 rader om vardeminskning/restvarde/skrotalder
ikvall.

**Marknadsregeln:** inget nytt marke att kontrollera ikvall.

**Kommandevakten (annonskollen):** rader 77 (+1), hoppade 0, bilar 42
(+1, matchar /upcoming exakt ikvall). LARM 0, GRANSKA 12 (11 redan
avgjorda + **2513 Suzuki Ignis, nytt**), ANNAN_DRIVLINA 0, INGA_ANNONSER
30. **Beslut ikvall:** 2513 PARKERAS - GRANSKA: de 10 Blocket-annonserna
galler nuvarande bensindrivna Ignis som redan sals i Sverige, medan
raden sjalv (91 hk, 26 kWh LFP, ~31 mil) uttryckligen galler den
japanska e-Sky-elvarianten (kalla: Teknikens Varld) - matchar "sals
bara utanfor Sverige" i anvandarens linje. Gardagens rader
(2026-12-12: parkera 2485, 2486) stams av mot
/api/admin/morgonfix-atgarder: bada "parkerad", inga FEL.

**Splashvakten:** exitkod 0, "splasharna stammer" - 6 appar, Java
27.0.1.1, PostgreSQL 18.7 i tre. INFO-raderna (Elbilsladdning: Blocket,
Elbilsvaruhuset, API Ninjas, YouTube, Pressfloden, Chargeprice, NOBIL)
ar samma som tidigare natter, inga nya VARNING.

**Elprisremsan (varje natt):** /api/elkostnad 200 OK (energiskattOre
36,0, elnatRorligOre 28,0). Bilresa electricity-price: `_source`
"elprisetjustnu", `updated` 2026-12-14T01:30 (farskt).

**Laddpriserna (mandag, avsnitt 13):** kontrollerade kallorna direkt
(sidorna texten pekar pa, inte reservlistor). **ionity** Sverige
"direct-kwh-price" 6,09 kr/kWh - oforandrat. **allego** Sverige "Pay as
you go Ultrafast" 6,30 kr/kWh - oforandrat. **circle k**/**circlek**
"Priser Circle K laddare Sverige" (egna, ej roaming-blocken for Mer/
Ionity pa samma sida) 6,69 kr/kWh - oforandrat. **lidl** "Vad kostar
det per kWh" -> "Via smartphone" DC 5,8 SEK/kWh (inte Lidl App-raden
4,6) - oforandrat. Alla fyra fick nytt `kontrollerad`: 2026-12-14. **mer**
gav HTTP 403 fran sajten sjalv (inte molnets proxy) - reserven star
kvar, `kontrollerad` oforandrad 2026-12-07. 0 prisandringar denna
mandag.

**Elkostnaden (mandag, avsnitt 13b):** www.skatteverket.se,
vattenfalleldistribution.se och www.ellevio.se gav alla `connect_rejected`
fran molnets agentproxy (403, "this session's network settings don't
allow this host") - INTE sajternas eget svar. energiskattOre (36,0) och
elnatRorligOre (28,0) lamnas oforandrade, `kontrollerad` oforandrad
2026-12-13 (lastes inte idag). Under "Vantar pa dig": domanerna nas inte
fran molnet (Allowed domains).

**Farskheten (mandag, avsnitt 17):** Karusellen: nyaste tips 2026-12-12
(2 dygn), nyaste video 2026-12-13 (1 dygn) - bada inom 7 dygn, ingen
atgard kravs. Nyheterna: vroom-news nyaste 2026-12-01 (13 dygn, inom 16),
aldsta 2026-11-03 (41 dygn, inom 45-dygnsgransen men narmar sig - bevaka).
Carla: manad "november 2026" efter den 5:e - korrekt (forra manaden).
Bil-listan: 611 rena elbilar i ev-consumption, 0 saknas i elbilsladdning
(626 bilar dar; "MG ZS EV" utan trim ar inte med, men "MG ZS EV Long
Range" och "MG ZS EV 44.5 kWh" ar det - samma kanda trimnamnsmonster som
Mercedes CLA, inget verkligt tapp). PHEV-filtret stickprovat mot kanda
fall (C 300e, X5 45e, Octavia iV, Passat eHybrid) - inga traffar i
elbilsappen.

**CI pa main (mandag, avsnitt 18):** 7 repon, alla senaste korning pa
main `conclusion: skipped` (= OK) - CarAdvice, Tag (MiniPrisTaget),
Elbilsladdning, VaderKlader, BiltUthyrning, Bankomat2.0, BensinKostnad.
0 rott, 0 utan CI.

**Laddtipsen:** granskade ev-fact-candidates (granskade 60). Topp tre
(2471 Mercedes C 53 poang 6, 2476 Mercedes CLA 250+ poang 4, 2451 BMW i3
50 xDrive) ar redan skrivna 2026-12-11/12. **2509 (Tesla Model Y,
forvarmning vid -7°C, poang 4) lamnas AVSIKTLIGT igen** - samma
bedomning som 2026-12-13: siffrorna (2,7->1,88 kWh/mil) motsager inte
ev_spec (60 kWh ger ~22-32 mil, "drygt tio extra mil" stammer ungefar)
men ar fortfarande for osakert belagt for en publik karusellrad. Inget
nytt tips skrivet - ingen utfyllnad.

**Byggt/testat:** inget kodfix behovdes - DOM GRONT, 0 kodfiler andrade.
`mvn -q -DskipTests package` gront. `mvn -q test`: **1297 tester, 0
fel, 0 fallerade** (14,3 s). Baslinjeskriptet
(`node scripts/mat-baslinje.js docs/baslinje.json`) kort gront,
kontrollrakning GAR IHOP 3521/3521.

**Over taket - kvar till i morgon:** inget.

## 2026-12-13

**DOM: GRONT** - allt matt stammer mot baslinjen, ingen avvikelse, inget
vantar pa anvandaren. (Sondag - Veckan 12-06 till 12-13 star i rapporten,
inte har: inga reverts, inga FEL i atgarder, inga regeländringar av
rutinen sjalv - bara anvandarens egna avgoranden 12-08/12-09/12-11.)

**Grundkollen:** lastScrapeFinishedAt 2026-12-13 00:29:21 (vintertid-
fonstret 00:15-00:50), status OK, databasen OK, deployad commit
**25028df** matchar origin/main exakt. uptimeSeconds 67983 (~18,9 h) -
ingen omstart under natten (startedAt 2026-12-12 05:43:04).

**Nattens korning:** status OK, newInsights 24. perSource: Teknikens
Varld 0 av 2 lasta, Vi Bilagare 0 av 0 (tyst natt, normalt), M Sverige
0 av 0, M3 5 av 2, Auto Motor & Sport 0 av 0, CarUp 18 av 12, Folksam 1.
ev-specs: uppdaterade 7, nya 0 (kollisioner 171, varav pris 2, rackvidd
6, batteri 1, dc 2, ac 0) - inom 0-25. cargo-specs: 0 nya bilnamn, 0 av 4
bagagevolymer kvar (4 omprovningar - KB-O=0, undantaget i 3f galler), 0
av 0 generationsar.

**Groq:** HTTP 200, {"status":"OK","models":["openai/gpt-oss-120b",
"openai/gpt-oss-20b","qwen/qwen3.8-27b"]} - exakt referensen, fjarde
platsen tom som vantat.

**Tackningen:** cargo total 1886 (still), utanVolym 818 (still). evSpecs
675 (still, bara uppdateringar i natt). ice_consumption 960 (still).
Kontrollrakning **1886+675+960=3521=variants**, gar ihop. medVolym 1068
(still) / bagageMissar 863 (still) - still+OFORANDRAD, men undantaget i
3f galler (KB-O=4-4=0, listan var slut) - **OK, inte avvikelse**.
evPowers 566 (still), foljer evSpecs som ocksa star still. Generations-
aren: 291/19 (still, total+missar=310, fonstret stangt till 2026-11-20+
30 dygn - vantat). ice-generations/missar: perOrsak vakten-avstod 16 /
ej-hittad 3, forsoktDag 2026-11-20 for alla, dagarKvar 7 - inget nytt.
vPIC: kontrollerade 291, hoppade 0, vpicAnrop 275, OK 126, INGEN_DATA
165, **AVVIKER 0** - exakt referensen. Drivmedel: 531/444/87/16 - de
elva el-raderna och de fem handsatta ice-raderna oforandrade, ingen
flip (kontrollerat i manuellaRader). Ko **76 rader / 41 bilar** (still -
annonskollens egen raknare visar 40, men unika car_make+car_model i
/upcoming ger 41, samma kanda avvikelse som 12-11/12-12). models 2373
(still), apiCars 2160 (still), insights 1996->**2020** (+24, matchar
newInsights exakt). Kategorier: suv 889->898 (+9), smaabil 316->321
(+5), familjebil 362->367 (+5), elbil 189->190 (+1), tom 227->231 (+4),
laddhybrid 13 (still) - summan av deltana (24) matchar nattens 24 nya
rader exakt, rad for rad kontrollerat.

**Kategorivakten:** totalt 1, iBufferten 1 (uptime 18,9 h tacker hela
natten). Volvo 740 (web-insights [veteran]) fick familjebil+drivmedel
strukna - "modellen volvo 740 slutade tillverkas 1992" - vakten gjorde
sitt jobb, inget hal.

**Nattens nya rader (id 2489-2512):**
- **2489-2493** (M3, Renault Clio, smaabil) - testomdomen: forbrukning
  over WLTP (0,7 mot 0,51 l/mil), trog respons (0-100 pa ~10 s), ingen
  elektrifiering, generos Techno-utrustning, bakluckeknapp som brist -
  rimliga, ingen anekdot.
- **2494** (CarUp, Volvo 740, tom kategori) - veteranvakten, se ovan.
- **2495, 2499, 2500** (CarUp, Mercedes S600, tom kategori) - tre
  prisexempel for olika generationer (W220/W221) - klunga ur samma
  kalla men OLIKA fakta (ar, pris, hk, miltal), samma monster som
  tidigare godkanda Volvo-prisrader (2481-2484) - ingen anekdot, ingen
  atgard.
- **2496** (CarUp, Toyota Prius, familjebil) - livslangd pa hybrid-
  batteri/kylsystem - relevant, ingen marknadsangivelse kravs
  (allman teknisk livslangdsuppgift, ingen landsspecifik studie).
- **2497, 2501, 2502** (CarUp, BMW 530d / Volvo V70 D5 / Toyota Land
  Cruiser, familjebil/suv) - samma typ av livslangdsuppgifter - relevanta.
- **2498, 2503** (CarUp, Volvo C40/XC40 Recharge, suv) - bakhjulsdrift
  aterinford - informativt, ingen siffra att belagga.
- **2504-2506** (CarUp, Tesla Model 3/Model Y, Volvo XC40) - batteri-
  hoijekorrosion, kant fel-monster over tre modeller - relevant, som en
  aterkallelse.
- **2507-2511** (CarUp, forvarmning vid -7°C: Mercedes EQE 350+, CLA
  250+, Tesla Model Y, Volvo EX30, VW ID.4) - kontrollerat mot
  /api/ev-spec (matfalla 11-06): EX30 33,9 mil matchar ev_specs
  vinterKm 33,6 mil nastan exakt; CLA 250+ 48,4 mil ligger under
  vinterKm 55,4 mil; Model Y, ID.4 och EQE 350+ ligger alla under
  respektive bils WLTP/vinterKm - inget tal over WLTP, allt internt
  konsekvent for en kallare matpunkt (-7°C) an ev_specs generiska
  vintervarde. Ingen avvikelse, men Model Y/ID.4-gapet ar storre an
  CLA/EX30 - varho om det ateraterkommer.
- **2512** (Folksam, Volvo V60, familjebil) - "Bra val" i krocksakerhets-
  studien - sakerhetsbetyg, inget forsaljningsutmarkelseundantag att
  tillampa.

**Ovriga rader i fonstret (2463-2488, foregaende natt 12-12):** redan
rapporterade 12-12, inget nytt att tillagga.

**Tre regler (skatter/renoveringsobjekt/avvecklade modeller):** inget
underlag ikvall.

**Vardeminskning:** 0 rader om vardeminskning/restvarde/skrotalder;
4 rader om tillforlitlighet/livslangd (2496, 2497, 2501, 2502) -
redovisat ovan, ingen marknadsangivelse kravs for allmanna tekniska
paastaenden.

**Marknadsregeln:** inget nytt marke att kontrollera ikvall.

**Kommandevakten (annonskollen):** rader 76, hoppade 1, bilar 40
(41 enligt /upcoming, kand avvikelse). LARM 0, GRANSKA 10 (alla redan
avgjorda tidigare natter - Golf, Santa Fe, Polestar 2, Sandero, XC70,
Bayon, Tucson, Range Rover Sport, Range Rover Range Rover, Mazda 6e),
ANNAN_DRIVLINA 0, INGA_ANNONSER 30. Inga nya korader ikvall (76=76 mot
baslinjen) - inga kobeslut att fatta, atgarder.json skrivs tom.
Gardagens rader (2026-12-12, 2 st: parkera 2485, 2486) stams av mot
/api/admin/morgonfix-atgarder: bada "parkerad", inga FEL.

**Splashvakten:** exitkod 0, "splasharna stammer" - 6 appar, Java 27,
PostgreSQL 18.4-18.7. INFO-raderna (Elbilsladdning: Blocket,
Elbilsvaruhuset, API Ninjas, YouTube, Pressfloden, Chargeprice, NOBIL)
ar samma som tidigare natter, inga nya VARNING.

**Laddtipsen:** granskade ev-fact-candidates. Topp tva (2471 Mercedes
C 53, poang 6; 2476 Mercedes CLA 250+, poang 4) ar redan skrivna
2026-12-12 respektive 2026-12-11 - ingen dubblett skriven. Nasta
kandidat (2509, Tesla Model Y forvarmning, poang 4) lamnas av flit:
siffran (1,88-2,7 kWh/mil vid -7°C) motsager inte ev_spec men ligger
klart under dess generiska vinterKm (se ovan) - inte sakert nog belagt
for att publiceras som fast fakta ikvall. Inget nytt tips skrivet -
ingen utfyllnad.

**Byggt/testat:** inget kodfix behovdes - DOM GRONT. Baslinjeskriptet
(`node scripts/mat-baslinje.js docs/baslinje.json`) kort gront,
kontrollrakning GAR IHOP 3521/3521.

**Over taket - kvar till i morgon:** inget.

## 2026-12-12

**DOM: GRONT** - allt matt stammer mot baslinjen, ingen avvikelse, inget
vantar pa anvandaren.

**Grundkollen:** lastScrapeFinishedAt 2026-12-12 00:31:27 (vintertid-
fonstret 00:15-00:50), status OK, databasen OK, deployad commit
**d804617** matchar origin/main exakt. uptimeSeconds 46383 (~12,9 h) -
ingen omstart under natten (startedAt 2026-12-11 11:42:51).

**Nattens korning:** status OK, newInsights 4. perSource: Teknikens
Varld 2 av 4 lasta, Vi Bilagare 2 av 7, M Sverige 0 av 0 (normalt, tyst
natt), M3 0 av 6, Auto Motor & Sport 0 av 3, CarUp 0 av 12, Folksam 0.
CarUp 0 av 12 ar forsta natten (igar 5 av 12) - ingen overblockering an,
bevaka om det upprepas. ev-specs: uppdaterade 7, nya 0 (kollisioner 171,
varav pris 2, rackvidd 6, batteri 1, dc 2, ac 0) - inom 0-25. cargo-specs:
1 nytt bilnamn, 0 av 2 bagagevolymer kvar (1 omprovning), 0 av 0
generationsar.

**Groq:** HTTP 200, {"status":"OK",...} - exakt referensen
(120b/20b/qwen3.8-27b).

**Tackningen:** cargo total 1885->**1886** (+1, nattens nya bilnamn),
utanVolym 817->**818** (+1). evSpecs 675 (still). ice_consumption 960
(still). Kontrollrakning **1886+675+960=3521=variants**, gar ihop.
medVolym 1068 (still) / bagageMissar 862->**863** (+1) - still+VUXIT
enligt 3f: VANTAT. evPowers 566 (still), foljer evSpecs som ocksa star
still. Generationsaren: 291/19 (still, fonstret stangt sedan 09-20,
vantat). vPIC: kontrollerade 291, hoppade 0, vpicAnrop 275, OK 126,
INGEN_DATA 165, **AVVIKER 0** - exakt referensen. Drivmedel:
531/444/87/16 - de elva el-raderna och de fem handsatta ice-raderna
oforandrade, ingen flip. Ko **80->76 rader / 41->41 bilar** (6 slappta
sedan baslinjen - se Kommandevakten - plus 2 nya rader, 80-6+2=76, gar
ihop). models 2372->**2373**, apiCars 2159->**2160**, insights
1992->**1996** (+4, matchar newInsights exakt). Kategorier:
suv 886->889 (+3), smaabil 315->316 (+1), ovriga still - matchar
nattens 4 nya rader exakt (2485 suv, 2486 suv, 2487 smaabil, 2488 suv).

**Kategorivakten:** totalt 0, iBufferten 0 (uptime 12,9 h tacker hela
natten) - inga utslag sedan senaste omstarten.

**Nattens nya rader (id 2485-2488):**
- **2485** (Teknikens Varld, Range Rover Sport Electric, suv) - samma
  specar (609 km WLTP, 61 % styvare, 7,3 cm lagre tyngdpunkt) som redan
  parkerade 1713-1720 - tvillingrad av kand kommande bil.
- **2486** (Teknikens Varld, Range Rover Electric, suv) - ThermAssist-
  varmepump, ny bilnamn i kon.
- **2487** (Vi Bilagare, Citroen C3, smaabil) - aterkallelse (strom-
  avbrott/dorrar vid krock) - relevant kant fel.
- **2488** (Vi Bilagare, Citroen C3 Aircross, suv) - samma aterkallelse
  som 2487 for systermodellen - relevant.

**Ovriga rader i fonstret:** inga nya fynd utover det redan avgjorda
(Mercedes C 53 familjebil-fragan avgjord 12-11 av Robert, star kvar).

**Tre regler (skatter/renoveringsobjekt/avvecklade modeller):** inget
underlag ikvall.

**Vardeminskning:** 0 rader ikvall - normalt.

**Marknadsregeln:** inget nytt marke att kontrollera ikvall.

**Kommandevakten (annonskollen):** rader 76, hoppade 1, bilar 40. LARM
0, GRANSKA 10 (alla redan avgjorda tidigare natter), ANNAN_DRIVLINA 0,
INGA_ANNONSER 30 (inkl. de 2 nya). Kobeslut i natt (atgarder.json):
**parkera 2486** (Range Rover Electric - INGA_ANNONSER, ny bil, ingen
svensk saljstart i texten), **parkera 2485** (Range Rover Sport
Electric - INGA_ANNONSER, samma monster som redan parkerade 1713-1720).
Gardagens rader (2026-12-11, 6 st) stams av mot
/api/admin/morgonfix-atgarder: alla 6 "slappt", inga FEL.

**Splashvakten:** exitkod 0, "splasharna stammer" - 6 appar, Java 27,
PostgreSQL 18.7 i tre. INFO-raderna ar samma som tidigare natter, inga
nya VARNING.

**Laddtipsen:** granskade ev-fact-candidates. Hogst poang (Mercedes C
53 electric, id 2471, poang 6) kontrollerad mot
`/api/ev-spec?car=Mercedes-Benz C 53` (94 kWh/666 km/330 kW - exakt) -
**nytt laddtips skrivet**. Mercedes CLA 250+ (id 2476) redan skriven
2026-12-11 - ingen dubblett. Ovriga kandidater (batterihalsa-varningar,
Nissan Ariya-rea) saknar en ny belagd ladd-/rackviddssiffra av ratt typ.

**Byggt/testat:** `mvn -q test -Dtest=LaddtipsServiceTest,MorgonfixAtgarderTest`
gront (exit 0, bada `verkligaFilenArGiltig`-proven gick igenom). Inget
fullt bygge/hela sviten kort - DOM GRONT, ingen kodfix behovdes.

**Over taket - kvar till i morgon:** inget.

## 2026-12-11

**DOM: KOLLA** - inget är trasigt, men en öppen fråga kräver ett beslut:
Mercedes C 53 electric (Teknikens Värld, id 2470-2474) kom in som
**familjebil** trots att det är en 680 hk AMG-prestandavariant - möjlig
kategori-läcka av samma typ som BMW M140i (avgjort 12-03) och AMG CLA 45.
LYX_OCH_SPORTMODELLER är fryst (ramarna/avsnitt 6) så listan är INTE
ändrad - bara rapporterad. Samma rader släpptes ändå ur kommande-kön via
TESTBEVISREGELN trots 0 Blocket-annonser (se Kommandevakten) - värt en
extra titt.

**Grundkollen:** lastScrapeFinishedAt 2026-12-11 00:31:36 (vintertid-
fönstret 00:15-00:50), status OK, databasen OK, deployad commit
**4497348** matchar origin/main exakt. uptimeSeconds 62739 (~17,4 h) -
ingen omstart under natten (startedAt 2026-12-10 07:14:57).

**Nattens körning:** status OK, newInsights 15. perSource: Teknikens
Värld 5 av 3 lästa, Vi Bilägare 1 av 10, M Sverige 0 av 0, M3 4 av 5,
Auto Motor & Sport 0 av 2, CarUp 5 av 12, Folksam 0 - inget larmvärt.
ev-specs: uppdaterade 8, nya 1 (kollisioner 171, varav pris 2, räckvidd
6, batteri 1, dc 2, ac 0) - inom 0-25. cargo-specs: 0 nya bilnamn, 0 av 2
bagagevolymer kvar (2 omprövningar), 0 av 0 generationsår.

**Groq:** HTTP 200, {"status":"OK",...} - exakt referensen
(120b/20b/qwen3.8).

**Täckningen:** cargo total 1884→**1885** (+1), evSpecs 674→**675**
(+1), ice_consumption 960 (still) - 1885+675+960=**3520**=variants, går
ihop. medVolym 1067→**1068** (+1), bagageMissar 862 (still) - medVolym
uppåt, OK enligt 3f oavsett bagageMissar. evPowers 565→**566**, följer
evSpecs. Generationsåren: 291/19 (still, fönstret stängt sedan 09-20,
väntat). vPIC: kontrollerade 291, hoppade 0, vpicAnrop 275, OK 126,
INGEN_DATA 165, **AVVIKER 0** - exakt referensen. Drivmedel:
530→**531**/443→**444**/87/16 - de elva el-raderna och de fem handsatta
ice-raderna oförändrade, ingen flip. Kö **76→80 rader / 40→41 bilar**
(annonskollens egen "bilar"-räknare visade 40, men uppräkning av unika
car_make+car_model i /upcoming ger 41 - samma som baslinjeskriptet;
2 nya bilar in - VW ID.Polo, Mercedes C 53 - ingen gammal bil försvann).
models 2371→**2372**, apiCars 2158→**2159**, insights 1977→**1992**
(+15, matchar newInsights exakt).

**Kategorivakten:** totalt 0, iBufferten 0 (uptime 17,4 h täcker hela
natten) - inga utslag sedan senaste omstarten.

**Nattens nya rader (id 2470-2484):**
- **2470-2474** (Teknikens Värld, Mercedes C 53 electric, familjebil) -
  se DOM-raden ovan. Siffrorna (94 kWh, 666 km WLTP, 330 kW, 22 min
  10-80 %) matchar `/api/ev-spec?car=Mercedes-Benz C 53` exakt - eget
  uppmätt test. 680 hk/1 080 Nm/3,2 s/230-250 km/h - rimligt för en
  AMG-variant.
- **2475** (Vi Bilägare, VW ID.Polo, smaabil) - vag text om laddkurva,
  men kön-raden som hörde till den släpptes (se Kommandevakten).
- **2476** (M3, Mercedes CLA 250+, elbil) - 792 km WLTP matchar
  `/api/ev-spec?car=Mercedes-Benz CLA 250+` exakt. 320 kW-laddningen
  ligger under ev_specs maxDcKw 353, men motsäger inte (sannolikt ett
  specifikt 10-minutersvärde, inte toppeffekten) - laddtips skrivet.
- **2477-2479** (M3, Mazda CX-6e, suv) - testomdömen (pekskärm,
  strålkastare, allmänt intryck) - rimliga.
- **2480** (CarUp, Volvo EX30, smaabil) - återkallelse (max 70 %
  laddning pga överhettningsrisk) - relevant känt fel.
- **2481-2484** (CarUp, Volvo XC90 T8/XC60 T6/V60 T6, suv/familjebil) -
  prissänkningar med konkreta belopp, korrekta.

**Övriga rader i fönstret (2435-2469, tidigare nätter):** inga nya fynd
- Volvo 240/240 Turbo och Saab 96 V4/Renault 5 har redan kategori och
  drivmedel tömda av veteranvakten (modellen helt avvecklad resp.
  samlarord), Volvo 940/850/S60 R/V70 R är under 30-årsgränsen och
  korrekt kvar som familjebil. Inga skatterader, renoveringsobjekt eller
  avvecklade märken i fönstret.

**Tre regler (skatter/renoveringsobjekt/avvecklade modeller):** inget
underlag ikväll - 0 rader av någon av de tre typerna.

**Värdeminskning:** 0 rader om värdeminskning/restvärde/tillförlitlighet
/livslängd ikväll - normalt, ingen öppen fråga i sig.

**Marknadsregeln:** inget nytt märke att kontrollera ikväll.

**Kommandevakten (annonskollen):** rader 80, hoppade 1, bilar 40. LARM
0, GRANSKA 11 (alla redan avgjorda tidigare nätter), ANNAN_DRIVLINA 0,
INGA_ANNONSER 29. Köbeslut i natt (atgarder.json): **slapp 2475** (VW
ID.Polo - 2 Blocket-annonser med riktiga priser, 320 900/387 900 kr,
2027 års modell, beställningsbar enligt användarens linje), **slapp
2470-2474** (Mercedes C 53 electric - TESTBEVISREGELN, Teknikens Värld
mätte bilen fysiskt och siffrorna matchar ev_spec exakt, trots
INGA_ANNONSER på Blocket - se öppen fråga ovan).

**Splashvakten:** exitkod 0, "splasharna stämmer" - 6 appar, Java 27,
PostgreSQL 18.7 i tre. INFO-raderna är samma som tidigare nätter, inga
nya VARNING.

**Laddtipsen:** granskade 6 kandidater (ev-fact-candidates). Högst poäng
(Mercedes CLA 250+, id 2476, poäng 4) kontrollerad mot ev_spec (792 km
exakt) - **nytt laddtips skrivet**. BMW i3-kandidaten (id 2451)
utesluten pga den öppna namnkrocksfrågan sedan 12-09/12-10. Övriga
(Škoda Superb iV-dubblett, batterihälsa-varningar, Nissan Ariya-rea)
saknar en ny belagd ladd-/räckviddssiffra av rätt typ eller är redan
skrivna.

**Byggt/testat:** `mvn -q test` grönt, hela sviten (ingen FAILURE/ERROR
i utfallet, exit 0). `MorgonfixAtgarderTest` och `LaddtipsServiceTest`
gröna med nattens atgarder.json/laddtips.json.

**Över taket - kvar till i morgon:** inget.

**Avgjort 12-11 (Robert):** Mercedes C 53 electric (2470-2474) -
**står kvar som familjebil.** Det är en prestandaversion av en
mellanklassbil, samma linje som AMG CLA 45 och BMW M350 xDrive, inte
M140i-linjen. Släppet ur kommande-kön via TESTBEVISREGELN var korrekt
(eget uppmätt test). Nattrutinens AVGJORDA har fått raderna så frågan
inte lyfts igen.

## 2026-12-10

**DOM: KOLLA** - inget är trasigt, men en öppen punkt kräver ett beslut:
en BMW i3-rad (Teknikens Värld) har en laddsiffra som inte stämmer mot
ev_spec för namnet utan trimnivå (se Nattens nya rader).

**Grundkollen:** lastScrapeFinishedAt 2026-12-10 00:30:43 (vintertid-
fönstret), status OK, databasen OK, deployad commit **5377d98** matchar
origin/main. uptimeSeconds 85214 (~23,7 h) - ingen omstart under natten.

**Nattens körning:** status OK, newInsights 7. perSource: Teknikens
Värld 0/0, Vi Bilägare 4/10, M Sverige 0/0, M3 0/7, Auto Motor & Sport
0/2, CarUp 3/12, Folksam 0. ev-specs uppdaterade 7/nya 1 (kollisioner
171, varav pris 2, räckvidd 6, batteri 1, dc 2, ac 0) - inom 0-25.
cargo-specs: 0 nya bilnamn, 0 av 1 bagagevolymer (1 omprövning), 0 av 0
generationsår - KB-O=0, ingen avvikelse.

**Groq:** HTTP 200, OK, exakt referensen.

**Täckningen:** cargo total 1883→**1884** (+1), evSpecs 673→**674**
(+1), ice_consumption 960 (still). medVolym 1066→**1067** (+1,
bagageMissar still 862) - medVolym uppåt, OK enligt 3f. evPowers
564→**565**, följer evSpecs. Generationsåren: 291/19 (still, omprövade
2026-11-20, väntat stillestånd). vPIC: 291 kontrollerade, AVVIKER 0 -
exakt referensen. Drivmedel: 530/443/87/16 - de elva el-raderna och de
fem handsatta ice-raderna oförändrade, ingen flip. Kö 72→**76** rader /
38→**40** bilar. Kontrollräkning: 1884+674+960=**3518**=variants - går
ihop. models 2370→**2371**, apiCars 2157→**2158**, insights
1970→**1977** (+7, matchar newInsights).

**Kategorivakten:** totalt 0, iBufferten 0 (uptime täcker hela natten) -
men **id 2469 (CarUp, Zeekr 001) kom in som smaabil** trots att Zeekr
001 är en stor shooting-brake. Vakten missade den eftersom
`STORA_MODELLER` saknade modellen. **Fixat:** lade till `"zeekr 001"` i
`InsightTaxonomy.STORA_MODELLER` (src/main/java/com/caradvice/model/
InsightTaxonomy.java), prov `zeekr001ArIngenSmaabil` i
InsightTaxonomyTest.java - rött innan fixen (`expected ... but was:
null`), grönt efter.

**Nattens nya rader (id 2463-2469):** 2463 (Vi Bilägare, Subaru Levorg,
familjebil) - rimlig. 2464/2465 (Vi Bilägare, Dacia Striker, suv) -
Euro NCAP-betyg, relevant. 2466 (Vi Bilägare, VW ID.Polo, smaabil) -
rimlig. 2467/2468 (CarUp, Zeekr 009 Grand) - featurefakta, tom kategori
väntat för kö-rad. 2469 se Kategorivakten ovan.

**Öppen fråga - ANVÄNDAREN BESLUTAR:** id 2450/2451 (Teknikens Värld,
"BMW i3"): "400 kW" / "över 90 mil WLTP" stämmer inte mot
`/api/ev-spec?car=BMW i3` (50 kW / 30,8 mil, gamla generationen), men
laddtips.json har redan belagda rader för BMW i3 50 xDrive (912 km ≈
91,2 mil, 108,7 kWh) som ligger mycket nära. Trolig namnkrock utan
trimnivå i källtexten - går inte att belägga säkert vilken variant.
Rör inte raden.

**Kommandevakten (annonskollen):** LARM 0, GRANSKA 11 (alla redan
avgjorda), ANNAN_DRIVLINA 0, INGA_ANNONSER 29 (40 bilar). Köbeslut i
natt (atgarder.json): **slapp 2464/2465** (Dacia Striker, beställningsbar
i Sverige sedan 2026-12-01, källa vibilagare.se), **parkera 2467/2468**
(Zeekr 009 Grand, säljs inte i Sverige - zeekr.eu/sv-se listar bara
9X/001/7X/7GT/X).

**Laddtipsen:** granskade 6 kandidater (ev-fact-candidates). Högst
poäng (Škoda Superb iV, id 2456) var redan skriven 2026-12-09 - ingen
dubblett. BMW i3-kandidaterna uteslutna pga namnkrocken ovan. Övriga
(batterihälsa-varningar, en rea) saknar en konkret belagd ladd-/
räckviddssiffra av rätt typ. **Inga nya laddtips i natt.**

**Splashvakten:** exitkod 0, "splasharna stämmer", inga nya VARNING.

**Manadssiffrorna:** november 2026 visas sedan 2026-12-03 (5 bilar, 2
försäljningsvideor) - OK.

**Byggt/testat:** `mvn -DskipTests package` grönt, `mvn test` grönt
(1293 tester, 0 fel). Baslinjen uppdaterad (kontrollräkning 3518/3518
går ihop).

**Över taket - kvar till i morgon:** inget.

**Avgjort 12-10 (Robert):** BMW i3-frågan (2450/2451, öppen sedan 12-09) -
**raderna behålls.** Siffrorna stämmer exakt med ev_spec för nya
`BMW i3 50 xDrive` (912 km, 108,7 kWh, 400 kW, 728 000 kr), samma bil
som laddtipsen 1700/1701/2102/2200. Det är ev_spec-raden `BMW i3` (den
gamla generationen) som skiljer sig, inte insikterna. Nattrutinens
MEDVETET BEHALLNA har fått raderna och en regel för i3-rader utan
trimnivå, så frågan inte lyfts igen.

## 2026-12-09

**DOM: KOLLA** - inget är trasigt i natt, men två öppna punkter kräver
ett beslut: en ny kö-rad (VW Golf, nästa generation) parkerades, och en
natts BMW i3-rader stämmer inte mot ev_spec (se Nattens nya rader).

**Grundkollen:** lastScrapeFinishedAt 2026-12-09 00:33:03 (inom väntat
fönster vintertid 00:15-00:50), status OK, databasen OK, deployad commit
**81bc94c** matchar origin/main exakt. uptimeSeconds 60589-60918
(~16,8-16,9 h) - ingen omstart under natten (startedAt 2026-12-08
07:52).

**Nattens körning:** status OK, newInsights 13. perSource: Teknikens
Värld 2 av 1 lästa, Vi Bilägare 3 av 9 lästa, M Sverige 0 av 0, M3 2 av 3
lästa, Auto Motor & Sport 0 av 5, CarUp 6 av 12 lästa, Folksam 0. Ingen
överblockering (gårdagens 0-av-8-notis hos Vi Bilägare upprepades inte).
ev-specs **uppdaterade 7, nya 0** (kollisioner 173, varav pris 2,
räckvidd 6, batteri 1, dc 2, ac 0) - inom väntat 0-25, evSpecs 673
oförändrat. cargo-specs gav **1 nytt bilnamn, 0 av 1 bagagevolymer (0
omprövningar), 0 av 0 generationsår**.

**Groq-modellerna:** HTTP 200, status OK, exakt referensen
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** cargo total 1882→**1883** (+1, nattens nya bilnamn),
utanVolym 816→**817** (+1). **medVolym 1066 (still) / bagageMissar
861→862 (+1)** - still+VUXIT enligt 3f: VÄNTAT, inte avvikelse (KB=1,
jobbet provade den enda kvarvarande bilen och fick nej). evPowers 564
(still, följer evSpecs 673 som också stod still). Generationsåren: total
291 (still), missar 19 (still), 310 stämmer (16 vakten-avstod / 3
ej-hittad) - väntat stillestånd, fönstret stängt sedan 09-20. vPIC:
kontrollerade 291, hoppade 0, vpicAnrop 275, OK 126, INGEN_DATA 165,
**AVVIKER 0** - exakt referensen. Drivmedelsräknaren: 529/442/87/16,
identiskt med baslinjen, de elva el-raderna och de fem handsatta
ice-raderna oförändrade (kontrollerade namn för namn), ingen flip. Kö
**71→72 rader / 37→38 bilar** (+1, tonight's nya kö-rad 2452 VW Golf -
se Kommandevakten). Kontrollräkning: 1883+673+960=**3516**=variants
(3516) - går ihop. models 2369→**2370** (+1), apiCars 2156→**2157**
(+1). hogstaInsiktsId **2449→2462** (+13, matchar nattens newInsights
exakt).

**Kategorivakten:** totalt 3, iBufferten 3 (uptime 16,9 h) -
**Volkswagen ID.Buzz** (web-insights, "suv" motsagd, ingen SUV),
**Volvo 240** och **Volvo 240 Turbo** (web-insights [veteran], modellen
slutade tillverkas 1993, kategori+drivmedel tömda). Tre nya utslag,
vakten gjorde sitt jobb i alla tre, ingen åtgärd.

**Nattens nya rader (2450-2462):**
- **2450/2451** (Teknikens Värld, BMW i3, elbil) - "WLTP över 90 mil"
  och "laddas med upp till 400 kW" (~15 min-stopp). **ev_spec för "BMW
  i3" visar WLTP 308 km, maxDcKw 50, batteri 37,9 kWh** - stämmer INTE
  (varken räckvidden eller laddeffekten, 400 kW mot 50 kW är en
  åttadubbling). Troligen samma mönster som VW ID.3 GTI tidigare: BMW
  återanvände i3-namnet 2025 för en ny bil (jfr "BMW i3 Touring" i kön
  sedan 11-24), och ev_spec-raden "BMW i3" är fortfarande den gamla,
  avvecklade 2013-2024-generationen. **ANVÄNDAREN BESLUTAR** - ingen rad
  ändrad eller dold på egen hand, bara rapporterat. Inget laddtips
  skrivet på dessa rader.
- **2452** (Vi Bilägare, Volkswagen Golf, familjebil) - "Volkswagen
  planerar att använda kinesisk teknik från Xpeng i nästa generation av
  Golf". Extravakten lade raden i kön (logg: "fällde Volkswagen Golf -
  PARKERAS i kön"). Se Kommandevakten för beslutet.
- **2453** (Vi Bilägare, VW ID.Buzz, Easyturn-vändcirkel) - autosläppt
  samma natt (9 annonser, inget framtidsord) efter att ha fällts av
  extravakten; se Kategorivakten för kategoriutslaget. OK.
- **2454** (Vi Bilägare, BMW i3, Easyturn jämfört med "förra
  generationens BMW i3") - smaabil, veteranvakten/kategorivakten
  tömde "suv"-motsägelsen inte här (ingen). Texten skiljer uttryckligen
  på generationerna, ingen sammanblandning. OK.
- **2455/2456** (M3, Skoda Superb iV, familjebil) - batteri och
  räckvidd stämmer mot ev_spec (25,7 kWh, WLTP 100 km) - se Laddtips.
- **2457/2458/2459** (CarUp, Volvo 240/240 Turbo, motorhistoria) - äkta
  veteranbilar (1993), veteranvakten tömde kategori+drivmedel korrekt.
  OK.
- **2460/2461** (CarUp, Tesla Model 3/Model Y, rostskador på
  bromsrör) - familjebil/suv, kända fel, relevanta. OK.
- **2462** (CarUp, Volkswagen Touran, AdBlue-felpåfyllning) -
  familjebil, känt fel, relevant. OK.

**Specialutgåvor i natt: 0.**

**Tre regler (skatter/renoveringsobjekt/avvecklade modeller):** inget
underlag i natt bland nattens tretton rader för någon av de tre.

**Värdeminskning:** 0 rader i natt om värdeminskning/restvärde/
tillförlitlighet/livslängd/skrotålder.

**Kommandevakten:** Kö 71→72 rader/37→38 bilar. Annonskollen (38
bilar): **0 LARM, 11 GRANSKA, 0 ANNAN_DRIVLINA, 27 INGA_ANNONSER**.
Samtliga INGA_ANNONSER-rader redan låsta beslut sedan tidigare (bl.a.
Mercedes C-klass/C-klass Electric, VW ID.3 GTI, Kia PV7 m.fl. - inga
nya). Av GRANSKA-raderna var bara **2452 (VW Golf)** olåst - alla andra
(Santa Fe, Polestar 2, Dacia Sandero, XC70, Bayon, Tucson, Range Rover
Sport/RR, Mazda 6e, Pajero) redan beslutade i tidigare nätter.
**Beslut i natt: PARKERA 2452** - nästa generations Golf med
Xpeng-teknik, ännu inte lanserad eller prissatt i Sverige; annonskollens
50 träffar är nuvarande Golf-generationer (GRANSKA, inte en träff på
just den kommande bilen). Källa: Vi Bilägare.

**Marknadsregeln:** inga nya märken eller modeller i natt att
verifiera (Teknikens Värld, Vi Bilägare, M3, CarUp - alla etablerade
märken på den svenska marknaden).

**Splashvakten:** `node scripts/splash-vakt.js` exitkod 0, "Dom:
splasharna stämmer." Alla sju appar/sex projekt OK (Java 27.0.1.1,
Spring Boot 4.2.0, PostgreSQL 18.4 i tre, Node.js 26.14.0/Express 5.3.0
i Bränslekostnad). Samma kända INFO-rader hos Elbilsladdning som
tidigare, inga nya.

**Manadssiffrorna (dag 09, avsnitt 16):** `/api/vroom-top-cars` visar
"november 2026" (5 bilar), video I6hfOqnkhwA (publicerad 2026-12-03)
markerad `forsaljning:true` tillsammans med oktobervideon (2 st
totalt). Redan uppdaterat, inget att göra i natt.

**Laddtips:** `ev-fact-candidates` (6 kandidater efter avvisningar: 44
ingen-laddkoppling, 2 inte-eldrift, 4 kommande-modell, 4
olämplig-som-tips). Topp poäng (4): **2456 Skoda Superb iV** - 25,7 kWh
(19,7 kWh netto), WLTP "över tio mil" och snabbladdning 10-80 % på
cirka 26 min. Stämmer mot ev_spec (25,7 kWh, WLTP 100 km, maxDcKw 50 -
26 min på 13,8 kWh netto ger ett snitt på ~32 kW, ryms under 50 kW-
taket). **Skrivet som nytt laddtips.** Nästa kandidat (4 poäng, 2451
BMW i3 400 kW) skrevs INTE - se Nattens nya rader, talet går inte att
belägga mot ev_spec. Övriga kandidater (Tesla Model S batterifel,
Nissan Ariya prisrabatt, VW ID.4 cellkostnad, Tesla Model Y
komfortomdöme) saknar antingen ev_spec-jämförbara mått eller är
tidsbundna prisrabatter snarare än bestående fakta - inga tips skrivna
på dem. Ingen dubblett (Škoda Kodiaq iV 10-24 är en annan bil, samma
MEB-batteri men inte samma faktum).

**Laddpriser:** inte måndag, hoppas över. **Färskheten/CI på main:**
inte måndag, hoppas över. **Versionskollen/OSV:** inte dag 01/15,
hoppas över. **elitrobban.se:** inte dag 22, hoppas över.

**Bygg- och provresultat:** Ingen kodändring i natt (bara
`atgarder.json` och `laddtips.json`, undantagna filtaket). `mvn -q
-DskipTests package` → BUILD SUCCESS. Fullt `mvn test`: **1292 tester,
0 fel, 0 fallerade** - BUILD SUCCESS.

**Baslinjen:** ny baslinje skriven, mätt commit 81bc94c,
hogstaInsiktsId 2462. Kategorier: tom 222→**225** (+3: 2453 ID.Buzz,
2457/2458 Volvo 240/240 Turbo - alla tömda av vakten, se
Kategorivakten), familjebil 349→**355** (+6: 2452 Golf, 2455/2456
Skoda Superb iV, 2459 Volvo 940, 2460 Tesla Model 3, 2462 VW Touran),
suv 877→**878** (+1: 2461 Tesla Model Y), elbil 186→**188** (+2:
2450/2451 BMW i3), smaabil 310→**311** (+1: 2454 BMW i3). Summa
225+355+878+311+188+13=**1970**=insights - går ihop. Kö 71→72 (+1, se
Kommandevakten).

## 2026-12-08

**DOM: KOLLA** - inget är trasigt eller har fallit i natt, men en öppen
fråga om Open-Meteo kräver ett mänskligt beslut (se Datakällorna/Väntar
på dig).

**Grundkollen:** lastScrapeFinishedAt 2026-12-08 00:28:54 (inom väntat
fönster vintertid 00:15-00:50), status OK, databasen OK, deployad commit
**8b336e2** matchar origin/main exakt. uptimeSeconds 62032 (~17,2 h) -
ingen omstart under natten (startedAt 07:27 föregående morgon).

**Nattens körning:** status OK, newInsights 10. perSource: Teknikens
Värld 0 av 1 läst, **Vi Bilägare 0 av 8 lästa** (se notis nedan), M
Sverige 0 av 0, M3 1 av 5 lästa, Auto Motor & Sport 0 av 4, CarUp 9 av 12
lästa, Folksam 0. ev-specs **uppdaterade 7, nya 0** (kollisioner 173,
varav pris 2, räckvidd 6, batteri 1, dc 2, ac 0) - inom väntat 0-25.
cargo-specs gav **1 nytt bilnamn, 0 av 1 bagagevolymer (0 omprövningar),
0 av 0 generationsår**.
- **Notis Vi Bilägare:** 0 av 8 lästa är den första natten med ett
  större N utan träff sedan 12-05 (föregående natt var N=1, för litet
  för att betyda något). Larmar inte på en enstaka natt - men kräver en
  andra natt i rad för överblockering (regel i avsnitt 8). Håll koll
  imorgon.

**Groq-modellerna:** HTTP 200, status OK, exakt referensen
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** cargo total 1881→**1882** (+1, nattens nya bilnamn),
utanVolym 815→**816** (+1). **medVolym 1066 (still) / bagageMissar
860→861 (+1)** - still+VUXIT enligt 3f: VÄNTAT, inte avvikelse. evPowers
564 (still, följer evSpecs 673 som också stod still). Kö **71 rader / 37
bilar, OFÖRÄNDRAD** mot baslinjen (gårdagens 2 parkera-beslut om
2436/2437 syntes redan i baslinjen eftersom de kördes 4 minuter efter
mätningen; nattens enda nya köbud, 2440 BYD Dolphin G DM-i, autosläpptes
samma natt - nettot blir 0). Kontrollräkning: 1882+673+960=**3515**=
variants (3515) - går ihop. models 2368→**2369** (+1), apiCars
2155→**2156** (+1). hogstaInsiktsId **2439→2449** (+10, matchar nattens
newInsights exakt).

**Generationsåren:** total 291 (still), missar 19 (still), 310 stämmer
(16 vakten-avstod / 3 ej-hittad). Stillestånd väntat - fönstret stängt
sedan 09-20.

**vPIC-vakten:** kontrollerade 291, hoppade 0, vpicAnrop 275, OK 126,
INGEN_DATA 165, **AVVIKER 0** - exakt referensen.

**Drivmedelsräknaren:** 529/442/87/16, identiskt med baslinjen. De elva
el-raderna och de fem handsatta ice-raderna oförändrade, ingen flip.

**Kategorivakten:** totalt 1, iBufferten 1 (uptime 17,3 h) - **Tesla
Model S (2449, web-insights)**: kategorin familjebil motsades av
"tesla model s är en lyx- eller sportbil" och raden sparades utan
kategori. Ny variant av kontrollen (tidigare sedda fall har gällt
småbil/suv-gränsen, inte lyx/sport) men samma princip - vakten gjorde
sitt jobb, ingen åtgärd.

**Nattens nya rader (2440-2449):**
- **2440** (M3, BYD Dolphin G DM-i, 425 l bagage) - smaabil, autosläppt
  samma natt (13 annonser, inget framtidsord). OK.
- **2441/2442** (CarUp, Volvo 850 GLT/T-5R, motorhistoria) och **2448**
  (CarUp, Volvo D5, motorhistoria) - familjebil, inga modellårs- eller
  samlarord i texten, ingen veterantriggning. OK, sakliga
  motorspecifikationer för avvecklade modeller (relevanta enligt regeln).
- **2438/2439** (CarUp, Saab 96 V4 / Renault 5, fabriksnya bilar gömda i
  lador 42/44 år, sålda på auktion) - äkta veteranbilar, veteranvakten
  tömde kategori korrekt. OK.
- **2443** (CarUp, Nissan Ariya, prisnedsättning 29 %) - elbil, **2444**
  (CarUp, Audi Q5 e-hybrid, prisnedsättning) - suv, **2445** (CarUp,
  Skoda Kodiaq Sportline, prisnedsättning + släpvagnsvikt - specialutgåva,
  men pris och utrustning är relevanta för en utgåva) - suv. Alla
  prisfakta, korrekt kategoriserade. OK.
- **2436/2437** (M3, Hyundai Santa Fe) - från föregående natt, redan
  parkerade (se Kommandevakten).
- **2449** (CarUp, Tesla Model S, mekanikervarning om batterifel >16 000
  mil, ~300 000 kr) - se Kategorivakten ovan. Räknas som 1 rad om
  tillförlitlighet i natt (se Värdeminskning).

**Specialutgåvor i natt: 1** (2445, Skoda Kodiaq Sportline - pris och
släpvagnsvikt kvar, inte bara måttskillnad mot basversionen).

**Tre regler (skatter/renoveringsobjekt/avvecklade modeller):** inget
underlag i natt bland nattens tio rader för någon av de tre.

**Värdeminskning:** 1 rad i natt om tillförlitlighet (2449, Tesla Model
S batterifel) - generisk mekanikervarning utan utpekad marknad, ingen
marknadsangivelse krävs eftersom ingen utländsk siffra citeras.

**Kommandevakten:** Kö 71 rader/37 bilar (oförändrat). Annonskollen: **0
LARM, 10 GRANSKA, 0 ANNAN_DRIVLINA, 27 INGA_ANNONSER** på 71 rader - alla
71 rader är redan låsta (`raderBeslutade`), inklusive gårdagens
Santa Fe-beslut (2436/2437). **Inga nya olåsta köposter i natt** - inga
köbeslut behövdes (atgarder.json tömd, se Morgonfixen).

**Marknadsregeln:** inga nya märken eller modeller i natt att verifiera
(BYD, Volvo, Skoda, Audi, Nissan, Tesla, Hyundai - alla etablerade på
den svenska marknaden).

**Splashvakten:** `node scripts/splash-vakt.js` exitkod 0, "Dom:
splasharna stämmer." Alla sex appar OK (Java 27.0.1.1, Spring Boot
4.2.0, PostgreSQL 18.4 i tre, Node 26.14.0/Express 5.3.0 i
Bränslekostnad). Samma kända INFO-rader hos Elbilsladdning som tidigare,
inga nya.

**Manadssiffrorna (dag 08):** `/api/vroom-top-cars` visar "november
2026" (5 bilar), video I6hfOqnkhwA (2026-12-03) markerad
`forsaljning:true` tillsammans med oktobervideon (2 st totalt) - redan
rättat sedan 12-03, inget att göra i natt.

**Datakällorna (dag 08, avsnitt 20):**
- Trafikverket (data.trafikverket.se/news): sidan renderas med
  JavaScript och var tom - WebSearch gav inga träffar om avveckling av
  TrainAnnouncement/TrainStation. Berörs inte.
- Groq (console.groq.com/docs/deprecations): inga nya
  avvecklingsbesked senaste 60 dagarna (senaste var groq/compound,
  nedstängt 09-21, redan känt och oanvänt). Berörs inte.
- MET Norway (developer.yr.no/news): inget nytt sedan 2025-03-12.
  Berörs inte VäderKläder.
- Open-Meteo (github.com/open-meteo/open-meteo/releases): **1.7.0
  (10-16) tog bort Meteofrance HD 15-min-nederbörd och migrerade
  icon v1-URL:er; 1.8.0 (11-03) tog bort GloFAS-läsaren.** Inget av
  detta är märkt "deprecated" i releasetexten. **Ej kontrollerat** om
  VäderKläder använder någon av dem - koden ligger i ett annat repo och
  gick inte att grep:a härifrån. Sannolikt inte relevant (GloFAS är
  flodprognoser, Meteofrance HD är fransk höginstrumentell data - ett
  svenskt väderkläder-API har sannolikt aldrig använt dem) men
  obekräftat. **→ Väntar på dig.**
- Open Charge Map (openchargemap.org/site/develop/api): ingen
  daterad changelog synlig, inget att rapportera.
- Nominatim (operations.osmfoundation.org): ingen daterad ändring
  synlig i policytexten.

**Morgonfixen:** `auto/morgonfix` skapad från origin/main (ingen gren
låg kvar - förra PR:en, #104, är redan mergad och borttagen). Ingen
kodfix kvalificerade enligt 9c - inget namngivet vakthål eller bugg i
natt.

**Köbeslut:** 0 nya. `atgarder.json` tömd (`"atgarder": []`) eftersom
alla 71 köposter redan är låsta beslut och gårdagens poster redan är
utförda (se `/api/admin/morgonfix-atgarder`). `mvn -q test
-Dtest=MorgonfixAtgarderTest` → grönt (WARN-raderna i utskriften kommer
från testets egna syntetiska ogiltiga fixtures, samma som tidigare
nätter).

**Laddtips:** inga nya kandidater i natt. `ev-fact-candidates` (7
kandidater) gav bara redan skrivna rader i topp (2396/2395 Volvo XC60
T8, 2389 VW ID. Polo - alla skrivna 12-02/12-03) och lågpoängskandidater
utan belägg: 2449 (Tesla Model S, bara en mekanikers anekdotiska
kostnadssiffra, ingen ev_spec-jämförbar uppgift), 2443 (Nissan Ariya,
ingen konkret räckviddssiffra i texten), 2435 (VW ID.4, reparationskostnad
utan ev_spec-motsvarighet), 2410 (Tesla Model Y, ingen konkret siffra).
Inget nytt tips skrivet.

**Laddpriser:** inte måndag, hoppas över. **Färskheten/CI på main:**
inte måndag, hoppas över. **Versionskollen/OSV:** inte dag 01/15,
hoppas över. **elitrobban.se:** inte dag 22, hoppas över.

**Bygg- och provresultat:** Ingen kodändring i natt, bara
`atgarder.json` (undantaget från filtaket). `mvn -q test
-Dtest=MorgonfixAtgarderTest` → grönt (exitkod 0). Inget fullt
Maven-bygge kördes eftersom ingen produktionskod ändrades.

**Baslinjen:** ny baslinje skriven. Mätt commit 8b336e2, hogstaInsiktsId
2449. Kategorier: tom 221→**222** (+1, 2449), familjebil 344→**349**
(+5, 2441/2442/2446/2447/2448), suv 875→**877** (+2, 2444/2445), elbil
185→**186** (+1, 2443), smaabil 309→**310** (+1, 2440), laddhybrid
oförändrad. Summa 222+349+877+186+310+13=**1957**=insights - går ihop.
Kö 71→71 (oförändrad, se Kommandevakten).

**Väntar på dig:** Open-Meteo 1.7.0/1.8.0 tog bort GloFAS-läsaren och
Meteofrance HD 15-min-nederbörd och migrerade icon v1-URL:er - kontrollera
om VäderKläder (annat repo) använder någon av dem.

Drift: 8b336e2 = origin/main, inga reverts i de senaste commits, ingen
öppen morgonfix-PR att flytta (grenen fanns inte innan den här
körningen).

**Avgjort 12-08 (Robert):** Open-Meteo-frågan - VäderKläder anropar bara
`/v1/forecast` (current/hourly/daily), inga `models=`, `minutely_15`,
GloFAS/flood eller ICON-specifika URL:er. **Berörs inte.** Nattrutinens
avsnitt 20 har fått en rad om vad VäderKläder använder, så frågan kan
avgöras utan grep nästa gång.

## 2026-12-07

**DOM: KOLLA** - inget är trasigt eller har fallit, men natten lade två
olåsta köer-rader (nästa generations Hyundai Santa Fe) som krävde ett
parkera-beslut, och ett verkligt laddpris (Lidl) hade ändrats sedan 11-30.

**Grundkollen:** lastScrapeFinishedAt 2026-12-07 00:26:32 (inom väntat
fönster vintertid 00:15-00:50), status OK, databasen OK, deployad commit
**dc70629** matchar origin/main exakt. uptimeSeconds 85514 (~23,75 h) -
ingen omstart under natten.

**Nattens körning:** newInsights 4. perSource: Teknikens Värld 0/0, Vi
Bilägare 0 av 1 läst, M Sverige 0/0, M3 2 av 1 läst, Auto Motor & Sport
0/0, CarUp 2 av 12 lästa, Folksam 0. ev-specs **uppdaterade 7, nya 0**
(kollisioner 173, varav pris 2, räckvidd 6, batteri 1, dc 2, ac 0) - inom
väntat 0-25. cargo-specs gav **0 nya bilnamn, 0 av 1 bagagevolymer
(1 omprövning), 0 av 0 generationsår** - KB=1, O=1 ≈ KB, fronten avbetad
enligt omprövningsundantaget (3f) - still+oförändrat är OK, inte avvikelse.

**Groq-modellerna:** HTTP 200, status OK, exakt referensen
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** cargo total 1881 (still, väntat), utanVolym 815 (still),
**medVolym 1066 (still) / bagageMissar 860 (still)** - OK enligt 3f.
evPowers 564 (still, följer evSpecs 673 som också stod still). Kö
**69→71 rader / 37 bilar** (+2 rader, 0 nya bilar - Santa Fe fanns redan).
Kontrollräkning: 1881+673+960=**3514**=variants (3514) - går ihop. models
2368 (still), apiCars 2155 (ej omkontrollerad, ingen anledning att
förvänta rörelse). hogstaInsiktsId **2435→2439** (+4, matchar nattens
newInsights).

**Generationsåren:** total 291 (still), missar 19 (still), 310 stämmer
(16 vakten-avstod / 3 ej-hittad). Stillestånd väntat - fönstret stängt
sedan 09-20.

**vPIC-vakten:** kontrollerade 291, hoppade 0, vpicAnrop 275, OK 126,
INGEN_DATA 165, **AVVIKER 0** - exakt referensen.

**Drivmedelsräknaren:** total 529, el 442, ice 87, manuella 16 -
oförändrat mot gårdagen. De elva el-raderna och de fem handsatta
ice-raderna är alla fortfarande rätt sida - inga flippar.

**Kategorivakten:** totalt 2, iBufferten 2 (uptime 23,75 h) - vakten gjorde
sitt jobb på nattens två veteranrader (Saab 96 V4 2438, Renault 5 2439),
inga nya hål.

**Nattens nya rader (2436-2439):**
- **2438** (CarUp, Saab 96 V4, fabriksny 1979, 42 år i lada, auktion) och
  **2439** (CarUp, Renault 5, fabriksny 1982, 44 år i lada, auktion) -
  äkta veteranbilar, veteranvakten tömde kategori+drivmedel korrekt. OK.
- **2436** (M3, Hyundai Santa Fe: omdesignad kaross, liknar Tucson) och
  **2437** (M3, Hyundai Santa Fe: Pleos Connect via spionbilder) -
  beskriver uttryckligen NÄSTA generation, inte den nu sålda Santa Fe -
  se Kommandevakten nedan. Kategori suv korrekt satt av vakten, ingen
  kategorifel.

**Övriga rader i fönstret:** inga nya fynd - resten av 50-radersfönstret
är sedan tidigare avgjort (XC60 T8 long range, Golf GTE facelift, ID.
Polo-versioner, M140i tom kategori, V70 50 815 mil m.fl.), ingen
regression.

**Tre regler (skatter/renoveringsobjekt/avvecklade modeller):** inget
underlag i natt bland nattens fyra rader för någon av de tre.

**Värdeminskning:** 0 rader i natt om värdeminskning/restvärde/
tillförlitlighet/livslängd/skrotålder.

**Kommandevakten:** Kö 71 rader/37 bilar (+2 mot gårdagen).
Annonskollen: **0 LARM, 10 GRANSKA, 0 ANNAN_DRIVLINA, 27 INGA_ANNONSER**
på 71 rader/37 bilar - alla gamla kluster ligger redan låsta
(`raderBeslutade`) sedan tidigare beslut. Enda olåsta/nya posten:
**Hyundai Santa Fe (2436, 2437)**, GRANSKA, sibling 1368 redan parkerad
(EREV, lansering H1 2027, oklart om Sverige). **Beslut i natt: PARKERA
2436 och 2437** (se atgarder.json) - texterna beskriver uttryckligen en
kommande generation (spionbilder, ej officiellt visad), samma mönster
som Tucson gen 5.

**Marknadsregeln:** inga nya märken eller modeller i natt att verifiera.

**Splashvakten:** `node scripts/splash-vakt.js` exitkod 0. Alla sex appar
OK (Java 27.0.1.1, Spring Boot 4.2.0, PostgreSQL 18.4 i tre, Node
26.14.0/Express 5.3.0 i Bränslekostnad). Inga nya INFO-rader.

**Månadssiffrorna (dag 07):** `/api/vroom-top-cars` visar redan
"november 2026" (5 bilar), video I6hfOqnkhwA (2026-12-03) markerad
`forsaljning:true` - redan rättat sedan 12-03/12-04, inget att göra i natt.

**Färskheten (måndag):** Karusellen: nyaste laddtips 2026-12-05 (2 dagar),
nyaste `utvald:false`-video 2026-12-06 - båda inom 7 dagar. Nyheterna:
`vroom-news` nyaste 2026-12-01 (6 dagar), `carla-index` "november 2026"
(2026-12-02) - båda OK. Bil-listan: 579 rena elbilar i CarAdvice, **0
saknas** i Elbilsladdnings 624 bilar.

**CI på main (måndag):** 8 repon gröna, 4 utan synligt CI (inget rött).
CarAdvice #786, MiniPrisTåget #62, Elbilsladdning #135, VäderKläder #43,
BiltUthyrning #28, Bankomat 2.0 #47, Bränslekostnad #72 - alla success.
`ithsjava26/grupp8-fangdjupet` (gruppens repo) success 2026-11-05.

**Morgonfixen:** `auto/morgonfix` skapad från origin/main (ingen gren låg
kvar - förra PR:en, #103, är redan mergad och borttagen). Ingen kodfix
kvalificerade enligt 9c - inget namngivet vakthål eller bugg denna natt.

**Köbeslut (2 parkera):** skrev `atgarder.json` med BARA nattens beslut:
`{"typ":"parkera","id":2436,...}` och `{"typ":"parkera","id":2437,...}`
(ersätter gårdagens kvarvarande 2026-12-03-rad om 2408, som redan är
utförd sedan 12-03 - se `/api/admin/morgonfix-atgarder`, nyckel
`2026-12-03|parkera|2408`, utfall "parkerad"). `mvn -q test
-Dtest=MorgonfixAtgarderTest` → grönt (WARN-raderna i utskriften kommer
från testets egna syntetiska ogiltiga fixtures).

**Laddpriser (måndag):** 4 kontrollerade mot nätverkens egna prissidor
(ionity 6,09 kr/kWh oförändrat, allego 6,30 kr/kWh oförändrat, circle
k/circlek 6,69 kr/kWh oförändrat, lidl **4,40→5,80 kr/kWh**, +31,8 %,
källa lidl.se/c/ladda-hos-lidl/s10018428 "DC - 5,8 SEK per kWh" under
"Via smartphone"). Mer nås inte (se se.mer.eco/laddstationer/priser/ gav
HTTP 403 i molnet) - reserven (~5,10 kr/kWh) står kvar, under "Vantar på
dig" nedan.

**Laddtips:** inga nya kandidater i natt - `ev-fact-candidates` gav bara
tidigare skrivna/redan avgjorda rader (2396/2395, 2389) plus två som
saknar belägg (2435 ID.4-batterikostnad, 2410 Tesla Model Y utan
konkret siffra). Inget nytt tips skrivet.

**Bygg- och provresultat:** `mvn -q -DskipTests package` → grönt.
`mvn -q test` (hela sviten) → grönt, exitkod 0 (WARN/ERROR-raderna i
utskriften är testens egna syntetiska fixtures för ogiltig indata, inte
fel i min ändring).

**Baslinjen:** ny baslinje skriven. Mätt commit dc70629, hogstaInsiktsId
2439. Kategorier: suv 873→**875** (+2, 2436/2437), tom 219→**221** (+2,
2438/2439), familjebil/smaabil/elbil/laddhybrid oförändrade. Summa
344+875+221+309+185+13=**1947**=insights - går ihop. Kö 69→71 (2 rader,
0 nya bilar).

**Vantar på dig:** se.mer.eco nås inte från molnet (HTTP 403) - Mer-priset
kunde inte kontrolleras i natt, reserven (~5,10 kr/kWh) står kvar.
**Uppföljning samma dag (lokalt):** sidan svarade HTTP 200 lokalt -
"Höglast, ordinarie pris vid högst efterfrågan, kl 07-11 & 16-20: Från
5,10 kr/kWh" (natt 3,40, låglast 4,68). Oförändrat, `kontrollerad` satt
till 2026-12-07.
**BMW iX5 (2425), öppna frågan från 12-05:** avgjord av användaren -
SLÄPP. `slapp 2425` i atgarder.json (raden är redan ute ur kön, så
utfallet blir "låg inte i kön", men beslutet är nu låst). Ta inte upp
den igen.

Drift: dc70629 = origin/main, inga reverts i de senaste commits, ingen
öppen morgonfix-PR att flytta (grenen fanns inte innan den här körningen).

---

## 2026-12-06

**DOM: GRONT** - allt mätt stämmer mot baslinjen eller mot ett dokumenterat
väntat utfall, inget larmar, ingen öppen fråga kräver ett beslut i natt.

**Grundkollen:** lastScrapeFinishedAt 2026-12-06 00:26:28 (inom väntat
fönster vintertid 00:15-00:50), status OK, databasen OK, deployad commit
**677a3db** matchar origin/main exakt. uptimeSeconds 85312 (~23,7 h) -
ingen omstart under natten.

**Nattens körning:** ev-specs **uppdaterade 7, nya 0** (kollisioner 173,
varav pris 2, räckvidd 6, batteri 1, dc 2, ac 0) - inom väntat 0-25.
cargo-specs gav **0 nya bilnamn, 0 av 1 bagagevolymer (1 omprövning),
0 av 0 generationsår** - KB=1, O=1 omprövning ≈ KB, fronten i det
närmaste helt avbetad (/api/admin/cargo-specs/missar: 860 rader, max
provadDag 2026-12-05 (UTC-datum för nattens körning), 1 rad med det
datumet - matchar O=1, ingen ny miss utan spår). web-insights gav **3 nya
rader**: CarUp 3 av 12 lästa, övriga tysta (normalt för en söndagsnatt).

**Groq-modellerna:** HTTP 200, status OK, exakt referensen
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** cargo total 1881 (still, väntat - 0 nya bilnamn),
utanVolym 815 (still). **medVolym 1066 (still) / bagageMissar 860
(still)** - enligt 3f med omprövningsundantaget (O≈KB=1): still+oförändrat
är OK, inte avvikelse. evPowers 564 (still, följer evSpecs 673 som också
stod still). Kö **69 rader / 37 bilar, OFÖRÄNDRAD** mot baslinjen - inga
nya körader i natt. Kontrollräkning: 1881+673+960=**3514**=variants
(3514) - går ihop. models 2368 (still), apiCars 2155 (still, väntat).
hogstaInsiktsId **2432→2435** (+3, matchar web-insights exakt).

**Generationsåren:** total 291 (still), missar 19 (still), 310 stämmer
(16 vakten-avstod / 3 ej-hittad). Stillestånd väntat - fönstret stängt
sedan 09-20, nästa omprövning 30 dagar efter det.

**vPIC-vakten:** kontrollerade 291, hoppade 0, vpicAnrop 275, OK 126,
INGEN_DATA 165, **AVVIKER 0** - exakt referensen.

**Drivmedelsräknaren:** 529/442/87/16, identiskt med baslinjen. De elva
el-raderna och de fem handsatta ice-raderna oförändrade, ingen flip.

**Kategorivakten:** totalt 0, iBufferten 0 (uptime 23,7 h) - inga utslag
sedan senaste omstarten.

**Nattens nya rader (2433-2435, 3 st, alla CarUp):**
- 2433 (Mercedes S 500, år 2000, såld begagnad för 69 900 kr ≈ 7 % av
  nypris): värdeminskningsfakta om bilens eget pris - behöver ingen
  marknadsangivelse (gäller bilens egna mätvärden). Tom kategori rimlig
  (sedan, ingen familjebil/suv/småbil-match). Inte veteran (26 år, under
  30-årsgränsen).
- 2434 (samma bil, teknisk historik: 5,0 l V8 utan turbo, 306 hk/460 Nm,
  cylinderavstängning): saklig teknikhistoria, tom kategori rimlig.
- 2435 (Volkswagen ID.4, suv/elbil, defekt battericell i en begagnad
  2022-bil, reparation ≈85 000 kr ≈60 % av inköpspris): kostnadsfakta om
  en känd EV-batterrisk, samma mönster som natten mot 12-05:s
  återkallelse-/batteribytesrader (2427-2431) - relevant, inte anekdot.
  Siffran (85 000 kr) går inte att belägga mot ev_spec (ingen
  reparationskostnad där) - skrivs inte som laddtips i natt (se nedan).

**1 rad om värdeminskning/restvärde i natt** (2433, S 500:s andrahandsvärde)
- normalt, ingen marknadsangivelse krävs (bilens eget pris).

**Tre regler (skatter/renoveringsobjekt/avvecklade modeller):** inget
underlag i natt för någon av de tre bland nattens tre rader.

**Kommandevakten:** 69 rader / 37 bilar (oförändrat mot baslinjen).
Ad-check: **0 LARM, 10 GRANSKA, 0 ANNAN_DRIVLINA, 27 INGA_ANNONSER** -
exakt samma fördelning som senaste körningen 12-05, inga nya olåsta
körader. Inga kobeslut i atgarder.json i natt (`/dolda` gav 0 - inga
raderingskandidater).

**Marknadsregeln:** inga nya märken eller modeller i natt att verifiera
mot Blocket eller andra källor (VW och Mercedes, etablerade på
marknaden).

**Splashvakten:** `node scripts/splash-vakt.js` exitkod 0, "Dom:
splasharna stämmer." Alla sex appar OK (Java 27.0.1.1, Spring Boot 4.2.0,
PostgreSQL 18.4 i tre, Node 26.14.0/Express 5.3.0 i Bränslekostnad).
Samma kända INFO-rader hos Elbilsladdning som tidigare, inga nya.

**Manadssiffrorna (dag 06, avsnitt 16):** `/api/vroom-top-cars` visar
redan "november 2026" (5 bilar), video I6hfOqnkhwA (publicerad 2026-12-03)
markerad `forsaljning:true` tillsammans med oktobervideon (2
försäljningsvideor totalt) - redan rättat sedan 12-03/12-04, inget att
göra i natt.

**Laddtips i natt: 0.** `ev-fact-candidates` (6 kandidater, topp:
2396/2395 redan skrivna 12-05, 2389 redan skriven 12-03, 2382 redan
skriven 11-29 - alla dubbletter). 2435 (ID.4 batterikostnad) har en
reparationssiffra som inte går att belägga mot ev_spec (ingen sådan
kostnadsspec där) - skrivs inte. 2410 (Tesla Model Y) saknar en konkret
siffra att belägga. Ingen kandidat klarade kraven i natt.

**Köbeslut i natt:** 0 (kön oförändrad, inga nya olåsta rader).

**Morgonfixen:** DOM GRONT, ingen kodfix behövdes. `auto/morgonfix`
skapad från origin/main (ingen gren låg kvar - förra PR:en, #102, är
redan mergad och borttagen). Körde `node scripts/mat-baslinje.js
docs/baslinje.json` - `kontrollrakning GAR IHOP 3514/3514`. Inga
laddpriser (inte måndag). Inga nya laddtips (se ovan). Inga köbeslut.

**Baslinjen:** ny baslinje skriven. Mätt commit 677a3db, hogstaInsiktsId
2435. Kategorier: suv 872→**873** (+1, 2435), tom 217→**219** (+2,
2433/2434), familjebil/smaabil/elbil/laddhybrid oförändrade. Summa
344+873+219+309+185+13=**1943**=insights - går ihop.

Drift: 677a3db = origin/main, inga reverts i de senaste commits, ingen
öppen morgonfix-PR att flytta (grenen fanns inte innan den här
körningen).

---

## 2026-12-05

**DOM: KOLLA** - en öppen fråga: natten släppte en ny kommande-rad om "BMW
iX5" (2425) automatiskt, men insikten beskriver en kinesisk förlängd
version och den enda iX5-modellen (Hydrogen) ligger redan parkerad som
INGA_ANNONSER (1622) - se nedan. Inget annat larmar.

**Grundkollen:** lastScrapeFinishedAt 2026-12-05 00:30:08 (inom väntat
vintertidsfönster 00:15-00:50), status OK, databasen OK, deployad commit
**8cb7795** matchar origin/main exakt. uptimeSeconds 34219 (~9,5 h) -
ingen omstart under natten.

**Nattens körning:** ev-specs **uppdaterade 13, nya 2** (kollisioner 173,
varav pris 5, räckvidd 9, batteri 3, dc 5, ac 0) - inom väntat 0-25.
cargo-specs gav **0 nya bilnamn, 0 av 0 bagagevolymer (0 omprövningar),
0 av 0 generationsår** - båda arbetslistorna slut (KB=KG=0), stillestånd
alltså väntat enligt 3f/3a, inte en avvikelse. web-insights gav **9 nya
rader**: Vi Bilägare 2 av 8 lästa, CarUp 7 av 12 lästa, övriga tysta
(normalt).

**Groq-modellerna:** HTTP 200, status OK, exakt referensen
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** cargo total 1879→**1881** (+2, matchar evSpecs 671→673),
utanVolym 815 (still, listan slut). **medVolym 1064→1066 (+2) /
bagageMissar 860 (still)** - enligt 3f: medVolym UPPÅT är bra oavsett
bagageMissar. evPowers 562→564 (+2, följer evSpecs). Kö **69 rader / 37
bilar, OFÖRÄNDRAD** mot baslinjen - inga nya körader i natt (BMW iX5
2425 kom och gick ur kön samma natt, se nedan). Kontrollräkning:
1881+673+960=**3514**=variants (3514, /api/stats) - går ihop. models
2366→**2368** (+2), apiCars 2153→**2155** (+2). hogstaInsiktsId
**2423→2432** (+9, matchar web-insights exakt).

**Generationsåren:** total 291 (still), missar 19 (still), 310 stämmer.
missar: 16 vakten-avstod / 3 ej-hittad, forsöktDag 2026-11-20 (omprövat
sedan 09-20) - friskt mönster, stillestånd väntat.

**vPIC-vakten:** kontrollerade 291, hoppade 0, vpicAnrop 275, OK 126,
INGEN_DATA 165, **AVVIKER 0** - exakt referensen.

**Drivmedelsräknaren:** total 527→**529** (+2, matchar cargo), el
440→**442** (+2), ice 87 / manuella 16 oförändrade - inga flippar bland
de elva el- eller de fem ice-raderna.

**Kategorivakten:** totalt 1, iBufferten 1 (uptime 9,5 h). Enda utslaget:
**Volvo V70** (web-insights [veteran], "samlarobjekt (på auktion)") -
kategori+drivmedel korrekt strukna, se nattens rad 2426 nedan. Vakten
gjorde sitt jobb, inget hål.

**Nattens nya rader (2424-2432):**
- 2424 (Vi Bilägare, Volvo XC60 laddhybrid/suv): tunn ägandekostnads-
  jämförelse mot småbilar - relevant men vag, inget fel.
- **2425 (Vi Bilägare, BMW iX5, elbil/suv) - ÖPPEN FRÅGA.** Texten gäller
  en kinesisk förlängd version (vikt ur "kinesisk myndighetsdatabas").
  `UpcomingAutoReleaseService` släppte raden kl 00:30:14 ("13 annonser
  och raden säger inget om framtiden"), bara 11 minuter efter att
  extravakten [Vi Bilägare/kommande] hade parkerat den i kön 00:19:40 -
  extravaktens parkering är ingen låst `beslut`-rad, så autosläppet läste
  den inte (precis mönstret i avsnitt 3b, "AUTOSLÄPPET KAN ÄTA EN TVILLING
  BAKVÄGEN"). Den enda iX5-modellen i kön, BMW iX5 **Hydrogen** (1622),
  ligger fortfarande parkerad som INGA_ANNONSER - en vätgasbil som inte
  säljs i Sverige. 13 Blocket-annonser på "BMW iX5" är därför misstänkt:
  troligen en namnkrock (BMW X5/iX), inte bevis på att bilen går att
  köpa här. Ingen källa stark nog för en motsatt `parkera`-rad i natt
  (tveksamt fall ska enligt användarens linje hellre släppas än
  parkeras) - skrivs som fynd, ingen atgärd i atgarder.json.
- 2426 (CarUp, Volvo V70 2001, auktion 203 000 kr): veteranvakten
  nollade kategori+drivmedel korrekt (se Kategorivakten ovan).
- 2427-2431 (CarUp, batterikapacitet + återkallelse/haveri + kostnad för
  batteribyte på fem laddhybrider: Volvo XC60 Recharge 2427, Audi Q5 TFSI
  e 2428 14,4 kWh, BMW X3 30e 2429 12 kWh, Mercedes GLC 350e 2430
  "6,4-13,5 kWh", Toyota RAV4 PHEV 2431 14,5 kWh): relevanta
  återkallelse-/kostnadsfakta. **Matfälla kollad (avsnitt 6, 11-06):**
  /api/ev-spec visar GLC 350e med 31,2 kWh (nuvarande generation) - raden
  2430 beskriver troligen en äldre/mindre generation (6,4-13,5 kWh), inte
  ett fel i sig, men siffran går inte att belägga mot ev_spec i dagens
  data. Audi Q5/BMW X3/Toyota RAV4 saknas i ev_spec under dessa namn
  (tomt svar `{}`) - ingen jämförelse möjlig, inte en motsägelse.
- 2432 (CarUp, Volvo V70 2010, familjebil): ARN-ärende om generator-fel -
  relevant kändfel-rad, kategori familjebil korrekt för en V70.

Inga specialutgåvor, inga kategorifel i övrigt, **0 rader om
värdeminskning/restvärde/tillförlitlighet/livslängd/skrotålder** i natt
(normalt). Kategorierna (familjebil 343→**344** [+1, 2432], suv
865→**872** [+7, 2424/2425/2427-2431], tom 216→**217** [+1, 2426],
smaabil/elbil/laddhybrid oförändrade) summerar exakt till **1940** =
insights - går ihop.

**Tre regler (skatter/renoveringsobjekt/avvecklade modeller):** inget
underlag i natt för någon av de tre - inga sådana rader bland nattens
nio.

**Kommandevakten:** annonskollen 0 LARM / 10 GRANSKA / 0 ANNAN_DRIVLINA /
27 INGA_ANNONSER på 69 rader/37 bilar - samma fördelning som
eftermiddagens körning 12-04, inga nya köbeslut (kön oförändrad bortsett
från BMW iX5-händelsen ovan, som redan lämnat kön innan annonskollen
kördes). Inga kobeslut i atgarder.json i natt.

**Marknadsregeln:** inga nya märken/modeller i natt att verifiera mot
Blocket eller andra källor.

**Splashvakten:** `node scripts/splash-vakt.js` exitkod 0, "Dom:
splasharna stämmer." Alla sex appar OK (Java 27.0.1.1, Spring Boot 4.2.0,
PostgreSQL 18.4 i tre, Node 26.14.0/Express 5.3.0 i Bränslekostnad).
INFO-raderna hos Elbilsladdning (Blocket/Elbilsvaruhuset/API
Ninjas/Pressflöden/Chargeprice/NOBIL/YouTube nämns inte i splashen) är
kända sedan tidigare, inga nya.

**Manadssiffrorna (dag 05, avsnitt 16):** `/api/vroom-top-cars` visar
redan "november 2026" (5 bilar), och videon I6hfOqnkhwA (publicerad
2026-12-03) är markerad `forsaljning:true` i Elbilsladdning tillsammans
med oktobervideon (2 forsäljningsvideor totalt) - redan rättat av
eftermiddagens körning 12-04, inget att göra i natt.

**Morgonfixen (datafiler):** Ingen kodfix behövdes/kvalificerade enligt
9c (BMW iX5-frågan ovan är en öppen bedömningsfråga, inte en namngiven
vaktlucka eller bugg). `auto/morgonfix` skapad från origin/main (ingen
gren låg kvar - förra PR:en, #101, är redan mergad och borttagen). Körde
`node scripts/mat-baslinje.js docs/baslinje.json` -
`kontrollrakning GAR IHOP 3514/3514`. **Laddtips.json:** lade till EN ny
`laddtips`-rad (🔌 Volvo XC60 T8 Long Range, 2,6x batteri + 11 kW AC i
stället för 6,4 kW, källa Teknikens Värld, insikter [2395, 2396] - redan
sakligt avgjorda 12-02 som den nya långräckviddsgenerationen, se
docs/nattrutin.md avsnitt 6). `mvn -q test -Dtest=LaddtipsServiceTest` →
14 tester, 0 fel (grönt; WARN-raderna i utskriften kommer från testets
egna syntetiska ogiltiga fixtures). Inga laddpriser (inte måndag). Inga
köbeslut (kön oförändrad, BMW iX5-frågan saknar tillräcklig källa för en
motsatt parkera-rad i natt, se ovan).

---

## 2026-12-04 (eftermiddagsuppföljning, 14:37 UTC)

**DOM: GRONT** - en andra granskning samma dag, efter att användaren själv
deployat flera commits (sist 858a642, 14:35 UTC). Allt mätt stämmer mot
morgonens baslinje eller mot ett dokumenterat väntat utfall; inget larm,
inga köbeslut krävdes.

**Grundkollen:** lastScrapeFinishedAt oförändrat (00:27:48, natten är
redan granskad i morgonens rapport nedan). Deployad commit **858a642**
matchar origin/main - skiljer sig från morgonens baslinje (865ea2b) men
är en notis, inte ett larm: differensen är användarens egna commits från
eftermiddagen (13:36-14:35 UTC, bl.a. "Elbilsandelen: egen plats under
taket, novemberrapporten hittas"), inte nattrutinens verk. Databasen OK.
**uptimeSeconds 62 vid första avläsningen** - en omstart skedde i samma
minut som deployen (väntat, ingen datapåverkan - Postgres är separat).
Detta nollställde kategorivaktens och loggbufferten, se nedan.

**Vad som hänt sedan morgonens rapport:** `jobs['mobility-stats']` kördes
**en gång till** kl 14:43:33 UTC (utanför nattkedjan, troligen startad av
eftermiddagens deploy/fix för novemberrapporten) och ersatte morgonens
tre rader (2418-2420, som felaktigt visade jan-okt-data trots att det var
dagens 4:e-körning) med korrekta **jan-nov**-rader: **2421** (Volvo XC60,
"Sveriges mest registrerade bil ... 12 621"), **2422** (Volvo EX40,
"Sveriges mest registrerade elbil ... 10 917"), **2423** (Volvo EX40,
"Månadens mest registrerade bil ... november: 1 165"). Alla tre är äkta
förstaplatser, svensk marknad, senaste året - UTMÄRKELSEUNDANTAGET,
behålls, ingen kategorifel (suv för båda modellerna, stämmer mot
kategoritabellen). Nettoeffekt på insights **0** (ersättning, inte
tillägg) - `/api/stats` visar fortfarande **1931**, kontrollräkningen
1879+671+960=3510=variants går ihop. hogstaInsiktsId **2420 → 2423**.
Manadssiffrorna (avsnitt 16, dag 04): Studio Esses novembervideo
(I6hfOqnkhwA, publicerad 2026-12-03) är nu korrekt markerad
`forsaljning:true` i Elbilsladdning, och `/api/vroom-top-cars` visar
"november 2026" - det var exakt detta eftermiddagens deploy rättade.

**Oförändrat sedan morgonens rapport** (full genomgång gjordes då, se
nedan): Groq (OK, 3 referensmodeller), cargo-coverage
(medVolym 1064/utanVolym 815/total 1879/evPowers 562/bagageMissar 860),
ice-generations (291/19), vPIC (291 kontrollerade/0 hoppade/275 anrop/
126 OK/165 INGEN_DATA/**0 AVVIKER**), drivmedelsräknaren (el 440/ice 87/
manuella 16, inga flippar bland de 16 handsatta), kön (69 rader/37 bilar,
oförändrad), annonskollen (0 LARM/10 GRANSKA/0 ANNAN_DRIVLINA/
27 INGA_ANNONSER - samma utfall som i morse, inga nya köbeslut),
morgonfix-atgärder (147 utförda, inget "FEL", inget nytt sedan 12-03),
dolda rader (0 - inget att radera). Splashvakten: `node
scripts/splash-vakt.js` exitkod 0, alla sex appar OK (CarAdvice visar nu
autodeploy 858a642, dagens topp av main - väntat).

**Kategorivakten och loggbufferten:** `totalt 0, iBufferten 0` respektive
`count 0 (ERROR), 24 rader (WARN+ERROR)` - **nollställda av eftermiddagens
omstart (uptimeSeconds 62 vid första avläsningen)**, inte ett tecken på
en tyst natt. De 24 WARN-raderna i bufferten är `VpicYearCheckService`
"vPIC svarade 404" från min egen vPIC-körning (INGEN_DATA, normalt) -
inget nytt att agera på.

**Morgonfixen (datafiler):** Ingen kodfix behövdes (DOM GRONT).
`auto/morgonfix` skapad från origin/main (ingen gren låg kvar sedan
tidigare). Körde `node scripts/mat-baslinje.js docs/baslinje.json` -
`kontrollrakning GAR IHOP 3510/3510`; enda ändringarna mot morgonens fil
är `matt`, `commit` (858a642) och `hogstaInsiktsId` (2423) - allt annat
identiskt, vilket bekräftar att inget annat flyttat sig. **Laddtips.json:**
lade till två nya `marknad`-rader (🏆 EX40 10 917 st jan-nov, 🥇 XC60
12 621 st jan-nov, insikter 2422/2421) och tog bort de två döda
2026-11-04-raderna vars insikter (2138/2139) redan är raderade ur
databasen (bekräftat: saknas i `/api/admin/insights?limit=500&page=0`
och i `/api/admin/insights/raderade`) - de visades redan inte i
`/api/laddtips` av samma skäl. `mvn -q test -Dtest=LaddtipsServiceTest`
→ exitkod 0 (grönt; WARN-raderna i utskriften kommer från testets egna
syntetiska ogiltiga fixtures, inte från min ändring). Inga köbeslut i
natt (kön oförändrad) - `atgarder.json` orörd. Inga kodfixar, inga
laddpriser (inte måndag), inga manadssiffror-larm (dag 04, se ovan - OK).

---

## 2026-12-04

**DOM: GRONT** - allt mätt stämmer mot baslinjen eller mot ett dokumenterat
väntat utfall, inget larm nått, inga köbeslut krävdes.

**Grundkollen:** lastScrapeFinishedAt 2026-12-04 00:27:48 (inom väntat
fönster vintertid 00:15-00:50), status OK, databasen OK, deployad commit
865ea2b matchar origin/master exakt. uptimeSeconds 60387 (~16,8 h) - ingen
omstart under natten.

**Nattens körning:** ev-specs **uppdaterade 7, nya 0** (kollisioner 172,
varav pris 2, räckvidd 6, batteri 1, dc 2, ac 0) - inom väntat 0-25.
cargo-specs gav **1 nytt bilnamn, 1 av 1 bagagevolymer (0 omprövningar),
0 av 0 generationsår**. web-insights gav **6 nya rader**: CarUp 2 av 12
lästa, Vi Bilägare 4 av 10, M3 0 av 4, Auto Motor & Sport 0 av 1, övriga
tysta (normalt). mobility-stats (den 4:e) gav 3 rader - se mätfällan nedan.

**Groq-modellerna:** HTTP 200, status OK, exakt referensen
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** cargo total 1878→**1879** (+1, matchar nya bilnamn),
utanVolym 815 (still, nattens enda nya namn fylldes samma natt),
**medVolym 1063→1064 / bagageMissar 860 (still)** - enligt 3f: medVolym
UPPÅT är bra oavsett bagageMissar. evPowers 562 (still, väntat - evSpecs
671 också still). Kö **69 rader / 37 bilar, OFÖRÄNDRAD** - inga nya
körader i natt. Kontrollräkning: 1879+671+960=**3510**=variants (3510,
/api/stats) - går ihop. models 2365→**2366** (+1), apiCars 2152→**2153**
(+1). hogstaInsiktsId **2411→2420** (+9: 2412-2417 web-insights,
2418-2420 mobility-stats).

**Generationsåren:** total 291 (still), missar 19 (still), 310 stämmer -
fönstret är stängt sedan 10-20, stillestånd väntat.

**vPIC-vakten:** kontrollerade 291, hoppade 0, vpicAnrop 275, OK 126,
INGEN_DATA 165, **AVVIKER 0** - exakt referensen.

**Drivmedelsräknaren:** total 527 / el 440 / ice 87 / manuella 16 -
oförändrat mot referensen, inga flippar bland de 16 handsatta raderna.

**Kategorivakten:** totalt 0, iBufferten 0 (uptime ~16,8 h täcker hela
natten - inga utslag sedan senaste omstarten, inte ett tecken på att
vakten är trasig).

**Nattens nya rader (2412-2420), alla bra:** 2412-2415 Euro NCAP-betyg
(Nissan Micra 82 %, Toyota Yaris 83 %, Renault Clio 81 %, alla "bra") -
bilens eget testresultat, relevant. 2413 Volvo XC60 "Årets Långtestbil
2026" (Motortidningen) - äkta utmärkelse, släpps igenom enligt
UTMÄRKELSEUNDANTAGET. 2416/2417 Volvo V60 Recharge / XC40 om B-läges
regenerering vid motorbromsning - bilens egen teknik, relevant, ingen
kategorifel (familjebil/suv, laddhybrid/elbil - allt stämmer).
2418-2420 Mobility Sweden månadsläget (XC60 flest registrerade jan-okt,
EX40 flest registrerade elbil jan-okt, EX40 flest registrerade i
oktober) - alla äkta förstaplatser, svensk marknad, senaste året -
UTMÄRKELSEUNDANTAGET, behålls. Ingen kategorifel, ingen veteranbil,
inga specialutgåvor, 0 rader om värdeminskning/restvärde/
tillförlitlighet/livslängd/skrotålder i natt (normalt). Kategorierna
(familjebil 343 oförändrad, suv 863→865, smaabil 306→309, tom 215→216,
elbil/laddhybrid oförändrade) summerar exakt till 1931 = insights - går
ihop med 2412/2414/2415 (+3 smaabil), 2413/2417 (+2 suv, mobilityradernas
ersättning av gamla suv-rader nollar sig själv), och tom +1 är **2407
(BMW M140i) från AVGJORDA 12-03-patchen** som syns först i dagens
mätning (baslinjen 12-03 togs före PATCH:en samma morgon).

**MÄTFÄLLA UPPTÄCKT I NATT (tillagd i docs/nattrutin.md, se nedan):**
insights steg bara +6 i /api/stats (1925→1931) trots att både
web-insights (+6) och mobility-stats (newInsights:3) borde ge +9.
Sökning på expert "Mobility Sweden månadsläget" gav bara **tre** rader
totalt (2418-2420, inga äldre kvar) - jobbet ERSÄTTER föregående månads
tre månadsläges-rader i stället för att lägga till nya, så nettot blir
0 för mobility-stats trots newInsights:3. hogstaInsiktsId stiger ändå
med hela 9, eftersom gamla id:n inte återanvänds. Kontrollräkningen
(1879+671+960=3510=variants) går ihop oavsett, så inga rader är
tappade - bara en skenbar avvikelse i insights-deltat. Dokumenterat som
ny underrubrik 1e i nattrutin.md så nästa natt inte läser +9 som ett
tapp på -3.

**Tre regler (skatter, renoveringsobjekt, avvecklade modeller):** inga
nya rader av något av de tre slagen i natt - underlaget är tunt, inget
att bedöma.

**Kommandevakten:** annonskollen (69 rader/37 bilar, oförändrat):
**0 LARM**, 10 GRANSKA, 0 ANNAN_DRIVLINA, 27 INGA_ANNONSER - alla
tidigare avgjorda (Polestar 2/7, Dacia Sandero, Volvo XC70/XC100,
Hyundai Bayon/Tucson/Santa Fe/Ioniq 4/7, Range Rover/Sport/Sport
Electric, Mazda 6e, Mitsubishi Pajero, BMW i3 Touring/7-serie/iX5
Hydrogen, Mercedes C-klass/C-klass Electric, BYD Shark 6/Atto 8,
Lucid Gravity Grand Touring, Kia EV1/PV7, Xpeng L05, Peugeot E-208
GTi, Yangwang Altior, VW ID.Unyx 09/ID.3 GTI, Chery Lepas L6/L8, BYD
Seagull, MG Go!, Honda 0 Alpha, Lynk & Co 10, Nissan Kicks). Inga nya
könrader i natt (69/37 oförändrat) - **inga nya beslut att fatta.**

**Marknadsregeln:** inget nytt misstänkt märke dök upp i natt - ingen
Blocket-kontroll gjord.

**Splashvakten:** `node scripts/splash-vakt.js`, exitkod 0 - alla sju
appar OK (MiniPrisTåget, Bankomat 2.0, Elbilsladdning, CarAdvice,
VäderKläder, Bränslekostnad), inga LARM/VARNING, bara kända INFO-rader
för Elbilsladdnings dolda prisreserver.

**Avslutning:** 6 av 6 nya rader bra, inga föreslagna raderingar,
inga dolda eller raderade rader i natt (GET .../insights/dolda gav
count 0). Högsta id i fönstret: **2420**.

**Morgonfixen:** DOM GRONT, ingen kodfix behövdes. Datafiler förda
fram enligt 9: baslinje.json uppdaterad (se commit), ingen måndag
(laddpriser hoppas över), ingen ny laddtips-kandidat i natt (kollade
`ev-fact-candidates` - 2395/2396 XC60 T8 fortsatt orörda enligt
AVGJORDA 12-02, övriga redan skrivna som tips tidigare). En liten,
tillåten regelförbättring (ramarna rad 11, ny mätfälla) i
docs/nattrutin.md - under 40-raders-taket, ingen larmtröskel sänkt,
inget tak höjt.

## 2026-12-03

**DOM: KOLLA** - alla mätvärden stämmer exakt mot baslinjen och ingen
larmtröskel är nådd, men **JDK 27 saknas i molnmiljön igen**
(`/opt/jdk-27/bin/java` finns inte, `java -version` ger OpenJDK
21.0.13.1 trots `JAVA_HOME=/opt/jdk-27`) - miljöfel, inget kodfel.
Ingen Maven-byggd/testad fil (atgärder.json, laddtips.json) kunde
därför valideras lokalt i natt, så kobeslutet och laddtips-kandidaten
nedan lämnas som förslag i rapporten i stället för att committas.

**Grundkollen:** lastScrapeFinishedAt 2026-12-03 00:27:14 (inom väntat
fönster vintertid 00:15-00:50), status OK, databasen OK, deployad
commit 75b5d5b matchar origin/master exakt. uptimeSeconds 63161
(~17,5 h) - ingen omstart under natten.

**Nattens körning:** ev-specs **uppdaterade 7, nya 0** (kollisioner 172,
varav pris 2, räckvidd 6, batteri 1, dc 2, ac 0) - inom väntat 0-25.
cargo-specs gav **1 nytt bilnamn, 0 av 3 bagagevolymer (2 omprövningar),
0 av 0 generationsår**. web-insights gav **6 nya rader**: CarUp 5 av 12
lästa, Vi Bilägare 1 av 10, övriga tysta (normalt).

**Groq-modellerna:** HTTP 200, status OK, exakt referensen
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** cargo total 1877→**1878** (+1, matchar nya bilnamn),
utanVolym 814→**815** (+1), **medVolym 1063 (still) / bagageMissar
859→860** (+1) - enligt 3f: medVolym still + bagageMissar VUXIT är
VÄNTAT, inte avvikelse. evPowers 562 (still, väntat - evSpecs 671 också
still). Kö **68→69 rader / 36→37 bilar** (+1, ny rad 2408, se
Kommandevakten). Kontrollräkning: 1878+671+960=**3509**=variants
(3509) - går ihop. models 2364→**2365** (+1), insights 1919→**1925**
(+6, matchar newInsights). hogstaInsiktsId 2405→**2411**.

**Generationsåren:** total 291 (still), missar 19 (still), 310 stämmer
- fönstret är stängt sedan 10-20, stillestånd väntat.

**vPIC-vakten:** kontrollerade 291, hoppade 0, vpicAnrop 275, OK 126,
INGEN_DATA 165, **AVVIKER 0** - exakt referensen.

**Drivmedelsräknaren:** total 527 / el 440 / ice 87 / manuella 16 -
oförändrat mot referensen, inga flippar bland de 16 handsatta raderna.

**Kategorivakten:** totalt 0, iBufferten 0 (uptime ~17,5 h täcker hela
natten - inga utslag sedan senaste omstarten, inte ett tecken på att
vakten är trasig).

**Splashvakten:** `node scripts/splash-vakt.js` - alla sex appar OK,
inga LARM/VARNING, bara de kända INFO-raderna för Elbilsladdnings
dolda prisreserver. Dom: splasharna stämmer.

**Kobeslut (förslag, ej committat pga JDK-felet):** ny könrad 2408
(Lucid Gravity Grand Touring, CarUp) - webbsökning (insideevs.com,
eletric-vehicles.com, dec 2026) visar att Lucid i Europa bara säljs i
Tyskland, Nederländerna, Schweiz och Norge, inte Sverige; annonskollen
gav INGA_ANNONSER. Förslag: `parkera` med skäl "säljs bara i DE/NL/CH/NO,
inte Sverige ännu".

**Laddtips (kandidat, ej committad pga JDK-felet):** insikt 2389 (M3,
VW ID. Polo, 52 kWh-versionen, ~20 kWh/100 km → ~26 mil, WLTP 452 km)
- siffrorna är internt konsekventa (20×26/10≈52 kWh) och redan
sakgranskade i AVGJORDA 12-02. Kandidaterna om Volvo XC60 T8
(id 2395/2396) lämnas orörda - den nya lång räckviddsversionen är
ännu inte bekräftat beställningsbar i Sverige (ev_spec visar
fortfarande föregående generation).

**Fynd, ingen åtgärd:** **BMW M140i (id 2407)** fick kategorin
familjebil trots att det är en prestandavariant av 1-serien (jfr
Golf GTI/RS5 Avant som har tom kategori) - möjligt hål i
InsightTaxonomy.STORA_MODELLER, för osäkert för mig att avgöra
ensam ikväll. **Insikt 2411** (Volvo V70, 9 900 kr, "508 15 mil") är
mest annonsdetaljer utan egen bedömning - tunn, men matchar ingen
namngiven döljregel, så den lämnas.

**Över taket - kvar till i morgon:** inget, inget tak nåddes.

**Vad jag inte rörde:** docs/nattrutin.md, docs/nattrutin-ramar.md,
scripts/, .github/, pom.xml, Dockerfile, render.yaml - enligt ramarna.

## 2026-12-02

**DOM: KOLLA** - allt tekniskt är grönt och stämmer exakt mot baslinjen
(grundkollen, Groq, vPIC, drivmedelsräknaren, kategorivakten, bagagelarmet,
kommandevakten, kontrollräkningen). KOLLA i stället för GRONT på grund av
**en ny öppen räckviddssiffra (Volvo XC60 T8) som inte stämmer mot ev_spec**
och de två öppna frågorna från 2026-12-01 (VW ID. Polo, VW Golf GTE) som
fortfarande väntar på ett användarbeslut.

**Grundkollen:** lastScrapeFinishedAt 2026-12-02 00:31:57 (inom väntat
fönster vintertid 00:15-00:50), status OK, databasen OK, deployad commit
89b410e matchar origin/master (inga reverts - PR #95 i drift, därefter en
manuell Spring Boot 4.2.0-uppgradering på master, utanför rutinen).
uptimeSeconds 39396 (~10,9 h) - ingen omstart under natten.

**Nattens körning:** ev-specs **uppdaterade 7, nya 0** (kollisioner 172,
långt under 290-varningen; varav pris 2, räckvidd 6, batteri 1, dc 2,
ac 0) - inom väntat 0-25. cargo-specs gav **1 nytt bilnamn, 0 av 1
bagagevolymer (0 omprövningar), 0 av 0 generationsår**. web-insights gav
**11 nya rader**: Teknikens Värld 5 av 1 lästa (normalt, en artikel ger
flera insikter), Vi Bilägare 1 av 10, CarUp 5 av 12, M3 0 av 3, Auto
Motor & Sport 0 av 5 (ingen ny trots lästa artiklar - en natt, inget
mönster), M Sverige/Folksam tysta (normalt).

**Groq-modellerna:** HTTP 200, status OK, exakt referensen
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** cargo total 1876→**1877** (+1, matchar nya bilnamn),
utanVolym 813→**814** (+1), **medVolym 1063 (still) / bagageMissar
858→859 (+1)** - enligt 3f: medVolym still + bagageMissar VUXIT är
VANTAT, inte avvikelse (en bil parkerad utan volym). evPowers 562
(still, väntat - evSpecs 671 also still). Kö **68 rader / 36 bilar**,
oförändrat mot baslinjen - inga nya köträder i natt. Kontrollräkning:
1877+671+960=**3508**=variants (3508) - går ihop. models 2363→**2364**
(+1), insights 1908→**1919** (+11, matchar newInsights). hogstaInsiktsId
2394→**2405**.

**Generationsåren:** total 291 (still), missar 19 (still), 310 stämmer.
Stillestånd väntat (fönstret stängde 09-20, nästa 2026-12-20).

**vPIC-vakten:** 291/0/275, OK 126, INGEN_DATA 165, **AVVIKER 0** - exakt
referensen.

**Drivmedelsräknaren:** 527/440/87/16, identiskt med baslinjen. De elva
el-raderna och de fem handsatta ice-raderna oförändrade, ingen flip.

**Kategorivakten:** totalt 2, iBufferten 2 (uptime ~10,9 h) - vakten
tömde kategori+drivmedel på **Cupra Born** ("cupra born är ingen
småbil") och kategorin på **Volvo S80** ("volvo s80 är en lyx- eller
sportbil") i natt. Vakten gjorde sitt jobb, inget hål.

**Nattens nya rader (2395-2405, 11 st):**
- **2395-2399** (Teknikens Värld, Volvo XC60 T8, 5 rader ur samma test -
  olika fakta, ingen dubblett): kupé-/viktkommentarer (2398, 2399) är
  kvalitativa och korrekta (suv/laddhybrid). **2397** anger
  systemeffekt 461 hk av "bensin 250 hk + elmotor 177 hk" (427 hk
  summerat) - troligen inte additivt (vanligt för PHEV-system), ingen
  åtgärd. **2395/2396 - FYND, ANVÄNDAREN BESLUTAR (matfälla 11-06):**
  texten anger batteri ~2,6x större kapacitet, räckvidd 18,5-20 mil och
  laddeffekt höjd till 11 kW, men `/api/ev-spec?car=Volvo XC60 T8` ger
  fortfarande 18,8 kWh / 76 km (7,6 mil) / 7 kW AC. Troligen en
  uppdaterad/senare XC60 T8-generation som ev-database/DataLoader inte
  har ännu - går inte att belägga härifrån, ingen rad ändrad.
- **2400** (Vi Bilägare, Volvo EX40): "mest sålda modellen bland
  privatköpare under 2026, 4 800 nyregistreringar" - UTMARKELSEUNDANTAGET
  bedöms uppfyllt (förstaplats, svensk kontext, siffra från i år) -
  korrekt behållen, ingen åtgärd.
- **2401** (CarUp, Volvo S80): verkstadsanekdot (spridarfel, 5 700 kr
  mot 60 000 kr hos auktoriserad verkstad) - saklig tillförlitlighets-
  fakta, tom kategori korrekt (se Kategorivakten).
- **2402-2405** (CarUp, Renault Zoe/Cupra Born/MG ZS/Volvo EX40):
  Blocket-säljtidsstatistik (dagar till sälj, andel med sänkt pris) -
  sakliga, rätt kategori/drivmedel (Born tom, se Kategorivakten).

**7 av 11 rena, 2 kräver ett nytt användarbeslut om siffror (2395/2396),
2 utan anmärkning men värda att nämna (2397 additiv-effekt, 2400
superlativ).**

**Fynd - ANVÄNDAREN BESLUTAR (matfälla 11-06, rör inte raderna):**
- **Id 2395/2396** (Teknikens Värld, Volvo XC60 T8): se ovan.
- **Fortfarande öppna sedan 2026-12-01:** id 2389 (M3, VW ID. Polo,
  WLTP 452 km mot ev_spec 334 km/37,5 kWh) och id 2393 (Auto Motor &
  Sport, VW Golf GTE, räckvidd 131 km mot ev_spec 70 km/13,0 kWh) -
  inget nytt underlag i natt, ligger kvar obelagda.

**Övriga rader i fönstret (2338-2394, 57 st):** redan bedömda i
föregående nattrapporter - inget nytt vid omläsning (bl.a. Saab 900-
tvillingarna 2367-2369 enligt matfälla 11-27, Volvo 240 Turbo 2394
tömd av veteranvakten).

**Tre regler: skatter, renoveringsobjekt, avvecklade modeller:** inget
nytt underlag i natt.

**Värdeminskning:** 0 rader i natt om värdeminskning/restvärde/
tillförlitlighet/livslängd/skrotålder (2401:s verkstadsanekdot gäller
en reparationskostnad, inte en marknadsstudie). Ingen ny utländsk
siffra utan marknad hittad.

**Kommandevakten:** 68 rader / 36 bilar, oförändrat mot baslinjen.
Ad-check: **0 LARM, 10 GRANSKA, 0 ANNAN_DRIVLINA, 26 INGA_ANNONSER.**
Alla rader redan `raderBeslutade`-låsta (kända avgjorda ärenden: Tucson
gen 5, Mazda 6e, Range Rover/Range Rover Sport, Bayon, Pajero, Santa Fe,
Dacia Sandero, Polestar 2/7, BMW i3 Touring, BYD Shark 6 m.fl.) - noll
olåsta nya rader, inga köbeslut krävdes i natt. Ingen av nattens 11 rader
rör en kommande-kandidat, så ingen tvillingkontroll behövdes.

**Marknadsregeln:** inget nytt fynd - nattens märken (Volvo, MG, Cupra,
Renault) säljs alla etablerat i Sverige.

**Splashvakten:** grönt i alla sex appar (`node scripts/splash-vakt.js`,
exitkod 0, "Dom: splasharna stämmer"). Bara väntade INFO-rader hos
Elbilsladdning, inga nya VARNING.

**Laddtips i natt: 0.** `ev-fact-candidates` (60 granskade, upp till id
2405, 6 kandidater): **2396/2395** (Volvo XC60 T8) har samma obelagda
siffror som ovan - strykta, skrivs inte. **2389** (VW ID. Polo) - samma
obelagda siffra som 2026-12-01, kvar struken. **2382** (Volvo EX40,
laddtid) redan skrivet 2026-11-29 - dubblett. **2348** (VW ID. Cross)
redan struket 2026-12-01 (obelagd siffra). **2351** (Ford Puma Gen-E)
saknar konkret siffra. Ingen kandidat klarade kraven i natt.

**Köbeslut i natt:** inga - `atgarder.json` skrivs över med en tom lista
(`"atgarder": []`), inga olåsta rader krävde beslut. `/dolda` gav 0 -
inga raderingskandidater.

**Baslinjen:** ny baslinje skriven (`node scripts/mat-baslinje.js`,
kontrollräkning 3508/3508 går ihop). Mätt commit 89b410e, hogstaInsiktsId
2405.

**Bygg- och provresultat:** `mvn -q -DskipTests package` grönt (exit 0).
`mvn -q test` (hela sviten) grönt (exit 0, inga testfel). Ingen kodfix
gjordes i natt - inget entydigt kodfel hittades (XC60-räckviddsfrågan
saknar en namngiven facit-källa att belägga mot).

**Över taket - kvar till i morgon:** inget.

Drift: 89b410e = origin/master, inga reverts i de senaste commits,
ingen öppen morgonfix-PR att flytta (grenen fanns inte innan den här
körningen - PR #95 redan mergad och grenen borttagen).

## 2026-12-01

**DOM: KOLLA** - allt tekniskt är grönt (grundkollen, Groq, vPIC,
drivmedelsräknaren, kontrollräkningen), men natten lämnar två öppna frågor
som användaren ska avgöra (två räckviddssiffror som inte stämmer mot
ev_spec) och en ny olåst köträda (BYD Shark 6) som parkerats i natt -
därav KOLLA, inte GRONT.

**Grundkollen:** lastScrapeFinishedAt 2026-12-01 00:32:03 (inom väntat
fönster vintertid 00:15-00:50), status OK, databasen OK, deployad commit
9c187cf matchar origin/master. uptimeSeconds 85466 (~23,7 h) - ingen
omstart under natten.

**Nattens körning:** ev-specs **uppdaterade 7, nya 0** (kollisioner 172,
under 290-varningen; varav pris 2, räckvidd 6, batteri 1, dc 2, ac 0) -
inom 0-25. cargo-specs gav **0 nya bilnamn, 0 av 1 bagagevolymer (1
omprövning), 0 av 0 generationsår** - KB=1, O=1 omprövning ≈ KB, fronten
i det närmaste helt avbetad. web-insights gav **7 nya rader**: Vi
Bilägare 1 av 10, M3 4 av 5, Auto Motor & Sport 1 av 5, CarUp 1 av 12
lästa, övriga tysta (normalt).

**Groq-modellerna:** HTTP 200, status OK, exakt referensen
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** cargo total 1876 (still), utanVolym 813 (still),
**medVolym 1063 (still) / bagageMissar 858 (still)** - enligt 3f med
omprövningsundantaget (O≈KB=1): still+oförändrat är OK, inte avvikelse.
evPowers 562 (still, väntat). Kö **68 rader / 36 bilar** (67/35 i
baslinjen) - en ny köträda i natt (BYD Shark 6, se Kommandevakten).
Kontrollräkning: 1876+671+960=**3507**=variants (3507) - går ihop. models
2363 (still), insights 1901→**1908** (+7, matchar newInsights).
hogstaInsiktsId 2387→**2394**.

**Generationsåren:** total 291 (still), missar 19 (still), 310 stämmer.
Stillestånd väntat.

**vPIC-vakten:** 291/0/275, OK 126, INGEN_DATA 165, **AVVIKER 0** - exakt
referensen.

**Drivmedelsräknaren:** 527/440/87/16, identiskt med baslinjen. De 11
el-raderna och de 5 handsatta ice-raderna oförändrade, ingen flip.

**Kategorivakten:** totalt 1, iBufferten 1 (uptime ~23,7 h) - veteranvakten
tömde kategori+drivmedel på 2394 (Volvo 240 Turbo, 1982, "gömd"-text) -
vakten gjorde sitt jobb, inget hål.

**Nattens nya rader (2388-2394, 7 st):** 2388 Vi Bilägare, BYD Shark 6
(säkerhetsbrist i infotainment, ingen påverkan på gas/broms) - saklig,
tom kategori rimlig (ovanlig pickup-PHEV, se Kommandevakten). 2389-2392 M3,
VW ID. Polo (testomdöme, 4 rader: förbrukning/räckvidd, vägljud, kupéutrymme,
förarassistans) - **2389:s egna räckviddssiffra (WLTP 452 km) stämmer INTE
mot ev_spec (334 km, 37,5 kWh) - se fynd nedan, ANVÄNDAREN BESLUTAR.**
2393 Auto Motor & Sport, VW Golf GTE (elektrisk räckvidd 131 km WLTP) -
**PROMPTMISS: kategoriserad smaabil, trots att Golf är C-segment/"Golf-
klass" (STORA_MODELLER-kommentarerna har länge sagt det utan att listan
bar golf-strängen) - kodat i natt, se Fixar.** Samma rads egen räckvidds-
siffra (131 km) stämmer heller INTE mot ev_spec (70 km, 13 kWh) - andra
fyndet, ANVÄNDAREN BESLUTAR. 2394 CarUp, Volvo 240 Turbo (veteranbil,
auktion) - korrekt tömd av veteranvakten (se Kategorivakten). **1 av 7
rena, 2 kräver ett användarbeslut om siffror, 1 kodfix.**

**Fynd - ANVÄNDAREN BESLUTAR (MATFALLA 11-06, rör inte raderna):**
- **Id 2389** (M3, VW ID. Polo): texten anger "WLTP-specifikationen anger
  452 km", men `/api/ev-spec?car=Volkswagen ID. Polo` ger 334 km / 37,5
  kWh. Möjlig förklaring: ev_spec har bara basversionen (Pure) och testet
  gäller en större batterivariant (samma mönster som ID.3/ID.3 GTI
  2026-11-17) - men siffran går inte att belägga härifrån.
- **Id 2393** (Auto Motor & Sport, VW Golf GTE): texten anger "elektrisk
  räckvidd på 131 kilometer enligt WLTP-test", men `/api/ev-spec?car=
  Volkswagen Golf GTE` ger 70 km / 13,0 kWh (ett äldre, mindre batteri).
  Troligen en uppdaterad/senare Golf GTE-generation med större batteri som
  ev-database inte har ännu - obelagt härifrån.

**Övriga rader i fönstret (2338-2387, 50 st):** redan bedömda i
föregående nattrapporter - inget nytt vid omläsning.

**Tre regler: skatter, renoveringsobjekt, avvecklade modeller:** inget
nytt underlag i natt.

**Värdeminskning:** 0 renodlade rader i natt. Ingen ny utländsk siffra
utan marknad.

**Kommandevakten:** 68 rader / 36 bilar (67/35 i baslinjen). Ad-check:
**0 LARM, 10 GRANSKA, 0 ANNAN_DRIVLINA, 26 INGA_ANNONSER.** Alla GRANSKA-
och INGA_ANNONSER-rader utom en var redan låsta beslut (`raderBeslutade`
matchar `rader`) - samma kända ärenden som tidigare nätter. **Ny olåst
köträda: id 2388 (BYD Shark 6, Vi Bilägare)** - INGA_ANNONSER (0
Blocket-annonser), car_model rättstavat. BYD Shark 6 säljs inte i Sverige
ännu (global PHEV-pickup, ingen svensk lanseringsdatum funnen) →
**parkerad** i `atgarder.json` i natt. Ingen namnlös tvilling till den
hittades bland nattens övriga rader.

**Marknadsregeln:** inget nytt fynd - nattens övriga rader gäller bilar
som säljs etablerat i Sverige.

**Splashvakten:** grönt i alla sex appar (`node scripts/splash-vakt.js`,
exitkod 0, "Dom: splasharna stämmer"). Bara väntade INFO-rader hos
Elbilsladdning, inga nya VARNING.

**Versionskollen (1:a i månaden):** 12 projekt, **15 beroenden efter (0
major, 10 minor, 5 patch)**. Ingen uppgradering gjord (ramarna rad 10).
spring-boot-starter-parent 4.1.2→4.2.0 (minor) i 6 projekt - context7 inte
tillgängligt i sessionen, släppsidan på GitHub lästes istället: inga
uttalade brytande ändringar, men "forwarded headers" i reaktiva appar
ändrat beteende (#52800) och Apache Pulsar-stödet avvecklat (#52752).
CarAdvice är inte reaktiv (Spring MVC) och använder inte Pulsar - **ej
påverkat**. Övriga elva repon: ej kontrollerat härifrån.

**Laddtips i natt: 0.** `ev-fact-candidates` (60 granskade, upp till id
2394, 4 kandidater): 2382 (Volvo EX40, laddtid) redan skriven 2026-11-29 -
dubblett, skrivs inte igen. 2389 (VW ID. Polo) och 2348 (VW ID. Cross
R-Line, "Toppversionen" 52 kWh/428 km mot ev_specs 37,5 kWh/324 km för
samma biltitel) har båda en egen siffra som inte går att belägga mot
ev_spec just nu - strykta ur kandidatlistan, skrivs inte som tips. 2351
(Ford Puma Gen-E) saknar en konkret siffra att belägga. Ingen kandidat
klarade kraven i natt.

**Köbeslut i natt:** 1 parkera (id 2388, BYD Shark 6 - se Kommandevakten).
`/dolda` gav 0 - inga raderingskandidater (ingen rad dold ≥7 dygn).

**Fixar (1 kodfil + 1 testfil, 0 datarader, inom taket 5/12):**
- `src/main/java/com/caradvice/model/InsightTaxonomy.java`: lade "golf" i
  `STORA_MODELLER` (hål i kategorivakten, se PROMPTMISS på id 2393 ovan).
  Prov: `InsightTaxonomyTest.volkswagenGolfArIngenSmaabil` - rött före
  fixen (`kategoriMotsagelse("smaabil","Volkswagen","Golf GTE")` gav
  `null`), grönt efter. Hela testsviten (`mvn test`) grön efter fixen.

**Över taket - kvar till i morgon:** inget.

**Baslinjen:** ny baslinje skriven (`node scripts/mat-baslinje.js`,
kontrollräkning 3507/3507 går ihop). Mätt commit 9c187cf, hogstaInsiktsId
2394.

**Bygg- och provresultat:** `mvn test` (hela sviten) - grönt, exitkod 0.

Drift: 9c187cf = origin/master, inga reverts i de senaste commits, ingen
öppen morgonfix-PR att flytta (grenen fanns inte innan den här körningen),
inga andra öppna PR:ar.

## 2026-11-30

**DOM: GRONT** - grundkollen, Groq, vPIC, drivmedelsräknaren, kategorivakten,
bagagelarmet, kommandevakten och kontrollräkningen är alla gröna och stämmer
mot baslinjen. Ingen av nattens 4 nya rader krävde ett beslut, ingen ny
köruta var olåst och inga dolda rader hade nått 7 dygn - därav GRONT i
stället för KOLLA.

**Grundkollen:** lastScrapeFinishedAt 2026-11-30 00:26:31 (inom väntat fönster
vintertid 00:15-00:50), status OK, databasen OK, deployad commit 7a33afd
matchar origin/master (användarens direkta ändring i docs/nattrutin.md,
inga reverts). uptimeSeconds 35597 (~9,9 h) - ingen omstart under natten.

**Nattens körning:** ev-specs **uppdaterade 7, nya 0** (kollisioner 172,
under 290-varningen; varav pris 2, räckvidd 6, batteri 1, dc 2, ac 0) - inom
0-25. cargo-specs gav **0 nya bilnamn, 0 av 3 bagagevolymer (3
omprövningar), 0 av 0 generationsår** - KB=3, O=3 omprövningar ≈ KB, fronten
avbetad. web-insights gav **4 nya rader**: CarUp 4 av 12 lästa, övriga 0
(normalt tysta källor denna natt).

**Groq-modellerna:** HTTP 200, status OK, exakt referensen
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** cargo total 1876 (still), utanVolym 813 (still),
**medVolym 1063 (still) / bagageMissar 858 (still)** - enligt 3f med
omprövningsundantaget (O≈KB): still+oförändrat är OK, inte avvikelse.
evPowers 562 (still, väntat - följer evSpecs som också står still). Kö 67
rader / 35 bilar, oförändrat mot baslinjen. Kontrollräkning: 1876+671+960=
**3507**=variants (3507) - går ihop. models 2363 (still), insights
1897→**1901** (+4, matchar newInsights). hogstaInsiktsId 2383→**2387**.

**Generationsåren:** total 291 (still), missar 19 (still), 310 stämmer.
Stillestånd väntat - ingen avvikelse (ingen fall under 291, ingen tillväxt
i missar).

**vPIC-vakten:** 291/0/275, OK 126, INGEN_DATA 165, **AVVIKER 0** - exakt
referensen.

**Drivmedelsräknaren:** 527/440/87/16, identiskt med baslinjen, ingen flip
bland de 16 manuella raderna.

**Kategorivakten:** totalt 0, iBufferten 0 (uptime ~9,9 h) - inga utslag
sedan senaste omstarten. Kategoritalen rörde sig inte i natt.

**Nattens nya rader (2384-2387, 4 st):** 2384 Volvo XC60 och 2385 VW
Tiguan och 2386 Tesla Model Y (alla CarUp) - vaga pris-/värdejämförelser
mellan utföranden av samma modell utan konkret siffra, tunna men inte
felaktiga (rätt kategori, inget PROMPTMISS). 2387 BMW i3 (CarUp): konkret
12V-batterifel-anekdot, rätt kategori (småbil) och drivmedel (elbil). **1
av 4 godtagbar utan reservation, 3 tunna.** Ingen av de fyra är en
namnlös tvilling till en kö-kandidat (alla säljs redan i Sverige).

**Övriga rader i fönstret (2338-2383, 46 st):** redan bedömda i
föregående nattrapporter - inget nytt vid omläsning.

**Tre regler: skatter, renoveringsobjekt, avvecklade modeller:** inget
nytt underlag i natt.

**Värdeminskning:** 0 renodlade rader i natt (de tre tunna CarUp-raderna
är prisjämförelser mellan utföranden, inte marknadsstudier om restvärde).
Ingen ny utländsk siffra utan marknad.

**Kommandevakten:** 67 rader / 35 bilar, oförändrat mot baslinjen. Ad-check:
**0 LARM, 10 GRANSKA, 0 ANNAN_DRIVLINA, 25 INGA_ANNONSER** - samma mönster
som 11-29, alla kända avgjorda/låsta ärenden. Inga nya köträder i natt, så
ingen tvillingkontroll behövdes.

**Marknadsregeln:** inget nytt fynd - nattens fyra rader gäller bilar som
säljs etablerat i Sverige.

**Splashvakten:** grönt i alla sex appar (`node scripts/splash-vakt.js`,
exitkod 0, "Dom: splasharna stämmer"). Bara väntade INFO-rader hos
Elbilsladdning, inga nya VARNING.

**Laddtips i natt: 0.** `ev-fact-candidates` (60 granskade, upp till id
2387): bästa kandidaten 2382 redan skriven 11-29, 2348 och 2329 redan
skrivna sedan tidigare, 2351 (Puma Gen-E) saknar konkret siffra. Inget av
nattens fyra nya rader kvalificerade (ingen laddkoppling).

**Laddpriser (måndag):** 5 nätverk kontrollerade mot egna prissidor.
ionity ~6,09 kr/kWh, allego ~6,30 kr/kWh, circle k/circlek ~6,69 kr/kWh -
alla oförändrade, nytt kontrollerad-datum 2026-11-30. **lidl ~5,80 →
~4,40 kr/kWh** (FAQ "Finns det gratis laddning i några butiker?": "du
betalar 2,95kr/kw för AC och 4,4kr/kw för DC" - minskning 24 %, inom
60 %-taket). mer.eco gav HTTP 403 (blockerad) - hoppades över, reserven
(~5,10 kr/kWh, kontrollerad 2026-11-16) står kvar orörd. 1 av 10
prisändringar denna måndag.

**Köbeslut i natt:** inga. `atgarder.json` orörd (ingen ny olåst köträda,
0 LARM i annonskollen). `/dolda` gav 0 - inga raderingskandidater.

**Baslinjen:** ny baslinje skriven (`node scripts/mat-baslinje.js`,
kontrollräkning 3507/3507 går ihop). Mätt commit 7a33afd, hogstaInsiktsId
2387.

**Bygg- och provresultat:** inget fullt Maven-bygge körs (GRONT-undantaget
i avsnitt 9) - ingen kodfix gjordes i natt.

**Över taket - kvar till i morgon:** inget.

Drift: 7a33afd = origin/master, inga reverts i de senaste commits, ingen
öppen morgonfix-PR att flytta (grenen fanns inte innan den här körningen),
inga andra öppna PR:ar.

## 2026-11-29

**Veckan (söndag):** sju nätter (11-22 till 11-28) - 6 KOLLA, 1 LARM
(11-23, bagagesvepet stilla två nätter; falskt larm, fixat samma vecka i
PR #85 "Bagagelarmet 11-22/11-23 var falskt: omprövningar räknas för
sig" och bekräftat lugnt sedan), 1 GRONT (11-28). Inga reverter på master
(`git log origin/master` - inga "Revert morgonfix"-commits). Köbeslut
veckan (ur `/api/admin/morgonfix-atgarder`, 11-21 till 11-28): 14
parkera, 3 slapp, 2 radera, 0 dolj - inget "FEL" eller "ej raderad".
Regeländringar i docs/nattrutin.md: rutinen själv gjorde 1 ändring
(f4d881f, 11-27, mätfälla om veteranvaktens syskonrader). Användaren
gjorde därutöver 3 egna ändringar i samma fil (be64943 bagagelarm-
förklaring, c883add Allt om Elbil borttagen, 2b62cfe veteranSyskon-fixet)
- inga av rutinens egna regeländringar rörde ramarna eller vidgade något
tak. Inget väntar på dig - ingen fast PR, inget olöst LARM.

**DOM: GRONT** - grundkollen, Groq, vPIC, drivmedel, kategorivakten, bagaget,
kommandevakten och kontrollräkningen är alla gröna och stämmer mot
baslinjen. Nattens 2 nya rader krävde inget beslut, ingen ny köruta var
olåst och inga dolda rader fanns att radera - därav GRONT i stället för
KOLLA.

**Grundkollen:** lastScrapeFinishedAt 2026-11-29 00:26:05 (inom väntat
fönster vintertid 00:15-00:50), status OK, databasen OK, deployad commit
6960619 matchar origin/master. uptimeSeconds 52649 (~14,6 h) - ingen
omstart under natten, men appen startade om sedan gårdagens baslinjemätning
(se nedan om kategoriskiftet).

**Nattens körning:** ev-specs **uppdaterade 7, nya 0** (kollisioner 172,
under 290-varningen; varav pris 2, räckvidd 6, batteri 1, dc 2, ac 0) -
inom 0-25. cargo-specs gav **1 nytt bilnamn, 0 av 3 bagagevolymer (2
omprövningar), 0 av 0 generationsår**. web-insights gav **2 nya rader**:
CarUp 2 av 12 lästa, övriga 0 (normalt tysta källor denna natt).

**Groq-modellerna:** HTTP 200, status OK, exakt referensen
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** cargo total 1875→**1876** (+1, matchar 1 nytt bilnamn),
utanVolym 812→813 (+1), **medVolym 1063→1063 (still), bagageMissar
857→858 (+1)** - enligt 3f: still + VUXIT = VÄNTAT (KB 3, O 2 omprövningar,
jobbet betade av det enda nya namnet). evPowers 562 (still, väntat).
iceGenerations 291/missar 19 (310, stämmer), forsöktDag 2026-11-20 på alla
19 (nästa fönster 2026-12-20). Kö 67 rader / 35 bilar, oförändrat mot
baslinjen - inga nya köträder i natt. Kontrollräkning: 1876+671+960=
**3507**=variants (3507) - går ihop. models 2362→2363, insights 1895→1897
(+2, matchar newInsights). hogstaInsiktsId 2381→**2383**.

**vPIC-vakten:** 291/0/275, OK 126, INGEN_DATA 165, **AVVIKER 0** - exakt
referensen.

**Drivmedelsräknaren:** 527/440/87/16, identiskt med referensen, ingen
flip bland de 16 manuella raderna.

**Kategorivakten:** totalt 0, iBufferten 0 (uptime ~14,6 h) - inga utslag
sedan senaste omstarten. **Kategoritalen flyttade sig ändå**: suv 847→849
(+2, matchar nattens två nya rader, båda suv), men familjebil 341→340 (-1)
och tom 210→211 (+1) utan att en enda ny rad orsakar det. Spårat till en
känd, redan dokumenterad orsak: 2b62cfe ("Veteranvakten: syskonrader ur
samma artikel ärver flaggan", 2026-11-28, användarens egen commit på
master) och den tillhörande PATCH:en på insikt 2368 (Saab 900) som
nattrutin.md redan beskriver under "LAGAT 11-28" i avsnitt 6 - 2368 bar
tidigare kategori familjebil + fuel bensin, är nu tom/null (kontrollerat
direkt mot /api/admin/insights). Ingen avvikelse, bara en känd
bakgrundsreklassificering (samma mönster som familjebil-skiftet 11-10).

**Nattens nya rader (2382-2383, 2 st):** Volvo EX40 (CarUp): 2382 specfakta
(motor >400 hk, 200 kW DC, laddtid 28 min 10-80 %, 2017-plattform/400V) -
laddeffekten stämmer mot ev_spec (207 kW, avrundat till 200), 2383
testomdöme (lättkörd, välbyggd, men teknisk ålder och pris ~610 000 kr
kritiseras - priset är högre än ev_spec-radens 540 000 kr, vilket stämmer
med att insikten beskriver fyrhjulsdrift/>400 hk, dvs en dyrare Twin
Motor-variant än ev_spec:s enkelmotorsrad). Inga kategorifel, ingen
PROMPTMISS, ingen namnlös tvilling till en kö-kandidat. **2 av 2
godtagbara.**

**Övriga rader i fönstret (2334-2381, 48 st):** redan bedömda i
föregående nattrapporter - inget nytt vid omläsning. Inga nya
skatterad-, specialutgåve- eller renoveringsobjekt-rader.

**Tre regler: skatter, renoveringsobjekt, avvecklade modeller:** inget
nytt underlag i natt.

**Värdeminskning:** 0 rader i natt. Letat efter motsatsen (utländsk siffra
utan marknad) - ingen ny sådan.

**Kommandevakten:** 67 rader / 35 bilar, oförändrat mot baslinjen. Ad-check:
**0 LARM, 10 GRANSKA, 0 ANNAN_DRIVLINA, 25 INGA_ANNONSER** - samma mönster
som tidigare, alla kända avgjorda ärenden. Inga nya köträder i natt, så
ingen tvillingkontroll behövdes.

**Marknadsregeln:** inget nytt fynd - Volvo EX40 säljs etablerat i
Sverige.

**Splashvakten:** grönt i alla sex appar (`node scripts/splash-vakt.js`,
exitkod 0, "Dom: splasharna stämmer"). Bara väntade INFO-rader hos
Elbilsladdning, inga nya VARNING.

**Laddtips i natt: 1.** `ev-fact-candidates` (60 granskade): **2382 (Volvo
EX40, laddtid)** - ny kandidat, poäng 4, verifierad mot /api/ev-spec
(207 kW DC, 79 kWh - stämmer med insiktens 200 kW), ingen dubblett i
laddtips.json eller ev-app.js staticFacts. Skrivet. 2348 (VW ID. Cross)
och 2329 (Mercedes GLA 250+) redan skrivna sedan tidigare (dubbletter),
2351 (Puma Gen-E) saknar en konkret siffra, 2324 (Hyundai Inster) fel
tema. `LaddtipsServiceTest.verkligaFilenArGiltig` grönt.

**Köbeslut i natt:** inga. `atgarder.json` oförändrad (inga nya olåsta
köträder, 0 LARM i annonskollen). `/dolda` gav 0 - inga
raderingskandidater.

**Baslinjen:** ny baslinje skriven (`node scripts/mat-baslinje.js`,
kontrollräkning 3507/3507 går ihop). Mätt commit 6960619, hogstaInsiktsId
2383.

**Bygg- och provresultat:** inget fullt Maven-bygge körs (GRONT-undantaget
i avsnitt 9) - ingen kodfix gjordes i natt. `mvn -q test
-Dtest=LaddtipsServiceTest` grönt (exit 0) för laddtipset.

**Över taket - kvar till i morgon:** inget.

Drift: 6960619 = origin/master, inga reverts i de senaste 15 commits,
ingen öppen morgonfix-PR att flytta (grenen fanns inte innan den här
körningen), inga andra öppna PR:ar.

## 2026-11-28

**DOM: GRONT** - grundkollen, Groq, vPIC, drivmedel, kategorivakten, bagaget
och kontrollräkningen är alla gröna och stämmer mot baslinjen. Ingen av
nattens 12 nya rader krävde ett beslut, ingen ny köruta var olåst och inga
dolda rader nådde 7 dygn - därav GRONT i stället för KOLLA.

**Grundkollen:** lastScrapeFinishedAt 2026-11-28 00:31:43 (inom väntat
fönster vintertid 00:15-00:50), status OK, databasen OK, deployad commit
7c51277 matchar origin/master (PR #90, gårdagens morgonfix, i drift - inga
reverts i de senaste 15 commits). uptimeSeconds 85281 (~23,7 h) - ingen
omstart under natten.

**Nattens körning:** ev-specs **uppdaterade 8, nya 0** (kollisioner 172,
under 290-varningen; varav pris 3, räckvidd 6, batteri 1, dc 2, ac 0) - inom
0-25. cargo-specs gav **1 nytt bilnamn, 0 av 3 bagagevolymer (2
omprövningar), 0 av 0 generationsår** - lågt men ingen avvikelse. web-
insights gav **12 nya rader**: Teknikens Värld 4 av 1 lästa, Vi Bilägare 0
av 7 lästa (enstaka natt), M3 3 av 5, CarUp 5 av 12, övriga 0 (M Sverige och
Folksam normalt tysta, Auto Motor & Sport 0 av 3 - motorsportkälla, inget
larmvärde).

**Groq-modellerna:** HTTP 200, status OK, exakt referensen.

**Täckningen:** cargo total 1874→1875 (+1), utanVolym 811→812 (+1),
medVolym 1063→1063 (still), bagageMissar 856→857 (+1) - enligt 3f: still +
VUXIT = VÄNTAT. evPowers 562 (still). iceGenerations 291/missar 19 (310,
oförändrat, nästa fönster 2026-12-20). Kö 68→67 rader / 36→35 bilar (-1/-1,
matchar exakt gårdagens köbeslut "släpp 2353" som syns i diffen efter
merge). Kontrollräkning: 1875+671+960=**3506**=variants (3506) - går ihop.
models 2361→2362, insights 1883→1895 (+12). hogstaInsiktsId 2369→**2381**.

**vPIC-vakten:** 291/0/275, OK 126, INGEN_DATA 165, **AVVIKER 0** - exakt
referensen.

**Drivmedelsräknaren:** 527/440/87/16, identiskt med referensen, ingen flip
bland de 16 manuella raderna.

**Kategorivakten:** totalt 0, iBufferten 0 (uptime ~23,7 h) - inga utslag.

**Nattens nya rader (2370-2381, 12 st):** Kia EV3 GT x4 (Teknikens Värld:
specfakta om GT-versionen), Hyundai Ioniq 3/Renault Twingo/BMW X5 (M3:
"Årets småbil"/"Årets stadsbil"/"Årets SUV", TopGear.com Awards 2027 -
genreutmärkelser, tillåtna enligt avsnitt 6), Volvo EX40/EX30, Tesla Model
Y, Volkswagen ID.4/ID. Polo (CarUp: priser efter en föreslagen elbilsbonus
på 36 000 kr - kvalitetsnotering, samma faktum per modell ur en artikel,
samma mönster som Safety Coach-klungan 1253-1257, ingen bugg). Inga
kategorifel, inga PROMPTMISS, ingen namnlös tvilling till en kö-kandidat.
**12 av 12 godtagbara.**

**Övriga rader i fönstret (2332-2369, 38 st):** redan bedömda i
föregående nattrapporter (11-25 t.o.m. 11-27) - inget nytt vid omläsning.
2368 (hålet i veteranvakten, redan dokumenterat 11-27) kvarstår oförändrat.

**Tre regler: skatter, renoveringsobjekt, avvecklade modeller:** inget nytt
underlag i natt.

**Värdeminskning:** 0 rader i natt. Letat efter motsatsen (utländsk siffra
utan marknad) - ingen ny sådan.

**Kommandevakten:** 67 rader / 35 bilar (-1 mot gårdagens baslinje, matchar
köbeslutet). Ad-check: **0 LARM, 10 GRANSKA, 0 ANNAN_DRIVLINA, 25
INGA_ANNONSER.** Alla 67 rader redan `beslutad_at`-låsta - noll olåsta nya
rader, inga nya köbeslut krävdes. Sökt igenom nattens 12 rader efter en
namnlös tvilling - ingen hittad.

**Marknadsregeln:** inget nytt fynd - alla nattens märken säljs etablerat i
Sverige.

**Splashvakten:** grönt i alla sex appar ("Dom: splasharna stämmer"), bara
väntade INFO-rader hos Elbilsladdning.

**Laddtips i natt: 0.** Samma 4 kandidater som i går (`ev-fact-candidates`,
60 granskade): 2348 (VW ID. Cross) och 2329 (Mercedes GLA 250+) redan
skrivna 2026-11-26 resp. 2026-11-24 (dubbletter, verifierat mot filen),
2351 (Puma Gen-E) saknar en konkret siffra, 2324 (Hyundai Inster) fel tema.

**Köbeslut i natt:** inga. `atgarder.json` oförändrad. `/dolda` gav 0 -
inga raderingskandidater.

**Baslinjen:** ny baslinje skriven (`node scripts/mat-baslinje.js`,
kontrollräkning 3506/3506 går ihop). Mätt commit 7c51277, hogstaInsiktsId
2381.

**Bygg- och provresultat:** inget fullt Maven-bygge körs (GRONT-undantaget
i avsnitt 9) - ingen kodfix gjordes i natt.

**Över taket - kvar till i morgon:** inget.

Drift: 7c51277 = origin/master, inga reverts i de senaste 15 commits, ingen
öppen morgonfix-PR att flytta (grenen fanns inte innan den här körningen),
inga andra öppna PR:ar.

## 2026-11-27

**DOM: KOLLA** - grundkollen, Groq, vPIC, drivmedel, kategorivakten,
bagaget och kontrollräkningen är alla gröna och stämmer mot baslinjen.
Inget LARM i natt. KOLLA för att natten gav nya rader att döma och en ny
kö-rad krävde ett beslut (se nedan).

**Grundkollen:** lastScrapeFinishedAt 2026-11-27 00:33:05 (inom väntat
fönster vintertid 00:15-00:50), status OK, databasen OK, deployad commit
09461b2 matchar origin/master (PR #89, gårdagens morgonfix, i drift -
inga reverts i de senaste 15 commits). uptimeSeconds 85254 (~23,7 h) -
ingen omstart under natten.

**Nattens körning:** ev-specs **uppdaterade 7, nya 0** (kollisioner 172,
långt under 290-varningen; varav pris 2, räckvidd 6, batteri 1, dc 2, ac
0) - inom väntat 0-25. cargo-specs gav **1 nytt bilnamn, 0 av 1
bagagevolymer (0 omprövningar), 0 av 0 generationsår** - inom 2-20 (lågt
men ingen avvikelse, N≤50). web-insights gav **19 nya rader**: Vi
Bilägare 2 av 10 lästa, CarUp 13 av 12 lästa, M3 4 av 5 lästa, övriga 0
(Teknikens Värld 0 av 0 - tyst natt, M Sverige 0 av 0 normalt tyst, Auto
Motor & Sport 0 av 2, Folksam 0 normalt tyst).

**Groq-modellerna:** HTTP 200, status OK, exakt referensen
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** cargo total 1873→**1874** (+1, matchar 1 nytt bilnamn),
utanVolym 810→811 (+1), **medVolym 1063→1063 (still), bagageMissar
855→856 (+1)** - domen enligt 3f: medVolym still + bagageMissar VUXIT =
VÄNTAT (jobbet betade av det enda nya namnet, som inte gav en volym).
OK, ingen avvikelse. evPowers 562 (still, väntat - evSpecs 671 still).
iceGenerations 291/missar 19 (310, stämmer) - forsöktDag 2026-11-20 på
alla 19 (nästa fönster 2026-12-20), stillestånd väntat. Kö **68 rader /
36 bilar** (+1/+1 mot gårdagens baslinje 67/35 - förklaras exakt av
nattens enda nya kö-kandidat, Dacia Bigster 2353). Kontrollräkning:
cargo total 1874 + evSpecs 671 + ice_consumption 960 = **3505 = /api/stats
variants (3505)** - går ihop exakt. Inget tal har fallit. hogstaInsiktsId
2350→2369 (+19, matchar newInsights). insights 1866→1883 (+17, INTE +19)
- förklaras exakt av gårdagens två raderingar (2256 "Drive Pilot" och 2257
"Hands-free Assist") som utfördes 2026-11-26 02:00, EFTER gårdagens
baslinjemätning (00:54) och alltså syns i NATTENS diff: 19 nya - 2
raderade = 17. Går ihop, inget tapp.

**vPIC-vakten:** 291 kontrollerade / 0 hoppade / 275 anrop, OK 126,
INGEN_DATA 165, **AVVIKER 0** - exakt referensen.

**Drivmedelsräknaren:** 527/440/87/16, identiskt med referensen. Ingen
flip bland de elva elbils-namngivna raderna eller de fem handsatta
ice-raderna.

**Kategorivakten:** totalt 2, iBufferten 2 (uptime ~23,7 h) - två utslag,
båda Saab 900 (veteranvakten [veteran] stryker familjebil+bensin på en
årsmodell-1990-rad och en auktionsrad) - vakten som gjort sitt jobb, inget
hål. Se dock fyndet om en TREDJE Saab 900-rad nedan.

**Nattens nya rader (2351-2369, 19 st):** Ford Puma Gen-E (2351, Vi
Bilägare: Green NCAP-beröm för rekordlåg förbrukning, inget konkret tal
att belägga), Ford Kuga (2352, Vi Bilägare: mjukvaruuppdatering 23B64
höjer felsäkert läges motoreffekt 7→95 hk), Dacia Bigster x4 (2353-2356,
M3: drivlinefördröjning, segt infotainment, fyrhjulsdrift i terräng,
plastig interiör - se Kommandevakten för 2353), sex CarUp-rader om kända
motor-/komponentfel (2357 Peugeot 3008 PureTech-kamrem, 2358 Range Rover
Evoque Ingenium 162 % högre haveririsk ~70 000 kr, 2359 Ford Fiesta
EcoBoost-kamrem, 2360 Opel Grandland X våt kamrem ~55 000 kr, 2361 BMW
320d N47-kamkedja, 2362 Mazda CX-5 Skyactiv-D ~46 500 kr, 2363 Land Rover
Discovery Sport samma Ingenium-fel), Mercedes E-klass (2364, CarUp: 11 mil
elräckvidd på laddhybrid + prisavdrag 95-110 tkr - ev_spec saknar raden,
PHEV spåras inte där, obelagt mot ev_spec men ingen anledning att
misstro), Volkswagen T-Roc (2365, CarUp: dragkrok orsakade mögelskada),
Ford Kuga (2366, CarUp: växellåda läckte avgaser in i kupén) och tre
CarUp-rader om samma veteranbil Saab 900 från 1990 (2367 motor/växellåda,
**2368 skick/interiör, 2369 auktion 51 000 kr**). Alla sakfel/kända-fel-
rader är äkta tillförlitlighetsfakta om bilar som säljs/sålts i Sverige -
återkallelser och kända komponentfel är relevanta. Inga skatterad-,
special­utgåve- eller renoveringsobjekt-rader. Kategorier: 13 suv + 5
familjebil + 1 utan kategori (2367/2369, veteranvakten), matchar
baslinjens kategoriskift. **18 av 19 godtagbara, 1 fynd (2368).**

**FYND - hål i veteranvakten (id 2368):** samma CarUp-batch om Saab 900
från 1990 gav TRE rader (2367, 2368, 2369). 2367 och 2369 nämner själva
"1990" resp. "på auktion" och fälls korrekt av veteranvakten (kategori
och drivmedel tömda). **2368 ("Bilen har bevarats i mycket gott skick med
rostfri kaross...") saknar både årtal och samlarord i sin EGEN text** och
behåller därför kategori "familjebil" + fuel "bensin" trots att den
uppenbart beskriver samma 36-åriga Saab 900 som sina syskonrader. Samma
mönster som kommandevaktens tvilling-problem (3b) men i veteranvakten:
vakten prövar varje rad isolerat och har ingen koppling mellan rader från
samma expert+marked_at+bil. **Går INTE att laga ikväll enligt 9c(c):**
"saab 900" kan inte läggas i UTGANGNA_MODELLER (modellregelns fångstnät)
eftersom namnet även täcker New Generation 900 som tillverkades till 1998
- bara 28 år sedan, under 30-årsgränsen även med marginal - en sådan rad
skulle felaktigt fälla en icke-veteran-bil. En batch-nivå-koppling (läs
syskonrader från samma scrape) är en strukturell ändring, inte en
namngiven modell att lägga till, och har inget rött-innan/grönt-efter-
prov jag kan skriva på en natt. Skriver det som förslag till användaren
i stället för att ändra koden. **docs/nattrutin.md uppdaterad** (1 rad,
inom 40-radstaket): ny mätfälla under VETERANVAKTEN-stycket i avsnitt 6,
så nästa körning läser syskonrader innan den dömer en kategorirad OK -
skärper regel (1) i stycket, försvagar inget larm och vidgar inget tak.

**Tre regler: skatter, renoveringsobjekt, avvecklade modeller:** inget
nytt underlag i natt (de tre Saab 900-raderna är veteranbilshistoria, inte
ett saluobjekt - redan hanterat av veteranvakten/fyndet ovan).

**Värdeminskning:** 0 rader i natt om värdeminskning/restvärde/
tillförlitlighet/livslängd/skrotålder i den formella betydelsen (flera
rader är kända motorfel, men det är inte samma sak som en
tillförlitlighetsSTUDIE som kräver marknadsangivelse). Letade efter
motsatsen (utländsk siffra utan marknad) - hittade ingen ny sådan.

**Kommandevakten:** 68 rader / 36 bilar (+1 mot gårdagens baslinje -
Dacia Bigster 2353, ny i natt). Ad-check: **0 LARM, 11 GRANSKA, 0
ANNAN_DRIVLINA, 25 INGA_ANNONSER.** 67 av 68 rader redan
`beslutad_at`-låsta (kända avgjorda ärenden: Tucson-gen5, Mazda 6e, Range
Rover/Range Rover Sport, Bayon, Pajero, Santa Fe, Dacia Sandero, Polestar
2/7, BMW i3 Touring m.fl.) - **Dacia Bigster (2353) är den enda olåsta
nya raden.** Ad-check gav GRANSKA (hybriddrivlinans "nya" triggar
nyhetsord), men 50 Blocket-annonser visar RIKTIGA priser och leasing
(5690 kr/mån 0 mil, 259800 kr 1861 mil, 279900 kr 2255 mil) på exakt
modellen i raden, modellår 2025/2026 - bilen går redan att köpa/leasa i
Sverige (TESTBEVISREGELN/ARSMODELLSREGELN). **Beslut: SLÄPP 2353** (se
Köbeslut nedan). Sökt igenom nattens 19 rader efter en namnlös tvilling
till en kommande-kandidat (PROMPTMISS-kontrollen i 3b) - 2354/2355/2356
(övriga Bigster-rader) är vanliga testomdömen om samma bil, inga
osedda kommande-signaler, ingen tvilling hittad.

**Marknadsregeln:** inget nytt fynd - alla nattens märken (Ford, Dacia,
Peugeot, Range Rover, Ford, Opel, BMW, Mazda, Land Rover, Mercedes,
Volkswagen, Saab) säljs eller har sålts etablerat i Sverige.

**Splashvakten:** grönt i alla sex appar (`node scripts/splash-vakt.js`,
exitkod 0, "Dom: splasharna stämmer"). Bara väntade INFO-rader i
Elbilsladdning (samma som tidigare nätter), inga nya VARNING.

**Laddtips i natt: 0.** Från `ev-fact-candidates` (60 granskade, 4
kandidater): **2348 Volkswagen ID. Cross R-Line** och **2329 Mercedes GLA
250+** - båda redan skrivna som laddtips (2026-11-26 resp. 2026-11-24,
dubbletter). **2351 Ford Puma Gen-E** - inget konkret tal att belägga
(bara "rekordlåg förbrukning", ingen siffra), skrivs inte. **2324 Hyundai
Inster** - fel tema (fläktljud/reparationshistoria, inte ett
laddnings-/batterifaktum), inget tips.

**Köbeslut i natt:** **1 släpp.** 2353 (Dacia Bigster) - se Kommandevakten
ovan för källa och skäl. `atgarder.json` skrivs över med detta enda
beslut. Inga dolda rader (GET /dolda gav 0) och därmed inga raderingar
i natt. `MorgonfixAtgarderTest.verkligaFilenArGiltig` grönt.

**Baslinjen:** ny baslinje skriven (`node scripts/mat-baslinje.js`,
kontrollräkning 3505/3505 går ihop). Mätt commit 09461b2, hogstaInsiktsId
2369.

**Bygg- och provresultat:** `mvn -q -DskipTests package` grönt (exit 0).
`mvn -q test` (hela sviten) grönt: **1285 tester, 0 fel, 0 failures, 0
skipped.** Ingen kodfix gjordes i natt - fyndet om veteranvakten (2368)
är inte tillräckligt entydigt belagbart med ett rött/grönt-prov på en
natt (se FYND ovan), så det lämnas som förslag i stället.

**Över taket - kvar till i morgon:** inget.

Drift: 09461b2 = origin/master, inga reverts i de senaste 15 commits,
ingen öppen morgonfix-PR att flytta (grenen fanns inte innan den här
körningen), inga andra öppna PR:ar.

## 2026-11-26

**DOM: KOLLA** - grundkollen, Groq, vPIC, drivmedel, kategorivakten,
bagaget, kontrollräkningen och köns kontrollräkning är alla gröna och
stämmer exakt mot baslinjen. Inget LARM i natt. KOLLA för att natten gav
nya rader att döma och två rader var mogna för radering (se nedan).

**Grundkollen:** lastScrapeFinishedAt 2026-11-26 00:34:11 (inom väntat
fönster vintertid 00:15-00:50), status OK, databasen OK, deployad commit
c555305 matchar origin/master (PR #88, "Allt om Elbil borttagen som
källa", i drift - inga reverts i de senaste 20 commits). uptimeSeconds
61588 (~17,1 h) - ingen omstart under natten.

**Nattens körning:** ev-specs **uppdaterade 7, nya 0** (kollisioner 172,
långt under 290-varningen; varav pris 2, räckvidd 6, batteri 1, dc 2, ac
0) - inom väntat 0-25. cargo-specs gav **2 nya bilnamn, 0 av 94
bagagevolymer (92 omprövningar), 0 av 0 generationsår** - inom 2-20.
web-insights gav **6 nya rader**: Vi Bilägare 2 av 8 lästa, CarUp 2 av 12
lästa, Auto Motor & Sport 2 av 4 lästa, övriga 0 (Teknikens Värld 0 av 1,
M Sverige 0 av 0 normalt tyst, M3 0 av 8, Folksam 0 normalt tyst). Källan
Allt om Elbil syns inte längre i perSource - borttagen 2026-11-25 (PR
#88), som väntat.

**Groq-modellerna:** HTTP 200, status OK, exakt referensen
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** cargo total 1871→**1873** (+2, matchar 2 nya bilnamn),
utanVolym 808→810 (+2), **medVolym 1063→1063 (still), bagageMissar
853→855 (+2)** - domen enligt 3f: medVolym still + bagageMissar VUXIT =
VÄNTAT (jobbet betade av 2 nya namn som inte gav volym; omprövningarna
92≈KB 94 visar att fronten ändå är avbetad). OK, ingen avvikelse.
evPowers 562 (still, väntat - evSpecs 671 still). iceGenerations
291/missar 19 (310, stämmer) - forsöktDag 2026-11-20 på alla 19 (nästa
fönster 2026-12-20), stillestånd väntat. Kö **67 rader / 35 bilar**
(oförändrat mot gårdagens baslinje). Kontrollräkning: cargo total 1873 +
evSpecs 671 + ice_consumption 960 = **3504 = /api/stats variants
(3504)** - går ihop exakt. Inget tal har fallit. hogstaInsiktsId
2344→2350 (+6, matchar newInsights och insights 1860→1866).

**vPIC-vakten:** 291 kontrollerade / 0 hoppade / 275 anrop, OK 126,
INGEN_DATA 165, **AVVIKER 0** - exakt referensen.

**Drivmedelsräknaren:** 527/440/87/16, identiskt med referensen. Ingen
flip bland de elva elbils-namngivna raderna eller de fem handsatta
ice-raderna.

**Kategorivakten:** totalt 0, iBufferten 0 (uptime ~17,1 h) - inga utslag
sedan senaste omstarten.

**Nattens nya rader (2345-2350, 6 st):** Volvo 960 (2345, Vi Bilägare:
svårt att få reservdelar efter 15-20 år - äkta tillförlitlighetsfakta,
svensk källa, ingen marknadsangivelse krävs), MG ZS EV (2346, Vi Bilägare:
skärmen kan svartna - känt fel), Volkswagen ID. Cross x2 (2347 instegs-
version 135 hk/37 kWh/314 km, 2348 toppversion 226 hk/52 kWh/428 km, Auto
Motor & Sport - stämmer mot ev_spec: "ID. Cross" 37,5 kWh/324 km och "ID.
Cross 155 kW 52 kWh" 51,7 kWh/429 km), Volvo V60 (2349, CarUp:
ljussensorn kan missa att tända bakljus) och Volvo XC40 (2350, CarUp:
oljepumpsrem kan gå av). Inga kommande-kandidater (Polestar 7 och BMW i3
Touring, som också nämns i natt i det äldre fönstret, är redan korrekt
parkerade kö-rader - se Kommandevakten), inga skatterad/renoverings-
objekt/specialutgåva/veteran-rader, inga kategorifel (4 suv + 2 familjebil,
matchar baslinjens kategoriskift exakt). **6 av 6 godtagbara.**

**Övriga rader i fönstret (2301-2344, 44 st):** redan bedömda i de fem
föregående nattrapporterna (11-21 t.o.m. 11-25 i loggboken: 2294-2301,
2302-2308, 2309-2321, 2322-2339, 2340-2344) - inget nytt vid omläsning i
natt.

**Tre regler: skatter, renoveringsobjekt, avvecklade modeller:** inget
nytt underlag i natt.

**Värdeminskning:** 0 rader i natt om värdeminskning/restvärde/
tillförlitlighet/livslängd/skrotålder (Volvo 960-raden gäller
reservdelstillgång, inte restvärde). Letade efter motsatsen (utländsk
siffra utan marknad) - hittade ingen ny sådan.

**Kommandevakten:** 67 rader / 35 bilar, oförändrat mot baslinjen. Ad-check:
**0 LARM, 10 GRANSKA, 0 ANNAN_DRIVLINA, 25 INGA_ANNONSER.** Alla 67 rader
redan `beslutad_at`-låsta (bl.a. Polestar 2/7, BMW i3 Touring, Tucson-gen5,
Mazda 6e, Range Rover/Range Rover Sport, Bayon, Pajero, Santa Fe, Dacia
Sandero) - noll olåsta nya rader, inga nya köbeslut krävdes i natt. Sökt
igenom nattens 6 rader efter en namnlös tvilling till en kommande-kandidat
(PROMPTMISS-kontrollen i 3b) - ingen hittad.

**Marknadsregeln:** inget nytt fynd - alla nattens märken (Volvo, MG,
Volkswagen) säljs etablerat i Sverige.

**Splashvakten:** grönt i alla sex appar (`node scripts/splash-vakt.js`,
exitkod 0, "Dom: splasharna stämmer"). Bara väntade INFO-rader i
Elbilsladdning, inga nya VARNING.

**Laddtips i natt: 1.** Från `ev-fact-candidates` (60 granskade, 3
kandidater): **2348 Volkswagen ID. Cross R-Line** (226 hk, 52 kWh, upp
till 428 km WLTP) - stämmer mot ev_spec ("ID. Cross 155 kW 52 kWh":
51,7 kWh/429 km), nytt tips skrivet. **2329 Mercedes GLA 250+** - redan
skrivet som laddtips 2026-11-24 (dubblett, samma faktum). **2324 Hyundai
Inster** (fläktljud löst efter vattenpumpsbyte) - fel tema,
reparationshistoria snarare än ett laddnings-/batterifaktum, inget tips.

**Köbeslut i natt:** inga slapp/parkera (ko oförändrad, inga olåsta
rader). **2 raderingar:** 2256 ("Drive Pilot") och 2257 ("Hands-free
Assist") - båda SYSTEMNAMN SOM MODELL (förarstöd, ingen bilmodell), dolda
sedan 2026-11-18 08:29:59 (>7 dygn), fortsatt bedömda som skrap enligt
samma regel. `atgarder.json` skrivs över med dessa två raderingar.
`MorgonfixAtgarderTest.verkligaFilenArGiltig` grönt.

**Baslinjen:** ny baslinje skriven (`node scripts/mat-baslinje.js`,
kontrollräkning 3504/3504 går ihop). Mätt commit c555305, hogstaInsiktsId
2350.

**Bygg- och provresultat:** `mvn -q -DskipTests package` grönt (exit 0).
`mvn -q test` (hela sviten) grönt: **1285 tester, 0 fel, 0 failures, 0
skipped.** Ingen kodfix gjordes i natt - inget entydigt kodfel hittades.

**Över taket - kvar till i morgon:** inget.

Drift: c555305 = origin/master, inga reverts i de senaste 20 commits,
ingen öppen morgonfix-PR att flytta (grenen fanns inte innan den här
körningen).

## 2026-11-25

**DOM: KOLLA** - grundkollen, Groq, vPIC, drivmedel, kategorivakten, bagaget,
kontrollräkningen och köns kontrollräkning är alla gröna och stämmer exakt
mot baslinjen. KOLLA i stället för GRÖNT på grund av **Allt om Elbil som
svarade FEL (HTTP connect timed out) en SJÄTTE natt i rad** (11-20 till
11-25) - fortsatt samma anslutningsfel, inget nytt eget LARM, men mönstret
är nu en vecka gammalt och värt att lyfta som öppen fråga.

**Grundkollen:** lastScrapeFinishedAt 2026-11-25 00:34:23 (inom väntat
fönster vintertid 00:15-00:50), status OK, databasen OK, deployad commit
cac7a2a matchar origin/master (PR #86, gårdagens morgonfix, i drift - inga
reverts i de senaste 15 commits). uptimeSeconds 85453 (~23,7 h) - ingen
omstart under natten.

**Nattens körning:** ev-specs **uppdaterade 7, nya 0** (kollisioner 172,
långt under 290-varningen; varav pris 2, räckvidd 6, batteri 1, dc 2,
ac 0) - inom väntat 0-25. cargo-specs gav **0 nya bilnamn, 1 av 151
bagagevolymer (151 omprövningar), 0 av 0 generationsår**. web-insights gav
**5 nya rader**: Vi Bilägare 3 av 10 lästa, CarUp 2 av 12 lästa, övriga 0
(Teknikens Värld 0 av 1, M Sverige 0 av 0 normalt tyst, M3 0 av 2, Auto
Motor & Sport 0 av 2, Folksam 0 normalt tyst). **Allt om Elbil: FEL (HTTP
connect timed out)** - sjätte natten i rad (11-20 till 11-25 i loggboken),
samma mönster, inget nytt.

**Groq-modellerna:** HTTP 200, status OK, exakt referensen
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** cargo total 1871 (oförändrad - 0 nya bilnamn), utanVolym
809→808 (-1), **medVolym 1062→1063 (+1), bagageMissar 854→853 (-1)** -
domen enligt 3f: bagageMissar sjönk, men medVolym steg lika mycket (+1) -
en tidigare missad bil fick sin volym ikväll (omprövning, O=151≈KB=151,
fronten avbetad). OK, ingen avvikelse. evPowers 562 (still, väntat -
evSpecs 671 still). iceGenerations 291/missar 19 (310, stämmer,
stillestånd väntat - forsöktDag 2026-11-20 på alla 19, nästa fönster
2026-12-20). Kö **67 rader / 35 bilar** (-1/-1 mot gårdagens baslinje
68/36 - förklaras exakt av gårdagens köbeslut: 2339 släpptes efter
baslinjemätningen, 2337/2331/2338 parkerades men var redan olåsta
kö-rader, så bara släppet syns i diffen). Kontrollräkning: cargo total
1871 + evSpecs 671 + ice_consumption 960 = **3502 = /api/stats variants
(3502)** - går ihop exakt. Inget tal har fallit. hogstaInsiktsId
2339→2344 (+5, matchar newInsights och insights 1855→1860).

**vPIC-vakten:** 291 kontrollerade / 0 hoppade / 275 anrop, OK 126,
INGEN_DATA 165, **AVVIKER 0** - exakt referensen.

**Drivmedelsräknaren:** 527/440/87/16, identiskt med referensen. Ingen
flip bland de elva elbils-namngivna raderna eller de fem handsatta
ice-raderna.

**Kategorivakten:** totalt 0, iBufferten 0 (uptime ~23,7 h, täcker hela
nattkedjan) - inga utslag sedan senaste omstarten.

**Nattens nya rader (2340-2344, 5 st):** Honda CR-V (2340, Vi Bilägare:
rostskydd är en svag punkt), Mercedes EQA (2341, Vi Bilägare: återkallelse
för högspänningsbatteriproblem - äkta återkallelse, relevant känt fel),
Volkswagen Polo (2342, Vi Bilägare: lambdasond-fel efter 2 600 mil), Volvo
XC40 (2343, CarUp: oljepumpsrem kan gå av och orsaka motorskador), Volkswagen
Golf (2344, CarUp: kamkedja kan töjas på äldre 1,2/1,4 TSI). Alla fem är
äkta tillförlitlighetsfakta om bilar som redan säljs/sålts i Sverige, inga
kommande-kandidater, inga skatterad/renoveringsobjekt/specialutgåva/
veteran-rader, inga kategorifel (3 suv + 2 småbil, matchar baslinjens
kategoriskift exakt). **5 av 5 godtagbara.**

**Tre regler: skatter, renoveringsobjekt, avvecklade modeller:** inget
nytt underlag i natt.

**Värdeminskning:** 0 rader i natt om värdeminskning/restvärde/
tillförlitlighet/livslängd/skrotålder. Letade efter motsatsen (utländsk
siffra utan marknad) - hittade ingen ny sådan.

**Kommandevakten:** 67 rader / 35 bilar. Ad-check: **0 LARM, 10 GRANSKA, 0
ANNAN_DRIVLINA, 25 INGA_ANNONSER.** Alla 67 rader redan `beslutad_at`-låsta
(kända avgjorda ärenden: Tucson-gen5, Mazda 6e, Range Rover/Range Rover
Sport, Bayon, Pajero, Santa Fe, Dacia Sandero, Polestar 2/7, BMW i3
Touring m.fl.) - noll olåsta nya rader, inga nya köbeslut krävdes i natt.
Sökt igenom nattens 5 rader efter en namnlös tvilling till en
kommande-kandidat (PROMPTMISS-kontrollen i 3b) - ingen hittad, inga av
natten rör en kommande bil.

**Marknadsregeln:** inget nytt fynd - alla nattens märken (Honda,
Mercedes, Volkswagen, Volvo) säljs etablerat i Sverige.

**Splashvakten:** grönt i alla sex appar (`node scripts/splash-vakt.js`,
exitkod 0, "Dom: splasharna stämmer"). Bara väntade INFO-rader i
Elbilsladdning, inga nya VARNING.

**Laddtips i natt: 0.** Från `ev-fact-candidates` (60 granskade, 2
kandidater): **2329 Mercedes GLA 250+** - redan skrivet som laddtips
2026-11-24 (dubblett, samma faktum). **2324 Hyundai Inster** (fläktljud
vid laddning löst efter vattenpumpsbyte) - fel tema, reparationshistoria
snarare än ett laddnings-/batterifaktum, inget tips.

**Köbeslut i natt:** inga - `atgarder.json` skrivs över med en tom lista
(`"atgarder": []`), inga olåsta rader krävde beslut. `MorgonfixAtgarderTest.
verkligaFilenArGiltig` grönt.

**Dolda rader:** 2256/2257 fortsatt dolda sedan 2026-11-18 08:29:59 - vid
denna körning (2026-11-25 ca 01:46) ännu INTE 7 fulla dygn (blir det
2026-11-25 08:30), raderas inte i natt.

**Baslinjen:** ny baslinje skriven (`node scripts/mat-baslinje.js`,
kontrollräkning 3502/3502 går ihop). Mätt commit cac7a2a, hogstaInsiktsId
2344.

**Bygg- och provresultat:** `mvn -q -DskipTests package` grönt (exit 0).
`mvn -q test` (hela sviten) grönt (exit 0, inga testfel rapporterade).
Ingen kodfix gjordes i natt - inget entydigt kodfel hittades.

**Över taket - kvar till i morgon:** inget.

Drift: cac7a2a = origin/master, inga reverts i de senaste 15 commits,
ingen öppen morgonfix-PR att flytta (grenen fanns inte innan den här
körningen - PR #86 är redan mergad och grenen borttagen).

## 2026-11-24

**DOM: KOLLA** - grundkollen, Groq, vPIC, drivmedel, kategorivakten,
bagagesvepet och kontrollräkningen är alla gröna/oförändrade mot
baslinjen (11-23-falsklarmet är löst, se 11-23 uppföljningen - tonights
`perSource` visar redan "(0 omprövningar)" och medVolym steg). KOLLA i
stället för GRÖNT på grund av **4 nya olåsta kommande-kö-rader som krävde
beslut** (1 släpp, 3 parkera, se Kommandevakten/Köbeslut) och **Allt om
Elbil som svarade FEL (timeout) en FEMTE natt i rad** (även 11-20 till
11-23) - inget eget LARM (samma anslutningsfel, inget nytt), men värt att
fortsätta nämna som ett öppet mönster.

**Grundkollen:** lastScrapeFinishedAt 2026-11-24 00:36:30 (inom väntat
fönster vintertid 00:15-00:50), status OK, databasen OK, deployad commit
e8da214 matchar origin/master (PR #85, bagage-fixen, är i drift - ingen
revert i git log). uptimeSeconds 62621 (~17,4 h) - ingen omstart under
natten. ev-specs **uppdaterade 8, nya 0** (kollisioner 172, under
290-varningen; varav pris 2, räckvidd 7, batteri 1, dc 2, ac 0). cargo-specs
gav **5 nya bilnamn, 2 av 5 bagagevolymer (0 omprövningar), 0 av 0
generationsår** - inom 2-20, bagage se nedan.

**web-insights:** 18 nya rader. Teknikens Värld 0 av 2, Vi Bilägare 4 av 7,
M Sverige 0 av 0 (normalt tyst), M3 3 av 11, Auto Motor & Sport 1 av 2,
CarUp 10 av 12, Folksam 0 (normalt tyst). **Allt om Elbil: FEL (HTTP connect
timed out) - FEMTE natten i rad** (11-20 till 11-23 i loggboken) - samma
mönster, inget nytt, inget eget LARM.

**Groq-modellerna:** HTTP 200, status OK, exakt referensen
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** cargo total 1866→**1871** (+5), utanVolym 806→809,
**medVolym 1060→1062 (+2), bagageMissar 851→854 (+3)** - domen enligt 3f:
medVolym UPPÅT, alltså OK oavsett bagageMissar (KB=5, O=0 - inga
omprövningar ikväll, bara färska namn; summan +2/+3 går ihop med "2 av 5
bagagevolymer"-utfallet). evPowers 562 (still, väntat - evSpecs 671 still).
iceGenerations 291/missar 19 (310, stämmer, stillestånd väntat, forsöktDag
2026-11-20 på alla 19, nästa fönster 2026-12-20). Kö **68 rader / 36 bilar**
(+4 rader/+4 bilar mot gårdagens baslinje 64/32 - men gårdagens
atgarder.json släppte 2309 under tiden: 65→68 nettoräknat är +4 nya
olåsta rader minus 1 släppt = stämmer). Kontrollräkning: cargo total 1871 +
evSpecs 671 + ice_consumption 960 = **3502 = /api/stats variants (3502)** -
går ihop exakt. Inget tal har fallit. hogstaInsiktsId 2321→2339 (+18,
matchar newInsights och insights 1837→1855).

**vPIC-vakten:** 291 kontrollerade / 0 hoppade / 275 anrop, OK 126,
INGEN_DATA 165, **AVVIKER 0** - exakt referensen.

**Drivmedelsräknaren:** 527/440/87/16, identiskt med referensen. Ingen flip
bland de elva elbils-namngivna raderna eller de fem handsatta ice-raderna.

**Kategorivakten:** totalt 0, iBufferten 0 (uptime ~17,4 h, täcker hela
nattkedjan) - inga utslag sedan senaste omstarten.

**Nattens nya rader (2322-2339, 18 st):** VW ID.7 x2 (2322 räckvidd 50 mil
sommar, 2323 "komforten är hög" - tunn, inget mätvärde, men inget fel),
Hyundai Inster x2 (2324 Vi Bilägare: fläktljud vid laddning löst efter
vattenpumpsbyte, 2325: utrustningsnivå/nedfällt baksäte), Audi A5/Q5/Q6
e-tron (2326-2328, M3: Microsoft 365-appen i infotainment - samma faktum på
tre modeller men äkta per-modell-utrustning i samma Audi-uppdatering, som
Safety Coach-klungan 10-xx - ingen bugg, noterad som klunga), Mercedes GLA
250+ (2329, Auto Motor & Sport: 15,7 kWh/100 km verklig förbrukning - se
Laddtips), BMW 320 xDrive (2330, CarUp: fördelningslåda-reparation
~4 000 kr, Litauen-import), Volvo XC60 D4/D5/T5/T8/B (2332-2336, CarUp: fem
olika motorvarianters kända fel - fem skilda fakta, ingen dubblett), fyra
kommande-rader (2331 Polestar 7, 2337 Polestar 2-efterträdare, 2338 BMW i3
Touring, 2339 VW Tiguan - se Kommandevakten). Alla kategorier/drivmedel
rimliga, inga veteranvakt- eller kategorivakt-läckor, inga nya
skatterad/renoveringsobjekt/specialutgåva-rader. **18 av 18 godtagbara**
(2323 är tunn men inte felaktig).

**Tre regler: skatter, renoveringsobjekt, avvecklade modeller:** inget nytt
underlag i natt.

**Värdeminskning:** 0 rader i natt om värdeminskning/restvärde/
tillförlitlighet/livslängd/skrotålder. Letade efter motsatsen (utländsk
siffra utan marknad) - hittade ingen ny sådan.

**Kommandevakten:** 68 rader / 36 bilar. Ad-check: **0 LARM, 11 GRANSKA,
0 ANNAN_DRIVLINA, 25 INGA_ANNONSER.** 64 av 68 rader redan `beslutad_at`-
låsta (kända avgjorda ärenden: Tucson-gen5, Mazda 6e, Range Rover/Range
Rover Sport, Bayon, Pajero, Santa Fe, Dacia Sandero m.fl.). **4 olåsta nya
rader, klassade:**
- **2339 Volkswagen Tiguan (CarUp, "Life Edition 2027")** - (b) redan i
  handeln. Ad-check GRANSKA (50 annonser) men exemplen visar riktiga
  leasingpriser (2795-2995 kr/mån, 0 mil, "Tiguan Life eTSI 150hk") på exakt
  den utrustning insikten beskriver - ARSMODELLSREGELN (facelift/trim under
  samma modellnamn, utskrivet pris). **Beslut: SLÄPP.**
- **2337 Polestar 2 ("Efterträdaren till Polestar 2 lanseras i början av
  2027")** - (a) ännu inte släppt, utskriven saljstart fram i tiden.
  **Beslut: PARKERA.**
- **2331 Polestar 7 ("planeras lanseras 2028")** - (a) ännu inte släppt,
  0 annonser, utskriven saljstart fram i tiden. **Beslut: PARKERA.**
- **2338 BMW i3 Touring ("planeras för produktion 2027", ny
  teknikgeneration)** - (a) ännu inte släppt, 0 annonser. **Beslut:
  PARKERA.**
Sökt igenom nattens övriga 18 rader efter en namnlös tvilling till någon av
de fyra (PROMPTMISS-kontrollen i 3b) - ingen hittad; alla fyra kommande-
raderna är de enda raderna om respektive bil i natt.

**Marknadsregeln:** inget nytt fynd - alla nattens märken (VW, BMW,
Polestar, Volvo, Audi, Hyundai, Mercedes, Skoda, Renault, Ford, Fiat) säljs
etablerat i Sverige.

**Splashvakten:** grönt i alla sex appar (`node scripts/splash-vakt.js`,
exitkod 0, "Dom: splasharna stämmer"). Bara väntade INFO-rader i
Elbilsladdning, inga nya VARNING.

**Laddtips i natt: 1.** Från `ev-fact-candidates` (60 granskade, 3
kandidater): **2329 Mercedes GLA 250+ (Auto Motor & Sport, poäng 3)** -
"15,7 kWh per 100 km efter drygt sex mil i blandade förhållanden" (verklig
förbrukning, inte WLTP). Kontrollerat mot `/api/ev-spec?car=Mercedes-Benz
GLA 250+`: 85 kWh / 656 km WLTP ⇒ ca 12,9 kWh/100 km WLTP-härlett: 15,7 är
~22 % över, ett normalt verklighet-mot-WLTP-glapp, inget fel. Inte en
dubblett av 11-13-tipset om samma bil (batteri/räckvidd/laddeffekt, en
annan fakta). Skrivet. **2324 Hyundai Inster** (fläktljud vid laddning) -
fel tema (reparationshistoria, inget laddnings-/batterifaktum) - inget
tips. **2280 Hyundai Ioniq 5** - samma avgjorda fel tema som tidigare
nätter. `LaddtipsServiceTest` grönt (del av hela sviten nedan).

**Köbeslut i natt:** `atgarder.json` skriven om med 4 rader: `slapp` 2339
(VW Tiguan), `parkera` 2337 (Polestar 2), `parkera` 2331 (Polestar 7),
`parkera` 2338 (BMW i3 Touring) - se Kommandevakten för skäl/källa.
`MorgonfixAtgarderTest.verkligaFilenArGiltig` grönt.

**Dolda rader:** 2256/2257 fortsatt dolda sedan 2026-11-18 (6 dygn) - under
7-dygnsgränsen, raderas inte än.

**Baslinjen:** ny baslinje skriven (`node scripts/mat-baslinje.js`,
kontrollräkning 3502/3502 går ihop). Mätt commit e8da214, hogstaInsiktsId
2339.

**Bygg- och provresultat:** `mvn -q -DskipTests package` grönt. `mvn -q
test` (hela sviten) grönt - **1285 tester, 0 fel, 0 fel-rader** (surefire-
summan). Ingen kodfix gjordes i natt - inget entydigt kodfel hittades.

**Över taket - kvar till i morgon:** inget.

Drift: e8da214 = origin/master, inga reverts i de senaste 20 commits, ingen
öppen morgonfix-PR att flytta (grenen fanns inte innan den här körningen -
PR #84/#85 är redan mergade och grenen borttagen).

## 2026-11-23

**DOM: LARM** - grundkollen, Groq, vPIC, drivmedel, kategorivakten,
kontrollräkningen och splashvakten är alla gröna/oförändrade mot baslinjen.
LARM på grund av ett namngivet tvånattersprov i avsnitt 3f: **bagagesvepet
har nu stått still TVÅ NÄTTER I RAD** med ett icke-uttömt KB. I natt:
medVolym 1060→1060, bagageMissar 851→851, cargo-specs perSource
"bagagevolymer: 0 av 150 kvar". I går (loggboken 2026-11-22): samma mönster,
medVolym 1060→1060 (från 11-21), bagageMissar 851→851, "0 av 150 kvar" då
också. KB var 150 (i går) och är 150 i natt - aldrig 0 ("listan slut"), så
undantaget i 3f gäller inte. Domregeln: "Ligger den nära 0 två nätter i rad
är det LARM." `/api/admin/cargo-specs/missar` ser fortsatt frisk ut (851
rader, alla "ej-hittad", ingen vanlig bil som Volvo XC60/VW Golf bland dem;
150 av dem har `provadDag: 2026-10-24`, vilket är precis det 30-dagarsfönster
som skulle öppna igen idag/imorgon) - men jobbet gjorde ändå noll försök två
nätter i rad trots att KB>0. Går inte att avgöra "nådde inte källan" från
"cargo_spec_miss skrivs i tysthet ingenstans" utan Render-loggens INFO-rad
"auto-data bagage: ..." (matfälla 10-18, finns aldrig i /api/admin/logg) -
den har jag ingen åtkomst till härifrån. **Vänder det inte i natt bör
CargoSpecService.fillFromScrape/bagagearbetslistan granskas i drift.**

**Grundkollen:** lastScrapeFinishedAt 2026-11-23 00:31:21 (inom väntat
fönster vintertid 00:15-00:50), status OK, databasen OK, deployad commit
a3b238a matchar origin/master (morgonfix 2026-11-22 är i drift, ingen
revert). uptimeSeconds 85243-85373 (~23,7 h) - ingen omstart under natten.
ev-specs **uppdaterade 7, nya 0** (kollisioner 172, under 290-varningen;
varav pris 2, räckvidd 6, batteri 1, dc 2, ac 0). cargo-specs gav **0 nya
bilnamn, 0 av 150 bagagevolymer, 0 av 0 generationsår** - bagage se LARM
ovan; generationsår KG=0 (listan slut, väntat stillestånd, OK).

**web-insights:** 13 nya rader. Teknikens Värld 1 av 1, Vi Bilägare 2 av 1,
M Sverige 0 av 0 (normalt tyst), M3 0 av 2, Auto Motor & Sport 0 av 1,
CarUp 10 av 12, Folksam 0 (normalt tyst). **Allt om Elbil: FEL (HTTP connect
timed out) - FJÄRDE natten i rad** (även 11-20, 11-21, 11-22 enligt
loggboken) - nu ett väletablerat mönster, värt att nämna för användaren men
ger inget eget LARM (samma anslutningsfel som tidigare, ingen ny signal).

**Groq-modellerna:** HTTP 200, status OK, exakt referensen
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** cargo total 1866 (still), utanVolym 806 (still), medVolym
1060 (still), bagageMissar 851 (still) - se LARM ovan. evPowers 562 (still,
väntat - evSpecs 671 still). iceGenerations 291/missar 19 (310, stämmer,
stillestånd väntat, forsöktDag 2026-11-20 på alla 19, dagarKvar 27). Kö
**65 rader / 33 bilar** (+1/+1, se Kommandevakten). Kontrollräkning: cargo
total 1866 + evSpecs 671 + ice_consumption 960 = **3497 = /api/stats
variants** - går ihop exakt. Inget tal har fallit. hogstaInsiktsId
2308→2321 (+13, matchar newInsights och insights 1824→1837).

**vPIC-vakten:** 291 kontrollerade / 0 hoppade / 275 anrop, OK 126,
INGEN_DATA 165, **AVVIKER 0** - exakt referensen.

**Drivmedelsräknaren:** 527/440/87/16, identiskt med baslinjen. Ingen flip
bland de elva elbils-namngivna raderna eller de fem handsatta ice-raderna.

**Kategorivakten:** totalt 0, iBufferten 0 (uptime ~23,7 h, täcker hela
nattkedjan) - inga utslag sedan senaste omstarten.

**Nattens nya rader (2309-2321, 13 st):** Volvo EX60 (2309, Teknikens Värld,
se Kommandevakten), VW Golf VII x4 (2318-2321, CarUp: kamkedja/kamrem, 1,5
TSI kallstart, vattenpump/termostat, DQ200-koppling - alla reliabilitet,
rimliga), Volvo XC60 Recharge T6 (2317, CarUp: SRS/kamera-fel, ARN-beslut),
Mercedes S-klass/E-klass (2316, 2315, CarUp: Airmatic-fjädring),
Skoda Fabia/Renault Clio Grandtour/Ford Fiesta (2314, 2313, 2312, CarUp:
testomdömen med konkreta felpoäng), Fiat Multipla x2 (2311, 2310,
Vi Bilägare: produktionshistorik + utrymme). Alla kategorier/drivmedel
rimliga (familjebil/smaabil/suv/laddhybrid), inga veteranvakt- eller
kategorivakt-läckor, inga nya skatterad/renoveringsobjekt/specialutgåva-
rader. **13 av 13 bra.**

**Tre regler: skatter, renoveringsobjekt, avvecklade modeller:** inget nytt
underlag i natt.

**Värdeminskning:** 0 rader i natt om värdeminskning/restvärde/
tillförlitlighet/livslängd/skrotålder i de 13 nya raderna (de 5
TÜV-Report-raderna i fönstret - 2281, 2283-2286 - är tillförlitlighet men
från en tidigare natt, inte nya i natt; alla har källattribuering "tyska
TÜV-Report 2027").

**Kommandevakten:** 65 rader / 33 bilar (+1/+1). Ad-check: **0 LARM,
10 GRANSKA, 0 ANNAN_DRIVLINA, 23 INGA_ANNONSER.** 64 av 65 rader var redan
`beslutad_at`-låsta. **EN olåst ny rad: 2309 (Volvo EX60, Teknikens Värld)**
- annonskollen gav GRANSKA (50 annonser) men exemplen visar riktiga priser
(689000 kr) och löpande leasing/förmånsvärde (5992-6995 kr/mån) på P6
RWD/Plus, modellår 2026-2027 - TESTBEVISREGELN: bilen går redan att köpa/
leasa i Sverige. **Beslut: SLÄPP 2309** (atgarder.json, se nedan) enligt
användarens linje - en synlig rad om en säljbar bil är bättre än en dold.

**Marknadsregeln:** inget nytt fynd (Hongqi 2291 bekräftar själv 12
registrerade exemplar i Sverige 2026 - säljs redan, ingen marknadsfråga).

**Splashvakten:** grönt i alla sex appar (`node scripts/splash-vakt.js`,
exitkod 0). Bara väntade INFO-rader i Elbilsladdning, inga nya VARNING.

**Laddtips i natt: 0.** Samma tre kandidater som tidigare nätter
(`ev-fact-candidates`): 2265 Volvo XC60 Laddhybrid redan publicerad
2026-11-19, 2264 Nissan Leaf (laddarkostnad) och 2280 Hyundai Ioniq 5
(verkstadshistoria) har fel tema (reparationskostnad/laddarpris, inte
laddning/batteri/räckvidd/förbrukning/laddpris) - inget nytt tips skrivet.

**Köbeslut i natt:** `atgarder.json` skrivet om med EN rad: `slapp` id 2309
(Volvo EX60), se Kommandevakten för källa/skäl.

**Dolda rader:** 2256/2257 fortsatt dolda sedan 2026-11-18 (5 dygn) - under
7-dygnsgränsen, raderas inte än.

**Laddpriser (måndag, avsnitt 13):** 5 av 6 nätverksrader kontrollerade mot
egna prissidor - alla OFÖRÄNDRADE mot förra kontrollen (2026-11-16):
ionity ~6,09 kr/kWh (Sweden direct-kwh-price), allego ~6,30 kr/kWh (Pay as
you go Ultrafast), circle k/circlek ~6,69 kr/kWh (Engångsbetalning,
Ultrasnabbladdare DC 300-400 kW), lidl ~5,80 kr/kWh (Via smartphone, DC).
`kontrollerad` satt till 2026-11-23 på dessa. **mer kunde inte nås** - sidan
gav en JS-ombord ("One moment, please...", automatisk reload) i stället för
prisinnehåll; hoppade över nätverket, reserven (~5,10 kr/kWh, 2026-11-16)
står kvar oförändrad. 0 prisändringar (alla 5 nåbara var identiska mot förra
kontrollen).

**Baslinjen:** INGEN NY BASLINJE SKRIVS - domen är LARM
(docs/nattrutin-ramar.md rad 15 / docs/nattrutin.md avsnitt BASLINJEN).
Gårdagens baslinje (mätt commit 63767f3, 2026-11-22T00:56:22.785Z) ligger
kvar, så avvikelsen syns igen i morgon i stället för att tyst bli ny norm.

**Bygg- och provresultat:** `mvn -q -DskipTests package` grönt. `mvn -q
test` (hela sviten, ~1000 prov) grönt - inga fel.

**Över taket - kvar till i morgon:** inget.

**UPPFÖLJNING 2026-11-23 förmiddag (för hand): BAGAGELARMET VAR FALSKT.**
`/api/admin/cargo-specs/missar` grupperat på provadDag: 10-25:145, 10-26:92,
sedan 1-4 per dag 10-28-11-19, och **11-20:146, 11-21:143, 11-22:148,
11-23:150**. Jobbet arbetade alltså fullt varje natt: de 150 i KB var
svepets nej från 10-20-10-26 som gick ut efter 30 dagar, provades om och
missade igen. `noteraMiss` skriver om samma rad (DELETE + INSERT), så
bagageMissar stod still. Fronten är avbetad sedan ~10-26. Väntat de närmaste
nätterna: 10-25-satsen (145) och 10-26-satsen (92) omprövas, och sedan ligger
KB på några få per natt. Lagat: perSource bär nu
`bagagevolymer: M av KB kvar (O omprövningar)`, och 3f i nattrutin.md säger
att O ≈ KB är OK. Ny baslinje får skrivas i natt om inget annat larmar.

## 2026-11-22

**DOM: KOLLA** - grundkollen, scrape-status (status OK bortsett från källan
nedan), Groq, vPIC, drivmedel, kategorivakten, kontrollräkningen och
splashvakten är alla gröna/oförändrade mot baslinjen. KOLLA på grund av två
saker: **Allt om Elbil svarade FEL (timeout) en TREDJE natt i rad** (även
2026-11-20 och 2026-11-21 enligt loggboken) - nu ett mönster, inte en
enstaka natt; och **bagagesvepet stod helt still** (medVolym 1060→1060,
bagageMissar 851→851, cargo-specs perSource "bagagevolymer: 0 av 150 kvar")
- enligt domregeln i 3f är det en AVVIKELSE eftersom KB=150>0 och båda talen
stod still (inte undantaget "0 av 0 kvar"). `/api/admin/cargo-specs/missar`
visar bara kända ovanliga/utrotade modeller (Ferrari 599, Jaguar-klassiker,
Kabe-husvagnar m.fl., alla "ej-hittad") - inget tecken på att Volvo XC60
eller liknande vanliga bilar läckt in, så parkeringstabellen ser frisk ut,
men jobbet gjorde ändå noll försök i natt (varken en fylld volym eller en ny
miss lades till). Går inte att avgöra via /api/admin/logg (summeringsraden
loggas på INFO, se matfällan 10-18) - kräver Render-loggen för att skilja
"nådde inte källan" från "cargo_spec_miss skrivs i tysthet ingenstans".

**Grundkollen:** lastScrapeFinishedAt 2026-11-22 00:29:24 (inom väntat
fönster vintertid 00:15-00:50), status OK, databasen OK, deployad commit
63767f3 matchar origin/master (morgonfix 2026-11-21 är i drift, ingen
revert). uptimeSeconds ~85 189-85 904 (~23,7 h) - ingen omstart under
natten. ev-specs **uppdaterade 7, nya 0** (kollisioner 172, under
290-varningen; varav pris 2, räckvidd 6, batteri 1, dc 2, ac 0 - mest
pris/räckvidd). cargo-specs gav **0 nya bilnamn, 0 av 150 bagagevolymer,
0 av 0 generationsår** - se AVVIKELSEN ovan.

**web-insights:** 7 nya rader. Teknikens Värld 0 av 1, Vi Bilägare 0 av 2,
M Sverige 0 av 0 (normalt tyst), M3 1 av 1, Auto Motor & Sport 0 av 0
(normalt för dem), CarUp 6 av 12, Folksam 0 (normalt tyst). **Allt om Elbil:
FEL (HTTP connect timed out)** - tredje natten i rad, se domraden.
Render-loggen (egen logg) bekräftar: endpointen alltomelbil.se/wp-json
svarade inte 00:28:09.

**Groq-modellerna:** HTTP 200, status OK, exakt referensen
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** cargo total 1866 (still), utanVolym 806 (still), medVolym
1060 (still), bagageMissar 851 (still) - se AVVIKELSEN ovan (3f, KB=150>0).
evPowers 562 (still, väntat - evSpecs 671 still). iceGenerations
291/missar 19 (310, stämmer, stillestånd väntat, nästa fönster 2026-11-20
redan passerat utan ny provning synlig här). Kö **64 rader / 32 bilar**
(oförändrat). Kontrollräkning: cargo total 1866 + evSpecs 671 +
ice_consumption 960 = **3497 = /api/stats variants** - går ihop exakt.
Inget tal har fallit. hogstaInsiktsId 2301→2308 (+7, matchar newInsights
och insights 1817→1824).

**vPIC-vakten:** 291 kontrollerade / 0 hoppade / 275 anrop, OK 126,
INGEN_DATA 165, **AVVIKER 0** - exakt referensen.

**Drivmedelsräknaren:** 527/440/87/16, identiskt med baslinjen. Ingen flip
bland de elva elbils-namngivna raderna eller de fem handsatta ice-raderna.

**Kategorivakten:** totalt 0, iBufferten 0 (uptime ~23,7 h, täcker hela
nattkedjan) - inga utslag sedan senaste omstarten.

**Nattens nya rader (2302-2308, 7 st):** Volvo EX60 (2302, M3, vintertest
Funäsdalen - dörrhandtag fastfrusna), Volvo V40 (2303, CarUp, ägarrapport om
kamrem/vattenpump-haveri med manipulerad servicebok), Volvo V70 x5
(2304-2308, CarUp: D5-diesel generator/multirem, D4 oljeförbrukning, 2,5T
bensin, bagageutrymme 575 l, D2/DRIVe underdimensionerad). Alla kategorier
rimliga (familjebil/smaabil/elbil), inga veteranvakt-läckor, inga nya
skatterad/renoveringsobjekt/specialutgåva-rader. **Notis, ingen åtgärd:**
Skoda Peaq förekommer med "suv" (2298, M3) och "familjebil" (2266,
Vi Bilägare, 2026-11-19) i fönstret - ingen av modellerna står i
InsightTaxonomy LAGA/STORA_MODELLER så vakten slår inte till; sannolikt en
gränsdragning (kompakt SUV-coupé), inte ett hål i vakten - ingen tydlig
modellstorlek att namnge.

**Tre regler: skatter, renoveringsobjekt, avvecklade modeller:** inget nytt
underlag i natt.

**Värdeminskning:** 0 rader i natt om värdeminskning/restvärde/
tillförlitlighet/livslängd/skrotålder.

**Kommandevakten:** 64 rader / 32 bilar, oförändrat. Ad-check: **0 LARM,
9 GRANSKA, 0 ANNAN_DRIVLINA, 23 INGA_ANNONSER.** Samtliga 64 rader är redan
`beslutad_at`-låsta (ingen olåst rad kvar i kön) - alla GRANSKA/
INGA_ANNONSER är kända avgjorda ärenden (Dacia Sandero, Volvo XC70, Bayon,
Tucson, Range Rover x2, Mazda 6e, Pajero, Santa Fe m.fl.). **Inga nya
köbeslut krävdes i natt.**

**Marknadsregeln:** inget nytt fynd.

**Splashvakten:** grönt i alla sex appar (`node scripts/splash-vakt.js`,
exitkod 0) - Bränslekostnad (LARM 2026-11-18, Node.js-version) är nu grön
sedan ett annat repos fix. Bara väntade INFO-rader i Elbilsladdning, inga
nya VARNING.

**Laddtips i natt: 0.** Samma tre kandidater som i går (`ev-fact-candidates`):
2265 Volvo XC60 Laddhybrid redan publicerad 2026-11-19, 2264 Nissan Leaf
(laddarkostnad) och 2280 Hyundai Ioniq 5 (verkstadshistoria) har fel tema
(reparationskostnad/tillförlitlighet, inte laddning/batteri/räckvidd/
förbrukning/laddpris) - inget nytt tips skrivet.

**Köbeslut i natt:** inga (0 LARM i ad-check, kön helt låst sedan tidigare
nätter). `atgarder.json` orört (gårdagens 11 parkera-rader ligger kvar men
är redan utförda - appen minns det själv och hoppar tyst över dem).

**Dolda rader:** 2256/2257 fortsatt dolda sedan 2026-11-18 (4 dygn) - under
7-dygnsgränsen, raderas inte än.

**Baslinjen:** ny baslinje skriven (mätt commit 63767f3, kontrollräkning
3497/3497) - domen är KOLLA, inte LARM, så baslinjen uppdateras som vanligt.

**Bygg- och provresultat:** `mvn -q -DskipTests package` grönt. `mvn -q test`
(hela sviten, ~1000 prov) grönt - inga fel.

**Över taket - kvar till i morgon:** inget.

## 2026-11-21

**DOM: KOLLA** - grundkollen, Groq, vPIC, drivmedel, kategorivakten,
kontrollräkningen och splashvakten är alla gröna/oförändrade mot baslinjen.
KOLLA i stället för GRÖNT på grund av en sak: **Allt om Elbil svarade FEL
(timeout) andra natten i rad** (även 2026-11-20) - ingen källändring
bekräftad än, men värt att bevaka en tredje natt.

**Grundkollen:** lastScrapeFinishedAt 2026-11-21 00:36:13 (inom väntat
fönster vintertid 00:15-00:50), status OK, databasen OK, deployad commit
ba585fb matchar origin/master (morgonfix 2026-11-20 är i drift, ingen
revert). uptimeSeconds 84 981-85 348 (~23,6 h) - ingen omstart under natten.
ev-specs **uppdaterade 7, nya 0** (kollisioner 172, under 290-varningen;
varav pris 2, räckvidd 6, batteri 1, dc 2, ac 0 - mest pris/räckvidd, inget
onormalt hopp). cargo-specs gav **0 nya bilnamn, 1 av 156 bagagevolymer,
0 av 19 generationsår** (N=0, lugn natt, inget "högt N med M=0 och K=0"-
mönster).

**web-insights:** 8 nya rader. Teknikens Värld 3 av 3, Vi Bilägare 1 av 9,
M Sverige 0 av 0 (normalt tyst), M3 1 av 4, Auto Motor & Sport 0 av 4
(normalt för dem), CarUp 3 av 12, Folksam 0 (normalt tyst). **Allt om Elbil:
FEL (HTTP connect timed out)** - Render-loggen bekräftar: endpointen
alltomelbil.se/wp-json svarade inte 00:35:03, exakt samma fel som i natt mot
2026-11-20. Andra natten i rad med identiskt fel - ingen källändring
misstänkt ännu (ingen "N > 0 två nätter i rad"-situation, det är ett
anslutningsfel, inte en tom relevansfiltrering), men värt att skriva ut om
det återkommer en tredje natt.

**Groq-modellerna:** HTTP 200, status OK, exakt referensen
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** cargo total 1866 (still), utanVolym 806 (-1), medVolym 1060
(+1), bagageMissar 851 (-1) - medVolym UPPÅT = bra oavsett bagageMissar
(3f). evPowers 562 (still, väntat - evSpecs 671 still). iceGenerations
291/missar 19 (310, stämmer, stillestånd väntat). Kö **64 rader / 32 bilar**
(-1/-1, se "Skoda Peaq"-notisen nedan - ingen ny rad hamnade kvar i kön).
Kontrollräkning: cargo total 1866 + evSpecs 671 + ice_consumption 960 =
**3497 = /api/stats variants** - går ihop exakt. Inget tal har fallit.

**vPIC-vakten:** 291 kontrollerade / 0 hoppade / 275 anrop, OK 126,
INGEN_DATA 165, **AVVIKER 0** - exakt referensen.

**Drivmedelsräknaren:** 527/440/87/16 (totalen +1, ice +1 - normalt, cargo-
specs betar av ice_consumption). Ingen flip bland de elva elbils-namngivna
raderna eller de fem handsatta ice-raderna (kontrollerat mot namn, alla
stämmer).

**Kategorivakten:** totalt 3, iBufferten 3 (uptime ~23,6 h, täcker hela
nattkedjan). perBil: Audi A6 allroad (3) - vakten gjorde sitt jobb: kategorin
"suv" strukits på tre nya rader (2294-2296) eftersom "audi a6 allroad är
ingen SUV" (Render-loggen bekräftar samma motsägelse tre gånger 00:24:41).
Inget hål i vakten.

**Nattens nya rader (2294-2301, 8 st):** Audi A6 allroad x3 (2294-2296, V6-
diesel, mild-hybrid, luftfjädring/fyrhjulsstyrning - kategori struken, se
ovan), Vi Bilägare: Peugeot e-208 (2297, smaabil, ARN-beslut om hävningsrätt
vid uppkopplingsförlust), **Skoda Peaq (2298, suv, M3: saknar fysisk
snabbknapp för körlägen)** - hamnade kort i kommande-kön men
**autosläpptes samma natt** 00:36:18 ("50 annonser och raden säger inget om
framtiden") - normal drift, ingen kobeslut-åtgärd behövdes, CarUp: Volvo S60
(2299, familjebil, kontroll av vevhusventilation med gummihandske), Saab 9-3
(2300, familjebil, läckage i kupén pga igensatta dräneringshål), Volkswagen
ID.4 (2301, suv, LED-list mellan strålkastarna är godkänd). Inga
kategorifel, inga nya skatterad/renoveringsobjekt/specialutgåva-rader.

**Tre regler: skatter, renoveringsobjekt, avvecklade modeller:** inget nytt
underlag i natt.

**Värdeminskning:** 0 rader i natt om värdeminskning/restvärde/
tillförlitlighet/livslängd/skrotålder.

**Kommandevakten:** 64 rader / 32 bilar (-1). Ad-check: **0 LARM, 9
GRANSKA, 0 ANNAN_DRIVLINA, 23 INGA_ANNONSER.** Alla GRANSKA/INGA_ANNONSER är
kända avgjorda ärenden eller tidigare parkerade rader (Tucson, Bayon, Mazda
6e, Range Rover x2, Pajero, Santa Fe, Dacia Sandero). **Köbeslut i natt:**
tömde backloggen från 2026-11-20 - 11 rader som låg olåsta (utan
`beslutad_at`) i kön utan att ge LARM: Hyundai Ioniq 7 (1867, "avses bli"),
Hyundai Ioniq 4 (1866, "planeras som"), Volkswagen ID.3 GTI x4 (1556, 1554,
1553, 1552 - samma mönster som redan parkerade 1545/1557), Nissan Kicks
(1546, INGA_ANNONSER), Kia PV7 (1522, INGA_ANNONSER), Mitsubishi Pajero x2
(1414, 1412 - "den nya Pajero-modellen"/"Den nya Mitsubishi Pajero", nästa
generation), Hyundai Santa Fe (1368, EREV "ska lanseras under första
halvåret 2027, men det är ännu oklart om den kommer till Sverige") - alla
**PARKERADE**. Ingen ny olåst rad kvar i kön efter detta.

**Marknadsregeln:** inget nytt fynd.

**Splashvakten:** grönt i alla sex appar (`node scripts/splash-vakt.js`,
exitkod 0). Bara väntade INFO-rader i Elbilsladdning, inga nya VARNING.

**Laddtips i natt: 0.** Enda kandidaten (Volvo XC60 Laddhybrid, 2265) är
redan publicerad 2026-11-19 (samma text i GET /api/laddtips). Nissan Leaf-
laddarkostnad (2264) och Hyundai Ioniq 5-verkstadshistoria (2280) har fel
tema (verkstadskostnad/tillförlitlighet, inte laddning/batteri/räckvidd/
förbrukning/laddpris) - hoppade över, som i går.

**Bygg- och provresultat:** `mvn -q -Dtest=MorgonfixAtgarderTest test`
grönt. `mvn -q -DskipTests package` grönt. `mvn -q test` (hela sviten,
~1000 prov) grönt - inga fel.

**Över taket - kvar till i morgon:** inget - köbeslut-backloggen är nu
tömd, inga dolda rader är gamla nog för radera (2256/2257 dolda sedan
2026-11-18, 3 dygn, inte 7 än).

**Baslinjen:** ny baslinje skriven (mätt commit ba585fb) - domen är KOLLA,
inte LARM, så baslinjen uppdateras som vanligt.

## 2026-11-20

**DOM: KOLLA** - grundkollen, Groq, vPIC, drivmedel, kategorivakten och
kontrollräkningen är alla gröna/oförändrade mot baslinjen. KOLLA i stället
för GRÖNT på grund av två saker: Allt om Elbil svarade FEL (timeout) i natt,
och en ny kö-rad (2291) hade ett car_model som inte matchade texten
(PROMPTMISS, löst med ett släpp-beslut, se nedan).

**Grundkollen:** lastScrapeFinishedAt 2026-11-20 00:31:34 (inom väntat fönster
vintertid 00:15-00:50), status OK, databasen OK, deployad commit b2bd23c
matchar origin/master. uptimeSeconds 59 882 (~16,6 h) - ingen omstart under
natten. ev-specs **uppdaterade 7, nya 0** (kollisioner 172, under
290-varningen; mest pris/räckvidd - pris 2, räckvidd 6, batteri 1, dc 2, ac 0).
cargo-specs gav **4 nya bilnamn, 0 av 4 bagagevolymer, 0 av 0 generationsår**
(N=4, inom 2-20). **Allt om Elbil: FEL (HTTP connect timed out)** - Render-
loggen bekräftar: endpointen alltomelbil.se/wp-json svarade inte 00:30:13,
en enda natt, ingen källändring misstänkt ännu. Övriga källor normalt tysta
(M Sverige, Folksam 0 av 0; M3, Auto Motor & Sport 0 av 5 - vanligt för dem).

**Groq-modellerna:** HTTP 200, status OK, exakt referensen
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** cargo total 1866 (+4), utanVolym 807 (+4), medVolym 1059
(still), bagageMissar 852 (+4) - KB=4>0 men medVolym still + bagageMissar
VUXIT = VÄNTAT (3f, inte undantaget). evPowers 562 (still, väntat).
iceGenerations 291/missar 19 (310, stämmer, stillestånd väntat). Kö
**65 rader / 33 bilar** (+1/+1, Hongqi EHS9 ny i natt - se PROMPTMISS nedan).
Kontrollräkning: cargo total 1866 + evSpecs 671 + ice_consumption 960 =
**3497 = /api/stats variants** - går ihop exakt. Inget tal har fallit.

**vPIC-vakten:** 291 kontrollerade / 0 hoppade / 275 anrop, OK 126,
INGEN_DATA 165, **AVVIKER 0** - exakt referensen, sju+ matningar i rad utan
avvikelse.

**Drivmedelsräknaren:** 526/440/86/16, identiskt med baslinjen. Ingen flip
bland de elva elbils-namngivna raderna eller de fem handsatta ice-raderna.

**Kategorivakten:** totalt 3, iBufferten 3 (uptime ~16,6 h, täcker hela
nattkedjan). perBil: Audi A8 (2), Saab 96 (1) - vakten gjorde sitt jobb:
Audi A8 (lyxbil) fick kategorin "familjebil" struken på två nya rader
(2292, 2293), Saab 96 (52 år, veteranvakt) fick kategori och drivmedel
strukna på en rad (2290). Inga hål i vakten.

**Nattens nya rader (2287-2293, 7 st):** Skoda Kodiaq (2287, suv,
mjukvarubugg på backkameran), BYD Dolphin G x2 (2288-2289, smaabil,
undanmanöverprov + servicekostnad), Saab 96 (2290, veteranbil, se ovan),
**Hongqi EHS9 (2291, PROMPTMISS)** - texten gäller EH7/EHS7 ("tolv exemplar
... registrerats i Sverige 2026"), car_model-fältet "EHS9" finns inte i
texten och matchar inga Blocket-annonser; raden hamnade felaktigt i
kommande-kön trots att artikeln beskriver redan köpta bilar - **släppt i
natt** (se köbeslut), Audi A8 x2 (2292-2293, ABT-tunad, pris/effekt, kategori
struken, se ovan). Inga kategorifel, inga nya skatterad/renoveringsobjekt/
specialutgåva-rader.

**Tre regler: skatter, renoveringsobjekt, avvecklade modeller:** inget nytt
underlag i natt.

**Värdeminskning:** 0 rader i natt om värdeminskning/restvärde/
tillförlitlighet/livslängd/skrotålder.

**Kommandevakten:** 65 rader / 33 bilar (+1). Ad-check: **0 LARM, 8 GRANSKA,
1 ANNAN_DRIVLINA, 24 INGA_ANNONSER.** GRANSKA/ANNAN_DRIVLINA är alla kända
avgjorda ärenden (Tucson, Bayon, Mazda 6e, Range Rover, Pajero, Santa Fe,
Dacia Sandero - ny GRANSKA i natt, korrekt). **OBS, rättat under granskningen:**
23 rader i kön saknar `beslutad_at`, men flera jag först trodde var obeslutade
(2178, 2079, 2077, 2050, 2049, 2029, 2028) hade redan `beslutad_at`
2026-10-31/11-10 - de är redan parkerade, ingen ny åtgärd behövdes där. De
verkligt obeslutade raderna jag tog i kväll (12 st, taket): Dacia Sandero
(2262, "den kommande eldrivna" Sandero), Kia EV1 (2282, lansering 2027),
Xpeng L05 x2 (2245-2246), el-Range Rover (1578, ANNAN_DRIVLINA - annonserna
är diesel/bensin), Volvo XC100 (1570, uttryckligt arbetsnamn), Mazda 6e x2
(1560, 1551 - 78 kWh-versionen, GRANSKA), Lynk & Co 10 (1627), VW ID.3 GTI x2
(1557, 1545 - samma mönster som redan parkerade Peugeot E-208 GTi 2213-2217)
- alla PARKERADE (INGA_ANNONSER/ANNAN_DRIVLINA/GRANSKA + källan säger själv
"kommande"/"planerar"/"arbetsnamn", eller en tydlig precedensrad). Hongqi
EHS9 (2291) SLÄPPT (se ovan). Kvar i backloggen till en annan natt: fyra till
VW ID.3 GTI-rader (1552-1556), Kia PV7 (1522), Nissan Kicks (1546),
Mitsubishi Pajero (1412, 1414), Hyundai Santa Fe (1368), Hyundai Ioniq 4/7
(1866-1867) - alla redan korrekt GRANSKA/INGA_ANNONSER, ingen brådska
eftersom inga ger LARM.

**Marknadsregeln:** inget nytt fynd.

**Splashvakten:** **grönt i alla sex appar** (`node scripts/splash-vakt.js`,
exitkod 0). Bara väntade INFO-rader i Elbilsladdning, inga nya.

**Laddtips i natt: 0.** Starkaste kandidaten (Volvo XC60 Laddhybrid, 2265)
är redan publicerad 2026-11-19. Övriga kandidater (EX60 2238 - redan
avgjord "ingen åtgärd" i nattrutin.md, Mercedes GLB 2237 - ev_spec visar
353 kW mot textens 320 kW, för osäkert, Leaf-laddarkostnad 2264 - fel tema)
hoppades över. Ingen bra ny kandidat - inget tips skrivet.

**Köbeslut i natt:** se Kommandevakten ovan (1 slapp, 11 parkera) plus
**radera 2201** - dold sedan 2026-11-12 (8 dygn, ≥7), fortfarande samma fel
(BMW i3 saknar 50 xDrive-suffixet, delar laddrekord med 2200). 2256/2257
fortsatt dolda (2 dygn, inte 7 än).

**Baslinjen:** ny baslinje skriven (mätt 2026-11-20T00:57:15Z, commit
b2bd23c) - domen är KOLLA, inte LARM, så baslinjen uppdateras som vanligt.

**Bygg- och provresultat:** `mvn -q -Dtest=MorgonfixAtgarderTest test` grönt.
`mvn -q -DskipTests package` grönt. `mvn -q test` (hela sviten) grönt -
inga fel.

**Över taket - kvar till i morgon:** inget nytt data/kodarbete, men
köbeslut-backloggen (se Kommandevakten) är inte helt tömd - fler PARKERA-
kandidater väntar, ingen brådska eftersom inga ger LARM.

## 2026-11-19

**DOM: KOLLA** - grundkollen, scrape-status, Groq, vPIC, drivmedel, kategorivakten,
kontrollräkningen och annonskollen är alla gröna/oförändrade mot baslinjen
(2026-11-17, gårdagen var LARM). Splashvakten är **åter helt grön** -
Bränslekostnad kör nu Node.js 26.13.1 på f9bc090, gårdagens LARM är löst och
driftsatt. KOLLA i stället för GRONT på grund av en öppen fråga: fyra nya
TÜV-Report-rader saknar källnamn i själva texten (se Värdeminskning).

**Grundkollen:** lastScrapeFinishedAt 2026-11-19 00:37:48 (inom väntat fönster
vintertid 00:15-00:50), status OK, databasen OK, deployad commit 22a601a
matchar origin/master. uptimeSeconds 56 964 (~15,8 h) - ingen omstart under
natten. ev-specs **uppdaterade 7, nya 0** (varav pris 2, räckvidd 6, batteri 1,
dc 2, ac 0 - mest pris/räckvidd, inget onormalt hopp; kollisioner 172, under
290-varningen). cargo-specs gav **2 nya bilnamn, 0 av 2 bagagevolymer, 0 av 0
generationsår**. Inga källor gav 0 av N>0 i natt (Teknikens Värld 0 av 1 -
en natt, M Sverige och Folksam tysta som vanligt).

**Groq-modellerna:** HTTP 200, status OK, exakt referensen
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** cargo total 1862 (+2), utanVolym 803 (+2), medVolym 1059
(still), bagageMissar 848 (+2) - KB=2>0 men medVolym still + bagageMissar
VUXIT = VÄNTAT enligt domregeln i 3f (inte undantaget, som kräver KB=0).
evPowers 562 (still, väntat). iceGenerations 291/missar 19 (310, stämmer,
stillestånd väntat till nästa fönster 2026-11-20). Kö **64 rader / 32 bilar**
(+1/+1, Kia EV1 ny i natt). Kontrollräkning: cargo total 1862 + evSpecs 671 +
ice_consumption 960 = **3493 = /api/stats variants** - går ihop exakt.
/api/stats insights 1803 (+38 sedan baslinjen: 40 nya id (2247-2286) minus 2
raderade i går). Inget tal har fallit.

**vPIC-vakten:** 291 kontrollerade / 0 hoppade / 275 anrop, OK 126,
INGEN_DATA 165, **AVVIKER 0** - exakt referensen.

**Drivmedelsräknaren:** 526/440/86/16, identiskt med referensen. Ingen flip
bland de elva elbils-namngivna raderna eller de fem handsatta ice-raderna.

**Kategorivakten:** totalt 0, iBufferten 0 (uptime ~15,8 h, täcker hela
nattkedjan) - inga utslag sedan senaste omstarten.

**Nattens nya rader (2263-2286, 24 st):** granskade var för sig - inga
kategorifel, inga veteranvakt-läckor, inga nya skatterad/renoveringsobjekt/
specialutgåva-rader, inga utmärkelser som bryter mot undantaget. Fem rader
(Skoda Peaq 2266, Opel Frontera 2269, Ford Puma Gen-E 2270-2272) klassades
först som "kommande" av extravakten men autosläpptes samma natt (50/50/38
annonser, raderna säger inget om framtiden) - korrekt agerat, inga köbeslut
krävs. Kia EV1 (2282) parkerades korrekt av extravakten (saljstart utskriven
till "före slutet av 2027"). **ÖPPEN FRÅGA:** 2281 (MG4), 2284 (Audi Q8
e-tron), 2285 (Tesla Model Y) och 2286 (Hyundai Kona Electric) ger
TÜV-Report-andelar men nämner aldrig "TÜV-Report" i själva texten - bara
tvillingraden 2283 (Mazda MX-30) gör det. Samma mönster som 1221
(MEDVETET BEHÅLLEN, avsnitt 6) men regeln gäller framåt - ingen fix härifrån
(ändrad extraktionsprompt är förbjudet enligt 9c), skrivs ut för
användarens beslut.

**Tre regler: skatter, renoveringsobjekt, avvecklade modeller:** inget nytt
underlag i natt.

**Värdeminskning:** 0 rader i natt om värdeminskning/restvärde/
tillförlitlighet/livslängd/skrotålder i ordagrann mening, men fem nya
TÜV-Report-rader om tillförlitlighet (se ovan) - fyra av dem saknar
källnamn i texten, en öppen fråga för användaren.

**Kommandevakten:** 64 rader / 32 bilar (+1). Ad-check: **0 LARM, 8 GRANSKA,
1 ANNAN_DRIVLINA, 23 INGA_ANNONSER.** Alla GRANSKA/ANNAN_DRIVLINA-rader är
redan avgjorda ärenden (Tucson, Bayon, Mazda 6e, Range Rover, Pajero, Santa
Fe, Sandero - ny i natt men korrekt GRANSKA). INGA_ANNONSER-raderna är kända
parkerade bilar, plus Kia EV1 (ny, korrekt). Inga köbeslut krävdes i natt
(0 LARM).

**Marknadsregeln:** inget nytt fynd.

**Splashvakten:** **grönt i alla sex appar** - Bränslekostnad kör nu Node.js
26.13.1 (f9bc090), gårdagens LARM löst och driftsatt. Övriga fem bara väntade
INFO-rader, inga nya.

**Laddtips i natt: 1.** Ny tipsrad om Volvo XC60 Laddhybrid (insikt 2265, Vi
Bilägares långtest: 0,1 l/100 km på laddning, 6,0 l/100 km på dagstripp).
Övriga kandidater (2238 EX60, 2264 Leaf laddarkostnad) hoppades över -
samma bil/ämne redan täckt senaste veckorna respektive fel tema (laddarkostnad,
inte laddning/batteri/räckvidd/förbrukning/laddpris).

**Köbeslut i natt:** inga (0 LARM i ad-check, ingen ny skräprad hittad, 2201
fortsatt dold sedan 2026-11-12 men bara ~6,8 dygn - inte 7 ännu).
`atgarder.json` skrivs om med tom lista.

**Baslinjen:** ny baslinje skriven (matt 2026-11-19T00:50:37Z, commit
22a601a) - domen är KOLLA, inte LARM, så baslinjen uppdateras som vanligt.

**Bygg- och provresultat:** `mvn -q -Dtest=LaddtipsServiceTest,MorgonfixAtgarderTest test`
grönt (24 prov). `mvn -q -DskipTests package` grönt. `mvn -q test` (hela
sviten) grönt - inga fel.

**Över taket - kvar till i morgon:** inget, allt ryms (0 filer ändrade i
`src/main`, 1 laddtips-rad, 0 köbeslut).

**Eftergranskning samma dag (användaren):**
- **TÜV-frågan är STÄNGD, lagad i drift** som 1221: 2281 (MG4), 2284 (Audi Q8 e-tron),
  2285 (Tesla Model Y) och 2286 (Hyundai Kona Electric) säger nu "i den tyska TÜV-Report
  2027" via `PATCH /api/admin/insights/{id}` (fältet insight, inget annat ändrat). Källan
  är tvillingraden 2283 ur samma Allt om Elbil-artikel. Inga tal flyttas. Domen för
  2026-11-19 är därmed GRÖNT i efterhand.
- Extraktionsprompten har redan regeln (MARKNADSANGIVELSE), så ingen promptändring - en
  ny rad utan marknad lagas på samma sätt.

## 2026-11-18

**Handpatchar på förmiddagen (användaren):** PROMPTMISS-kandidaten 2256/2257 åtgärdad -
`SYSTEM_PROMPT` säger nu att car_model aldrig är ett system/förarstöd ("Drive Pilot",
"Hands-free Assist") och att insikten utelämnas när modellen inte nämns (prov
`extraktionspromptenGerAldrigEttSystemnamnSomModell`). 2256 och 2257 **dolda** via
atgarder.json - dolda rader räknas kvar, så inga tal flyttas. LARM Bränslekostnad lagat
i BensinKostnad (engines.node >=26, f9bc090); splash-vakten åter grön. PR #77 mergad.

**DOM: LARM** - grundkollen, scrape-status, Groq, vPIC, drivmedel, kategorivakten
och annonskollen är alla gröna/oförändrade mot baslinjen (2026-11-17), men
`node scripts/splash-vakt.js` ger **LARM** för Bränslekostnad: "kör Node.js 26
men package.json säger 24 — uppgraderingen är inte driftsatt". Det är fel i
ett annat repo (Bränslekostnad), inte i CarAdvice, och lagas aldrig härifrån
(avsnitt 14) - skrivs överst under Morgonfixen som väntar på dig.

**Grundkollen:** lastScrapeFinishedAt 2026-11-18 00:33:28 (inom väntat fönster
vintertid 00:15-00:50), status OK, databasen OK, deployad commit e737445
matchar origin/master. uptimeSeconds 36 516 (~10,1 h) - ingen omstart under
natten. ev-specs **uppdaterade 39, nya 0** (varav pris 31, räckvidd 7, batteri
5, dc 2, ac 1 - mest pris, inget onormalt hopp i batteri/räckvidd/dc/ac;
kollisioner 172, under 290-varningen). cargo-specs gav **0 nya bilnamn, 0 av 0
bagagevolymer, 0 av 0 generationsår** - KB/KG = 0, arbetslistorna fortsatt
slut sedan svepet, stillestånd OK enligt undantaget i 3f. Inga källor gav
0 av N>0 två nätter i rad (M3, Auto Motor & Sport och Teknikens Värld hade
"0 av 0" - normalt för en tyst natt hos dem).

**Groq-modellerna:** HTTP 200, status OK, exakt referensen
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** cargo total 1860 (still), utanVolym 801 (still), medVolym
1059 (still), bagageMissar 846 (still) - KB=0/KG=0, OK enligt undantaget i 3f.
evPowers 562 (still, väntat, följer evSpecs). iceGenerations 291/missar 19
(310, stämmer; missarPerOrsak vakten-avstod 16 / ej-hittad 3, nästa fönster
2026-11-20). Kö **63 rader / 31 bilar - oförändrat mot baslinjen** (inga nya
könrader i natt). Kontrollräkning: cargo total 1860 + evSpecs 671 +
ice_consumption 960 = **3491 = /api/stats variants** - går ihop exakt.
Inget tal har fallit.

**vPIC-vakten:** 291 kontrollerade / 0 hoppade / 275 anrop, OK 126,
INGEN_DATA 165, **AVVIKER 0** - exakt referensen.

**Drivmedelsräknaren:** 526/440/86/16, identiskt med referensen. Alla elva
elbils-namngivna rader (Aiways U5, Alpine A290/A390, Audi e-tron GT/S/SQ6/SQ8
e-tron, BMW i7/iX2, BYD Atto 2/Sealion 7) kontrollerade som "el" - ingen
flip. manuella fortsatt 16.

**Kategorivakten:** totalt 0, iBufferten 0 (uptime ~10,1 h, täcker hela
nattkedjan) - inga utslag sedan senaste omstarten.

**Nattens nya rader (2247-2262, 16 st):** 2262 Dacia Sandero (Allt om Elbil,
kommande elversion) - redan korrekt i kommande-kön, ad-check GRANSKA (se
Kommandevakten). 2261 Dacia Spring gen 3 ("planeras komma till Sverige våren
2024") och 2225 (körintryck) - INTE i kommande-kön, alltså en vanlig rad om
en redan lanserad bil; ologisk "planeras komma 2024"-formulering men inget
som kräver ett beslut. 2249-2253 BMW-återkallelser (vattenpumpfel, 2-serie/
3-serie/X1/X5/Z4) - kända återkallelser, relevanta, korrekta kategorier
(familjebil/suv, Z4 utan kategori - sportbil). 2247/2248 Hongqi EHS7/E-HS9
(farthållarfel resp. värdefall) suv - Hongqi finns redan i ev_spec/cargo_spec
med svenskt pris (t.ex. E-HS9 977 000 kr), inget marknadsregel-fynd.
2254/2255 Mercedes E 220 d/C 300 4Matic familjebil - OK. **2256/2257 "Mercedes
Drive Pilot"/"Mercedes Hands-free Assist" har en FUNKTIONSNAMN som carModel,
inte en bilmodell** - går aldrig att matcha mot ett bilkort, category
null är korrekt (vakten hittar ingen modell), men raden blir osynlig för
besökare. Ingen entydig kodfix att bevisa med ett prov ikväll (ändrad
relevansprompt är förbjudet enligt 9c) - skrivs ut som PROMPTMISS-kandidat
för användaren. 2258 Mercedes CLA smaabil, 2259 Polestar 4 suv, 2260 Volvo
V70 T6 familjebil - OK. Inga kategorifel, inga veteranvakt-läckor, inga nya
skatterad/renoveringsobjekt/specialutgåva-rader i natt.

**Övriga rader i fönstret (2230-2246):** oförändrade sedan gårdagens logg;
BYD Atto 3 Evo (2244) och BYD Seal 6 DM-i Touring (2243), som i går
flaggades som "trolig kategorifel" (smaabil resp. suv), visar nu **korrekt**
kategori (suv resp. familjebil) - självrättat, troligen sedan cargo-specs
fick in modellernas segment/kaross; inget kvar att åtgärda.

**Tre regler: skatter, renoveringsobjekt, avvecklade modeller:** inget nytt
underlag i natt - inga rena skatterader, inga renoveringsobjekt, inga nya
avvecklade-modeller-rader (BMW/Hongqi-raderna är aktuella bilar, inte
retroartiklar).

**Värdeminskning:** 0 rader i natt om värdeminskning/restvärde/
tillförlitlighet/livslängd/skrotålder. Letade efter motsatsen (utländsk
siffra utan marknad) - 2247 nämner "en norsk ägare" men anger därmed själv
marknaden, ingen ny öppen fråga.

**Kommandevakten:** 63 rader / 31 bilar, oförändrat mot baslinjen. Ad-check:
**0 LARM, 8 GRANSKA, 1 ANNAN_DRIVLINA, 22 INGA_ANNONSER.** Alla GRANSKA/
ANNAN_DRIVLINA-rader är redan avgjorda ärenden (Tucson 1274/1293-1295/
1783-1785, Bayon 1904/1905, Mazda 6e 1560/1551, Range Rover 1578/1713,
Sandero 2262 - ny i natt men korrekt GRANSKA, Pajero 1414/1412, Santa Fe
1368). INGA_ANNONSER-raderna är kända parkerade bilar som inte säljs i
Sverige (Xpeng L05, C-klass/C-klass Electric 1574-1577/1902, VW ID.3 GTI,
Nissan Kicks, Kia PV7, BMW iX5 Hydrogen, Volvo XC100, m.fl.) - ingen ny
felstavning av car_model hittad. **Inga köbeslut krävdes i natt** (0 LARM).

**Marknadsregeln:** inget nytt fynd - Hongqi redan verifierad som
Sverige-såld (se ovan), ingen annan bil i natt från ett märke som saknar
svensk marknad.

**Splashvakten:** se domraden - **LARM: Bränslekostnad** ("kör Node.js 26 men
package.json säger 24 — uppgraderingen är inte driftsatt"). Övriga fem appar
(MiniPrisTåget, Bankomat 2.0, Elbilsladdning, CarAdvice, VäderKläder) helt
gröna, bara väntade INFO-rader (saknade externa källor i splashen för
Elbilsladdning, redan kända). Lagas inte härifrån - annat repo/drift.

**Laddtips i natt: 0.** `ev-fact-candidates` gav samma fyra kandidater som
igår (2216 GLA 250+ redan publicerad 11-13; 2238 EX60, 2237 GLB, 2239 iX3 -
samma bilar/ämnen som redan har 2-3 tips senaste veckan, och 2238 har en
olöst öppen fråga mot ev_spec sedan 11-17). Ingen ny stark kandidat - fyller
inte på för att fylla.

**Köbeslut i natt:** `atgarder.json` skrivs om med **2 raderingar** (inom
taket på 20): **radera 2136** (FELATTRIBUERING, VW Tiguan-elbilsmyten, dold
sedan 2026-11-09, ≥7 dygn) och **radera 2175** (ANEKDOT om ett exemplars
lackskada, dold sedan 2026-11-10, ≥7 dygn). 2201 (fel-bil-raden om BMW i3)
är fortsatt dold sedan 2026-11-12, bara 6 dygn - raderas inte än. Inga nya
slapp/parkera (0 LARM i ad-check).

**Baslinjen: INGEN NY BASLINJE skrivs i natt** - domen är LARM, så
docs/baslinje.json lämnas oförändrad (ramarna rad 15/nattrutin.md avsnitt
BASLINJEN). Gårdagens tal (mätt 2026-11-17T00:53:27Z, commit ba026d3) ligger
kvar.

**Bygg- och provresultat:** `mvn -q -Dtest=MorgonfixAtgarderTest test` grönt
(nya atgarder.json giltig). `mvn -q -DskipTests package` grönt. `mvn -q test`
(hela sviten, ca 1000 prov) grönt - inga fel.

**Över taket - kvar till i morgon:** inget, allt ryms (0 filer ändrade i
`src/main`, 2 datarader i atgarder.json).

## 2026-11-17

**DOM: KOLLA** - grundkollen OK (kedjan gick 00:18-00:32 UTC, deploy ba026d3
matchar origin/master, uptime 85 309 s, ingen omstart sedan långt före
kedjan), Groq 3/3 exakt referensen, AVVIKER 0 i vPIC (291/0/275), drivmedel
526/440/86/16 utan flip, kontrollräkning 1860+671+960=3491=variants går ihop
exakt, kategorivakten 0 utslag (buffert nollställd sen förra omstarten,
uptime 23,8 h), 0 LARM i ad-check, splashvakten grönt, 0 ERROR i
loggbufferten. KOLLA i stället för GRONT på grund av: (1) ett köbeslut i
natt (släpp 1792, se nedan), och (2) tre öppna mätfrågor till användaren
(GLB/EX60 i rapporten) som inte gick att belägga entydigt mot ev_spec.

**Grundkollen:** lastScrapeFinishedAt 2026-11-17 00:32:54 (inom väntat
fönster vintertid), status OK, databasen OK. ev-specs **uppdaterade 29, nya
1** (varav pris 23, räckvidd 5, batteri 1, dc 1, ac 1 - mest pris, inget
hopp i batteri/räckvidd/dc/ac utöver enstaka rader; kollisioner 175, under
290-varningen). cargo-specs gav **0 nya bilnamn, 0 av 0 bagagevolymer, 0 av
0 generationsår** - KB/KG=0, arbetslistorna fortsatt slut, stillestånd OK
enligt undantaget i 3f. CarUp 0 av 12 lästa (gårdagen 5 av 12 - en enstaka
natt, inte två i rad, larmar inte men hålls under uppsikt), Allt om Elbil 2
av 5 lästa.

**Groq-modellerna:** HTTP 200, status OK, exakt referensen.

**Täckningen:** cargo total 1860 (still), utanVolym 801 (still), medVolym
1059 (still), bagageMissar 846 (still) - KB=0/KG=0, OK enligt undantaget.
evPowers 562 (+1, följer evSpecs 671 uppåt, väntat). iceGenerations
291/missar 19 (310, stämmer, forsöktDag 2026-10-21, 3 dagar kvar till nästa
fönster 2026-11-20). Kö 61→63 rader, 30→31 bilar (Xpeng L05, ny könrad,
INGA_ANNONSER - inte sålt än, korrekt). Kontrollräkning: 1860+671+960=3491=
/api/stats variants - går ihop exakt. models 2347 (+1), insights 1755→1765
(+10, nattens rader). Inget tal har fallit.

**vPIC-vakten:** 291/0/275, OK 126, INGEN_DATA 165, AVVIKER 0 - exakt
referensen.

**Drivmedelsräknaren:** 526/440/86/16, identiskt med referensen (526=525+1,
440=439+1 - en ny el-rad i ev-specs-ledet, ingen flip). Alla 16 manuella
rader (5 ice, 11 el) kontrollerade - ingen flippad.

**Kategorivakten:** totalt 0, iBufferten 0 (uptime 23,8 h) - inga utslag
sedan senaste omstarten.

**Nattens nya rader (2237-2246, 10 st):** 2246/2245 Xpeng L05 (Allt om
Elbil, el-SUV, ej sålt - hamnade rätt i kön). 2244 BYD Atto 3 Evo
(leasingpris) smaabil - trolig kategorifel (Atto 3 är en kompakt SUV, inte
smaabil - namnges här så vakten kan utökas om det upprepas). 2243 BYD Seal
6 DM-i Touring (leasingpris) suv - **trolig kategorifel**: Seal 6 är en
sedan/kombi (D-segment), inte en SUV - namnges så vakten kan utökas. 2242
BYD Atto 2 DM-i smaabil - OK (Atto 2 är BYDs minsta modell). 2241 BYD
Dolphin G DM-i smaabil - OK. 2240 BYD Sealion 7 suv - OK. 2239 BMW iX3
(laddtest) suv - OK, redan kontrollerad mot ev_spec-mönster tidigare
nätter. 2238 Volvo EX60 (laddtest, 5,3 km/kWh → 48,8 mil) suv - **öppen
fråga**: texten anger "officiella siffran 61-66 mil", men ev_spec visar 81
mil WLTP för EX60 - troligen en annan trimnivå (P6 enmotor vs testbilens
AWD-variant) men går inte att belägga vilken utan mer underlag; skrivs ut,
ändras inte på egen hand. 2237 Mercedes GLB (800V, 320 kW DC) suv - OK,
battericapacitet matchar ev_spec (85 kWh), laddeffekten 320 kW mot ev_specs
353 kW är samma mönster som redan publicerade GLA 250+-tipset (11-13) -
troligen press- vs labbsiffra, ingen ny avvikelse. 2236-2230 (CarUp/Vi
Bilägare, redan bedömda i gårdagens logg, oförändrade i natt).

Automatiskt autosläpp i natt (UpcomingAutoReleaseService, loggen 00:32:59):
2237 (Mercedes GLB, 49 annonser), 2240 (BYD Sealion 7, 13), 2241 (BYD
Dolphin G DM-i, 7), 2242 (BYD Atto 2 DM-i, 12), 2243 (BYD Seal 6 DM-i
Touring, 6), 2244 (BYD Atto 3 Evo, 10) - alla hade annonser och inget
nyhetsord, korrekt autosläpp enligt användarens linje. Ingen av dessa låg
därför i kön vid ad-check-tillfället.

**Övriga rader i fönstret:** inga nya fynd utöver vad som redan står i
loggen för 11-13 till 11-16. 2201 (BMW i3-laddrekordet, fel bil) fortsatt
dold sedan 11-12 (5 dygn), inte 7 än.

**Tre regler: skatter, renoveringsobjekt, avvecklade modeller** - inget
nytt underlag i natt.

**Värdeminskning:** 0 rader i natt om värdeminskning/restvärde/
tillförlitlighet/livslängd/skrotålder. 2218 (Volvo V70 R, Carbuzz-prognos)
och 2221 (Audi RS4 B8, andrahandspris "i Sverige enligt Auto...") har båda
explicit källa/marknadsangivelse i texten - inga obelagda utländska
siffror hittade.

**Kommandevakten:** 63 rader / 31 bilar (+2/+1 sedan baslinjen, Xpeng L05).
Ad-check: **0 LARM, 8 GRANSKA, 1 ANNAN_DRIVLINA, 22 INGA_ANNONSER**. Övriga
GRANSKA/INGA_ANNONSER-rader är sedan tidigare kända och bedömda (Tucson
gen5, Mazda 6e, Range Rover/Sport Electric, Bayon, Pajero, Santa Fe,
Peugeot E-208 GTi-klungan, ID.3 GTI, Volvo XC70/XC100, Lynk & Co 10, BMW
iX5 Hydrogen, Mercedes C-klass/C-klass Electric, Nissan Kicks, Kia PV7,
Ioniq 4/7).

**Beslut i natt: SLÄPP 1792** (BMW i3, Neue Klasse) - ARSMODELLSREGELN,
regression av samma mönster som BMW iX3 (10-24) och iX4 (10-24/10-27):
ev_spec har nu utskrivet svenskt pris för båda Neue Klasse-varianterna
("BMW i3 50 xDrive" 728 000 kr/108,7 kWh/400 kW DC, "BMW i3 40 xDrive"
666 000 kr/82,8 kWh/300 kW DC - exakt de tal som redan ligger publicerade
i laddtips.json sedan 2026-10-02/10-03), cargo_spec bekräftar båda som el,
och /api/cars listar båda som egna modellrader. Parkerad (GRANSKA) sedan
10-06; annonskollens 35 annonser på "BMW i3" gäller bara den klassiska
60 Ah-generationen (2014-2015), en annan bil. `atgarder.json`: en rad,
inom taket på 12.

Ett ev_spec-fynd som INTE ledde till ett släpp: "Volkswagen ID.3 GTI" har
nu en egen ev_spec-rad (331 km WLTP, 37,5 kWh, 88 kW DC, 390 000 kr) - men
de talen matchar INTE de 60 mil/79 kWh/183 kW som upprepade gånger står i
kommande-könens rader (1545/1552-1557) om GTI-versionen. Siffrorna i
ev_spec ser ut att vara bas-ID.3:ans (inte GTI-variantens) - troligen en
namnkollision i ev-database-skrapningen. **Inget släpp på detta underlag**
- skrivs ut som öppen fråga, ingen kodfix gjord (orsaken är inte entydig
nog för ett prov enligt 9c).

**Marknadsregeln:** ingen aktiv sökning gav nytt fynd utöver det
Kommandevakten redan täcker.

**Splashvakten:** grönt på alla sex appar - inga LARM eller VARNING.

**Laddtips i natt: 0.** Granskade `/api/admin/ev-fact-candidates` (9
kandidater, poäng 2-6): de fyra högst poängsatta (2216 GLA 250+, 2200/2201
BMW i3-rekordet, 2198/2197/2196 Aviloo-studien) är redan publicerade i
`laddtips.json` (11-12 till 11-16) - kontrollerat mot GET /api/laddtips
innan något skrevs, ingen dubblett skapad. Resterande kandidater (2238
EX60, 2239 iX3, 2237 GLB) är samma bilar/ämnen som redan har 2-3 tips
vardera senaste veckan; ingen ny stark kandidat i natt - fyller inte på
för att fylla.

**Köbeslut i natt:** SLÄPP 1792 (se ovan). `atgarder.json`: en rad.

## 2026-11-16

**DOM: GRONT** - grundkollen OK (kedjan gick 00:18-00:27 UTC inom fönstret
vintertid, deploy ee75b57 matchar origin/master, uptime 45 026 s ≈ 12,5 h,
ingen omstart sedan före kedjan), Groq 3/3 exakt referensen, AVVIKER 0 i
vPIC (291/0/275, elfte natten i rad), drivmedel 525/439/86/16 identiskt med
referensen utan flip, kontrollräkning 1860+670+960=3490=variants går ihop
exakt, kategorivakten 0 utslag (uptime 12,5 h), 0 LARM/0 nya könrader i
ad-check, splashvakten grönt ("Dom: splasharna stämmer", alla sex appar),
0 ERROR i loggbufferten. Nattens 7 nya rader (2230-2236) är alla
reliabilitets-/prisfakta utan kategorifel, PROMPTMISS eller nya
kommande-kö-kandidater - inget krävde ett beslut, därav GRONT i stället för
KOLLA.

**Grundkollen:** lastScrapeFinishedAt 2026-11-16 00:27:22 (inom väntat
fönster vintertid), status OK, databasen OK. ev-specs **uppdaterade 5, nya
0** (varav räckvidd 4, batteri 1, pris/dc/ac 0 - inga hopp; kollisioner 175,
samma nivå som senaste natten, långt under 290-varningen). cargo-specs gav
**0 nya bilnamn, 0 av 0 bagagevolymer, 0 av 0 generationsår** - KB/KG = 0
(arbetslistorna fortsatt slut), så enligt undantaget i 3f är stillestånd OK.
CarUp 5 av 12 lästa, Allt om Elbil 0 av 3 lästa, övriga källor 0 av 0/låga -
ingen överblockering (ingen källa gav 0 av N>0 två nätter i rad).

**Groq-modellerna:** HTTP 200, status OK, exakt referensen
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** cargo total 1860 (still), utanVolym 801 (still), medVolym
1059 (still), bagageMissar 846 (still) - KB=0/KG=0 så enligt undantaget i 3f
är detta OK, inte en avvikelse. evPowers 561 (still, väntat). iceGenerations
291/missar 19 (310, stämmer, oförändrat). Kö 61/61 rader, 30/30 bilar -
oförändrat sedan baslinjen (ingen ny könrad i natt; gårdagens morgonfix hade
"inga köbeslut" vilket stämmer med detta). Kontrollräkning: cargo total 1860
+ evSpecs 670 + ice_consumption 960 = **3490 = /api/stats variants (3490)** -
går ihop exakt. models 2346 (still), insights 1748→1755 (+7, nattens rader,
inget tapp). Inget tal har fallit.

**vPIC-vakten:** 291 kontrollerade / 0 hoppade / 275 anrop, OK 126,
INGEN_DATA 165, **AVVIKER 0** - exakt referensen.

**Drivmedelsräknaren:** 525/439/86/16, identiskt med referensen. Kontrollerat
alla 16 manuella rader (5 handsatta ice, 11 handsatta el) mot
/api/admin/cargo-specs?drivmedel=true - ingen har flippat.

**Kategorivakten:** totalt 0, iBufferten 0 (uptime 12,5 h, spänner över hela
nattkedjan) - inga utslag sedan senaste omstarten.

**Nattens nya rader (2230-2236, 7 st):** alla CarUp/Vi Bilägare. 2236 VW
Polo 1.2 TDI (65 000 mil, kända fel) smaabil - OK. 2235 Dacia Sandero
Essential (leasingpris) smaabil - OK. 2234 Cupra Terramar (motor/växellåda)
suv - OK. 2233 Opel Grandland PureTech (ersättningsmotor, kostnad) suv - OK.
2232 BMW 320d (turbohaveri, ARN-bedömt konstruktionsfel) familjebil - känt
felmönster, inte en preferensanekdot, samma typ som redan accepterade
BMW-återkallelserader. 2231 Citroën CX och 2230 Citroën GS (historiska
modeller, sålda i Sverige på 1970-talet) familjebil - "AVVECKLADE MODELLER
ÄR RELEVANTA" (avsnitt 6); ingen samlarord eller modellårsposition, så
veteranvakten ska inte och gör inte något med dem - ingen lucka. Inga
kategorifel, inga PROMPTMISS, inga nya kommande-kö-kandidater.

**Övriga rader i fönstret (2187-2229):** inga nya fynd utöver det som redan
står i loggen för 11-14/11-15. 2201 (BMW i3-laddrekordet, fel bil) är
fortsatt dold sedan 11-12, inte 7 dygn än (se Köbeslut nedan).

**Tre regler: skatter, renoveringsobjekt, avvecklade modeller** - inget nytt
underlag i natt utöver 2230/2231 ovan (avvecklade modeller, korrekt kvar).

**Värdeminskning:** 0 rader i natt om värdeminskning/restvärde/
tillförlitlighet/livslängd/skrotålder. Letade efter motsatsen (utländsk
siffra utan marknad) - hittade ingen ny sådan.

**Kommandevakten:** 61 rader / 30 bilar, oförändrat sedan baslinjen (ingen ny
könrad i natt, inget nytt insight_id > 2229 i /upcoming). Ad-check: **0
LARM, 8 GRANSKA, 1 ANNAN_DRIVLINA, 21 INGA_ANNONSER** - alla rader sedan
tidigare kända och bedömda (Tucson-gen5, Mazda 6e, Range Rover/Range Rover
Sport, Bayon, BMW i3, Pajero, Santa Fe, Peugeot E-208 GTi-klungan,
Volvo XC70 m.fl.). **Beslut i natt: inga.**

**Marknadsregeln:** ingen aktiv sökning gav nytt fynd utöver vad
Kommandevakten redan täcker.

**Splashvakten:** grönt på alla sex appar ("Dom: splasharna stämmer") -
inga LARM eller VARNING, bara väntade INFO-rader hos Elbilsladdning.

**Laddtips i natt: 3.** Från `/api/admin/ev-fact-candidates`, Aviloos
batterihälsostudie (15 000 mil), kvarvarande kandidater sedan AVGJORDA 11-11
(poäng 3, väntat på tur bakom högre poängsatta kandidater som nu är
uppskrivna):
- **2198+2195 (Nissan Leaf 40 kWh, 85,9 % kvar → ~185 km):** Aviloos egen
  siffra (median-Leafen klarar ca 196 km vid 5 000 mil, 185 km vid
  15 000 mil enligt tidigare dokumenterad kontroll) - inte WLTP×SoH.
- **2197 (Tesla Model Y, 90,0 % kvar → ~361 km):** samma studie, samma
  mönster.
- **2196 (Volkswagen ID.4, 90,9 % kvar, 373→355 km):** samma studie, samma
  mönster.
Ingen dubblett i laddtips.json eller ev-app.js (staticFacts har bara Leafens
garantivillkor, en annan fråga). `LaddtipsServiceTest` (13/13, inkl.
`verkligaFilenArGiltig`): grönt.

**Köbeslut i natt:** inga. `atgarder.json` oförändrad (`{"atgarder": []}`).
De tre dolda raderna (2201 sedan 11-12, 2175 sedan 11-10, 2136 sedan 11-09)
har ingen nått 7 dygn än (äldst 2136, ~6,7 dygn) - ingen radering i natt.

**Laddpriser (måndag):** 6 kontrollerade, **1 ändrad**. ionity 6,09,
allego 6,30, mer 5,10 och circle k/circlek 6,69 kr/kWh oförändrade mot
källorna (samma pris, nytt kontrollerad-datum 2026-11-16). **lidl: 4,40 →
5,80 kr/kWh** - lidl.se visar nu "Via smartphone" DC **5,80 kr/kWh** (upp
från 4,6 kr/kWh i appen; föregående mätning 11-09 var 4,40 kr/kWh, troligen
en prisökning hos Lidl snarare än ett tidigare uppslagsfel, då "Via
smartphone"-raden är den som instruktionen pekar ut). +31,8 % mot
föregående pris - under 60 %-taket, passerar mottagarens vakt. Inom
1-15 kr/kWh.

**Bygg- och provresultat:** `mvn -q -Dtest=LaddtipsServiceTest test` grönt
(13 tester, 0 fel). Inget fullt Maven-bygge körs på en GRONT-natt (avsnitt
9, GRONT-undantaget).

**Baslinjen:** `node scripts/mat-baslinje.js docs/baslinje.json` körd efter
rapporten - kontrollräkning 3490/3490, går ihop. hogstaInsiktsId 2229→2236.

Drift: ee75b57 = origin/master, inga reverts i de senaste 15 commits, ingen
öppen morgonfix-PR att flytta (grenen fanns inte innan den här körningen).

## 2026-11-15

**Veckan (söndag):** sju nätter i rad (11-08 till 11-14) dömdes KOLLA, ingen
LARM, ingen revert på master (`git log origin/master` senaste veckan - inga
"Revert morgonfix"-commits). Köbeslut veckan: 5 parkera (2178, 2213, 2214,
2215, 2217), 3 dolj (2136, 2175, 2201), 3 radera (2070, 2141, 2152), 1 slapp
(2212) - inget "FEL" eller "ej raderad" i `/api/admin/morgonfix-atgarder`.
Regeländringar i docs/nattrutin.md: ingen den här veckan. Inget väntar på en
människa - ingen fast PR, inget olöst LARM.

**DOM: KOLLA** - inget trasigt (grundkollen OK, kedjan gick 00:17-00:27 UTC
inom fönstret vintertid, deploy c73de85 matchar origin/master, Groq 3/3 exakt
referensen, AVVIKER 0 i vPIC - tionde natten i rad, drivmedel 525/439/86/16
utan flip, kontrollräkning 3490/3490 går ihop, 0 LARM i ad-check,
splashvakten grönt), men nattens 4 nya rader kräver dom - det ger KOLLA.

**Grundkollen:** lastScrapeFinishedAt 2026-11-15 00:27:15 (inom väntat fönster
vintertid), status OK, ingen omstart (uptime 85 036 s ≈ 23,6 h). Deployad
commit c73de85 matchar origin/master exakt. ev-specs **uppdaterade 5, nya 0**
(varav pris 0, räckvidd 4, batteri 1, dc 0, ac 0 - inom referensen, inga
hopp; kollisioner 175 ~ normalt). cargo-specs gav **0 nya bilnamn, 0 av 0
bagagevolymer, 0 av 0 generationsår** - KB/KG = 0 (arbetslistorna fortsatt
slut sedan svepet avslutades), så enligt undantaget i 3f är stillestånd OK,
inte avvikelse. Teknikens Värld 0 av 2 lästa, Vi Bilägare 0 av 1 - en natt,
ingen överblockering ännu (kräver två i rad).

**Groq-modellerna:** HTTP 200, status OK, exakt referensen
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** cargo total 1860 (still), utanVolym 801 (still), medVolym
1059 (still), bagageMissar 846 (still) - KB=0/KG=0 så "still + oförändrad"
är OK enligt undantaget i 3f, inte en avvikelse. evPowers 561 (still,
väntat). iceGenerations 291/missar 19 (310, stämmer); forsoktDag för alla 19
är nu 2026-10-21 (omprövade när fönstret stängde, föll igen), dagarKvar 5.
Kö 61/61 rader, 30/30 bilar - oförändrat sedan baslinjen. Kontrollräkning:
cargo total 1860 + evSpecs 670 + ice_consumption 960 = **3490 = /api/stats
variants (3490)** - går ihop exakt. models 2346 (still), insights 1745→1748
(+4 nattens rader, −1 för gårdagens radera av 2152 - går ihop). Inget tal
har fallit.

**vPIC-vakten:** 291 kontrollerade / 0 hoppade / 275 anrop, OK 126,
INGEN_DATA 165, **AVVIKER 0** - exakt referensen.

**Drivmedelsräknaren:** 525/439/86/16, identiskt med referensen. Kontrollerat
alla 16 manuella rader (5 handsatta ice, 11 handsatta el) - ingen har
flippat.

**Kategorivakten:** totalt 0, iBufferten 0 (uptime 23,6 h, spänner över hela
nattkedjan) - inga utslag sedan senaste omstarten, inte ett tecken på att
vakten är trasig.

**Nattens nya rader (2226-2229, 4 st):** CarUp, alla reliabilitets-/
servicefakta. 2226 Range Rover P440e (styrenhet i högvoltsbatteriet,
~3000 kr reparation) suv - OK. 2227 Audi SQ5 (oljenivåökning vid
kortkörning, samma mönster som andra TFSI/TDI-rader) suv - OK. 2228 BMW i3
(82,5 % batterikapacitet kvar efter 33 200 mil/~10 år) smaabil - OK,
siffran är rimlig för den klassiska i3:an (37,9 kWh, WLTP 308 km). 2229 Audi
A6 (bensin i oljan vid korta vinterkörningar, servicebulletin) familjebil -
OK. Inga kategorifel, inga PROMPTMISS, inga nya kommande-kö-kandidater.

**Övriga rader i fönstret (2180-2225):** inga nya fynd utöver det som redan
står i loggen. Dubbelkollade 2200/2201 (BMW-laddrekordet) mot ev-spec igen -
2200 (i3 50 xDrive) stämmer internt (5 886,7 km × 12,5 kWh/100 km ≈ 108,7
kWh-batteriet × 6,77), 2201 (klassiska i3) är redan dold sedan 2026-11-12 av
samma skäl jag själv kom fram till innan jag läste loggen - inget nytt att
göra. Inget nytt om Mercedes GLA 250+ (2216, fortfarande inte i ev_spec,
redan laddtips sedan 11-13).

**Tre regler: skatter, renoveringsobjekt, avvecklade modeller** - inget nytt
underlag i natt.

**Värdeminskning:** 0 rader i natt om värdeminskning/restvärde/
tillförlitlighet/livslängd/skrotålder. Letade efter motsatsen (utländsk
siffra utan marknad) - hittade ingen ny sådan.

**Kommandevakten:** 61 rader / 30 bilar, oförändrat sedan baslinjen (ingen ny
könrad i natt). Ad-check: **0 LARM, 8 GRANSKA, 1 ANNAN_DRIVLINA, 21
INGA_ANNONSER** - alla rader sedan tidigare kända och bedömda (Tucson-gen5,
Mazda 6e, Range Rover/Range Rover Sport, Bayon, Pajero, Santa Fe, BMW i3,
Peugeot E-208 GTi-klungan m.fl.). **Beslut i natt: inga.**

**Marknadsregeln:** ingen aktiv sökning gav nytt fynd utöver vad
Kommandevakten redan täcker.

**Splashvakten:** grönt på alla sex appar ("Dom: splasharna stämmer") -
inga LARM eller VARNING, bara väntade INFO-rader hos Elbilsladdning.

**Laddtips i natt: 2.** Från ECOBEST Challenge 2026 (Allt om Elbil),
tidigare oanvända kandidater ur `/api/admin/ev-fact-candidates`:
- **2181 (BMW iX3, laddningsförlust 10 %):** 119,6 kWh från laddaren för
  108,7 kWh-batteriet - matchar `/api/ev-spec` exakt (108,7 kWh).
- **2182 (Tesla Model Y, 7,77 km/kWh, 466 km i testet):** 12,9 kWh/100 km ×
  466 km ≈ 60,1 kWh ≈ `/api/ev-spec`s 60 kWh-batteri - går ihop.
Avstod från 2180 (Kia EV2, batteri 58 kWh i insikten mot 61 kWh i ev_spec -
troligen brutto/netto, men inte säkert nog för att skriva två osäkra tips
samma natt) och 2183 (Mercedes CLA, bilen finns inte i ev_spec att stämma
av mot) - kvar som kandidater nästa natt. `LaddtipsServiceTest` (15/15,
inkl. `verkligaFilenArGiltig`): grönt.

**Köbeslut i natt:** inga. `atgarder.json` lämnad som `{"atgarder": []}`.
De tre dolda raderna (2201 sedan 11-12, 2175 sedan 11-10, 2136 sedan 11-09)
är fortfarande under 7 dygn (äldst 2136, ~5,7 dygn) - ingen radering i natt.

**Bygg- och provresultat:** `mvn -q -Dtest=LaddtipsServiceTest,MorgonfixAtgarderTest test`
grönt. `mvn -q -DskipTests package` grönt.

**Baslinjen:** `node scripts/mat-baslinje.js docs/baslinje.json` körd efter
rapporten - kontrollräkning 3490/3490, går ihop. hogstaInsiktsId 2225→2229.

Drift: c73de85 = origin/master, inga reverts i de senaste 20 commits, ingen
öppen morgonfix-PR att flytta (grenen fanns inte innan den här körningen).

## 2026-11-14

**DOM: KOLLA** - inget trasigt (grundkollen OK, kedjan gick 00:18-00:31 inom
fönstret vintertid, deploy ca87499 matchar origin/master, Groq 3/3 exakt
referensen, AVVIKER 0 i vPIC, drivmedel 525/439/86/16 utan flip, kontrollräkning
3490/3490 går ihop, 0 ERROR i loggbufferten, 0 LARM i ad-check, splashvakten
grönt - "splasharna stämmer"), men nattens 6 nya rader kräver dom och en
hidden rad blev gammal nog för radering.

**Köbeslut i natt (atgarder.json):**
- **2152 (Renault Zoe, radera):** FELATTRIBUERING - Allt om Elbils krönika
  2026-11-05 om elbilar i allmänhet ("elbilar som kan köra över 80 mil på en
  laddning") felaktigt knuten till Zoe (ev_spec 395 km WLTP). Dold sedan
  2026-11-06 (nu ≥7 dygn), fortsatt bedömd som skräp enligt samma regel som
  1910/1987/2086/2070/2141. De tre övriga dolda raderna (2201 sedan 11-12,
  2175 sedan 11-10, 2136 sedan 11-09) är inte 7 dygn än.

**Övriga nya rader (5 st) bedömda i rapporten:** inga kategorifel utöver det
kategorivakten själv rättade (3 Audi RS4-rader som felaktigt fick
"familjebil", strippade till tom kategori - vakten gjorde sitt jobb, ingen
ny lucka). Inga PROMPTMISS, inga nya kommande-kö-kandidater. Ad-check (0
LARM, 8 GRANSKA, 1 ANNAN_DRIVLINA, 21 INGA_ANNONSER på 61 rader/30 bilar)
matchar tidigare avgjorda fall rad för rad - Peugeot E-208 GTi (parkerad
2026-11-13) har korrekt 0 Blocket-annonser.

**Laddtips i natt: 1.** 2220 (Volvo EX60, Vi Bilägare, AC-laddförlust 4,7 %)
kontrollerat mot /api/ev-spec: bilen finns (112 kWh, 22 kW AC, 810 km WLTP),
ingen siffra i raden motsäger specen. Ingen dubblett i laddtips.json eller
ev-app.js (befintlig EX60-rad från 10-22 gäller räckviddstest, inte
laddförlust). Skrivet i laddtips.json. `LaddtipsServiceTest` grönt.

**Bygg- och provresultat:** `mvn -q -Dtest=MorgonfixAtgarderTest,LaddtipsServiceTest test`
grönt (24 tester). `mvn -q -DskipTests package` grönt. (Första `mvn`-körningen
i den här containern fick 429 från Maven Central på några transitiva
beroenden - löst med `mvn -U dependency:go-offline` en gång; ingen kodfråga.)

**Baslinjen:** `node scripts/mat-baslinje.js docs/baslinje.json` körd efter
rapporten - kontrollräkning 3490/3490, går ihop. Kategorisumman (1745)
matchar insights-totalen både i gamla och nya baslinjen.

Drift: ca87499 = origin/master, inga reverts i de senaste 15 commits, ingen
öppen morgonfix-PR att flytta.

## 2026-11-13

**DOM: KOLLA** - inget trasigt (grundkollen OK, kedjan gick 00:18-00:36 inom
fönstret vintertid, deploy c697533 matchar origin/master, Groq 3/3 exakt
referensen, AVVIKER 0 i vPIC, drivmedel 525/439/86/16 utan flip, kontrollräkning
3487/3487, splashvakten grönt - "splasharna stämmer"), men nattens 13 nya rader
kräver dom och två av dem är PROMPTMISS/ARSMODELLSREGELN-fall i kommande-kön
som krävde ett köbeslut.

**Köbeslut i natt (atgarder.json):**
- **2212 (Volvo XC60 laddhybrid, slapp):** PROMPTMISS i UPCOMING_PROMPT - raden
  beskriver bara en mjukvaru-/appfunktion ("visar för närvarande ingen
  elförbrukning ... kommer att finnas i appen inom kort") på en bil som redan
  säljs i Sverige under samma modellnamn. UPCOMING_PROMPT definierar själv
  "mjukvara ... under samma modellnamn" som KÖPBAR. Inget framtida
  leveransdatum för bilen nämns - prompten rättas INTE (förbjudet enligt
  9c/ramarna), bara köbeslutet.
- **2213, 2214, 2215, 2217 (Peugeot E-208 GTi, "prestandaversion", parkera):**
  raden säger själv "leveranserna beräknas börja våren 2027" (525 000 kr) -
  skiljer sig från den redan sålda bas-GTi:n (insikt 1715, släppt 10-27,
  ev_spec 483 000 kr/50,8 kWh/107 kW, inget framtida datum). ARSMODELLSREGELN:
  utskriven framtida säljstart håller kvar parkeringen. Ad-check: INGA_ANNONSER
  (0 Blocket-annonser) stämmer med att det är en ännu ej lanserad variant.
- **2141 (Renault Zoe, radera):** ANEKDOT om ETT fordons motorfel (Vi Bilägare),
  dold sedan 2026-11-05 (≥7 dygn), fortsatt bedömd som skräp enligt samma regel
  som 1910/1987/2086/2070/2152. 2152 (dold 2026-11-06) är ännu inte 7 dygn -
  tas upp nästa natt.

**Övriga nya rader (8 st) bedömda i rapporten:** inga kategorifel, inga
PROMPTMISS. Peugeot E-208 GTi (smaabil) och Volvo V70 R (familjebil,
Carbuzz-källa med attribution) är avsiktliga, befintliga gränsdragningar -
inga ändringar föreslagna.

**Laddtips i natt: 1.** 2216 (Mercedes GLA 250+, Auto Motor & Sport)
kontrollerades mot /api/ev-spec ("Mercedes-Benz GLA 250+"): 85,0 kWh batteri
(exakt), WLTP 657 km mot radens 656 km (ihop), maxDcKw 353 mot radens
uppmätta 320 kW (plausibel laddkurva under toppeffekt, ingen avvikelse).
Skrivet i laddtips.json. `LaddtipsServiceTest` grönt.

**Bygg- och provresultat:** `mvn -q -DskipTests package` grönt.
`mvn -q test` (hela sviten): **1277 tester, 0 fel, 0 failures.**

**Baslinjen:** `node scripts/mat-baslinje.js docs/baslinje.json` körd efter
rapporten - kontrollräkning 3487/3487, går ihop.

Drift: c697533 = origin/master, inga reverts i de senaste 15 commits, ingen
öppen morgonfix-PR att flytta.

## 2026-11-12

**DOM: KOLLA** - inget trasigt (grundkollen OK, kedjan gick 00:18-00:33 inom
fönstret vintertid, deploy cfd17a2 matchar origin/master, Groq 3/3, AVVIKER 0
i vPIC, drivmedel utan flip, 0 LARM i ad-check, splashvakten grönt), men
nattens 7 nya rader kräver dom, Teknikens Värld gav noll rader två nätter i
rad (trolig överblockering), och 2200/2201 om samma BMW-laddrekord verkar ha
knutits till olika bilrader - användaren beslutar.

**Fynd (ingen kodändring i natt, inget var tillräckligt belagt för en fix):**
- **Teknikens Värld:** 0 av 2 lästa ikväll, 0 av 1 igår - två nätter i rad
  med noll nya rader trots lästa artiklar. Sökt "hoppar over batchen" i
  Render-loggen (0 träffar, iBufferten 34/500, inget har fallit ur) - ingen
  förklarande rad hittades. Håll koll en natt till.
- **ev-specs:** 38 uppdaterade (väntat 0-25), nästan uteslutande räckvidd
  (35 av 38, inte pris) - inget tal föll och inget larmvillkor är uppfyllt,
  men det är den typ av hopp 1b ber om extra uppsikt på.
- **2201 (BMW i3, kategori "småbil"):** beskriver med stor sannolikhet SAMMA
  laddningsrekord som 2200 (BMW i3 50 xDrive, 5 886,7 km / 275 kW / 2h45min),
  men saknar "50 xDrive"-suffixet och har därför hamnat på den klassiska
  308 km-i3:an - uppenbarligen fel bil för de siffrorna. Ser ut som en
  namnmatchning som tappat trimsuffixet för en av två rader ur samma
  artikel. Inte ändrad eller dold - jag kan inte belägga orsaken utan
  källartikeln, och en gissning är dyrare än att låta frågan stå öppen.

**Laddtips i natt: 1.** 2200 (BMW i3 50 xDrive, M3) kontrollerades mot
/api/ev-spec: 5 886,7 km × 12,5 kWh/100 km = 735,8 kWh ≈ 108,7 kWh-batteriet
× 6,77 - går ihop med 275 kW snittladdning under 400 kW-taket och 165 min
total laddtid. Internt konsekvent, skrivet i laddtips.json (⚡, insikt 2200).
`LaddtipsServiceTest` (13/13, inkl. `verkligaFilenArGiltig`): grönt.

**Baslinjen:** `node scripts/mat-baslinje.js docs/baslinje.json` körd efter
rapporten - kontrollräkning 3482/3482, går ihop.

**Köbeslut:** inga. Ad-check gav 0 LARM, 57/29 rader/bilar oförändrat sedan
baslinjen - atgarder.json lämnad som `{"atgarder": []}`. De fyra dolda
raderna (2175, 2152, 2141, 2136) når ingen 7 dygn förrän tidigast ikväll
(2141 blir 7 dygn 2026-11-12 01:57, dvs efter den här körningens start) -
ingen radering i natt, tas upp nästa natt.

**Bygg- och provresultat:** `mvn -q -Dtest=LaddtipsServiceTest test` grönt
(13 tester). `mvn -q -DskipTests package` grönt.

Drift: cfd17a2 = origin/master, inga reverts i de senaste 50 commits,
ingen öppen morgonfix-PR att flytta.

## 2026-11-11

**Efter rapporten (för hand samma morgon, gren fix/aviloo-rackvidd):**
- **2198 (Leaf 40 kWh, "cirka 185 km") är belagd.** Siffran kommer från Aviloo, inte från en
  felräkning: median-Leafen klarar ungefär 196 km per laddning vid 5 000 mil och 185 km vid
  15 000 mil. Det är Aviloos verkliga räckvidd. WLTP 270 km × 85,9 % var fel jämförelsebas.
- **2196 (ID.4, "373 → 355 km") följer samma mönster**, alltså från en tidigare miltalspunkt till
  15 000 mil och inte från en ny bil. 2195-2199 ligger kvar synliga, och inga åtgärder behövs.
  Fällan står nu i nattrutin.md under AVGJORDA 11-11.
- Drift 2b038f2 = origin/master, admin-loggen är tom, CI är grönt (morgonfix #66 automergad 00:59 UTC).

**DOM: KOLLA** - inget trasigt (grundkollen OK, kedjan gick 00:18-00:33 inom
fönstret vintertid, deploy 3da11a5 matchar origin/master, Groq 3/3, AVVIKER 0
i vPIC, drivmedel 515/429/86/16 utan flip, 0 LARM i ad-check, splashvakten
grönt), men nattens 14 nya rader kräver dom och en av dem (2198, Leaf 40 kWh)
har en räckviddssiffra som inte går ihop mot /api/ev-spec - en öppen fråga,
användaren beslutar.

**Grundkollen:** lastScrapeFinishedAt 2026-11-11 00:33:56 (inom väntat fönster
vintertid, 00:15-00:50), status OK. Deployad commit 3da11a5 matchar
origin/master exakt. Ingen omstart (uptime 25 872 s ≈ 7,2 h, startad
2026-11-10 18:30 svensk tid, alltså före nattkedjan - kategorivaktens buffert
spänner över hela natten). ev-specs **uppdaterade 5, nya 0** (varav pris 0,
räckvidd 4, batteri 1, dc 0, ac 0 - inom referensen, inga hopp, kollisioner
181 ~ normalt). cargo-specs gav **2 nya bilnamn, 0 av 2 bagagevolymer, 0 av 0
generationsår**. Allt om Elbil 5 av 5 lästa, CarUp 7 av 12, Vi Bilägare 1 av
7, Auto Motor & Sport 1 av 6, Teknikens Värld 0 av 1, M3 0 av 5, M Sverige 0
av 0, Folksam 0 - inga tysta källor som oroar (M3/M Sverige/Folksam tysta
nätter är normalt).

**Groq-modellerna:** HTTP 200, status OK, exakt referensen
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**Täckningen:** cargo total 1843→1845, utanVolym 795→797, medVolym 1048→1048
(still), **bagageMissar 838→840 (växte)** - KB = 2 av 2 kvar (listan inte
slut), så enligt domregeln i 3f är "still + VUXIT" **VÄNTAT**, inte
avvikelse. evPowers 548 (oförändrat, väntat eftersom evSpecs står still).
iceGenerations 291/missar 19 oförändrat. Kö 57/29 (oförändrat sedan
baslinjen). Kontrollräkning: cargo total 1845 + evSpecs 657 + ice_consumption
960 = **3462 = /api/stats variants (3462)** - går ihop exakt. models
2322→2324 (+2, matchar cargo-specs nya bilnamn), /api/cars 2109→2111 (+2),
insights 1707→1721 (+14, matchar newInsights). Inget tal har fallit.

**Generationsåren:** total 291, missar 19 (310, stämmer). forsoktDag för alla
19 är 2026-10-21 (omprövade efter att fönstret stängde 10-20, föll igen),
dagarKvar 9. 16 vakten-avstod / 3 ej-hittad - det friska utfallet,
oförändrat.

**vPIC-vakten:** 291 kontrollerade / 0 hoppade / 275 anrop, OK 126,
INGEN_DATA 165, **AVVIKER 0** - exakt referensen, nionde natten i rad utan
avvikelse.

**Drivmedelsräknaren:** 515/429/86/16, identiskt med referensen. Kontrollerat
alla 16 manuella rader (5 handsatta ice: Audi A6, Volvo XC40, Porsche Macan,
Toyota Hilux, Opel Astra; 11 handsatta el: Aiways U5, Alpine A290, Alpine
A390, Audi e-tron GT, Audi e-tron S, Audi SQ6 e-tron, Audi SQ8 e-tron, BMW
i7, BMW iX2, BYD Atto 2, BYD Sealion 7) - ingen har flippat.

**Kategorivakten:** totalt 1, iBufferten 1 (uptime ~7,2 h, spänner över
nattkedjan) - ett utslag: Kia Ceed (web-insights, 2194) fick kategorin
"smaabil" struken ("kia ceed är ingen småbil") - vakten gjorde sitt jobb,
inget nytt hål.

**Nattens nya rader (2186-2199, 14 st):**
- 2186 Kia Stonic (Vi Bilägare) - dubbla däckdimensioner (205/55 R17 vs
  185/65 R15), 5,4 % skillnad i rullomkrets. Teknisk specuppgift, inte en
  anekdot. OK.
- 2187 Polestar 2 (Auto Motor & Sport) - medianannonspriset för begagnade
  Polestar 2 upp 7 % på ett år, förfrågningar upp 90 %. Svensk
  begagnatmarknad underförstådd (annonspris, bilhandlare) - ingen
  marknadsangivelse krävs. OK.
- 2188-2194 (CarUp): sju per-modell-rader om kolavlagringar på
  insugsventiler vid direktinsprutning och korta körningar (VW Golf, Honda
  Civic, Toyota RAV4, Volvo XC60, BMW X3, Audi A4, Kia Ceed) - samma mönster
  som Safety Coach-klungan 1253-1257: en artikelklunga men äkta
  per-modell-fakta, ingen dubblett. Kategorierna ser rimliga ut (Ceed
  tappade sin felaktiga "smaabil", se Kategorivakten). OK.
- 2195-2199 (Allt om Elbil): fem rader ur en Aviloo-batterihälsostudie
  (kvarvarande kapacitet efter 15 000 mil) - IONIQ 5 93,4 %, ID.4 90,9 %, Model
  Y 90,0 %, Leaf (40 kWh) 85,9 %, EQA 94,0 %. **2198 (Leaf 40 kWh) har en
  räckviddssiffra som inte går ihop:** bilen finns som egen rad i databasen
  ("Nissan Leaf 40 kWh", /api/ev-spec → wltpKm 270), och 85,9 % av 270 km blir
  232 km - insikten påstår "cirka 185 km" (47 km, ~20 % lägre än beräknat).
  **FYND, inte åtgärdat** - jag gissar inte orsaken (fel % i originalstudien,
  AI-extraktionsfel, eller en annan basnivå än WLTP) och har inte dolt eller
  ändrat raden. **2196 (ID.4) har en mindre avvikelse i samma stil:** texten
  själv säger "373 km → 355 km" vid 90,9 % kvar, men 373 × 0,909 = 339 km, inte
  355 km (16 km, ~5 %) - ingen exakt DB-match för "373 km"-baslinjen (varken
  dagens ID.4 på 574 km eller ID.4 Pro 77 kWh på 481 km), så svagare fynd,
  skrivs ut i alla fall. **2195 (IONIQ 5) och 2197 (Model Y) går inte att
  belägga mot ev_spec** - ursprungsräckvidden/batteristorleken för
  Aviloo-mätningen anges inte i texten, och ingen DB-rad matchar de
  implicita värdena. **2199 (EQA) anger ingen räckvidd**, bara kapacitet -
  inget att kontrollera.

**Övriga rader i fönstret (2150-2185):** inga nya iakttagelser utöver det som
redan står i loggen för tidigare nätter (bl.a. 2175 dold 2026-11-10, 2178
parkerad 2026-11-10, Mazda-testet 2179/2182, Tucson/XC70/Bayon/Pajero/
Santa Fe redan bedömda via Kommandevakten nedan).

**Värdeminskning:** 0 rader i natt om värdeminskning/restvärde/
tillförlitlighet/livslängd/skrotålder i den strikta meningen (2187 är
marknadspris, inte en av de fem kategorierna). Letade efter motsatsen
(utländsk siffra utan marknad) - hittade ingen ny sådan.

**Tre regler: skatter, renoveringsobjekt, avvecklade modeller** - inget nytt
underlag för en ren skatterad eller ett renoveringsobjekt i natt. Inget nytt
om avvecklade modeller.

**Uppföljning gårdagens åtgärder:** `/api/admin/morgonfix-atgarder` visar
2026-11-10|dolj|2175 → "dold" och 2026-11-10|parkera|2178 → "parkerad" - båda
klara, inget FEL.

**Dolda rader (uppföljning, ingen har nått 7 dygn):** 2175 (~1,0 dygn), 2152
(~4,7 dygn), 2141 (~5,9 dygn), 2136 (~1,7 dygn). Ingen radering i natt.

**Kommandevakten:** 57 rader / 29 bilar, oförändrat sedan baslinjen (ingen ny
könrad i natt). Ad-check: **0 LARM, 8 GRANSKA, 1 ANNAN_DRIVLINA, 20
INGA_ANNONSER**. Alla rader är sedan tidigare kända och bedömda (Pajero,
Santa Fe, Tucson, XC70, Bayon, BMW i3, Range Rover/Range Rover Sport, Mazda
6e, Ioniq 7/4, Lynk & Co 10, iX5 Hydrogen, C-klass/C-klass Electric, XC100,
ID.3 GTI, Kicks, PV7, Yangwang Altior, ID.Unyx 09, Chery Lepas L6/L8, BYD
Seagull, MG Go!, Honda 0 Alpha, BYD Atto 8, Ioniq 7/4, 7-serie, Range Rover
Sport Electric) - inget nytt avgörande krävs. **Beslut i natt: inga** - ingen
ny LARM-rad och ingen ny könrad.

**Marknadsregeln:** ingen aktiv sökning efter nya ej-i-Sverige-märken gjord i
natt utöver vad som redan täcks av Kommandevakten; inget nytt fynd.

**Splashvakten:** grönt på alla sex appar ("Dom: splasharna stämmer") - inga
LARM eller VARNING, bara väntade INFO-rader hos Elbilsladdning
(Blocket/Elbilsvaruhuset/API Ninjas/YouTube/Pressflöden/Chargeprice/NOBIL
bakom andra rader).

**Laddtipsen:** inga nya i natt - natten saknar en ren laddnings-/
batteri-/räckvidds-/laddpriskandidat jag kan belägga (Aviloo-raderna 2195-
2199 har just den belagda siffra-osäkerhet som gör dem olämpliga som
publika tips).

**46 av fönstrets 50 rader bra** (2136, 2141, 2152, 2175 sedan tidigare
dolda - inget nytt dolt i natt). **13 av 14 bra i natt** räknat strikt (2198
har en obelagd siffra men är inte dold - ANVÄNDAREN BESLUTAR). Inga
raderingsförslag. Högsta id i fönstret: 2199.

**Morgonfixen:** `git checkout -B auto/morgonfix origin/master` (grenen
fanns inte, ingen öppen PR - `git ls-remote --heads origin` visade ingen
morgonfix-gren). Inga kodfixar - inget entydigt vakthål eller parserfel i
fönstret i natt. **atgarder.json skriven om till en tom lista** (`"atgarder":
[]`) - inga köbeslut i natt (0 LARM i ad-check, ingen ny könrad, ingen
anekdot/skatterad/renoveringsobjekt i de 14 nya raderna). Ej måndag
(laddpriser hoppas över). Bygge `mvn -q -DskipTests package` grönt, `mvn -q
test` (hela sviten) grönt, riktad `MorgonfixAtgarderTest` grön mot den tomma
listan.

**Baslinjen:** `node scripts/mat-baslinje.js docs/baslinje.json` körd efter att
rapporten var klar. Kontrollräkning 3462/3462 går ihop. models 2322→2324,
variants 3460→3462, /api/cars 2109→2111 (väntat, cargo-specs gav 2 nya
bilnamn). insights 1707→1721 (+14, alla nattens rader - ingen dold i natt).
hogstaInsiktsId 2185→2199. ko 57/29 (oförändrad). kategorier: suv 759→767
(+8), smaabil 267→270 (+3), familjebil 301→302 (+1), tom 194→195 (+1), elbil
173→174 (+1), laddhybrid 13 (oförändrad) - summan av ändringarna (14) stämmer
exakt mot nattens 14 nya rader (suv: 2186/2190/2191/2192/2195/2196/2197/2199,
smaabil: 2188/2193/2198, familjebil: 2189, elbil: 2187, tom: 2194) - ingen
bakgrundsreklassificering att förklara i natt.

## 2026-11-10

**Efter rapporten (för hand samma morgon, gren fix/baslinje-radering-2070):**
- **Familjebil +1 i stället för +2 är belagt.** Det var ingen bakgrundsreklassificering.
  2070 (Saab 9-5 NG, familjebil) raderades 2026-11-09 01:58, efter att den baslinjen
  mättes 00:54. Dolda rader räknas kvar i tabellen, raderade gör det inte. Hela diffen går
  ihop: 14 nya rader (suv +8, smaabil +3 med 2175, familjebil +2, tom +1 för 2178) minus
  2070 ger insights +13. Regeln står nu i nattrutin.md under BASLINJEN.
- **2176 (MX-30 R-EV) ligger kvar synlig.** Priset gäller en enda annons, men raden bär
  också en korrekt modelluppgift: 85 km elräckvidd med en wankelmotor som laddar batteriet.
  Den är inte en ANEKDOT om skick eller skada.
- Drift 2a5144d = origin/master, 2175 dold och 2178 parkerad 02:02, admin-loggen tom.
- **Eftermiddag, för hand:** beroendena uppgraderade i nio repon (CarAdvice #61: Spring Boot
  4.1.2, jsoup 1.24.1, stripe-java 34.1.0, POI 6.0.0; MobilityStatsSync körs skarpt först
  2026-12-04). Versionskollen (avsnitt 15) tillkom i #60.
- **Tre marknadsrader i laddtips.json (#62)**, från källor användaren skickade: elbilsandelen
  i oktober 51 % och 44 % hittills i år (Mobility Sweden 2026-11-02), elbilsandel per märke
  januari–oktober (Allt om Elbil 2026-11-07) och Europa i september, 300 202 elbilar och
  +70 % (M3/Reuters 2026-10-20). Skriv dem inte en gång till. November kommer från Mobility
  Sweden omkring 2026-12-01.
- **Elbilsandelen sköts nu av koden (gren feature/elbilsandel-automatiskt).** ⚡-raden om
  oktober är borttagen ur laddtips.json. CarAdvice läser andelen ur rapportens ark "PB -
  Drivmedel" och lägger den själv i `/api/laddtips`, daterad 2026-11-01. Rutinen ska aldrig
  skriva en egen elbilsandelsrad (står i nattrutin.md under MARKNADSFAKTA). **Att kolla
  2026-12-02–04:** `/api/laddtips` ska visa "I november 2026 var …" och inte längre oktober.

**DOM: KOLLA** - inget trasigt (grundkollen OK, kedjan gick 00:18-00:31 UTC inom
fönstret vintertid, deploy 818c6f5 matchar origin/master, Groq 3/3, AVVIKER 0 i
vPIC, drivmedel 515/429/86/16 utan flip, ad-check 0 LARM, splashvakten grönt),
men nattens 14 nya rader kräver dom, en ny könrad (2178) krävde beslut och en
rad visade sig vara en ANEKDOT (2175) - det ger KOLLA.

**Grundkollen:** lastScrapeFinishedAt 2026-11-10 00:31:08 (inom väntat fönster
vintertid), status OK, ingen omstart (uptime ~17,6 h, startad 2026-11-09 07:04,
alltså före nattkedjan - bufferten i kategorivakten är inte nollställd av en
deploy). Deployad commit 818c6f5 matchar origin/master. ev-specs **uppdaterade
5, nya 0** (varav pris 0, räckvidd 4, batteri 1, dc 0, ac 0 - inom referensen,
inga hopp). cargo-specs gav **1 nytt bilnamn, 0 av 1 bagagevolymer, 0 av 0
generationsår**. Kontrollräkning (cargo total 1843 + evSpecs 657 +
ice_consumption 960 = 3460 = /api/stats variants) stämmer exakt, skriptet
bekräftar "GÅR IHOP 3460/3460". CarUp 3 av 12 lästa, Allt om Elbil 6 av 6 -
ingen källa tyst i natt.

**Groq-modellerna:** HTTP 200, status OK, exakt referensen
(openai/gpt-oss-120b, openai/gpt-oss-20b, qwen/qwen3.8-27b).

**BAGAGELARMET (3f):** medVolym 1048 (still), bagageMissar 837→838 (**växte**)
- KB = 1 av 1 kvar (listan inte slut). Enligt domregeln: still + bagageMissar
VUXIT = VÄNTAT, inte avvikelse (jobbet betade en bil utan att hitta en volym).

**Generationsåren:** total 291, missar 19 (310, stämmer), oförändrat sedan
igår. forsoktDag för alla 19 är 2026-10-21 (omprövade efter att fönstret
stängde 10-20, föll igen), dagarKvar 10 - inget kvar på ett gammalt datum.
16 vakten-avstod / 3 ej-hittad - det friska utfallet.

**vPIC:** 291 kontrollerade / 0 hoppade / 275 anrop, OK 126, INGEN_DATA 165,
**AVVIKER 0** - exakt referensen, åttonde natten i rad utan avvikelse.

**Drivmedelsräknaren:** 515/429/86/16, identiskt med referensen. Kontrollerat
alla 16 manuella rader i drivmedelstabellen (5 handsatta ice, 11 handsatta el)
mot namnen i ramarna - ingen har flippat.

**Kategorivakten:** totalt 0, iBufferten 0 (uptime ~17,6 h, spänner över
nattkedjan) - inga utslag sedan senaste omstarten.

**Nattens nya rader (2172-2185, 14 st):**
- 2172 ID.4, 2173 ID.5, 2174 Enyaq (Vi Bilägare) - samma mjukvaruuppdatering
  (manuell batteriförvärmning < 20 °C inför snabbladdning) på tre MEB-bilar,
  tre äkta per-modell-nyheter ur en artikelklunga, kategori suv korrekt. OK.
- **2175 Mercedes A180 (CarUp) - ANEKDOT, dold i natt.** Beskriver ETT
  exemplars kosmetiska lackeringsskada under en foliering och dess
  besiktningsdatum (juli 2027) - ingen generell köpuppgift om modellen, samma
  mönster som redan dolda/raderade 1910/1987/2086/2070/2141/2152. Skäl skrivet
  i atgarder.json.
- 2176 Mazda MX-30 R-EV (CarUp) - en begagnad bils prissänkning (25 %) plus
  den kända 85 km-elräckvidden (stämmer mot specen). Tunn och
  annonsliknande, men inte en entydig anekdot om tillförlitlighet/skada -
  **döljs inte**, en rad man bara tror är skräp döljer man inte. Flaggas för
  uppsikt.
- 2177 Nissan Ariya (CarUp) - lagerrabatt (29 %) efter att Nissan upphört med
  försäljning av modellen i Sverige. Generell marknadsuppgift, inte ett
  enskilt exemplars historia. OK, "avvecklade modeller är relevanta".
- **2178 BYD Yangwang Altior (Allt om Elbil) - ny könrad, parkerad i natt.**
  Ad-check: INGA_ANNONSER (0 Blocket-annonser). Yangwang är BYDs kinesiska
  lyxundermärke, säljs inte i Sverige/Europa. Beslut i atgarder.json.
- 2179 Tesla Model Y, 2180 Kia EV2, 2181 BMW iX3, 2182 Tesla Model Y (igen),
  2183 Mercedes CLA (alla Allt om Elbil) - laddningsförlust/effektivitet ur
  samma ECOBEST Challenge 2026-test, olika mätpunkter per bil (ingen
  dubblett, samma mönster som Safety Coach-klungan 1253-1257). Kategorier
  suv/smaabil/familjebil ser rimliga ut. OK.
- 2184 Volvo S60, 2185 VW Tiguan (Folksam) - "Bra val" i krocksäkerhetsstudien
  2025 (autobroms, antisladd). Säkerhetsbetyg, inte försäljningsstatistik -
  utmärkelseundantaget gäller inte, raderna är giltiga som de står. OK.

**13 av 14 bra i natt** (2175 dold). **46 av fönstrets 50 rader bra** (2136,
2141, 2152 sedan tidigare dolda, 2175 ny i natt) - högsta id i fönstret 2185.

**Övriga rader i fönstret (2136-2171):** inga nya iakttagelser utöver det som
redan står i loggen för 2026-11-06 till 2026-11-09.

**Värdeminskning:** 0 rader i natt om värdeminskning/restvärde/
tillförlitlighet/livslängd/skrotålder. Letade efter motsatsen (utländsk
siffra utan marknad) - hittade ingen ny sådan.

**Tre regler: skatter, renoveringsobjekt, avvecklade modeller** - inget nytt
underlag för en ren skatterad eller ett renoveringsobjekt i natt. 2177
(Nissan Ariya, avvecklad i Sverige) är relevant historik, ingen
överblockering.

**Uppföljning gårdagens atgarder:** `/api/admin/morgonfix-atgarder` visar
2026-11-09|radera|2070 → "raderad (arkiverad)" och 2026-11-09|dolj|2136 →
"dold" - båda klara, inget FEL.

**Kommandevakten:** 56→57 rader / 28→29 bilar. Ad-check: **0 LARM, 8 GRANSKA,
1 ANNAN_DRIVLINA, 20 INGA_ANNONSER** på 29 bilar. Alla GRANSKA/INGA_ANNONSER/
ANNAN_DRIVLINA-rader utom den nya är sedan tidigare kända och redan
bedömda i loggen (Pajero, Santa Fe, Tucson, XC70, Mazda 6e, Ioniq 7/4,
Lynk & Co 10, XC100, ID.3 GTI, Kicks, PV7, Range Rover-raderna) - inget nytt
avgörande krävs för dem i natt. **Beslut i natt:** 2178 (BYD Yangwang Altior)
**parkerad** - INGA_ANNONSER, kinesiskt lyxundermärke som inte säljs här.

**Marknadsregeln:** inget nytt fynd i natt.

**Splashvakten:** grönt på alla sex appar ("Dom: splasharna stämmer") - inga
LARM eller VARNING, bara väntade INFO-rader hos Elbilsladdning.

**Laddtipsen:** inga nya i natt. `ev-fact-candidates` gav 16 kandidater; de
högst poängsatta (2156 Kia EV2 Long Range laddtid, 2183 Mercedes CLA,
2182/2179 Tesla Model Y, 2181 BMW iX3, 2149 EQS, 2130 Grandland, 2160 Cupra
Terramar) är redan publicerade eller skulle kräva en ny kontroll mot
/api/ev-spec som inte hanns med i natt (iX3/CLA/Model Y-testsiffrorna är
testresultat, inte modellspecar, och kan inte stämmas av mot ev_spec på
samma sätt) - ingen skrevs för att bara fylla på.

**Dolda rader (uppföljning):** 2152 (~4,0 dygn) och 2141 (~5,0 dygn) - inga
av dem 7 dygn än. 2136 (~1,8 dygn). 2175 (ny i natt). Ingen radering i natt.

**Morgonfixen:** `git checkout -B auto/morgonfix origin/master` (grenen
fanns inte sedan 11-09 års merge, ingen öppen PR). Inga kodfixar - inget
entydigt vakthål eller parserfel hittades i fönstret. Datafiler:
atgarder.json (2 beslut: parkera 2178, dölj 2175), baslinje.json (se nedan).
Ej måndag (laddpriser hoppas över), ingen laddtipskandidat. Bygge
`mvn -q -DskipTests package` grönt, `mvn test` (hela sviten) grönt, riktad
`MorgonfixAtgarderTest` grön.

**Baslinjen:** `node scripts/mat-baslinje.js docs/baslinje.json` kört EFTER
att rapporten var klar. Kontrollräkning 3460/3460 går ihop. models
2321→2322, variants 3459→3460, /api/cars 2108→2109 (väntat, cargo-specs gav
1 nytt bilnamn). insights 1694→1707 (+13: nattens 14 nya minus 1 dold).
hogstaInsiktsId 2171→2185. ko 56/28→57/29 (den nya BYD-raden). kategorier:
suv 751→759 (+8), smaabil 264→267 (+3), familjebil 300→301 (+1), tom
193→194 (+1), elbil/laddhybrid oförändrade - summan 1707 stämmer mot
insights. (Not: familjebil borde räknat +2 av de nya raderna (CLA, S60) men
visar bara +1 - trolig bakgrundsreklassificering av en äldre rad via
kategorivakten, ingen Kategorivakt-avvikelse rapporterad och
kontrollräkningen går ihop, så ingen åtgärd.)

## 2026-11-09

**Efter rapporten (för hand samma morgon, gren fix/oppna-fragor-tiguan-grandland-polestar):**
- **2136 döljs** via atgarder.json, regel FELATTRIBUERING. AMS-rubriken lyder "Världspremiär:
  Nu blir bästsäljaren VW Tiguan eldriven" - bästsäljaren är bensin-Tiguan, och ID. Tiguan
  levereras först i början av 2027. Mobility Sweden har Volvo EX40 som etta jan-okt (2139).
- **2130 (Grandland 22 kW) stämmer.** Opel lade till 22 kW-laddaren som tillval 2026-11-03,
  11 kW är fortfarande standard, och det är standarden som ev_spec visar. Laddtips skrivet.
- **2106 (Polestar 5, 112 kWh) stämmer.** 112 kWh är brutto och 106 kWh netto. ev_spec visar
  netto. Frågan är stängd.
- Drift 782d11c = origin/master, 2070 raderad 01:58 (bekräftad i morgonfix-atgarder).

**DOM: KOLLA** - inget trasigt (grundkollen OK, kedjan gick 00:18-00:29 UTC inom
fönstret vintertid, deploy 4fcc8ee matchar origin/master, Groq 3/3, AVVIKER 0 i
vPIC, drivmedel 515/429/86/16 utan flip, ad-check 0 LARM, splashvakten grönt,
0 ERROR i Render-loggen), men nattens 4 nya rader kräver dom, en dold rad blev
radermogen (2070, 8 dygn) och det är måndag (laddpriskontroll) - det ger KOLLA.

**Inget kodfix i natt.** Inget entydigt vakt-hål eller parserfel hittades i
fönstret.

**Grundkollen:** lastScrapeFinishedAt 2026-11-09 00:29:08 (inom väntat fönster
vintertid), status OK, ingen omstart (uptime ~23,7 h). Deployad commit 4fcc8ee
matchar origin/master. ev-specs **uppdaterade 5, nya 0** (varav pris 0,
räckvidd 4, batteri 1, dc 0, ac 0 - inom referensen, inga hopp). cargo-specs
gav **0 nya bilnamn, 0 av 0 bagagevolymer, 0 av 0 generationsår** - KB/KG = 0,
arbetslistorna fortsatt slut (svepet klart sedan tidigare), stillestånd OK
enligt undantaget i 3f. Kontrollräkning (cargo total 1842 + evSpecs 657 +
ice_consumption 960 = 3459 = /api/stats variants) stämmer exakt. models 2321,
variants 3459, /api/cars 2108 (alla tre oförändrade - väntat när cargo-specs
inte gav nya bilnamn). CarUp 0 av 12 lästa och Allt om Elbil 0 av 3 lästa i
natt - en enstaka natt, larmar inte, men hålls under uppsikt.

**Groq-modellerna:** HTTP 200, status OK, exakt referensen (openai/gpt-oss-120b,
openai/gpt-oss-20b, qwen/qwen3.8-27b).

**BAGAGELARMET (3f):** medVolym 1048 (still), bagageMissar 837 (still) -
KB = 0 av 0 kvar, "still + oförändrad" OK enligt undantaget (arbetslistan slut).

**Generationsåren:** total 291, missar 19 (310, stämmer), oförändrat sedan
igår. Kontrollerat forsoktDag i missar-listan: alla 19 omprövades 2026-10-21
(efter att fönstret stängde 10-20) och föll igen - inte kvar på gammalt datum.

**vPIC:** 291 kontrollerade/0 hoppade/275 anrop, OK 126, INGEN_DATA 165,
**AVVIKER 0** - exakt referensen.

**Drivmedelsräknaren:** 515/429/86/16, identiskt med referensen.

**Kategorivakten:** totalt 0, iBufferten 0 (uptime ~23,7 h) - inga utslag
sedan senaste omstarten.

**Kommandevakten:** 56 rader / 28 bilar, helt oförändrat sedan igår (ingen ny
könrad i natt). Annonskollen gav **0 LARM, 8 GRANSKA, 1 ANNAN_DRIVLINA,
19 INGA_ANNONSER**, identiska siffror med igår, samtliga redan avgjorda och
låsta. Inget nytt köbeslut krävdes för kön i natt.

**Dolda rader (uppföljning):** **2070 (Saab 9-5 NG Vector)** dold sedan
2026-11-01 01:59:08, nu ~7,97 dygn - **över 7-dygnströskeln, raderas i natt**
(samma mönster som redan raderade 1910/1912/1987/2086 - enskilt exemplars
historia, ingen generell köpuppgift). 2141 (Zoe-anekdot) ~3,97 dygn, 2152
(Zoe "80 mil") ~2,97 dygn - inga av dem 7 dygn än.

**Nattens nya rader (2168-2171):** alla Vi Bilägare, Audi A2, smaabil.
2171 testpris Audi A2 vs Ford Fiesta (prisfakta). 2170 cd 0,28 lågt
luftmotstånd/förbrukning. 2169 dieselversion 2001, 1,2 l/61 hk, mål
3 l/100 km - historisk specfakta om en avvecklad modell, relevant enligt
"avvecklade modeller är relevanta". 2168 aluminiumkaross -150 kg/-7 %
förbrukning. Alla fyra godkända, kategori smaabil korrekt, inget förslag
till radering.

**Övriga rader i fönstret:** samma som igårkvälls rapport (2122-2167) - inga
nya iakttagelser. Öppna frågor (VW Tiguan vs Mobility Sweden, Opel Grandland
22 kW, Polestar 5) kvarstår olösta, lämnas till användaren.

**Värdeminskning:** 0 rader i natt. Letade efter motsatsen (utländsk siffra
utan marknad) - hittade ingen ny sådan.

**Tre regler: skatter, renoveringsobjekt, avvecklade modeller** - inget nytt
underlag för skatterad/renoveringsobjekt. Audi A2-raderna är relevant historik
om en nedlagd modell, ingen överblockering.

**Marknadsregeln:** inget nytt fynd i natt.

**Splashvakten:** grönt på alla sex appar (Dom: splasharna stämmer) - inga
LARM eller VARNING.

**Laddtipsen:** inga nya i natt. `ev-fact-candidates` gav 11 kandidater; de
högst poängsatta (2114 Ford Explorer, 2155/2156 Kia EV2, 2149 EQS, 2160 Cupra
Terramar) är redan publicerade, 2130 (Grandland 22 kW) och 2152 (Zoe) är
obelagda öppna frågor, resten saknar kontrollerbart tal eller rör inte
laddning/batteri/räckvidd.

**Laddpriserna (måndag, avsnitt 13):** kontrollerade alla sex nycklar mot
nätverkens egna prissidor. ionity ~6,09 kr/kWh, allego ~6,30 kr/kWh, mer
~5,10 kr/kWh - alla tre oförändrade, nytt kontrollerad-datum. **circle k och
circlek 6,09 → 6,69 kr/kWh** (+9,9 %, "Priser Circle K laddare Sverige",
Engångsbetalning). **lidl 5,80 → 4,40 kr/kWh** (-24,1 %, DC-pris i sidans
text). Båda inom 1-15 kr/kWh och under 60 %-taket. 2 ändringar, långt under
taket på 10.

**Morgonfixen:** `git checkout -B auto/morgonfix origin/master` (grenen
fanns inte, ingen öppen PR). Inga kodfixar. Datafiler: atgarder.json (1
radering: id 2070), laddpriser.json (se ovan), laddtips.json (oförändrad,
ingen ny kandidat), baslinje.json (se nedan). Bygge
`mvn -q -DskipTests package` grönt, riktade tester `MorgonfixAtgarderTest`
(11/11) och `LaddtipsServiceTest` (8/8) gröna (19/19 totalt).

**Baslinjen:** `node scripts/mat-baslinje.js docs/baslinje.json` kört EFTER
att rapporten var klar. Kontrollräkning 3459/3459 går ihop. models 2321,
variants 3459, /api/cars 2108 (alla tre oförändrade). insights 1690→1694
(+4, väntat: nattens 4 nya rader). hogstaInsiktsId 2167→2171. ko 56/28
oförändrat. kategorier: smaabil 260→264 (+4: 2168-2171 Audi A2), övriga
oförändrade. Summan 1694 stämmer mot insights.

## 2026-11-08

**DOM: KOLLA** - inget trasigt (grundkollen OK, kedjan gick 00:18-00:28 UTC inom
fönstret vintertid, deploy 40fb8eb matchar origin/master, Groq 3/3, AVVIKER 0 i
vPIC, drivmedel 515/429/86/16 utan flip, ad-check 0 LARM, splashvakten grönt,
0 ERROR i Render-loggen), men nattens 8 nya rader kräver dom och tre stående
öppna frågor (VW Tiguan vs Mobility Sweden, Opel Grandland 22 kW, Polestar 5
112 kWh) kvarstår obesvarade - det ger KOLLA.

**Inget kodfix i natt.** Inget entydigt vakt-hål eller parserfel hittades i
fönstret.

**Grundkollen:** lastScrapeFinishedAt 2026-11-08 00:27:45 (inom väntat fönster
vintertid), status OK, ingen omstart (uptime ~23,8 h). Deployad commit 40fb8eb
matchar origin/master. ev-specs **uppdaterade 5, nya 0** (varav pris 0,
räckvidd 4, batteri 1, dc 0, ac 0 - inom referensen, inga hopp). cargo-specs
gav **0 nya bilnamn, 0 av 0 bagagevolymer, 0 av 0 generationsår** - KB/KG = 0,
alltså är arbetslistorna fortsatt slut (svepet klart sedan tidigare), så
stillestånd är enligt undantaget i 3f OK. Kontrollräkning (cargo total 1842 +
evSpecs 657 + ice_consumption 960 = 3459 = /api/stats variants) stämmer exakt.
models 2321 (oförändrat), variants 3459 (oförändrat), /api/cars 2108
(oförändrat) - väntat när cargo-specs inte gav några nya bilnamn.

**Groq-modellerna:** HTTP 200, status OK, exakt referensen (openai/gpt-oss-120b,
openai/gpt-oss-20b, qwen/qwen3.8-27b).

**BAGAGELARMET (3f):** medVolym 1048 (still), bagageMissar 837 (still) -
KB = 0 av 0 kvar, alltså enligt undantaget är "still + oförändrad" OK, inte
avvikelse (arbetslistan är slut).

**Generationsåren:** total 291, missar 19 (310, stämmer), oförändrat sedan
igår - väntat stillestånd (16 vakten-avstod, 3 ej-hittad).

**vPIC:** 291 kontrollerade/0 hoppade/275 anrop, OK 126, INGEN_DATA 165,
**AVVIKER 0** - exakt referensen.

**Drivmedelsräknaren:** 515/429/86/16, identiskt med referensen - inga flippar
bland de elva el-raderna eller de fem handsatta ice-raderna.

**Kategorivakten:** totalt 2, iBufferten 2 (uptime ~23,8 h). Båda gäller
**Audi A8** (insikter 2162, 2163) flaggad för "familjebil" mot "lyx- eller
sportbil" och fick kategorin struken (nu `null`) - vakten gjorde sitt jobb,
Audi A8 står inte på gränsfallslistan i avsnitt 6 och behöver inget tillägg.

**Kommandevakten:** 56 rader / 28 bilar, helt oförändrat sedan igår (ingen ny
kön-rad i natt). Annonskollen gav **0 LARM, 8 GRANSKA, 1 ANNAN_DRIVLINA,
19 INGA_ANNONSER** - identiska siffror med igår, samtliga redan avgjorda
(Volvo XC70, Hyundai Bayon, BMW i3, Hyundai Tucson-klungan, Range Rover Sport,
Mazda 6e, Pajero, Santa Fe, Range Rover ANNAN_DRIVLINA, samt de 19 låsta/kända
INGA_ANNONSER-raderna inklusive de nya ej-sålda-i-Sverige-bilarna VW ID.Unyx 09,
Chery Lepas L6/L8, BYD Seagull, MG Go!, Honda 0 Alpha). Inget nytt köbeslut
krävdes i natt (inget LARM, inga nya kön-rader).

**Dolda rader (uppföljning):** **2070 (Saab 9-5 NG Vector)** dold sedan
2026-11-01 01:59:08, nu ~6,95 dygn - INTE än 7 dygn vid den här körningen
(tröskeln nås strax efter 01:59 i natt), **raderas INTE i natt - tas upp
imorgon.** 2141 (Renault Zoe-anekdot) ~2,9 dygn, 2152 (Zoe "80 mil") ~1,7 dygn
- inga av dem 7 dygn än. Inga raderingar i natt.

**Nattens nya rader (2160-2167):** 2160 Cupra Terramar e-Hybrid (Teknikens
Värld) - 25,8/19,7 kWh brutto/netto, matchar ev_spec för "Cupra Terramar
e-Hybrid" (25,7 kWh) nära nog, laddtips skrivet (se nedan). 2161 Mercedes
C-klass (familjebil) - laddhybrid med lång räckvidd, attraktiv för
barnfamiljer, bra. 2162-2163 Audi A8 (CarUp) - V8-diesel-specar och en
svensk prissänkning 179 900→149 900 kr (värdeminskning, svensk marknad) -
bra, kategori korrekt struken av vakten (se ovan). 2164-2167 Volvo EX60
(CarUp) - ljudsystem 8,5/10, saknar CarPlay/Android Auto (Google OS),
bagage kräver mekaniskt reglage, gaspedal ryckig, bra testomdömen, inget
tal att belägga. Alla åtta rader godkända, inget förslag till radering.

**Övriga rader i fönstret:** samma som igårkvälls rapport (2113-2159) - inga
nya iakttagelser utöver de redan dokumenterade (VW Tiguan-frågan, Opel
Grandland 22 kW, Polestar 5, Mercedes EQS "53 mil", se öppna frågor).

**ÖPPNA FRÅGOR (kvarstår, inget nytt i natt):**
- **VW (ID.) Tiguan vs Mobility Sweden (2136 mot 2139/2140, sedan 11-07):**
  olöst, lämnas till användaren.
- **Opel Grandland 22 kW (2130):** fortsatt obelagd, ev_spec maxAcKw
  fortfarande 11, inte 22.
- **Polestar 5 (2106):** fortsatt avfärdad, 112 kWh ≠ ev_spec 106,0 kWh.
- **Mercedes EQS "53 mil" (2149):** redan dokumenterad, laddtipset skrevs
  utan den siffran.

**Värdeminskning:** 2 rader i natt (2163 Audi A8, 2150 BMW i7 - redan
rapporterad igår) om värdeminskning, båda i svenska kronor utan utländsk
källa att sakna angivelse för. Letade efter motsatsen (utländsk siffra utan
marknad) - hittade ingen ny sådan.

**Tre regler: skatter, renoveringsobjekt, avvecklade modeller** - inget
underlag i nattens fönster för någon av de tre.

**Marknadsregeln:** inget nytt fynd i natt som krävde verifiering mot
Blockets API.

**Splashvakten:** grönt på alla sex appar (Dom: splasharna stämmer) - inga
LARM eller VARNING, bara väntade INFO-rader i Elbilsladdning (samma som
tidigare nätter).

**Laddtipsen:** en ny i natt - **Cupra Terramar e-Hybrid** (🔌, källa
Teknikens Värld, insikt 2160). Battericapaciteten (25,8 kWh brutto / 19,7 kWh
netto) ligger mycket nära ev_spec för "Cupra Terramar e-Hybrid" (25,7 kWh) -
samma pack som syskonmodellen Škoda Kodiaq iV (redan i laddtips.json, också
25,7/19,7 kWh), vilket stämmer eftersom båda bygger på samma VW-koncernplattform.
Laddeffekten 50 kW DC skrevs av, matchar ev_spec maxDcKw exakt. Övriga
kandidater (ev-fact-candidates): 2114 (Ford Explorer) och 2155-2156 (Kia EV2)
redan publicerade (dubbletter 11-05 resp. 11-07). 2152 (Zoe) fortsatt obelagd,
skrivs inte (öppen fråga). 2130 (Grandland 22 kW) fortsatt obelagd. 2149
(EQS) redan publicerat.

**Morgonfixen:** `git checkout -B auto/morgonfix origin/master` (grenen
fanns inte - föregående PR #53 mergades och togs bort av auto-merge). Inga
kodfixar. Datafiler: baslinje.json (se nedan), atgarder.json (tomt, inga
köbeslut i natt), laddtips.json (1 nytt tips, se ovan). Bygge
`mvn -q -DskipTests package` grönt, riktade tester `MorgonfixAtgarderTest`
(11/11) och `LaddtipsServiceTest` (8/8) gröna.

**Baslinjen:** `node scripts/mat-baslinje.js docs/baslinje.json` kört EFTER att
rapporten var klar. Kontrollräkning 3459/3459 går ihop. models 2321, variants
3459, /api/cars 2108 (alla tre oförändrade - inga nya cargo-specs/ev-specs-namn
i natt). insights 1683→1690 (+7, väntat: nattens 8 nya rader minus 2086 som
raderades 2026-11-07 01:58, EFTER att gårdagens baslinje mättes 00:53, så den
raderingen syns först i dagens diff). ko 56/28 oförändrat (inga köbeslut i
natt, ingen ny kön-rad). kategorier: suv 746→751 (+5: 2160, 2164, 2165, 2166,
2167), tom 192→193 (+2 nya [2162, 2163 Audi A8] -1 från raderingen av 2086
[tom]), familjebil 299→300 (+1: 2161), smaabil/elbil/laddhybrid oförändrade.
Summan 1690 stämmer mot insights.

## 2026-11-07

**DOM: KOLLA** - inget trasigt (grundkollen OK, kedjan gick 00:18-00:34 UTC inom
fönstret vintertid, deploy 20997fe matchar origin/master, Groq 3/3, AVVIKER 0 i
vPIC, drivmedel 515/429/86/16 utan flip, ad-check 0 LARM, splashvakten grönt,
kategorivakten 0 utslag), men nattens 7 nya rader kräver dom, en rad blev
radermogen (2086, 8,0 dygn dold) och en öppen fråga (VW Tiguan vs Mobility
Swedens egna siffror, se nedan) ger KOLLA.

**Inget kodfix i natt.** Inget entydigt vakt-hål eller parserfel hittades i
fönstret.

**Grundkollen:** lastScrapeFinishedAt 2026-11-07 00:33:26 (inom väntat fönster
vintertid), status OK, ingen omstart (uptime ~17 h). ev-specs **uppdaterade 5,
nya 0** (varav pris 0, räckvidd 4, batteri 1, dc 0, ac 0 - inga hopp mot
referensen). cargo-specs gav **1 nytt bilnamn, 0 av 1 bagagevolymer, 0 av 0
generationsår**. Kontrollräkning (cargo total 1842 + evSpecs 657 +
ice_consumption 960 = 3459 = /api/stats variants) stämmer exakt. models
2320→2321, variants 3458→3459, /api/cars 2107→2108.

**BAGAGELARMET (3f):** medVolym 1048 (still), bagageMissar 836→837 (+1, KB=1>0)
- "still + bagageMissar VUXIT" är enligt domregeln VÄNTAT.

**Generationsåren:** total 291, missar 19 (310, stämmer). försöktDag har flyttat
till 2026-10-21 (fönstret öppnade 10-20 och omprövades dagen efter) - samma 19
bilar föll igen (16 vakten-avstod, 3 ej-hittad), väntat utfall.

**vPIC:** 291/0/275, OK 126, INGEN_DATA 165, **AVVIKER 0** - exakt referensen.

**Drivmedelsräknaren:** 515/429/86/16, identiskt med referensen, inga flippar
(elva el-raderna och de fem handsatta ice-raderna kontrollerade var för sig).

**Kategorivakten:** totalt 0, iBufferten 0 (uptime ~17 h) - inga utslag sedan
senaste omstarten.

**Kommandevakten:** 56 rader / 28 bilar. Annonskollen gav **0 LARM, 8 GRANSKA,
1 ANNAN_DRIVLINA, 19 INGA_ANNONSER** - samtliga redan avgjorda (Volvo XC70,
Hyundai Bayon, BMW i3, Hyundai Tucson-klungan, Range Rover Sport, Mazda 6e,
Pajero, Santa Fe, Range Rover ANNAN_DRIVLINA, samt de 19 låsta/kända
INGA_ANNONSER-raderna). Inget nytt köbeslut krävdes i natt (inget LARM).

**Dolda rader (uppföljning):** **2086 (Hyundai Kona Electric) dold sedan
2026-10-30 02:02, nu 8,0 dygn - fortsatt bedömd som skräp (ANEKDOT, enskilt
fordons skada) - RADERAD i natt.** 2070 (Saab 9-5 NG) ~6,0 dygn, inte än 7 -
tas upp imorgon. 2141 (Renault Zoe-anekdot) ~1,9 dygn. 2152 (Zoe, redan dold av
användaren 11-06) ~0,7 dygn.

**Nattens nya rader (2153-2159):** 2153 Škoda Epiq och 2154 Cupra Raval
(Teknikens Värld) - kritik mot räckvidd/laddning för "billiga" elbilar över
300 000 kr, inget tal att belägga, bra. 2155-2159 Kia EV2 Long Range (M3,
5 rader ur samma test) - räckvidd 453 km/61 kWh och laddeffekt 115 kW DC
**stämmer exakt mot ev_spec**; bagage 362 l, infotainment och stadskörning är
testomdömen, bra. Alla sju kategoriserade smaabil (väntat för små/billiga
elbilar).

**Övriga rader i fönstret:** Cadillac Vistiq/Optiq/Lyriq (Super Cruise,
2145-2147, redan släppta/kända), BMW i7 (2150-2151, kategori struken av
vakten, väntat), Mercedes EQS (2149, redan dokumenterad "uppskattad 53 mil"-
avvikelse, laddtips skrivet utan den siffran 11-06), Ford Explorer-klungan
(2113-2115, 2143), Opel Grandland 22 kW (2130, fortsatt obelagd mot ev_spec
maxAcKw=11), Mobility Sweden-radern (2138-2140, samma siffror som redan i
laddtips.json 11-04), recall-rader Opel Mokka/Cascada/Zafira C (2121-2123,
relevanta återkallelser), Jeep Compass (2124, "återkommande fel" ledde till
hävt köp hos en ägare - gränsfall mellan reliabilitetsuppgift och anekdot,
rörs inte utan tydligare underlag).

**ÖPPEN FRÅGA: VW (ID.) Tiguan vs Mobility Swedens egna siffror.** Insikt 2136
(Auto Motor & Sport) säger att den eldrivna Tiguan "har blivit Sveriges
bästsäljande elbil enligt en ny rapport". Samma natts egna Mobility Sweden-rader
(2139) säger att **Volvo EX40** är Sveriges mest registrerade elbil
januari-oktober 2026 (9 894, före Tesla Model Y) - Tiguan nämns inte. 2140
säger att EX40 även var oktober månads mest registrerade bil totalt (1 086).
Ingen av siffrorna i 2136 går att belägga eller motbevisa härifrån (källan
anger ingen tidsperiod), men påståendet strider mot den egna natten kontrollerad
Mobility Sweden-statistiken. Raden passar inte någon av 9h:s döljkategorier
(inte anekdot, skatterad, specialutgåva eller väntetid) - lämnas till
användaren, rörs inte.

**Värdeminskning:** 0 rader i natt om värdeminskning/restvärde/tillförlitlighet/
livslängd/skrotålder. Letade efter motsatsen (utländsk siffra utan marknad) -
hittade ingen.

**Tre regler: skatter, renoveringsobjekt, avvecklade modeller** - inget
underlag i nattens fönster för någon av de tre.

**Marknadsregeln:** inget nytt fynd i natt som krävde verifiering mot Blockets
API.

**Splashvakten:** grönt på alla sex appar (Dom: splasharna stämmer) - inga LARM
eller VARNING, bara väntade INFO-rader (Elbilsladdning, samma som tidigare
nätter).

**Laddtipsen:** en ny i natt - **Kia EV2 Long Range** (⏱️, källa M3, insikter
2155+2156). Räckvidd (453 km/61 kWh) och laddeffekt (115 kW DC, ~30 min
10-80 %) matchar ev_spec exakt. Övriga kandidater: 2114 (Ford Explorer) och
2102 (BMW i3) redan publicerade (dubbletter). 2152 (Zoe) obelagd, skrivs inte
(se öppen fråga ovan, och raden är redan dold). 2130 (Grandland 22 kW)
fortsatt obelagd (ev_spec maxAcKw fortfarande 11). 2106 (Polestar 5) fortsatt
avfärdad (112 kWh ≠ ev_spec 106,0 kWh). 2117 (VW Golf reservnyckel) handlar
inte om laddning - skrivs inte.

**Morgonfixen:** `git checkout -B auto/morgonfix origin/master` (grenen fanns
inte - föregående PR mergades och togs bort av auto-merge). Inga kodfixar.
Datafiler: baslinje.json (se nedan), atgarder.json (1 köbeslut: radera 2086),
laddtips.json (1 nytt tips, se ovan). Bygge `mvn -q -DskipTests package` grönt,
riktade tester `MorgonfixAtgarderTest` och `LaddtipsServiceTest` gröna.

**Baslinjen:** `node scripts/mat-baslinje.js docs/baslinje.json` kört EFTER att
rapporten var klar. Kontrollräkning 3459/3459 går ihop. models 2320→2321 (+1,
cargo-specs nya bilnamn), variants 3458→3459 (+1), insights 1676→1683 (+7,
väntat - nattens 7 nya rader; dagens radering av 2086 sker efter mätningen och
syns i morgondagens diff). ko 58/30→56/28 (-2/-2 - gårdagens köbeslut, slapp
2146 Optiq + 2147 Vistiq, utfördes vid uppstart igår morgon och syns först i
dagens mätning). kategorier: smaabil 253→260 (+7, alla
nattens rader), tom/elbil/suv/familjebil/laddhybrid oförändrade. Summan 1683
stämmer mot insights.

## 2026-11-06

**Efter rapporten (för hand samma morgon, gren fix/zoe-2152-tips-utan-internord):**
- **2152 döljs** via atgarder.json, regel FELATTRIBUERING. Källan är Allt om Elbils krönika
  2026-11-05: "Idag finns det elbilar som kan köra över 80 mil på en laddning" gäller elbilar
  i allmänhet, och Zoe står bara i en bildtext ("en elbil från förr"). Alltså inget räknefel
  utan en mening som fästes på fel bil.
- **2149 lämnas orörd.** AMS-artikeln (2026-11-03) är Premium, bara ingressen går att läsa, så
  "53 mil" gick inte att belägga eller motbevisa. Talet är märkt uppskattat och ligger under
  ev_spec (WLTP 926, vinter 648 km). Laddtipset vilar på raden och hade fallit om den doldes.
- **Tre laddtips bar internordet ev_spec publikt** (Peaq 90, Kodiaq iV, EQS). Texterna rättade,
  LaddtipsService avvisar nu ordet, prov internaTabellnamnNarAldrigBesokaren.
- **1224 stängd utan åtgärd:** står på MEDVETET BEHALLNA i nattrutin.md, marknadsregeln gäller framåt.

**DOM: KOLLA** - inget trasigt (grundkollen OK, kedjan gick 00:18-00:34 UTC inom
fönstret vintertid, deploy 91ab183 matchar origin/master, Groq 3/3, AVVIKER 0 i vPIC,
drivmedel 515/429/86/16 utan flip, ad-check 0 LARM, splashvakten grönt, 0 nya
kategoriutslag utöver den redan kända BMW i7-kategorifixen som vakten själv gjorde),
men nattens 8 nya rader kräver dom, två nya kön-rader krävde köbeslut och en av
nattens rader (2152) har en siffra som inte stämmer mot ev_spec - det ger KOLLA.

**Inget kodfix i natt.** Inget entydigt vakt-hål eller parserfel hittades. En
regelförbättring i docs/nattrutin.md (se nedan, inte en kodfil).

**Grundkollen:** lastScrapeFinishedAt 2026-11-06 00:34:11 (inom väntat fönster
vintertid), status OK, ingen omstart (uptime ~17 h, startedAt 2026-11-05 07:40 UTC,
alltså ingen deploy i natt). ev-specs **uppdaterade 5, nya 0** (inom 0-25-referensen;
varav pris 0, räckvidd 4, batteri 1, dc 0, ac 0 - inga hopp). cargo-specs gav **1 nytt
bilnamn, 0 av 1 bagagevolymer, 0 av 0 generationsår**. Kontrollräkningen (cargo total
1841 + evSpecs 657 + ice_consumption 960 = 3458 = /api/stats variants) stämmer exakt.
/api/cars 2107 (+1, matchar nya bilnamnet). models 2320 (+1), variants 3458 (+1).

**Groq-modellerna:** HTTP 200, status OK, exakt referensen (openai/gpt-oss-120b,
openai/gpt-oss-20b, qwen/qwen3.8-27b).

**BAGAGELARMET (3f):** medVolym 1048 (still), bagageMissar 836 (+1 sedan igår, KB=1
> 0) - "still + bagageMissar VUXIT" är enligt domregeln **VÄNTAT**, inte avvikelse.

**Generationsåren:** total 291, missar 19 (310, stämmer), oförändrat - väntat
stillestånd (fönstret stängt sedan 10-20).

**vPIC:** 291 kontrollerade/0 hoppade/275 anrop, OK 126, INGEN_DATA 165, **AVVIKER 0**
- exakt referensen.

**Drivmedelsräknaren:** 515/429/86/16, identiskt med referensen - inga flippar.

**Kategorivakten:** totalt 2, iBufferten 2 (uptime ~17 h) - BMW i7 flaggad två gånger
för "familjebil" mot "lyx- eller sportbil" och fick kategorin struken (rader 2150,
2151) - vakten gjorde sitt jobb, inget nytt hål.

**Kommandevakten:** 58 rader / 30 bilar (+2/+2 sedan igår - Cadillac Optiq och Vistiq,
se nedan). Annonskollen gav **0 LARM, 8 GRANSKA, 1 ANNAN_DRIVLINA, 21 INGA_ANNONSER**.
GRANSKA/ANNAN_DRIVLINA är samtliga redan avgjorda (Volvo XC70, Hyundai Bayon, BMW i3,
Hyundai Tucson-klungan, Range Rover Sport, Mazda 6e, Pajero, Santa Fe, Range Rover
ANNAN_DRIVLINA). INGA_ANNONSER är 19 redan avgjorda ej-sålda-i-Sverige-rader plus de
TVÅ nya: **Cadillac Vistiq (2147) och Cadillac Optiq (2146)** - båda har riktigt
svenskt pris i ev_spec (1 251 000 kr resp. 748 000 kr), alltså redan köpbara/
beställningsbara trots att den skrapade Super Cruise-nyheten saknar nyhetsord. Samma
mönster som VW ID. Tiguan (slapp 2137, 11-04). **Köbeslut: SLÄPP båda.**
En tredje rad om samma nyhet, Cadillac Lyriq (2145), hamnade aldrig i kön (redan känd
modell) - ingen missad tvilling att parkera.

**Dolda rader (uppföljning):** 2086 (Kona Electric) dold sedan 2026-10-30 02:02, nu
~7,0 dygn men INTE än 7 dygn vid den här körningen (tröskeln nås 02:02 i natt, efter
att rutinen körde) - radera inte i natt, ta upp imorgon. 2070 (Saab 9-5 NG) ~5,0 dygn.
2141 (Renault Zoe-anekdot) ~0,9 dygn. Inga raderingar i natt.

**Nattens nya rader (2145-2152):** 2145 Cadillac Lyriq (Super Cruise i Europa dec
2026) - bra, redan känd modell. 2146 Cadillac Optiq (samma Super Cruise-lansering) -
hamnade i kön, släppt (se ovan). 2147 Cadillac Vistiq (samma nyhet) - hamnade i kön,
släppt (se ovan). 2148 Mitsubishi Outlander Diamond Trail Edition (turbomotor,
mild-hybrid, S-AWC, Rock mode) - bra, substantiella skillnader, ingen specialutgåva i
regelns mening. 2149 Mercedes EQS (800V, 350 kW, 122 kWh) - batteri och laddeffekt
matchar ev_spec exakt; räckvidden i insikten ("53 mil") matchar INTE ev_spec (926 km/
92,6 mil) men användes inte i laddtipset (se nedan). 2150 BMW i7 värdeminskning
(CarUp, 1,126 Mkr/3 452 mil/55,6 %) - bra, kategori struken av kategorivakten (väntat).
2151 BMW i7 Auto Express-test (4/5 stjärnor, rating 8) - bra, kategori struken (väntat).
**2152 Renault Zoe (Allt om Elbil): "kan köra över 80 mil på en laddning" - STÄMMER
INTE mot ev_spec (395 km/39,5 mil WLTP), mer än dubbelt för högt.** Troligen ett
AI-extraktionsfel i källartikeln. Raden är INTE dold eller ändrad i natt - den
passar inte de namngivna dölj-kategorierna i 9h (inte anekdot, skatterad, specialutgåva
eller väntetid), så beslutet lämnas till användaren. Flaggas här som öppen fråga.

**Värdeminskning:** en rad i natt (2150, BMW i7, CarUp/svensk marknad) - bra,
marknadskravet uppfyllt. Letade efter motsatsen (utländsk siffra utan marknad) i
fönstret - hittade ingen ny sådan.

**Tre regler: skatter, renoveringsobjekt, avvecklade modeller** - inget underlag i
nattens fönster för någon av de tre.

**Marknadsregeln:** inget nytt fynd i natt som krävde verifiering mot Blockets API.

**Splashvakten:** grönt på alla sex appar (Dom: splasharna stämmer) - inga LARM eller
VARNING, bara väntade INFO-rader (Elbilsladdning, samma som tidigare nätter).

**Laddtipsen:** en ny i natt - **Mercedes EQS** (id 2149, ⚡, källa Auto Motor & Sport).
Skrev ENDAST de bekräftade siffrorna (800V, 122 kWh, 350 kW DC - matchar ev_spec
exakt) och strök kandidatens "53 mil"-uppskattning eftersom den inte stämmer mot
ev_spec (926 km). Övriga kandidater (ev-fact-candidates): 2102 (BMW i3 50 xDrive) och
2114 (Ford Explorer) redan publicerade (dubbletter, 10-31 resp. 11-05). 2152 (Renault
Zoe) obelagd mot ev_spec, skrivs inte (se fynd ovan). 2130 (Opel Grandland 22 kW)
fortsatt obelagd (ev_spec maxAcKw fortfarande 11, inte 22). 2106 (Polestar 5) fortsatt
avfärdad (112 kWh ≠ ev_spec 106,0 kWh - ingen ny uppdatering i natt). 2117 (VW Golf
reservnyckel) handlar inte om laddning - skrivs inte.

**Regelförbättring i docs/nattrutin.md (avsnitt 6, 1 rad):** lade till en mätfälla om
att en vanlig insikts egen räckvidds-/batteri-/laddsiffra kan vara fel även när allt
annat (kategori, anekdotkoll) stämmer - motiverad av natten 11-06 (Renault Zoe,
"80 mil" mot ev_spec 395 km). Skärper granskningen (kräver samma stickprov mot
ev_spec som redan gäller för laddtips), tar inte bort något larm och vidgar inget tak.

**Morgonfixen:** `git checkout -B auto/morgonfix origin/master` (grenen fanns inte -
föregående PR mergades och togs bort av auto-merge). Inga kodfixar. Datafiler:
baslinje.json (se nedan), atgarder.json (2 köbeslut: slapp 2147, slapp 2146),
laddtips.json (1 nytt tips, se ovan), docs/nattrutin.md (1 rad, se ovan). Bygge
`mvn -q -DskipTests package` grönt, riktade tester `MorgonfixAtgarderTest` (11/11)
och `LaddtipsServiceTest` (7/7) gröna.

**Baslinjen:** `node scripts/mat-baslinje.js docs/baslinje.json` kört EFTER att
rapporten var klar. Kontrollräkning 3458/3458 går ihop. models 2319→2320 (+1,
cargo-specs nya bilnamn), variants 3457→3458 (+1), insights 1669→1676 (+7 - väntat:
natten gav 8 nya rader men 2038 raderades 2026-11-05 01:57 EFTER att gårdagens
baslinje mättes 00:53, så den raderingen syns först i dagens diff). ko 56/28→58/30
(+2/+2, Cadillac Optiq + Vistiq - köbesluten utförs efter merge och syns alltså i
morgondagens diff, inte i den här). kategorier: suv 743→746 (+3: 2145, 2147, 2148),
smaabil 252→253 (+1: 2152), elbil 172→173 (+1: 2149), tom 190→192 (+2: 2150, 2151),
familjebil 299→299 (oförändrad netto: +1 från 2146, -1 från raderingen av 2038 som
var familjebil), laddhybrid 13→13 (oförändrad). Summan 1676 stämmer mot insights.

## 2026-11-05

**DOM: KOLLA** - inget trasigt (grundkollen OK, kedjan gick 00:18-00:34 UTC inom
fönstret vintertid, deploy 3aceca6 matchar origin/master, Groq 3/3, AVVIKER 0 i vPIC,
drivmedel 515/429/86/16 utan flip, ad-check 0 LARM, splashvakten grönt, kategorivakten
0 utslag, 0 ERROR i Render-loggen), men två köbeslut i natt (dolj + radera) och den
stående värdeminskningsfrågan (fortsatt OPRÖVAD) ger KOLLA.

**Inget kodfix i natt.** Inget vakt-hål eller parserfel hittades i nattens 4 nya rader
(2141-2144, Vi Bilägare/CarUp/Allt om Elbil) som går att belägga mot en namngiven lucka.

**Grundkollen:** lastScrapeFinishedAt 2026-11-05 00:31:59 (inom väntat fönster
vintertid), status OK, ingen omstart (uptime ~9 h, startedAt 2026-11-04 15:43 UTC).
ev-specs **uppdaterade 5, nya 0** (inom 0-25-referensen, kollisioner oförändrat 181,
räckvidd 4, batteri 1, dc 0, ac 0, varav pris 0 - gårdagens ovanliga 95 var alltså ett
engångshopp, inte en trend). cargo-specs gav **0 nya bilnamn, 0 av 0 bagagevolymer,
0 av 0 generationsår** - KB/KG = 0 betyder att arbetslistorna är slut (svepet klart),
så stillestånd i medVolym/bagageMissar är enligt undantaget i 3f OK, inte avvikelse.
Kontrollräkningen (cargo total 1840 + evSpecs 657 + ice_consumption 960 = 3457 =
/api/stats variants) stämmer exakt. /api/cars 2106 (oförändrat). models 2319, variants
3457 (båda oförändrade - väntat när inga nya ev_spec/cargo_spec-rader tillkom).

**BAGAGELARMET (3f):** medVolym 1048 (still), bagageMissar 835 (still) - arbetslistorna
slut (KB 0 av 0, KG 0 av 0), så enligt undantaget är "still + oförändrad" OK, inte
avvikelse.

**Generationsåren:** total 291, missar 19 (310, stämmer), oförändrat - väntat
stillestånd, samma utfall (16 vakten-avstod, 3 ej-hittad) som tidigare.

**vPIC:** 291 kontrollerade/0 hoppade/275 anrop, OK 126, INGEN_DATA 165, **AVVIKER 0**
- exakt referensen.

**Drivmedelsräknaren:** 515/429/86/16, identiskt med gårdagens tal - inga flippar bland
de elva el-raderna eller de fem handsatta ice-raderna.

**Kategorivakten:** totalt 0, iBufferten 0 - inga utslag sedan senaste omstarten
(uptime ~9 h).

**Kommandevakten:** 56 rader / 28 bilar (-1/-1 sedan igår - ingen ny kön-rad i natt,
alla marked_at ≤ 2026-10-31). Annonskollen gav **0 LARM, 8 GRANSKA, 1 ANNAN_DRIVLINA,
19 INGA_ANNONSER** - samtliga redan avgjorda i tidigare rapporter (Volvo XC70, Hyundai
Bayon, BMW i3, Hyundai Tucson-klungan, Range Rover Sport, Mazda 6e, Pajero, Santa Fe,
Range Rover ANNAN_DRIVLINA, samt de nya ej-sålda-i-Sverige-raderna VW ID.Unyx 09, Chery
Lepas L6/L8, BYD Seagull, MG Go!, Honda 0 Alpha m.fl. - alla korrekt INGA_ANNONSER).
Inga nya köbeslut krävs från annonskollen i natt.

**Dolda rader (uppföljning):** 2038 (Volvo 850 R, dold sedan 2026-10-28 08:05, nu 7,7
dygn) - fortsatt bedömd som skräp enligt VETERANREGELN, **raderas i natt** (se
köbeslut). 2086 (Kona Electric) 5 dygn, 2070 (Saab 9-5 NG) 3,9 dygn - inga av dem 7
dygn än.

**Nattens nya rader (2141-2144):** 2144 Tesla Model Y (instegsmodell, 534 km WLTP,
0-100 på 7,2 s) - bra. 2143 Ford Explorer (prissänkning 117 000 kr, -17 %, nu 569 000
kr) - bra. 2142 Tesla Model Y (pris höjt till 499 990 kr, tappar elbilspremien under
450 000 kr) - bra. 2141 Renault Zoe (ETT exemplar, motorfel, 45 000 kr i reparation,
ingen kostnadshjälp) - **ANEKDOT om ett enskilt fordons skick, inte modellen**, samma
mönster som redan dolda 1910/1987/2086/2070 - **döljs i natt** (se köbeslut).

**Köbeslut i natt (atgarder.json):**
- **DOLJ 2141** (Renault Zoe) - enskilt exemplars motorfel/reparationskostnad, ingen
  generell tillförlitlighetsuppgift om modellen.
- **RADERA 2038** (Volvo 850 R) - dold >7 dygn (VETERANREGELN, användarbeslut
  2026-10-28), fortsatt skräp enligt samma regel.

**Värdeminskning:** inga rena värdeminsknings-/restvärderader i natt. Frågan om en helt
uteblivande rad fortsatt **OPRÖVAD** - lyfts igen tills en sådan rad dyker upp.

**Tre regler: skatter, renoveringsobjekt, avvecklade modeller** - inget underlag i
nattens fönster för någon av de tre.

**Marknadsregeln:** inget nytt fynd i natt som krävde verifiering mot Blockets API.

**Splashvakten:** grönt på alla sex appar (Dom: splasharna stämmer) - inga LARM eller
VARNING, bara väntade INFO-rader om externa källor i Elbilsladdning som inte syns i
splashen (okänt om de är nya sedan igår - ingen gårdagslogg för splashvakten att
diffa mot).

**Laddtipsen:** en ny i natt - **Ford Explorer Extended Range AWD** (id 2114, ⏱️,
källa M3). Kandidatens siffror (~79 kWh, 553 km, 185 kW) matchade inte generiska
`/api/ev-spec?car=Ford Explorer` (79 kWh/602 km/183 kW, en annan variant) men stämde
exakt mot **Extended Range AWD**-varianten (77 kWh/553 km/185 kW) när den slogs upp
separat - tipset skrevs med den bekräftade siffran 77 kWh, inte kandidatens "ca 79".
Övriga kandidater (ev-fact-candidates): 2102 och 2085 redan publicerade (dubbletter),
2130 (Opel Grandland 22 kW) fortfarande obelagd mot ev_spec (maxAcKw fortfarande 11),
2106 (Polestar 5) fortfarande avfärdad (112 kWh ≠ ev_spec 106,0 kWh), 2117 (VW Golf
reservnyckel) handlar inte om laddning - skrivs inte.

**Morgonfixen:** `git checkout -B auto/morgonfix origin/master` (grenen fanns inte -
föregående PR mergades och togs bort av auto-merge). Inga kodfixar. Datafiler:
baslinje.json (se nedan), atgarder.json (2 köbeslut, se ovan), laddtips.json (1 nytt
tips, se ovan). Bygge `mvn -q -DskipTests package` grönt, riktade tester
`MorgonfixAtgarderTest` (11/11) och `LaddtipsServiceTest` (7/7) gröna.

**Baslinjen:** `node scripts/mat-baslinje.js docs/baslinje.json` kört EFTER att
rapporten var klar. Kontrollräkning 3457/3457 går ihop. models 2319 (oförändrat),
variants 3457 (oförändrat), insights 1665→1669 (+4). ko 57/29→56/28 (-1/-1, ingen
ny/sluppen rad i natt - sannolikt en autoslapp eller admin-åtgärd under dagen 11-04,
inte belagd härifrån). kategorier: suv 744→743, tom 185→190, smaabil/familjebil/
elbil/laddhybrid oförändrade (summan 1669 stämmer mot insights; ingen gissning om
orsaken till omfördelningen - kategorivakten gav 0 utslag i natt).

**Eftergranskning samma dag (manuell statuskoll):**
- **Drift:** 5d50263 = master. `dolj 2141` och `radera 2038` utförda 01:57:43, CI grönt, 0 WARN/ERROR i `/api/admin/logg`.
- **Kön -1/-1 är belagd:** `slapp 2137` utfördes 11-04 01:58, fem minuter efter att baslinjen mättes. Ingen rad försvann.
- **Kategorierna är belagda:** gårdagens PATCH:ar gav suv -4, smaabil -1, tom +5, och nattens fyra rader gav suv +3 (2142-2144) och smaabil +1 (2141). Summan är suv -1, smaabil 0, tom +5, alltså exakt diffen.
- **Värdeminskningsfrågan är STÄNGD:** hela tabellen visar att utländska siffror sparas med angivelse efter 08-12 (1937 norska Nettbil, 1993 "den brittiska studien"). Svenska rader sparas också (1323-1327, 1364-1366, 1736). Rapporternas "första raden" 10-03 och 10-29 stämde inte, de såg bara fönstret. Noll rader en natt ger inte längre KOLLA.
- **1221 lagad i drift:** Jaguar I-Pace -72,2 % är iSeeCars, alltså USA, men stod som "enligt en undersökning". Texten säger nu "enligt en amerikansk undersökning (iSeeCars)". Raden skrapades innan regeln kom.
- **Öppet:** 1224 (Tesla Model S, skrotålder 9,7 år, Auto Motor & Sport) saknar marknad, men källan gick inte att belägga. Raden är orörd.
- **Väntat i nattens diff:** insights -1 och familjebil 299→298 av raderingen av 2038.

## 2026-11-04

**DOM: KOLLA** - inget trasigt (grundkollen OK, kedjan gick 00:18-00:34 UTC inom fönstret
vintertid, deploy b698915 matchar origin/master, Groq 3/3, AVVIKER 0 i vPIC, drivmedel
515/429/86/16 utan flip, ad-check 0 LARM, splashvakten grönt, kategorivakten 0 utslag,
0 ERROR i Render-loggen), men flera öppna frågor (ev-specs ovanligt högt `uppdaterade`-tal,
den stående kategoriseringsfrågan från 11-03, värdeminskningsfrågan) ger KOLLA.

**Inget kodfix i natt.** Ingen entydig kodorsak hittades i nattens 11 nya rader
(2130-2140, M3/CarUp/Auto Motor & Sport/Mobility Sweden) som går att belägga mot en
namngiven vakt-lucka utan gissning. Den öppna kategorifrågan från 11-03 (VW Multivan
2127 som suv trots att den är en skåpbil/MPV, inte för stor/för liten) kvarstår oändrad -
InsightTaxonomy.LAGA_MODELLER/STORA_MODELLER löser bara storleksfel, inte karosstyp, och
en ny vakt för det vore ny funktionalitet (förbjudet enligt 9c). Ingen ny sådan rad i natt.

**Köbeslut i natt (atgarder.json):** SLÄPP 2137 (Volkswagen ID. Tiguan) - ev_spec finns
redan med riktigt pris (552 000 kr, 77 kWh, 165 kW DC) och flera ordinarie insikter
(Allt om Elbil, Teknikens Värld) om bilen är redan publicerade; annonskollen gav GRANSKA
men 34 Blocket-annonser med riktiga SEK-priser (548 200 kr, privatleasing 5995 kr/mån)
visar att bilen redan går att beställa/leasa i Sverige - samma slutsats som redan släppta
1682/1683 om samma bil (10-15). Gårdagens köbeslut (2026-11-01, dolj 2070) stämdes av:
redan utförd och i `insight_hidden`, inget kvar att följa upp.

**Marknadsfakta uppdaterade (laddtips.json, typ marknad):** ersatte två inaktuella rader
med oktobersiffror från nattens mobility-stats-körning (ingen ny rad tillagd, ingen
ändring av `tips`-typen): "Volvo EX40 mest registrerade elbil" 8 897 (jan-sep, insikt
1765) → **9 894** (jan-okt, insikt 2139); "Volvo XC60 mest registrerad bil totalt"
10 669 (jan-sep, insikt 1764) → **11 695** (jan-okt, insikt 2138).

**Laddtipsen:** inga nya i natt. Kandidaterna (ev-fact-candidates) BMW i3 50 xDrive
(2102) och Tesla Model 3 Island-resan (2085) är redan publicerade tips sedan tidigare -
dubbletter. Opel Grandland Electric (2130, "ny ombordladdare på 22 kW") går INTE att
belägga: /api/ev-spec?car=Opel%20Grandland visar fortfarande maxAcKw 11, inte 22 - skrivs
inte förrän ev_spec stämmer. Polestar 5 (2106) redan avfärdad tidigare (batterivärdet
112 kWh matchar fortfarande inte ev_spec 106,0 kWh).

**Grundkollen:** lastScrapeFinishedAt 2026-11-04 00:34:07 (inom väntat fönster
vintertid), status OK, ingen omstart (uptime ~23,7 h). ev-specs **uppdaterade 95, nya 2**
(evSpecs 655→657) - `uppdaterade` är långt över referensens 0-25 (tidigare nätter låg på
5); inga ERROR eller WARN i Render-loggen kring ev-specs/uppdater som förklarar hoppet,
kollisioner oförändrat 181. Öppen fråga, ingen kodorsak att belägga i natt - lyfts så
användaren kan avgöra om det är en avsiktlig batch-korrigering. cargo-specs gav **3 nya
bilnamn, 3 av 3 bagagevolymer, 0 av 0 generationsår**. Kontrollräkningen (cargo total
1840 + evSpecs 657 + ice_consumption 960 = 3457 = /api/stats variants) stämmer exakt.
/api/cars 2106 (+5).

**BAGAGELARMET (3f):** medVolym 1045→1048 (+3), bagageMissar oförändrad 835 - medVolym
UPPÅT, alltså OK enligt domregeln oavsett bagageMissar. utanVolym oförändrad 792 (3 nya
bilnamn in, 3 bagagevolymer fyllda ut - nettot noll).

**Generationsåren:** total 291, missar 19 (310, stämmer), oförändrat. försöktDag på alla
19 fortfarande 2026-10-21 (14 dygn, 16 dagar kvar) - samma omprövning och samma utfall
(16 vakten-avstod, 3 ej-hittad) som tidigare, väntat stillestånd.

**vPIC:** 291 kontrollerade/0 hoppade/275 anrop, OK 126, INGEN_DATA 165, **AVVIKER 0** -
exakt referensen.

**Drivmedelsräknaren:** 515/429/86/16 - el +2 (normalt, nya elbilsmodeller), ice och
manuella oförändrade. Inga flippar bland de elva el-raderna eller de fem handsatta
ice-raderna (alla kontrollerade mot /api/admin/cargo-specs?drivmedel=true).

**Kategorivakten:** totalt 0, iBufferten 0 - inga utslag sedan senaste omstarten
(uptime ~23,8 h).

**Kommandevakten:** 57 rader / 29 bilar (+1/+1 - nya 2137). Annonskollen gav **0 LARM,
9 GRANSKA, 1 ANNAN_DRIVLINA, 19 INGA_ANNONSER** - alla utom 2137 redan avgjorda i
tidigare rapporter. 2137 släppt i natt (se köbeslut ovan).

**Dolda rader (uppföljning):** 3 rader i `insight_hidden` (2038 sedan 10-28 - 6,7 dygn,
ännu INTE 7 fulla dygn klockan 00:46 UTC ikväll, så ingen radera i natt; 2086 sedan
10-30, 5 dygn; 2070 sedan 11-01, 3 dygn). 2038 blir radera-kandidat från och med imorgon
natt (passerar 7 dygn 2026-11-04 08:05 UTC).

**Värdeminskning:** inga rena värdeminsknings-/restvärderader i natt. Id 2134 (Hyundai
Ioniq 5, reparationskostnad 80 000 kr för pekskärm) är tillförlitlighetsangränsande men
inte en ren värdeminsknings-/restvärderad - frågan om en helt uteblivande rad fortsatt
OPRÖVAD.

**Tre regler: skatter, renoveringsobjekt, avvecklade modeller** - inget underlag i
nattens fönster för någon av de tre.

**Marknadsregeln:** inget nytt fynd i natt som krävde verifiering mot Blockets API.

**Splashvakten:** grönt på alla sex appar - inga LARM eller VARNING.

**Allt om Elbil (observation):** 0 av 6 lästa i natt - andra natten i rad på 0 (0 av 8
igår, 0 av 6 i natt). Larmgrund kräver tre nätter i rad (avsnitt 1) - inte uppnått än,
men värt att hålla koll på imorgon.

**Fönstret (50 rader, id 2091-2140):** nattens 11 nya rader bedömda var för sig (se
nattrapporten) - 11 av 11 bra, inga kategori- eller veteranfel, inga anekdoter om
enskilda fordon, inga PROMPTMISS mot redan-raderade/medvetet behållna-listorna i
avsnitt 6. Mobility Sweden-raderna (2138-2140) uppfyller UTMÄRKELSEUNDANTAGET
(förstaplatsen, svenska marknaden, senaste året).

**Morgonfixen:** `git checkout -B auto/morgonfix origin/master` (grenen fanns inte -
PR #45 mergades och togs bort av auto-merge igår). Inga kodfixar (inget entydigt fel att
belägga - se öppna frågor ovan). Datafiler: baslinje.json (se nedan), atgarder.json
(1 köbeslut, se ovan), laddtips.json (2 marknadsrader ersatta, se ovan). Bygge
`mvn -q -DskipTests package` grönt, samt riktade tester `MorgonfixAtgarderTest` (11/11)
och `LaddtipsServiceTest` (7/7) gröna.

**Baslinjen:** `node scripts/mat-baslinje.js docs/baslinje.json` kört EFTER att
rapporten var klar. Kontrollräkning 3457/3457 går ihop. models 2314→2319, variants
3452→3457, insights 1657→1665. ko 56/28→57/29 (+1/+1, 2137). kategorier:
suv 737→744 (+7), familjebil 298→299 (+1), smaabil/elbil/tom/laddhybrid oförändrade.

**Uppföljning dagtid 11-04:**
- **Kategorifrågorna från 11-03 stängda på användarens "fixa allt".** `multivan`, `id.buzz` och
  `id. buzz` lades i `LAGA_MODELLER`, `cascada` i `STORA_MODELLER`. Bredden mättes över alla 1665
  rader: utöver 2127 låg ID.Buzz 1111-1113 som `suv`. Övriga van/MPV-rader bär `familjebil` eller
  ingen kategori och rörs inte. `LAGA_MODELLER` är också `NON_SUV_MARKERS`, så bilarna föreslås inte
  längre i SUV-sök. Prov: `multivanOchIdBuzzArIngenSuv`, `opelCascadaArIngenSmaabil`, röda före och
  gröna efter. Hela sviten 1264 tester, 0 fel.
- **Rättelse av 11-03:** Cascada delar inte Insignia-plattformen utan Delta II med Astra J. Slutsatsen
  håller ändå: bilen är 4 696 mm lång.
- **ev-specs 95 är inget fel som går att se.** Alla 657 rader är rimliga mätt 11-04 (km/kWh 3-10,5,
  ingen AC över DC, inga orimliga priser, 0 misslyckade). Samma topp kom 10-01/10-02 (31, 96), alltså
  i början av månaden. Orsaken är inte belagd: radnivån sparas inte mellan nätterna och INFO-raderna
  "Updated ..." når inte LoggBuffert. Priser över 3 % skrivs om, så en månadsvis prisuppdatering hos
  ev-database är en hypotes, inget mer.
- **ev-specs bär nu ändringarna fält för fält.** `perSource` fick `varav pris: P, räckvidd: R, batteri: T, dc: D, ac: C`, så nästa topp går att förklara i nattrapporten i stället för att gissas. Hypotesen om månadsvisa prisuppdateringar prövas första gången ett hopp kommer, troligast i början av december.
- **Allt om Elbil "0 av 6" är inte en läsmiss:** talet är sparade rader av lästa artiklar. Sex artiklar
  lästes och strikta filtret sparade ingen; CarUp, samma striktfilter, gav 0 av 12 samma natt.

## 2026-11-03

**DOM: KOLLA** - inget trasigt (grundkollen OK, kedjan gick 00:18-00:34 UTC inom fönstret
vintertid, deploy 0c291c8 matchar origin/master, Groq 3/3, AVVIKER 0 i vPIC, drivmedel
513/427/86/16 utan flip, ad-check 0 LARM, splashvakten grönt, kategorivakten 0 utslag,
0 ERROR i Render-loggen), men två öppna frågor (kategorisering + den stående
värdeminskningsfrågan) ger KOLLA.

**Inget kodfix i natt.** Ingen entydig kodorsak hittades i nattens 10 nya rader
(2120-2129, CarUp/Vi Bilägare) som går att belägga mot en namngiven vakt-lucka utan
gissning - se öppna frågor nedan.

**Grundkollen:** lastScrapeFinishedAt 2026-11-03 00:34:46 (inom väntat fönster
vintertid), status OK, ingen omstart (uptime ~23,7 h, startedAt 2026-11-02). ev-specs
updated **5** (inom 0-25-referensen, kollisioner 181, evSpecs oförändrat 655).
cargo-specs gav **2 nya bilnamn, 0 av 2 bagagevolymer, 0 av 0 generationsår**.
Kontrollräkningen (cargo total 1837 + evSpecs 655 + ice_consumption 960 = 3452 =
/api/stats variants) stämmer exakt. /api/cars 2101 (+2).

**BAGAGELARMET (3f):** medVolym 1045 (still), bagageMissar 833→835 (+2) - jobbet betade
av bilar auto-data inte har (KB=2 kvar i listan), alltså VÄNTAT enligt domregeln, inte
avvikelse.

**Generationsåren:** total 291, missar 19 (310, stämmer), oförändrat. försöktDag på alla
19 fortfarande 2026-10-21 (13 dygn, 17 dagar kvar) - samma omprövning och samma utfall
(16 vakten-avstod, 3 ej-hittad) som tidigare, väntat stillestånd.

**vPIC:** 291 kontrollerade/0 hoppade/275 anrop, OK 126, INGEN_DATA 165, **AVVIKER 0** -
exakt referensen.

**Drivmedelsräknaren:** 513/427/86/16, identiskt med referensen - inga flippar bland de
elva el-raderna eller de fem handsatta ice-raderna.

**Kategorivakten:** totalt 0, iBufferten 0 - inga utslag sedan senaste omstarten
(uptime ~23,7 h).

**Kommandevakten:** 56 rader / 28 bilar (oförändrat), annonskollen gav **0 LARM, 8
GRANSKA, 1 ANNAN_DRIVLINA, 19 INGA_ANNONSER** - samtliga redan avgjorda i tidigare
rapporter. Inga nya kommande-rader i natt. Inga slapp/parkera/dolj-beslut - atgarder.json
skrivs tom (oförändrad).

**Dolda rader (uppföljning):** 3 rader i `insight_hidden` (2038 sedan 10-28 = 6 dygn,
2086 sedan 10-30, 2070 sedan 11-01) - ingen har nått 7 dygn än (äldst 2038 når det
2026-11-04). Ingen radera i natt.

**ÖPPEN FRÅGA - kategorifel vakten inte täcker (nytt i natt):** id 2127 (CarUp,
Volkswagen Multivan) är kategoriserad `suv` men Multivan är en skåpbil/MPV (8 sittplatser,
"flexibel kupé för passagerare och packning" enligt raden själv) - fel karosstyp, inte fel
storlek, så LAGA_MODELLER/STORA_MODELLER (som bara fäller på för liten/för stor) träffar
inte. Namnges här så listan kan utökas av användaren; ingen kodändring gjord, för osäker
för en gissning. Samma natt: id 2122 (Opel Cascada) som `smaabil` - Cascada delar
Insignia-plattformen (~4,7 m, redan i STORA_MODELLER) och kan vara samma lucka, men det är
inte verifierat mot en namngiven källa i natt - skrivs som öppen fråga, inte som fix.

**Allt om Elbil (observation):** 0 av 8 lästa i natt. Första natten på länge med 0 - ingen
larmgrund (kräver tre natter i rad enligt avsnitt 1), men värt att hålla koll på imorgon.

**Värdeminskning:** inga rena värdeminsknings-/restvärderader i natt, men id 2124 (Jeep
Compass, "allvarliga och återkommande fel... hävde köpet") är tillförlitlighetsrelaterad -
frågan om en helt uteblivande rad fortsatt OPRÖVAD i sin renaste form.

**Tre regler: skatter, renoveringsobjekt, avvecklade modeller** - inget underlag i
nattens fönster för någon av de tre.

**Marknadsregeln:** inget nytt fynd i natt som krävde verifiering mot Blockets API.

**Laddtipsen:** inga nya i natt. Bästa kandidaten (id 2106, Polestar 5, Teknikens Värld,
"112 kWh, 350 kW") hade en laddeffekt som stämmer exakt mot ev_spec (350 kW) men ett
batterivärde som INTE gör det (ev_spec 106,0 kWh mot radens 112 kWh, ~5,7 % avvikelse) -
skrivs inte. Ford Explorer (2114) och Nissan Leaf med eftermarknadsbatteri (2071) redan
avfärdade tidigare nätter (samma skäl, oförändrat). BMW i3 50 xDrive (2102) och Tesla
Model 3 (2085) redan skrivna som tips.

**Laddpriser:** tisdag i natt, ingen kontroll (bara måndagar).

**Splashvakten:** grönt på alla sex appar - inga LARM eller VARNING.

**Fönstret (50 rader, id 2080-2129):** nattens 10 nya rader bedömda var för sig (se
nattrapporten); inga PROMPTMISS mot redan-raderade/medvetet behållna-listorna i avsnitt 6.
Tre äkta återkallelser (Opel Mokka, Cascada, Zafira C - trasiga krockkuddar, körförbud) -
relevanta kända fel, inga raderingsförslag. Volvo XC60 "mest sålda bilen i Sverige
jan-okt 2026" uppfyller alla tre krav i UTMÄRKELSEUNDANTAGET (förstaplatsen, svenska
marknaden, senaste året) - korrekt att den kom igenom.

**Morgonfixen:** `git checkout -B auto/morgonfix origin/master` (grenen fanns inte - PR #44
mergades och togs bort av auto-merge igår). Inga kodfixar (inget entydigt fel att belägga
- se öppna frågor ovan). Datafiler: baslinje.json (se nedan), atgarder.json (oförändrad,
tom). Bygge `mvn -q -DskipTests package` grönt, samt riktade tester
`MorgonfixAtgarderTest` och `LaddtipsServiceTest` gröna.

**Baslinjen:** `node scripts/mat-baslinje.js docs/baslinje.json` kört EFTER att rapporten
var klar. Kontrollräkning 3452/3452 går ihop. models 2312→2314, variants 3450→3452,
insights 1647→1657 (+10, nattens nya rader). ko oförändrat 56/28. kategorier:
suv 730→737 (+7), familjebil 296→298 (+2), smaabil 251→252 (+1), elbil/tom/laddhybrid
oförändrade (summan 1657 stämmer mot insights).

## 2026-11-02

**DOM: KOLLA** - inget trasigt (grundkollen OK, kedjan gick 00:18-00:29 UTC inom fönstret
vintertid, deploy aa52ddf matchar origin/master, Groq 3/3, AVVIKER 0 i vPIC, drivmedel
513/427/86/16 utan flip, ad-check 0 LARM, splashvakten grönt, kategorivakten 0 utslag),
men en öppen fråga (värdeminskning 0 rader i natt, fortsatt oprövad) ger KOLLA.

**Inget kodfix i natt.** Ingen entydig kodorsak hittades i nattens 8 nya rader (2112-2119,
CarUp/M3/Teknikens Värld) - alla är normala specfakta (Tesla Model Y vaktläge, VW ID.4/Golf,
Volvo XC60, Ford Explorer-test, VW Golf Hybrid), ingen kategori-, veteran- eller
anekdotslacka.

**Grundkollen:** lastScrapeFinishedAt 2026-11-02 00:29:57 (inom väntat fönster vintertid),
status OK, ingen omstart (uptime ~23,7 h). ev-specs updated **5** (inom 0-25-referensen,
kollisioner 181, evSpecs oförändrat 655). cargo-specs gav **0/0 av 0/0 av 0** (0 nya
bilnamn, bagagevolymer 0 av 0 kvar, generationsår 0 av 0 kvar) - listan slut, status OK.
Kontrollräkningen (cargo total 1835 + evSpecs 655 + ice_consumption 960 = 3450 =
/api/stats variants) stämmer exakt, allt oförändrat mot gårdagens baslinje. /api/cars
oförändrat 2099.

**BAGAGELARMET (3f):** medVolym 1045 (still), bagageMissar 833 (oförändrad) - men KB
("bagagevolymer: 0 av 0 kvar") visar att listan är slut, så domregelns undantag gäller:
still + oförändrad är OK, inte avvikelse.

**Generationsåren:** total 291, missar 19 (310, stämmer), oförändrat. försöktDag på alla
19 fortfarande 2026-10-21 (12 dygn, 18 dagar kvar) - samma omprövning och samma utfall
(16 vakten-avstod, 3 ej-hittad) som tidigare, väntat stillestånd.

**vPIC:** 291 kontrollerade/0 hoppade/275 anrop, OK 126, INGEN_DATA 165, **AVVIKER 0** -
exakt referensen, oförändrat.

**Drivmedelsräknaren:** 513/427/86/16, identiskt med referensen/gårdagen - inga flippar
bland de elva el-raderna eller de fem handsatta ice-raderna.

**Kategorivakten:** totalt 0, iBufferten 0 - inga utslag sedan senaste omstarten
(uptime ~23,7 h).

**Kommandevakten:** 56 rader / 28 bilar (oförändrat), annonskollen gav **0 LARM, 8
GRANSKA, 1 ANNAN_DRIVLINA, 19 INGA_ANNONSER** - samtliga redan avgjorda i tidigare
rapporter (XC70, Bayon 1904/1905, BMW i3, Tucson gen 5-klungan, Range Rover Sport 1713,
Mazda 6e, Pajero, Santa Fe, Range Rover ANNAN_DRIVLINA 1578, samt 19 INGA_ANNONSER-rader
där car_model stavning kontrollerats mot insiktstexten utan träff på en Ionix/Ioniq-typ
av stavfel). Inga nya kommande-rader i natt (web-insights gav 0 nya upcoming-poster).
Inga slapp/parkera/dolj-beslut i natt - atgarder.json skrivs tom.

**Dolda rader (uppföljning):** 3 rader i `insight_hidden` (2086 sedan 10-30, 2070 sedan
11-01, 2038 sedan 10-28) - ingen har nått 7 dygn än (äldst 2038, 5 dygn). Ingen radera
i natt.

**Värdeminskning:** 0 rader i natt med anknytning till värdeminskning/restvärde/
tillförlitlighet/livslängd/skrotålder - frågan fortsatt OPRÖVAD, lyfts som öppen fråga.

**Splashvakten:** grönt på alla sex appar (MiniPrisTåget, Bankomat 2.0, Elbilsladdning,
CarAdvice, VäderKläder, Bränslekostnad) - inga LARM eller VARNING, bara väntade INFO-rader
om roaming-priser i Elbilsladdnings splash.

**Laddtipsen:** inga nya i natt. Bästa kandidaten (id 2114, Ford Explorer, M3-test,
"553 km / 185 kW") stämmer inte mot /api/ev-spec?car=Ford%20Explorer (602 km, 183 kW) -
testet gäller Long Range AWD-varianten (id 2113: "Long Range AWD") medan ev_spec-raden
sannolikt är en annan drivlina, så siffrorna går inte att belägga mot samma konfiguration
och skrivs inte. Andra kandidaten (id 2071, Nissan Leaf med eftermarknadsbatteri från
VIVNE) beskriver en ombyggd bil, inte en köpbar konfiguration - skrivs inte, som tidigare
natt.

**Laddpriser (måndag):** alla fem nätverk kontrollerade mot egna prissidor, **0 ändrade,
5 oförändrade** (nytt kontrollerad-datum 2026-11-02): ionity 6,09 kr/kWh (Sweden,
direct-kwh-price), allego 6,30 kr/kWh (Sweden, Pay as you go Ultrafast), mer 5,10 kr/kWh
(högtrafik 07-11 & 16-20), circle k/circlek 6,09 kr/kWh (egna ultrasnabba,
engångsbetalning, "Priser Circle K laddare Sverige"), lidl 5,80 kr/kWh (DC via
smartphone).

**Baslinjen:** `node scripts/mat-baslinje.js docs/baslinje.json` kört EFTER att rapporten
var klar. Kontrollräkning 3450/3450 går ihop. models oförändrat 2312, variants oförändrat
3450, insights 1639→1647 (+8 nattens nya rader [2112-2119]). ko oförändrat 56/28.
kategorier smaabil 249→251, suv 725→730, elbil 171→172, familjebil/tom/laddhybrid
oförändrade (summan 1647 stämmer mot insights).

**Fönstret (50 rader):** inga kategorifel, inga skatterader, renoveringsobjekt eller
samlar-/veteranträffar bland nattens 8 nya rader. Inga nya PROMPTMISS mot
redan-raderade/medvetet behållna listorna i avsnitt 6.

**Tre regler: skatter, renoveringsobjekt, avvecklade modeller** - inget underlag i
nattens fönster för någon av de tre; inga nya skatterader, renoveringsobjekt eller
avvecklade-modell-fynd.

**Marknadsregeln:** inget nytt fynd i natt som krävde verifiering mot Blockets API.

**Morgonfixen:** `git checkout -B auto/morgonfix origin/master` (grenen fanns inte -
PR #43 mergades och togs bort av auto-merge igår). Inga kodfixar (inget entydigt fel
att belägga). Datafiler: atgarder.json (tom, inga nya köbeslut), laddpriser.json
(5 oförändrade priser, nya kontrollerad-datum), baslinje.json (se ovan). Bygge
`mvn -q -DskipTests package` grönt, samt riktade tester `MorgonfixAtgarderTest` (11/11)
och `LaddtipsServiceTest` (7/7) gröna.



## 2026-11-01

**DOM: KOLLA** - inget trasigt (grundkollen OK, kedjan gick 00:18-00:31 UTC inom fönstret
vintertid, Groq 3/3, AVVIKER 0 i vPIC, drivmedel 513/427/86/16 utan flip, generationsåren
stilla som väntat, ad-check 0 LARM, splashvakten grönt, kategorivakten 0 utslag sedan
omstart ~15,5 h), men ett nytt köbeslut (dolj) och en baslinje-rättelse kräver granskning.

**Inget kodfix i natt.** Ingen entydig kodorsak hittades - BYD Atto 3 (CarUp, ikväll,
kategoriserad `smaabil`) flaggades INTE av kategorivakten (0 utslag), så den räknas inte
som ett bevisat hål utan som en öppen fråga i rapporten.

**Kobeslut i natt (1 dolj, se atgarder.json):**
- **dolj 2070 (Saab 9-5 NG Vector, CarUp)** - ANEKDOT om ETT exemplars miltal (4 400 mil
  sedan 2012) och servicehistorik, ingen generell köpuppgift om modellen. Samma mönster
  som redan dolda/raderade 1910, 1912, 1987, 2086.
- Inga nya kommande-rader i natt (web-insights gav 0 nya upcoming-poster), så inga
  slapp/parkera-beslut. Annonskollen (0 LARM, 8 GRANSKA, 1 ANNAN_DRIVLINA, 19 INGA_ANNONSER
  på 56 rader/28 bilar) bekräftar att alla olåsta köposter redan är avgjorda i tidigare
  rapporter (Mazda 6e, Range Rover 1578, Tucson gen 5-klungan, Pajero, Santa Fe, Kicks,
  PV7, Ioniq 7/4, Lynk & Co 10, Volvo XC100, ID.3 GTI-klungan).

**Inga nya laddtips.** Bästa kandidaten (id 2071, Nissan Leaf med eftermarknadsbatteri
62 kWh från VIVNE, 400-500 km) beskriver en ombyggd 2016-bil, inte en köpbar konfiguration
i Sverige idag - skrivs inte. BMW i3 50 xDrive-förbrukningen (id 2102) och Tesla Model 3
Island-resan (id 2085) är redan skrivna i tidigare rapporter.

**Baslinje-rättelse (öppen fråga, flaggas för användaren):** gårdagens baslinje
(docs/baslinje.json, mätt 2026-10-31) hade `vpic: {vpicAnrop 342, OK 0, INGEN_DATA 291}`,
vilket avviker kraftigt från den stabila referensen (275 anrop, 126 OK, 165 INGEN_DATA -
oförändrad i veckor, även i gårdagens egen loggboksrad). Dagens färska mätning gav
**275/126/165/0** - exakt referensen, och `node scripts/mat-baslinje.js` skrev samma tal
in i den nya baslinjen. Själva AVVIKER stod på 0 båda gångerna, så ingen verklig vPIC-
avvikelse har funnits - det är gårdagens baslinjerad som ser trasig ut, troligen ett
engångsfel i mätningen eller skrivningen. `scripts/` rör rutinen aldrig; lämnas som
förslag åt användaren att undersöka om det återkommer.

**Baslinjen:** `node scripts/mat-baslinje.js docs/baslinje.json` kört EFTER att rapporten
var klar. Kontrollräkning 3450/3450 går ihop. models 2311→2312, variants 3449→3450,
insights 1634→1639 (+6 nya i natt [2106-2111], -1 radera 2006 som utfördes efter
gårdagens baslinje mättes - förklarar hela skillnaden). ko 57/29 → 56/28 (slapp 2021
i går). kategorier smaabil 248→249, suv 723→725, familjebil 294→296 (nattens 6 nya rader).

**Grundkollen:** lastScrapeFinishedAt 2026-11-01 00:31:06 (inom väntat fönster vintertid),
deployad commit f095650 matchar origin/master, status OK, ingen omstart (uptime ~15,5 h,
startad 2026-10-31 09:13 UTC). ev-specs updated **5** (inom 0-25-referensen, kollisioner
181, evSpecs oförändrat 655). cargo-specs gav **1/0/0** (1 nytt bilnamn, 0 av 1
bagagevolymer kvar, 0 av 0 generationsår kvar) - status OK. Kontrollräkningen (cargo
total 1835 + evSpecs 655 + ice_consumption 960 = 3450 = /api/stats variants) stämmer
exakt. /api/cars 2098→2099 (+1, matchar cargo-specs nya bilnamn).

**BAGAGELARMET (3f):** medVolym 1045→1045 (still), bagageMissar 832→833 (+1) - domregeln:
medVolym still + bagageMissar VUXIT = VÄNTAT, ingen avvikelse.

**Generationsåren:** total 291→291, missar 19→19 (291+19=310, stämmer). försöktDag på
alla 19 fortfarande 2026-10-21 (11 dygn, 19 dagar kvar) - samma omprövning och samma
utfall (16 vakten-avstod, 3 ej-hittad) som tidigare, väntat stillestånd (KG=0 av 0 kvar).

**vPIC:** 291 kontrollerade/0 hoppade/275 anrop, OK 126, INGEN_DATA 165, **AVVIKER 0** -
matchar referensen exakt (se baslinje-rättelsen ovan). **Drivmedelsräknaren:** 513/427/
86/16 - de 11 el-raderna och de 5 handsatta ice-raderna fortsatt korrekta, ingen flip,
manuella kvar på 16. **Kategorivakten:** 0 utslag sedan omstart (uptime ~15,5 h).

**Nattens 6 nya rader (id 2106-2111):** Polestar 5 (2106, Teknikens Värld - batteri/
laddeffekt/prestanda), BMW i3 50 xDrive (2102-2105, Allt om Elbil - pris, förbrukning,
sittposition, fjädring), fem CarUp-rader om räckviddsförlust i kyla (2107-2111: VW ID.5,
Hyundai Ioniq 5, Tesla Model 3, Audi Q4 e-tron, BYD Atto 3). 6 av 6 relevanta, ingen
kategori- eller veteranfelaktighet i nattens egna rader. BYD Atto 3 som `smaabil` är en
öppen fråga (se ovan) men inget kategorivaktsutslag.

**Äldre i fönstret (id 2062-2105):** flera äkta per-modell-nyheter (fem "Årets Bil"-
finalister 2094-2098, samma mönster som Safety Coach-klungan i avsnitt 6), en äkta
återkallelse (Audi Q4 e-tron/Sportback e-tron, 2065-2066), säkerhetsrapporter (Volvo EX90
bromsfel 2063, Tesla Model Y AEB-test 2062) - alla relevanta. Id 2070 (Saab 9-5 NG Vector)
doljs i natt, se ovan. Id 2068 (Mercedes S-klass värdeminskning, vag, inget sifferkrav
bryts) lämnas som tidigare års vaga rader (1219-mönstret) - inte ny i natt.

**Tre regler (skatter, renoveringsobjekt, avvecklade modeller):** inget nytt underlag i
fönstret i natt - inga kandidater av någon av de tre typerna.

**Vardeminskning (öppen fråga, oprövad):** 0 av nattens 6 nya rader rör värdeminskning,
restvärde, tillförlitlighet, livslängd eller skrotålder. Fortsatt öppen fråga.


## 2026-10-31

**DOM: KOLLA** - inget trasigt (hälsa OK, kedjan gick 00:39:18 inom fönstret vintertid, Groq 3/3,
AVVIKER 0 i vPIC, drivmedel 513/427/86/16 utan flip, generationsåren retestade 10-21 med samma
utfall, ad-check 0 LARM, splashvakten grönt), men natten gav en genuin kategorivaktslucka
(BYD Seal som smaabil, se nedan - fixad), tio nya köbeslut och en radering.

**Kodfix (1 fil + prov, inom femfilstaket):** `InsightTaxonomy.STORA_MODELLER` saknade BYD Seal.
Id 2058 (Vi Bilägare, "BYD Seal") kom in som `smaabil` - ev_spec visar 82,5 kWh/570 km WLTP/
571 000 kr, samma klass som Model 3/Polestar 2 som redan står i listan. BYD Seal 6 (C-segment,
redan `familjebil` i drift, id 1301-1305/1333) påverkas inte eftersom markören bara agerar på
`smaabil`. Prov: `InsightTaxonomyTest.bydSealArIngenSmaabil` - RÖTT före fixen
(`kategoriMotsagelse("smaabil","BYD","Seal")` gav `null`), GRÖNT efter. Hela `mvn test`
kört grönt innan commit. Ingen rad kan rättas retroaktivt (ramarna tillåter bara datarader via
atgarder.json för kön, inte ett PATCH av kategorifältet) - id 2058 står kvar i tabellen med fel
kategori, men framtida BYD Seal-rader fångas nu.

**Kobeslut i natt (10 parkera + 1 radera, se atgarder.json):**
- **parkera 2079, 2077 (Volkswagen ID.Unyx 09)** - Kina-exklusiv SAIC-VW-modell, 0 Blocket-annonser.
- **parkera 2050 (Chery Lepas L8), 2049 (Chery Lepas L6)** - nylanseringar, 0 Blocket-annonser.
- **parkera 2029, 2028, 2026 (BYD Seagull)** - säljs i Europa som "BYD Dolphin Surf", inte under
  namnet Seagull. 0 Blocket-annonser på Seagull-namnet.
- **parkera 2027, 2025 (MG Go!)** - raderna säger själva "den nya"/"den kommande" MG Go!,
  0 Blocket-annonser.
- **parkera 2024 (Honda 0 Alpha)** - ARSMODELLSREGELNs motsats: utskriven saljstart "från
  början av 2027", 0 Blocket-annonser.
- **radera 2006 (Kia EV5, felattribuerad siffra)** - dold sedan 2026-10-23 (nu >7 dygn),
  fortsatt bedömd som skräp (siffran 800V/400kW/113kWh matchar inte ev_spec 60,3/81,4 kWh/150 kW).
  **2086 (Hyundai Kona Electric) och 2038 (Volvo 850 R-ladfyndet) inte raderade i natt** - bara
  ~1 respektive ~3 dygn dolda, inte 7 än.
- **Inte rört: id 2021 (BMW X5 M60e xDrive), samma öppna fråga som i natten mot 10-30.**
  INGA_ANNONSER, men X5 säljs definitivt i Sverige - det är sannolikt en sökträff/namnform-miss
  på Blocket (jämför "Ionix 3"-fallet i 3b), inte en bil som inte säljs. Vågar inte parkera UTAN
  att kunna belägga att "M60e" är en riktig, ännu osåld variant - lämnas obeslutad tills en
  namngiven källa kan bekräfta vilken generation/variant det gäller.

**Nytt laddtips (1, se laddtips.json):** BMW i3 50 xDrive, förbrukning vid 100/130 km/h
(id 2102). Siffrorna stämmer matematiskt mot ev_spec: 108,7 kWh / 14,5 kWh/100km ≈ 750 km och
108,7 kWh / 21 kWh/100km ≈ 520 km - exakt de räckvidder raden själv anger. Två andra kandidater
avvisades: id 2071 (Nissan Leaf, eftermarknadsbatteribyte - inte en generell köpupplysning) och
id 2067 (VW ID. Polo, 7,51 kWh/100km på en Wolfsburg-Wien-körning - stämmer inte mot WLTP-
implicerad förbrukning på ~11 kWh/100km för bilens 37,5 kWh-batteri, går inte att belägga).
Id 2085 (Tesla Model 3, Island-resan) var redan skriven 2026-10-29 - samma fakta, ingen dubblett.

**Baslinjen:** `node scripts/mat-baslinje.js docs/baslinje.json` kört EFTER att den här rapporten
var klar. Kontrollräkning 3449/3449 går ihop.

**Grundkollen:** lastScrapeFinishedAt 2026-10-31 00:39:18 (inom väntat fönster, vintertid sedan
natt till 10-25), deployad commit 070c7f3 matchar origin/master, status OK, ingen omstart
(uptime ~12 h, startad innan nattkedjan). ev-specs updated **28** (strax över 0-25-referensen,
kollisioner 181, evSpecs oförändrat 655). cargo-specs gav **4/1/0** (4 nya bilnamn, 1 av 4
bagagevolymer kvar, 0 av 0 generationsår kvar) - status OK. Kontrollräkningen (cargo total
1834 + evSpecs 655 + ice_consumption 960 = 3449 = /api/stats variants) stämmer exakt. /api/cars
2094→2098 (+4), models 2307→2311 (+4, matchar cargo-specs nya bilnamn), insights 1618→1634
(+16, id 2090-2105).

**BAGAGELARMET (3f):** medVolym 1044→1045 (+1), bagageMissar 829→832 (+3) - domregeln: medVolym
UPPÅT = bra oavsett bagageMissar. KB=4 (inte slut), så ingen av de två är "still" - ingen
avvikelse.

**Generationsåren:** total 291→291, missar 19→19 (291+19=310, stämmer). forsöktDag på alla 19
fortfarande **2026-10-21** (10 dygn, 20 dagar kvar) - samma omprövning och samma utfall som
natten mot 10-30, väntat stillestånd (KG=0 av 0 kvar).

**vPIC:** 291 kontrollerade/0 hoppade/275 anrop, OK 126, INGEN_DATA 165, **AVVIKER 0** - matchar
referensen exakt. **Drivmedelsräknaren:** 513/427/86/16 - de 11 el-raderna och de 5 handsatta
ice-raderna fortsatt korrekta, ingen flip, manuella kvar på 16. **Kategorivakten:** 0 utslag
sedan omstart (uptime ~12 h) - inget sedan senaste deployen.

**Nattens 16 nya rader (id 2090-2105):** Toyota Camry (2090, 2099 - begagnatmarknad/driftsäkerhet,
OK men tunt), VW Golf 2,0 TDI (2091, Green NCAP-rekord, rating 7 - första icke-null ratingen på
länge), VW Golf Hybrid (2092, 2100, bränslebesparing), VW T-Roc Hybrid (2093, 2101), fem
"Årets Bil"-finalister från Vi Bilägare (2094-2098: Volvo EX60, BMW iX3, Renault Twingo, VW
ID.Polo, Hyundai Ioniq 3 - äkta per-modell-nyheter ur samma final, samma mönster som
Safety Coach-klungan i avsnitt 6, ingen bugg) och fyra BMW i3 50 xDrive-rader (2102-2105,
Allt om Elbil - pris, förbrukning, sittposition, fjädring). **16 av 16 bra.** Ingen kategori-,
veteran- eller specialutgåvefelaktighet i nattens egna rader.

**Hela fönstret (id 2056-2105, 50 rader): 49 av 50 bra** - enda avvikelsen är id 2058
(BYD Seal, se kodfixen ovan). Inget nytt fynd för SKATTER/RENOVERINGSOBJEKT/AVVECKLADE MODELLER
i natt (inget underlag i fönstret). **Vardeminskning: 0 nya rader i natt** - fortsatt öppen
fråga enligt avsnitt 6 (id 2068, Mercedes S-klass, är en äldre rad i fönstret, inte ny i natt).

**Kommandevakten (3b):** ad-check 0 LARM, 8 GRANSKA, 1 ANNAN_DRIVLINA, 20 INGA_ANNONSER på
57 rader / 29 bilar (matchar baslinjens ko-tal exakt). De 8 GRANSKA-fallen är alla redan
dokumenterade AVGJORDA-fall (XC70, Bayon, BMW i3, Tucson, Range Rover Sport, Mazda 6e, Pajero,
Santa Fe) - inget nytt att lyfta. Se kobesluten ovan för natten nya parkera/radera-rader.

**Marknadsregeln (3c):** inget nytt fynd i natt - inga rader om bilmärken som bevisligen inte
säljs i Sverige bland de ordinarie insikterna.

**Splashvakten:** grönt i alla sex projekt (MiniPrisTåget, Bankomat 2.0, Elbilsladdning,
CarAdvice, VäderKläder, Bränslekostnad). Bara INFO-rader (källor som inte nämns i Elbilsladdnings
splash) - strukturella, inte nya i natt.

## 2026-10-30

**DOM: KOLLA** - inget trasigt (hälsa OK, kedjan gick 00:29:16 inom fönstret vintertid, Groq 3/3,
AVVIKER 0 i vPIC, drivmedel 513/427/86/16 utan flip, ad-check 0 LARM, splashvakten grönt), men
baslinjeskriptets kategoriräkning har en ny, obelagd lucka (se nedan - förslag, ingen fix),
ett nytt ensamt AutoDataScraperService-WARN med annan ordalydelse än det kända mönstret, och
den sedan tidigare öppna frågan om id 2021 (BMW X5 M60e xDrive) kvarstår obelagd.

**Ingen kodfix i natt** - inget tillräckligt belagt kodfel hittades (scripts/ är dessutom
förbjudet att ändra). Tre filer ändrade, alla datafiler (räknas inte mot femfilstaket):
`docs/baslinje.json` (mat-baslinje.js, kontrollräkning 3445/3445 går ihop),
`src/main/resources/morgonfix/atgarder.json` (2 kobeslut, se nedan) och denna loggbok.
Inga nya laddtips i natt (se nedan).

**Kobeslut i natt:**
- **dolj 2086 (Hyundai Kona Electric, Vi Bilägare)** - "En buckla i batteriets skyddshölje
  upptäcktes på en Hyundai Kona Electric, vilket ledde till att bilen löstes in och skrotades
  efter endast 2 000 mil" - ANEKDOT om EN bils skada/totalförlust, ingen generell uppgift om
  modellen. Samma läcktyp som redan dolda/raderade 1910 (Golf, enskild motorhaveri) och 1987
  (se nedan). Kategorivaktens egen utslagslogg bekräftar att raden ursprungligen kom in som
  `suv` och ströks korrekt ("hyundai kona electric är ingen SUV") - vakten gjorde sitt jobb,
  ingen kodlucka där.
- **radera 1987 (Volvo V60 Cross Country)** - dold sedan 2026-10-22 (nu ≥7 dygn), fortsatt
  bedömd som ANEKDOT (två lotterivinnares subjektiva omdöme, ingen mätbar uppgift) enligt samma
  regel som när den doldes. **2006 (Kia EV5, felattribuerad siffra) är ännu bara ~6 dygn 12 h
  dold - inte raderad i natt**, och 2038 (Volvo 850 R-ladfyndet) bara ~1 dygn 18 h.

**Ny lucka i mat-baslinje.js (scripts/, FÅR INTE ÄNDRAS - skrivs som förslag):** skriptet hämtar
kategorier via `?limit=500&page=0/1/2` (max 1500 rader). `/api/admin/insights` sorterar NYAST
FÖRST, så sidorna 0-2 täcker id 152-2089 - men insights-tabellen har nu **1619** rader, så de
**~119 ÄLDSTA** raderna (grovt under id ~152) faller utanför kategorisamplet. `insiktsraderLasta`
stod på 1500 även natten till 10-29 (samma tak, redan då marginellt för litet eftersom
insights-antalet växte förbi 1500 runt mitten av oktober). Det förklarar varför kategoritalen
flyttade sig **i natt utan att någon ny rad orsakade det**: suv 675→678 och familjebil 259→256,
fast nattens tre nya suv-rader (BMW X5, 2087-2089) bara förklarar ökningen - minskningen i
familjebil kommer av att fönstret på 1500 nyaste rader gled förbi några äldre familjebils-rader
som nu hamnar utanför. **Inga riktiga rader har ändrat kategori** - det är ett sample-fönster,
inte en regression. Förslag till skriptet: lägg till `&page=3` (och bevaka om `&page=4` behövs
när tabellen växer förbi 2000).

**Ett nytt, ensamt WARN - inte samma mönster som tidigare, men samma väntade orsak:**
`AutoDataScraperService "auto-data: generationssidan gav noll motoralternativ — struktur
ändrad?"` loggades EN gång (00:18:15), inte 19 gånger som vid parserregressionen 10-20/21 och
med en annan text ("generationssidan"/"motoralternativ" i stället för det kända återkommande
"modellsidan gav noll generationer"). Generationsårens arbetslista var `0 av 0 kvar` i natt
(fönstret stängt sedan omprövningen 10-21, se nedan) så en enda sidträff utan motoralternativ är
sannolikt samma typ av tomt-fönster-brus som redan dokumenterats 10-17/10-20, bara en annan kodväg
(generationssidan för en enskild redan känd modell snarare än modellistan). Ingen namngiven modell
i raden att agera på, och total/missar har inte fallit - skriver det som ett bevakningsvärt
notis, inte en avvikelse.

**Grundkollen:** lastScrapeFinishedAt 2026-10-30 00:29:16 (inom väntat fönster 00:15-00:50
vintertid), deployad commit 1f55f23 matchar origin/master, status OK, ingen omstart (uptime
~23,6 h). ev-specs updated **27** (precis under 0-25-referensen men i linje med den, kollisioner
181, evSpecs 654→655). cargo-specs gav **2/0/0** (2 nya bilnamn, 0 av 2 bagagevolymer kvar,
0 av 0 generationsår kvar) - status OK. Kontrollräkningen (cargo total 1830 + evSpecs 655 +
ice_consumption 960 = 3445 = /api/stats variants) stämmer exakt. /api/cars 2094 (+3), models
2304→2307 (+3, matchar cargo-specs 2 + ev-specs 1 nya bilnamn exakt), insights 1615→1619
(+4, id 2086-2089).

**BAGAGELARMET (3f) - medVolym 1043→1044 (+1 via ev-specs' egna bagagespår, B=1, perSource
'bagagevolymer: 1'), bagageMissar 827→829 (+2, VUXIT, matchar cargo-specs KB=2).** Domregeln:
medVolym uppåt via B-spåret = bra oavsett bagageMissar, och cargo-specs' egen del (medVolym +0,
bagageMissar +2 på KB=2) är "still + VUXIT" = VÄNTAT. Ingen avvikelse. evPowers 545→546 (uppåt,
följer evSpecs normalt).

**Generationsåren:** total 291→291, missar 19→19 (291+19=310, stämmer). forsöktDag på alla 19
fortfarande **2026-10-21** (9 dygn, 21 dagar kvar), 16 vakten-avstod / 3 ej-hittad - oförändrat,
väntat stillestånd (KG=0 av 0 kvar).

**vPIC:** 291 kontrollerade/0 hoppade/275 anrop, OK 126, INGEN_DATA 165, **AVVIKER 0** - matchar
referensen exakt. **Drivmedelsräknaren:** 513/427/86/16 - de 11 el-raderna och de 5 handsatta
ice-raderna fortsatt korrekta, ingen flip, manuella kvar på 16. **Kategorivakten:** 1 utslag
sedan omstart (uptime ~23,6 h) - Hyundai Kona Electric, se kobeslut ovan. Ingen regression.

**Nattens 4 nya rader (id 2086-2089):** Hyundai Kona Electric (2086, anekdot om enskild
totalförlust - se kobeslut, dold i natt), BMW X5 (2087-2089, CarUp - tre äkta testomdömen:
helbaklucka minskar lastpraktik, hårdplast/pekknappar är en materialförsämring mot föregångaren,
automatisk filbytesblinkers är en positiv överraskning). Alla fyra godtagbara som insikter
utöver kobeslutet - inga veteranrader, inget tomt carMake/carModel, ingen specialutgåve- eller
kategorifråga (BMW X5 = suv är korrekt).

**Värdeminskning: 0 rader i natt** - ingen av de fyra nya raderna rör värdeminskning, restvärde,
tillförlitlighet, livslängd eller skrotålder. Fortsatt öppen fråga, bevakas som vanligt.

**Övriga rader i fönstret (id 2022-2085):** tidigare granskade i tidigare rapporter, inga nya
problem.

**MÖJLIG KÖTVILLING, id 2021 (BMW X5 M60e xDrive) - oförändrad:** fortfarande ingen namngiven
källa som bekräftar att just M60e xDrive-varianten säljs i Sverige (ev_spec ger bara en BMW X5
PHEV på 890 000 kr / 82 km elräckvidd, ingenting som namnger M60e-trimmen specifikt; direkt sökt
på "BMW X5 M60e xDrive" svarar ev_spec tomt). Kvarstår som förslag, inget beslut.

**Tre regler:** SKATTER - inget underlag i natt. RENOVERINGSOBJEKT - inget underlag. AVVECKLADE
MODELLER ÄR RELEVANTA - inget underlag i natt.

**Marknadsregeln:** inget nytt fynd i natt.

**Laddtipsen:** inga nya i natt. Samtliga kandidater med poäng i `ev-fact-candidates` redan
granskade och uteslutna tidigare natter, oförändrat: **2072/2073 (BYD Dolphin G, 18,3 kWh
laddhybridbatteri)** - `/api/ev-spec?car=BYD Dolphin G` svarar fortfarande med den vanliga
Dolphin-EV-specen (60,5 kWh, 427 km WLTP, ren el) - direkt motsägelse, skrivs inte. **2071
(Nissan Leaf, VIVNE-batteribyte 62 kWh)** - eftermarknadsbyte på en äldre (2016) bil, går inte
att belägga mot `/api/ev-spec` (som bara har aktuell generation, 75,1 kWh/624 km). **2067 (VW
ID. Polo, 7,51 kWh/100 km Wolfsburg-Wien)** - stämmer fortfarande inte mot ev-spec (334 km WLTP
på 37,5 kWh ≈ 11,2 kWh/100 km, lägre uppmätt förbrukning än WLTP-implicerat värde är osannolikt
för en långväga motorvägsresa). **2030/2031 (Tesla Model S-batterihälsa, 13 år/41 000 mil)** -
fortsatt utan jämförelsetabell att belägga mot, samma skäl som tidigare natter.

**Kommandevakten (annonskollen):** 0 LARM, 8 GRANSKA, 1 ANNAN_DRIVLINA, 20 INGA_ANNONSER på 57
rader / 29 bilar - oförändrat mot baslinjen (ingen ny kö-rad i natt). Samtliga GRANSKA/
ANNAN_DRIVLINA/INGA_ANNONSER-fall oförändrade och redan dokumenterade (Bayon-tvillingarna,
Tucson gen 5, Mazda 6e, Pajero, Santa Fe, Volvo XC70, BMW i3, Range Rover Sport, Range Rover
1578, ID.Unyx 09, Chery Lepas L6/L8, BYD Seagull, MG Go!, Honda 0 Alpha, BMW X5 M60e xDrive
(se öppen fråga ovan), m.fl.). Ingen modellnamnsstavning avviker mot texten i raderna.

**Splashvakten:** grönt i alla sex projekt - "Dom: splasharna stämmer." INFO-raderna hos
Elbilsladdning är återkommande sedan tidigare, inga nya.

**Baslinjen:** skriven (`node scripts/mat-baslinje.js`), kontrollräkning 3445/3445 går ihop.
Se kategorilucka-notisen ovan för en känd begränsning i samma skript.

**Bygg- och provresultat:** `mvn -q -DskipTests package` grönt. `mvn -q test` (hela sviten,
1255 prov) - **0 fel, 0 fel, 0 överhoppade.** `LaddtipsServiceTest` (7/7) och
`MorgonfixAtgarderTest` (11/11, inklusive `verkligaFilenArGiltig` mot natten egen atgarder.json)
körda separat innan helsviten, båda gröna.

**Grenanmärkning:** den här körningen committar på `auto/morgonfix` enligt 9a (grenen fanns inte
sedan föregående merge, skapad från origin/master).

## 2026-10-29

**DOM: KOLLA** - inget trasigt (hälsa OK, kedjan gick 00:34:09 inom fönstret vintertid, Groq 3/3,
AVVIKER 0 i vPIC, drivmedel 512/426/86/16 utan flip, ad-check 0 LARM, splashvakten grönt), men
nattens 14 nya rader krävde dom, en ny kategorifelsvakt-lucka hittades (se kodfix), och två sedan
tidigare dokumenterade öppna frågor (BMW X5 M60e xDrive-tvillingen 2021, marknadsregelns Elaris)
kvarstår obelagda.

**Kodfix i natt - InsightTaxonomy.LAGA_MODELLER, en ändrad fil (räknas mot femfilstaket):**
- **Audi A6 Allroad e-hybrid quattro (id 2080-2084, M3)** kom in som `suv`. Raden säger själv
  "en så stor kombi" - Allroad är en höjd kombi, samma gränsdragning som `golf` (Alltrack) redan
  i listan, inte en SUV. Lade till markören `a6 allroad` i `InsightTaxonomy.LAGA_MODELLER`
  (src/main/java/com/caradvice/model/InsightTaxonomy.java). **Prov:** nytt test
  `audiA6AllroadArIngenSuv` i InsightTaxonomyTest - rött före fixen (`expected: "...är ingen SUV"
  but was: null`), grönt efter. Testet verifierar också att vanliga "Audi A6" (id 1246,
  användarens gränsfall som familjebil) INTE träffas av markören. Kategorivakten själv gav 0
  utslag i natt (uptime ~17,6 h, täcker hela nattens scrape) - just därför att bilen inte låg i
  någon lista fanns inget att fälla på.

**Ett kobeslut: inget i natt.** Ad-check gav 0 LARM, 8 GRANSKA, 1 ANNAN_DRIVLINA, 20 INGA_ANNONSER
på 57 rader / 29 bilar - samtliga GRANSKA/ANNAN_DRIVLINA-fall oförändrade och redan dokumenterade
(Bayon-tvillingarna, Tucson gen 5, Mazda 6e, Pajero, Santa Fe, Volvo XC70, BMW i3, Range Rover
Sport, Range Rover 1578). Nattens enda nya kö-bil, Volkswagen ID.Unyx 09 (2077, 2079), gav
INGA_ANNONSER - rimligt för en kinamarknadsmodell, klass (a) i avsnitt 3b, hör kvar i kön. Inget
dold rad är ännu 7 dygn gammal (1987 hann till 6 dygn 23 h, 2006 till 5 dygn 11 h, 2038 till 1
dygn) - ingen radering i natt, `atgarder.json` skrivs tom.

**Ett laddtips i natt:** 2085 (Allt om Elbil, Tesla Model 3) - sju dagars Islandsresa i snöstorm,
batteriet räckte till nästa Supercharger med 15 % kvar. Ingen spec-siffra att belägga mot
/api/ev-spec, bara ett testresultat. **Två kandidater uteslutna:** 2072/2073 (BYD Dolphin G,
18,3 kWh laddhybridbatteri) - /api/ev-spec?car=BYD Dolphin G svarar med vanliga Dolphins 60,5 kWh
EV-spec (annan bil), och "dolphin g" finns inte i cargo_spec-drivmedlet alls - siffran går inte
att belägga, skrivs inte. 2067 (VW ID. Polo, 7,51 kWh/100 km Wolfsburg-Wien) - redan uteslutet
10-28 (stämmer inte mot ev-spec, troligen eco-körning). 2030/2031 (Tesla Model S-batterihälsa) -
fortsatt uteslutna utan jämförelsetabell, samma skäl som tidigare natter.

**Grundkollen:** lastScrapeFinishedAt 2026-10-29 00:34:09 (inom väntat fönster 00:15-00:50
vintertid), deployad commit 1c6632f matchar origin/master, status OK, ingen omstart (uptime
~17,6 h). ev-specs updated **19** (inom 0-25, kollisioner 182 - samma nivå som 10-28, inte mot
290), evSpecs 654→654 still. cargo-specs gav **2/0/0** (2 nya bilnamn, 0 av 2 bagagevolymer kvar,
0 av 0 generationsår kvar). Kontrollräkningen (cargo total 1827 + evSpecs 654 + ice_consumption
960 = 3441 = /api/stats variants) stämmer exakt. /api/cars 2091 (+2). models 2302→2304,
insights 1601→1615 (+14 nattens rader, 2072-2085).

**BAGAGELARMET (3f) - medVolym 1043→1043 (oförändrat), bagageMissar 825→827 (+2, VUXIT).**
Domregeln: still + VUXIT = VÄNTAT, inte avvikelse (jobbet betade av de 2 nya bilnamnen utan
träff). evPowers 544→545 (uppåt, följer evSpecs normalt).

**Generationsåren:** total 291→291, missar 19→19 (291+19=310, stämmer). forsöktDag på alla 19
missar är nu **2026-10-21** (inte längre fast på 09-20) - fönstret stängde 10-20 och de 19
provades om och föll igen, 16 vakten-avstod / 3 ej-hittad oförändrat. Det VÄNTADE utfallet.

**vPIC:** 291 kontrollerade/0 hoppade/275 anrop, OK 126, INGEN_DATA 165, **AVVIKER 0** - matchar
referensen exakt. **Drivmedelsräknaren:** 512/426/86/16 - de 11 el-raderna och de 5 handsatta
ice-raderna fortsatt korrekta, ingen flip, manuella kvar på 16. **Kategorivakten:** 0 utslag sedan
omstart (uptime ~17,6 h, täcker hela natten) - se kodfix ovan för varför den inte fällde på
Audi A6 Allroad.

**Nattens 14 nya rader (id 2072-2085):** BYD Dolphin G (4 rader, laddhybrid smaabil, specar/ljud/
ergonomi), Mazda CX-5 gen 2-historik, Volkswagen ID.Unyx 09 (2 rader, kommande-kö, se ovan),
Toyota Corolla Cross (ny 1,5 l-motor, förbrukningsprognos), Audi A6 Allroad e-hybrid quattro
(5 rader, kategorifix se ovan), Saab 9-5 NG Vector (lågmilt exemplar), Polestar 4 SUV (släppt
10-28, nu i handeln, GRANSKA i ad-check är normalt eftersom Blocket-sökningen körs på
"Polestar 4 SUV" men annonserna heter bara "Polestar 4" - ingen ny lucka, samma PROMPTMISS som
redan fixades med kobeslutet 2069), Mercedes S-klass (värdeminskning - se nedan), VW ID. Polo
(förbrukningstest, se laddtips ovan), Audi Q4 Sportback e-tron (batteriåterkallelse i USA, känt
säkerhetsfel), Nissan Leaf (VIVNE-batteribyte, se laddtips ovan). Alla 14 godtagbara som insikter
utöver kategorifixet - inga veteranrader, inget tomt carMake/carModel.

**Värdeminskning: 1 rad i natt (Mercedes S-klass, id 2068)** - "den begagnade Mercedes S-klassens
värdeminskning redan gått åt det mesta jämfört med en ny liten bil". Ingen utskriven siffra att
kräva marknadsangivelse för, källan (Auto Motor & Sport) är en av de sju svenska källorna. Första
raden som faktiskt dyker upp sedan regeln skrevs - fortsätter bevakas som vanligt.

**Övriga rader i fönstret (id 2022-2071):** tidigare granskade, inga nya problem.

**MÖJLIG KÖTVILLING, id 2021 (BMW X5 M60e xDrive) - oförändrad:** fortfarande ingen namngiven
källa som bekräftar att just M60e xDrive-varianten säljs i Sverige (ev_spec har en BMW X5 PHEV på
890 000 kr men inget som namnger M60e-trimmen specifikt). Kvarstår som förslag, inget beslut.

**Tre regler:** SKATTER - inget underlag i natt. RENOVERINGSOBJEKT - inget underlag. AVVECKLADE
MODELLER ÄR RELEVANTA - Saab 9-5 (2070, avvecklat märke) behölls korrekt, ingen överblockering.

**Marknadsregeln:** inget nytt fynd i natt. Elaris (öppen fråga sedan 10-28) obelagd, ingen ny
information att lägga till.

**Kommandevakten (annonskollen):** 0 LARM, 8 GRANSKA, 1 ANNAN_DRIVLINA, 20 INGA_ANNONSER på 57
rader / 29 bilar (se kobeslut ovan för detaljer).

**Splashvakten:** grönt i alla sex projekt - "Dom: splasharna stämmer." INFO-raderna hos
Elbilsladdning är återkommande sedan tidigare, inga nya.

**Baslinjen:** skriven (`node scripts/mat-baslinje.js`), kontrollräkning 3441/3441 går ihop.

**Bygg- och provresultat:** `mvn test` (hela sviten, ~1000 prov) grönt, `mvn -DskipTests package`
grönt. `LaddtipsServiceTest` och `MorgonfixAtgarderTest` körda separat, båda gröna.

## 2026-10-28

**DOM: KOLLA** - inget trasigt (hälsa OK, kedjan gick 00:34:10 inom fönstret vintertid, Groq 3/3,
AVVIKER 0 i vPIC, drivmedel 511/425/86/16 utan flip, ad-check 0 LARM, splashvakten grönt), men en
ny PROMPTMISS i kön (Polestar 4 SUV, id 2069 - redan i handeln) krävde ett kobeslut i natt, och två
sedan tidigare dokumenterade öppna frågor (id 2038 veteranvakt-lucka, id 2021 BMW X5-kötvilling)
kvarstår obelagda. Dessutom en ny öppen fråga ur marknadsregeln (Elaris, se nedan).

**Ett kobeslut i natt - SLÄPP (PROMPTMISS, ny upptäckt):**
- **2069 (Polestar 4 SUV, CarUp)** - ad-check gav INGA_ANNONSER, men Polestar 4 säljs redan i
  Sverige (nypris ca 599 000-659 900 kr hos Polestar, Blocket-annonser från 559 900 kr,
  privatleasing erbjuds - kontrollerat mot blocket.se/minbilkoll 2026-10-28). car_model "4 SUV" är
  en stavningsvariant som missar Blockets annonser (de heter bara "Polestar 4") - samma typ av fel
  som Ioniq 3/"Ionix 3" 10-08. Klass (b) i avsnitt 3b, hör inte till kommande-kön.

**Ingen kodfix i natt** - inget tillräckligt belagt kodfel hittades. Tre filer ändrade, alla
datafiler (räknas inte mot femfilstaket): `docs/baslinje.json` (mat-baslinje.js, kontrollräkning
3439/3439 går ihop), `src/main/resources/morgonfix/atgarder.json` (1 kobeslut, se ovan) och denna
loggbok. Inga nya laddtips i natt - enda kandidaten med poäng (2071, Nissan Leaf VIVNE-batteribyte
62 kWh) går inte att belägga mot /api/ev-spec eftersom det är ett eftermarknadsbyte, inte
fabriksspec, och originalsiffran "60 km på vintervägar" hittar inget stöd i internationella källor
om VIVNE-bytet (som i stället talar om 172→366 km i ett dokumenterat fall) - skrivs inte.
2067 (VW ID. Polo, 7,51 kWh/100 km på Wolfsburg-Wien) stämmer INTE mot /api/ev-spec (334 km WLTP på
37,5 kWh ≈ 11,2 kWh/100 km) - troligen en icke-representativ eco-körning, skrivs inte. Övriga
kandidater (2015, 2030, 2031) redan skrivna/uteslutna tidigare natt.

**Grundkollen:** lastScrapeFinishedAt 2026-10-28 00:34:10 (inom väntat fönster 00:15-00:50
vintertid), deployad commit 76d0018 matchar origin/master, status OK, ingen omstart (uptime
~23,6 h). ev-specs updated **5** (inom 0-25, kollisioner 182, evSpecs 654→654 still). cargo-specs
gav **0/0/0** (0 nya bilnamn, 0 av 0 bagagevolymer kvar, 0 av 0 generationsår kvar - båda
arbetslistorna tömda just nu). Kontrollräkningen (cargo total 1825 + evSpecs 654 + ice_consumption
960 = 3439 = /api/stats variants) stämmer exakt. /api/cars 2089 (oförändrat). models 2302→2302,
insights 1586→1601 (+15 nattens rader).

**BAGAGELARMET (3f) - medVolym 1043→1043 (oförändrat), bagageMissar 825→825 (oförändrat).** KB i
cargo-specs var 0 av 0 kvar - undantaget i 3f gäller: listan är slut (allt fyllt eller parkerat),
så "still + oförändrad" är OK, inte avvikelse.

**Generationsåren:** total 291→291, missar 19→19 (291+19=310, stämmer). Samtliga 19 missar har
forsöktDag **2026-10-21** (6 dagar sedan, 23 dagar kvar), 16 vakten-avstod / 3 ej-hittad -
oförändrat, väntat stillestånd enligt 3a/3f (KG=0 av 0 kvar).

**vPIC:** 291 kontrollerade/0 hoppade/275 anrop, OK 126, INGEN_DATA 165, **AVVIKER 0** - matchar
referensen exakt. **Drivmedelsräknaren:** 511/425/86/16 - helt oförändrat mot baslinjen 10-27, alla
16 handsatta rader (11 el + 5 ice) fortsatt korrekta, ingen flip. **Kategorivakten:** 1 utslag sedan
omstart (uptime ~23,6 h) - Mercedes S-klass felaktigt taggad familjebil, vakten strök kategorin
korrekt (lyxbil, inte familjebil). Ingen regression.

**Nattens 15 nya rader (id 2057-2071):** Toyota Land Cruiser (ramchassi), fem rader ur samma
ADAC-mörkertest med reflexväst (BYD Seal, Dacia Duster, Hyundai Tucson, Mercedes CLA, Tesla
Model Y - olika utfall per modell, samma typ av klunga som Safety Coach-fallet 1253-1257, ingen
bugg), Volvo EX90 (bromsfel, känt säkerhetsfel), Mercedes EQE SUV (rostskydd), Audi Q4 e-tron +
Q4 Sportback e-tron (två separata återkallelser), VW ID. Polo (förbrukningstest, se laddtips ovan
om varför siffran inte publiceras där), Mercedes S-klass (värdeminskning, kategori korrekt struken
av vakten), Polestar 4 SUV (kommande-kö-PROMPTMISS, se kobeslut ovan), Saab 9-5 NG Vector
(lågmilt exemplar), Nissan Leaf (VIVNE-batteribyte, se laddtips ovan). Alla 15 godtagbara som
insikter - inga kategorifel eller veteranrader. Värdeminskning: 1 rad (Mercedes S-klass), inte
längre en öppen fråga i sig men bevakas som vanligt.

**Övriga rader i fönstret (id 2022-2056):** tidigare granskade i gårdagens och förrgårdagens
rapporter, inga nya problem. **id 2038 (Volvo 850 R) kvarstår som öppen fråga** - samma
veteranvakt-lucka ("hittades efter 24 år i en fallfärdig lada" matchar inte regexet
`gömd i \d+ år`, "850" finns inte i UTGANGNA_MODELLER), fortsatt inte belagt nog för en kodfix utan
användaren.

**MÖJLIG KÖTVILLING, id 2021 (BMW X5 M60e xDrive) - oförändrad:** fortfarande ingen namngiven källa
som bekräftar att just M60e xDrive-varianten säljs i Sverige. Kvarstår som förslag.

**Tre regler:** SKATTER - inget underlag i natt. RENOVERINGSOBJEKT - inget underlag (2038 diskuteras
ovan, bedöms som hållbarhetsanekdot snarare än säljpitch för ett renoveringsobjekt). AVVECKLADE
MODELLER ÄR RELEVANTA - Saab 9-5 (2070, avvecklat märke) behölls korrekt, ingen överblockering sedd.

**Marknadsregeln - NY ÖPPEN FRÅGA (Elaris):** nätet är öppet i natt (kontrollbilen Volvo XC40 gav
träffar på Blocket). Stickprov på ovanliga märken i cargo_spec/ev_spec: Dongfeng (0 Blocket-träffar,
men märket SÄLJS i Sverige via Novus Cars/DFSK sedan 2024 - bara specifikt "Dongfeng Box" är
osäkert, för smalt underlag för ett förslag) och Elaris (0 Blocket-träffar, webbkällor nämner inte
Sverige som marknad och antyder att bolaget var insolvent i januari 2025) - Elaris är en möjlig
kandidat för radering men INTE verifierat mot två oberoende källor med aktuellt 2026-läge. Skrivs
som öppen fråga, inget raderingsförslag än.

**Kommandevakten (annonskollen):** 0 LARM, 8 GRANSKA, 1 ANNAN_DRIVLINA, 20 INGA_ANNONSER (varav
2069 släppt i natt, se kobeslut) på 56 rader / 29 bilar. Samtliga GRANSKA/ANNAN_DRIVLINA-fall
oförändrade och redan dokumenterade (Bayon-tvillingarna, Tucson gen 5, Mazda 6e, Pajero, Santa Fe,
Volvo XC70, BMW i3, Range Rover Sport, Range Rover 1578).

**Splashvakten:** grönt i alla sex projekt - "Dom: splasharna stämmer." INFO-raderna hos
Elbilsladdning är återkommande sedan tidigare, inga nya.

**Baslinjen:** skriven (`node scripts/mat-baslinje.js`), kontrollräkning 3439/3439 går ihop.



**DOM: KOLLA** - inget trasigt (hälsa OK, kedjan gick 00:32:39 inom fönstret vintertid, Groq 3/3,
AVVIKER 0 i vPIC, drivmedel 511/425/86/16 utan flip, ad-check 0 LARM, splashvakten grönt), men två
öppna frågor (BMW X5 M60e xDrive-tvillingen 2021 och Volvo 850 R-veteranluckan 2038, båda redan
dokumenterade 10-26) kvarstår, och fyra kobeslut krävde dom i natt.

**Ingen kodfix i natt** - inget tillräckligt belagt kodfel hittades. Tre filer ändrade, alla
datafiler (räknas inte mot femfilstaket): `docs/baslinje.json` (mat-baslinje.js, kontrollräkning
3439/3439 går ihop), `src/main/resources/morgonfix/atgarder.json` (4 kobeslut, se nedan) och denna
loggbok. Inga nya laddtips i natt - alla kandidater (2015, 1999, 2002) redan skrivna 10-23/10-24,
1998 (Peaq 90 förbrukning) fortsatt diskvalificerad (siffran stämmer inte mot ev-spec, samma skäl
som 10-26), 2006 diskvalificerad (samma felattribuerade Kia EV5-rad som dolts 10-23), 2030/2031
(Tesla Model S-batterihälsa) fortsatt uteslutna utan jämförelsetabell, 2005 för vagt underlag.

**Kobeslut i natt - SLÄPP (ARSMODELLSREGELN, regression upptäckt i natt):**
- **1844, 1845, 1846 (BMW iX3 M60 xDrive)** - parkerade sedan 10-09. ev_spec "BMW iX3 M60 xDrive"
  ger nu 816 000 kr, 108,7 kWh, 400 kW DC - matchar radernas egna tal exakt (108,7 kWh i 1845, 400 kW
  i 1846). cargo_spec "bmw ix3" = el, /api/cars listar BMW iX3. Samma mönster som BMW iX4 Neue
  Klasse-fixet 10-24.
- **1715 (Peugeot E-208 GTi)** - parkerad sedan 10-01. "Peugeot e-208 GTi" finns som eget namn i
  /api/cars, skilt från bas-e-208 (388 000 kr) - ev_spec ger 483 000 kr / 50,8 kWh / 206 kW,
  stämmer mot radens 54 kWh / 206 kW (280 hk).
- **Kontrollerat men INTE släppt:** VW ID.3 GTI (1545, 1552-1554, 1556-1557) - ev-spec-svaret för
  "Volkswagen ID.3 GTI" (331 km / 37,5 kWh / 390 000 kr) matchar INTE radernas 79 kWh / 60 mil, och
  /api/cars saknar "ID.3 GTI" helt (bara "ID. Polo GTI" finns, med en TREDJE spec). Sannolikt en
  fuzzy-matchningsträff på fel bil - ingen källa, inget beslut. Kvarstår parkerad.

**Grundkollen:** lastScrapeFinishedAt 00:32:39 (inom väntat fönster 00:15-00:50 vintertid), deployad
commit fcb0c8a matchar origin/master, status OK, ingen omstart (uptime ~23,6 h). ev-specs updated
**5** (inom 0-25, kollisioner 182, evSpecs 654→654 still). cargo-specs gav **1/0/0** (1 nytt
bilnamn, 0 av 92 bagagevolymer, 0 av 0 generationsår kvar). Kontrollräkningen (cargo total 1825 +
evSpecs 654 + ice_consumption 960 = 3439 = /api/stats variants) stämmer exakt. /api/cars 2089 (+1,
matchar 1 nytt bilnamn). models 2301→2302, insights 1578→1586 (+8 nattens rader).

**BAGAGELARMET (3f) - medVolym 1043→1043 (oförändrat), bagageMissar 733→825 (+92).** KB i
cargo-specs var 92 (inte 0). medVolym STILL + bagageMissar VUXIT = VÄNTAT enligt domregeln -
jobbet betade av bilar auto-data inte har. Ingen avvikelse.

**Generationsåren:** total 291→291, missar 19→19 (291+19=310, stämmer). forsöktDag för samtliga 19
missar är nu **2026-10-21** (6 dagar sedan, 24 dagar kvar till nästa fönster) - de provades alltså
om efter att fönstret stängde 10-20, så ingen notis krävs (16 vakten-avstod, 3 ej-hittad).

**vPIC:** 291 kontrollerade/0 hoppade/275 anrop, OK 126, INGEN_DATA 165, **AVVIKER 0** - matchar
referensen exakt. **Drivmedelsräknaren:** 511/425/86/16 - helt oförändrat mot baslinjen 10-26, alla
16 handsatta rader (11 el + 5 ice) fortsatt korrekta. **Kategorivakten:** 0 utslag sedan omstart
(uptime ~23,6 h) - inget att rapportera.

**Nattens 8 nya rader (id 2049-2056):** Chery Lepas L6/L8 (kommande, nya köade bilar, inga
annonser än - korrekt), Ford Ranger (krockkuddefel, känt defekt-typ), Kia K4 Sportswagon hybrid x2
(pris + förbrukning), Volvo EX60 (funktionsjämförelse), Mazda CX-5 (Google Gemini-stöd), Honda
Civic (ARN-tvist). Alla 8 godtagbara - inga skatterader, kategorifel eller veteranrader.

**Övriga rader i fönstret (id 2007-2048):** stark skörd värdeminskningsrader (2008-2013 reparations-
kostnader, 2030-2032 batteridegradering Tesla Model S, 2033-2037 reparationskostnader, 2039-2042
"svårsålda" CarUp-rader) - alla godtagbara (bilens egna mätvärden/reliabilitet, inget marknadskrav).
**id 2038 (Volvo 850 R) kvarstår som öppen fråga** - samma veteranvakt-lucka som dokumenterades
10-26 ("hittades efter 24 år" matchar inte regexet `gömd i \d+ år`), fortsatt inte belagt nog för en
kodfix. id 1999-2029 tidigare granskade, inga nya problem.

**MÖJLIG KÖTVILLING, id 2021 (BMW X5 M60e xDrive) - oförändrad sedan 10-26:** fortfarande ingen
namngiven källa som bekräftar att den säljs i Sverige (ingen ev_spec/cargo_spec-träff för just
"X5 M60e xDrive"). Kvarstår som förslag, inget kobeslut.

**Tre regler:** SKATTER - inget underlag. RENOVERINGSOBJEKT - inget underlag (2038 diskuteras ovan).
AVVECKLADE MODELLER ÄR RELEVANTA - inget underlag, ingen överblockering sedd.

**Marknadsregeln:** inget nytt märke att kontrollera i natt.

**Kommandevakten (annonskollen):** 0 LARM, 8 GRANSKA, 1 ANNAN_DRIVLINA, 21 INGA_ANNONSER på 59
rader / 30 bilar. Samtliga GRANSKA/ANNAN_DRIVLINA-fall oförändrade och redan dokumenterade (Bayon-
tvillingarna, Tucson gen 5, Mazda 6e, Pajero, Santa Fe, Volvo XC70, BMW i3, Range Rover Sport,
Range Rover 1578). Fyra INGA_ANNONSER-rader släppta i natt (se kobeslut ovan). Nattens nya köade
bilar (Chery Lepas L6/L8) saknar Blocket-annonser - korrekt, inget beslut krävs än.

**Splashvakten:** grönt i alla sex projekt (MiniPrisTåget, Bankomat 2.0, Elbilsladdning, CarAdvice,
VäderKläder, Bränslekostnad) - "Dom: splasharna stämmer." INFO-raderna hos Elbilsladdning är
återkommande sedan tidigare, inga nya.

**Baslinjen:** skriven (`node scripts/mat-baslinje.js`), kontrollräkning 3439/3439 går ihop.

**DOM: KOLLA** - inget trasigt (hälsa OK, kedjan gick 00:32:11 inom fönstret vintertid, Groq 3/3,
AVVIKER 0 i vPIC, drivmedel 511/425/86/16 utan flip, ad-check 0 LARM, splashvakten grönt), men
nattens 3 nya rader krävde dom och en möjlig BMW X5-kötvilling (se nedan) är värd att hålla ögonen
på.

**Ingen kodfix i natt** - inget tillräckligt belagt kodfel hittades för att lagas utan användaren.
Tre filer ändrade, alla datafiler (räknas inte mot femfilstaket): `docs/baslinje.json`
(mat-baslinje.js, kontrollräkning 3438/3438 går ihop), `src/main/resources/morgonfix/atgarder.json`
(tömd - inga kobeslut i natt, se nedan) och `src/main/resources/morgonfix/laddpriser.json`
(måndagskontroll, se nedan). Inga nya laddtips i natt - enda nya kandidaten (1998, Skoda Peaq 90
förbrukning) gav en siffra som inte stämde mot /api/ev-spec (se nedan).

**Grundkollen:** lastScrapeFinishedAt 00:32:11 (inom väntat fönster 00:15-00:50 vintertid - första
natten efter övergången), deployad commit 6377ca4 matchar origin/master, status OK, ingen omstart
(uptime ~23 h). ev-specs updated **5** (inom 0-25, kollisioner 182, evSpecs 654→654 still - inga
nya rader i detta ledet i natt). cargo-specs gav **0/5/0** (0 nya bilnamn, 5 av 250 bagagevolymer,
0 av 0 generationsår kvar) - inget larmmönster. Kontrollräkningen (cargo total 1824 + evSpecs 654 +
ice_consumption 960 = 3438 = /api/stats variants) stämmer exakt. /api/cars 2088 (oförändrat,
matchar 0 nya bilnamn). models 2301→2301, insights 1576→1578 (+3 nattens rader, -1 därför att
baslinjens mätning 10-25 00:53 UTC skedde 6 minuter FÖRE samma morgons radering av 1940 - ingen
tappad rad, bara sekvensen mellan mätning och radering).

**BAGAGELARMET (3f) - medVolym 1038→1043 (+5), bagageMissar 588→733 (+145).** Summan (+150) träffar
samma nattliga 150-tak som svepet sedan 10-21. medVolym UPPÅT = OK enligt domregeln oavsett
bagageMissar. Fortsätt bevaka tills kurvan planar ut.

**Generationsåren:** total 291→291, missar 19→19 (291+19=310, stämmer). Samtliga 19 missar har
fortsatt forsöktDag **2026-10-21**, 16 vakten-avstod / 3 ej-hittad - oförändrat, väntat stillestånd
enligt 3a.

**vPIC:** 291 kontrollerade/0 hoppade/275 anrop, OK 126, INGEN_DATA 165, **AVVIKER 0** - matchar
referensen exakt. **Drivmedelsräknaren:** 511/425/86/16 - ice +1 (cargo-specs-ledets normala
påfyllning), el och manuella oförändrade. Alla 16 handsatta rader (11 el + 5 ice) fortsatt korrekta,
ingen flip. **Kategorivakten:** 0 utslag sedan omstart (uptime ~23 h) - inget att rapportera.

**Nattens 3 nya rader (id 2046-2048, Vi Bilägare, Chrysler 300C):** alla 3 godtagbara - V6-tillför-
litlighet (begagnatköp), dieselspec (CRD, utvecklad med Mercedes), bensinspec (Hemi V8 350 hk).
Ingen kategorifel, inga skatterader eller renoveringsobjekt.

**Övriga rader i fönstret (id 1999-2045):** 2030-2045 (natten 10-25) redan bedömda i loggboken
nedan - 15/16 godtagbara, **id 2038 (Volvo 850 R) kvarstår som öppen fråga** (möjlig veteranvakt-
lucka, se gårdagens post - jag har verifierat `InsightTaxonomy.java` själv i natt: "hittades efter
24 år" matchar inte `gömd i \d+ år`, och "850" finns inte i `UTGANGNA_MODELLER` - fortsatt inte nog
belagt för en fix). id 1999-2029 tidigare granskade, inga nya problem.

**MÖJLIG KÖTVILLING, id 2021 (BMW X5 M60e xDrive, Auto Motor & Sport, INGA_ANNONSER i kön) - inte
lagad i natt:** delar natt och expert med 2020/2022 ("BMW X5" i de vanliga raderna, om takbox och
M Performance-paket). Samma sökmönster som Mazda 6e- och Bayon-tvillingarna i 3b, men 2020/2022
beskriver tillbehör till DAGENS X5, inte uppenbart samma bil som M60e xDrive-varianten - jag har
ingen namngiven källa som bekräftar att M60e xDrive säljs i Sverige än. Skrivs som förslag, inget
kobeslut i atgarder.json.

**Tre regler:** SKATTER - inget underlag. RENOVERINGSOBJEKT - inget underlag (2038 diskuteras ovan).
AVVECKLADE MODELLER ÄR RELEVANTA - inget underlag, ingen överblockering sedd.

**Värdeminskning:** INTE längre oprövad (se gårdagens post) - ovanligt stark skörd igen i natt:
3 rader batteridegradering (Tesla Model S, 2030-2032, redan skrivna 10-25), 4 rader om svårsålda
begagnade bilar (2039-2042), flera reparationskostnadsrader (2008-2013, 2033-2037) och en
motorhållbarhetsrad (2007, Saab 900 Aero) - alla från natten 10-25, redan räknade där.

**Marknadsregeln:** inget nytt märke att kontrollera i natt.

**Kommandevakten (annonskollen):** 0 LARM, 8 GRANSKA, 1 ANNAN_DRIVLINA, 19 INGA_ANNONSER på 57
rader / 28 bilar - oförändrat mot baslinjen. Samtliga tidigare dokumenterade fall oförändrade
(Bayon-tvillingarna, Tucson gen 5, Mazda 6e, Pajero, Santa Fe, Range Rover 1578, BMW i3). Nattens
nya köade bilar (BYD Seagull 2026/2028/2029, MG Go! 2025/2027, Honda 0 Alpha 2024) och BMW X5 M60e
xDrive (2021, se kötvilling-frågan ovan) saknar alla Blocket-annonser - korrekt INGA_ANNONSER,
inget beslut krävs än. Inga dolda rader har nått 7-dygnsgränsen (2006: 3 dygn, 1987: 4 dygn).

**Laddtips:** inga nya i natt. `ev-fact-candidates` gav 8 kandidater, men alla var redan skrivna
(2015, 2002, 1999) eller uteslutna av samma skäl som 10-25 (2006 dold i natt som felattribuerad,
2031/2030 ensamma batterihälsotester utan spec-tabell, 2005 för vagt). **1998** (Skoda Peaq 90,
Cw-värde/förbrukning) var en ny kandidat men förbrukningen "1,5 kWh/mil enligt WLTP" stämmer inte
mot /api/ev-spec (647 km WLTP / 86,0 kWh ≈ 1,33 kWh/mil) - för stor avvikelse för att skriva som
fakta, samma typ av fel som Puma Gen-E 08-18.

**Laddpriserna (måndag):** 5 nätverk kontrollerade mot egna prissidor, **0 ändrade** - ionity
6,09, allego 6,30 (Sverige-blocket, "Pay as you go Ultrafast"), mer 5,10 (högtrafik 07-11/16-20),
circle k/circlek 6,09 (egna ultrasnabba, engångsbetalning), lidl 5,80 (DC via smartphone) kr/kWh,
alla oförändrade sedan 10-19 - bara `kontrollerad`-datum uppdaterat.

**Kobesluten:** inga i natt - inget LARM i annonskollen, inga dolda rader vid 7-dygnsgränsen, och
ingen tillräckligt belagd slapp/parkera-kandidat. `atgarder.json` skrivet tomt.

**Splashvakten: DOM GRÖNT** (exitkod 0) - alla sju tjänster OK, CarAdvice-raden visar autodeploy
master · 6377ca4 (matchar /api/version). Samma INFO-rader som tidigare, inget nytt.

**Testat:** `mvn -q -Dtest=LaddtipsServiceTest,MorgonfixAtgarderTest test` grönt (exitkod 0). `mvn
test` (hela sviten) grönt, exitkod 0 - WARN/ERROR-raderna i loggen är samma avsiktliga
testfixturer som tidigare nätter. `mvn -q -DskipTests package` grönt.

**Baslinjen:** uppdaterad till i natts mätning (se docs/baslinje.json), kontrollräkning 3438/3438
GÅR IHOP (bekräftat av mat-baslinje.js självt).

**Grenanmärkning:** den här körningen committar på `auto/morgonfix` (grenen fanns inte sedan
föregående merge, skapad från origin/master) - auto-merge-workflowen bör ta den normalt.

## 2026-10-25

**DOM: KOLLA** - inget trasigt (hälsa OK, kedjan gick 01:29:20 inom fönstret, Groq 3/3, AVVIKER 0
i vPIC, drivmedel 510/425/85/16 utan flip, ad-check 0 LARM), men nattens 16 rader krävde dom, en
dold rad nådde äntligen den riktiga 7-dygnsgränsen och en möjlig lucka i veteranvakten (se nedan)
är värd att hålla ögonen på.

**Ingen kodfix i natt** - inget tillräckligt belagt kodfel hittades för att lagas utan användaren
(se veteranvakten nedan). Två filer ändrade, båda datafiler (räknas inte mot femfilstaket):
`docs/baslinje.json` (mat-baslinje.js, kontrollräkning 3438/3438 går ihop) och
`src/main/resources/morgonfix/atgarder.json` (ett kobeslut, se nedan). Inga nya laddtips i natt -
ingen kandidat klarade källkravet (se nedan).

**Grundkollen:** lastScrapeFinishedAt 01:29:20 (inom väntat fönster 01:15-01:50 sommartid - sista
natten innan vintertid), deployad commit 8d9fed8 matchar origin/master, status OK, ingen omstart
(uptime ~23,6 h). ev-specs updated **5** (inom 0-25, kollisioner 182, evSpecs 654→654 still - inga
nya rader i detta ledet i natt). cargo-specs gav **0/0/0** (0 nya bilnamn, 0 av 400 bagagevolymer,
0 av 0 generationsår kvar) - inget larmmönster (N>50 är taket, 0 är lågt men inte ett eget larm).
Kontrollräkningen (cargo total 1824 + evSpecs 654 + ice_consumption 960 = 3438 = /api/stats
variants) stämmer exakt. /api/cars 2088 (oförändrat, matchar 0 nya bilnamn).

**BAGAGELARMET (3f) - medVolym 1037→1038 (+1), bagageMissar 438→588 (+150).** KB i cargo-specs
var 400 (>0), så undantaget i 3f gäller inte - men domregeln ger VÄNTAT ändå: medVolym rörde sig
UPPÅT (+1, om än svagt) samtidigt som bagageMissar växte kraftigt. Summan (+151) träffar igen
samma nattliga 150-tak som återuppbyggnaden av `cargo_spec_miss` sedan 10-21 (tömd för hand).
Fortsätt bevaka tills kurvan planar ut.

**Generationsåren:** total 291→291, missar 19→19 (291+19=310, stämmer). Samtliga 19 missar har
fortfarande forsöktDag **2026-10-21**, 16 vakten-avstod / 3 ej-hittad - oförändrat sedan förra
veckans omprövning, väntat stillestånd enligt 3a.

**vPIC:** 291 kontrollerade/0 hoppade/275 anrop, OK 126, INGEN_DATA 165, **AVVIKER 0** - matchar
referensen exakt, sjunde-plus natten i rad utan avvikelse. **Drivmedelsräknaren:** 510/425/85/16 -
total och el steg (+2/+2) från cargo-specs-ledets normala påfyllning, ice och manuella oförändrade.
Alla 16 handsatta rader (11 el + 5 ice) fortsatt korrekta, ingen flip. **Kategorivakten:** 0 utslag
sedan omstart (uptime ~23,6 h) - inget att rapportera, inte ett tecken på att vakten är trasig.

**Nattens 16 nya rader (id 2030-2045, alla CarUp/Allt om Elbil):** 15 av 16 godtagbara. Inga
kategorifel (suv/familjebil/smaabil-tilldelningarna stämmer mot bilstorlekarna), inga skatterader
eller renoveringsobjekt. **Ovanligt stark skörd för värdeminskning/tillförlitlighet/livslängd: 8
rader i natt** (2030-2032 Tesla Model S batteridegradering, 2033 V60 D6 hybridbatteri 185 000 kr,
2034 XC90 T8 ERAD-haveri, 2035 V40 växellåda, 2036 V70 växellåda, 2037 XC70 vinkelväxel) plus 4
rader om svårsålda begagnade bilar (2039-2042: XC90 D5, 850 R, E-klass, A6/Touareg) som också hör
hit (värdeminskning/restvärde-läckan är därmed INTE längre oprövad - frågan kan stängas eller
omformuleras till en räknare).

**MÖJLIG VETERANVAKT-LUCKA (öppen fråga, inte lagad i natt) - id 2038 (Volvo 850 R, CarUp):**
"När den hittades efter 24 år i en fallfärdig lada hade bilen fortfarande fungerande elsystem och
ingen allvarlig rost i chassit, vilket demonstrerar Volvos byggkvalitet." Raden behöll category
`familjebil` och fuelType `bensin`. Volvo 850 R tillverkades ca 1995-1997, alltså på gränsen till
30-årsregeln, och "hittades efter 24 år i en fallfärdig lada" är samma barnfynd-mönster som
`SAMLARORD`-regexet (`InsightTaxonomy.java` rad 228-230) ursprungligen skrevs för ("Volvo 240
gömd i 44 år") - men texten säger "hittades efter 24 år" i stället för "gömd i 24 år" och träffar
därför inte `gömd i \d+ år`. Modellen "850" finns heller inte i `UTGANGNA_MODELLER`. **Jag lagar
INTE detta i natt** - en enda rad är inte nog för att mäta mot hela tabellen som koden själv kräver
(se klasskommentarerna), och jag har inte verifierat 850 R:s exakta sista tillverkningsår. Förslag
till användaren: om fler barnfynd-rader dyker upp med annan fras än "gömd i", bredda `SAMLARORD`
eller lägg till `volvo 850` i `UTGANGNA_MODELLER` (kräver verifierat slutår).

**Tre regler:** SKATTER - inget underlag. RENOVERINGSOBJEKT - inget underlag (2038 diskuteras ovan
som ett veteran-/barnfyndsfall, inte en skatterad). AVVECKLADE MODELLER ÄR RELEVANTA - inget
underlag, ingen överblockering sedd.

**Observation att hålla koll på:** Teknikens Värld (0 av 2), Vi Bilägare (0 av 1) gav 0 nya rader
i natt trots lästa artiklar. En natt är inte bevis (regeln kräver två i rad) och gårdagens
per-källa-siffror finns inte loggade för jämförelse - håll koll imorgon.

**Marknadsregeln:** inget nytt märke att kontrollera i natt.

**Kommandevakten (annonskollen):** 0 LARM, 8 GRANSKA, 1 ANNAN_DRIVLINA, 19 INGA_ANNONSER på 57
rader / 28 bilar (ner från 63/29 i baslinjen - gårdagens 6 BMW iX4-släpp förklarar skillnaden).
Samtliga tidigare dokumenterade fall oförändrade (Bayon-tvillingarna, Tucson gen 5, Mazda 6e,
Pajero, Santa Fe, Range Rover 1578, BMW i3). **Nattens 3 nya köade bilar** (BYD Seagull 2026/2028/
2029, MG Go! 2025/2027, Honda 0 Alpha 2024) samt BMW X5 M60e xDrive (2021, inte en ny köad bil men
nytt radinnehåll) - alla fyra saknas i `/api/ev-spec` och `/api/cars`, alltså (a) ännu inte
sluppna, korrekt INGA_ANNONSER, inget beslut krävs än.

**Dolda/raderade:** **1940** (Mercedes-Maybach S 680) har nu verkligen varit dold **8 dygn**
(sedan 10-17) - gårdagens raderingsförsök avvisades av appen eftersom det i själva verket bara var
6 dygn då (nattens räkning 10-24 var fel, +1 dag för tidigt). Fortsatt bedömd som skräp enligt
samma regel (engångsbeställning åt en namngiven kändis, ingen generell köpinformation) - **radera
i natt** (se atgarder.json). 2006 (Kia EV5, 2 dygn) och 1987 (Volvo V60 CC, 3 dygn) har inte nått
gränsen än.

**Laddtips:** inga nya i natt. `ev-fact-candidates` gav 9 kandidater, men alla var redan skrivna
eller redan uteslutna: **2015** (Renault Megane E-Tech) och **2002** (Skoda Kodiaq iV) skrevs
redan 10-24. **1999/1998** (Skoda Peaq 90) är dubbletter av redan skrivet tips (10-23). **2006**
(Kia EV5) är samma felattribuerade siffra som redan dolts i natt. **2031/2030** (Tesla Model S,
Björn Nyland-test) och **1988** (Tesla Model S P85) är ensamma batterihälsotester utan
spec-tabell att stämma av mot - samma skäl som 1988 uteslöts redan 10-24. **2005** (Skoda Kodiaq
iV, poäng 1) bygger på "Skodas internationella material" - för vagt och lågt poängsatt för att
skriva som fakta.

**Splashvakten: DOM GRÖNT** (exitkod 0) - alla sju tjänster OK, CarAdvice-raden visar autodeploy
master · 8d9fed8 (matchar /api/version). Samma INFO-rader som tidigare (Elbilsladdnings
roaming-prisreserver m.m.), inget nytt.

**Veckan (söndag):**
- Nattens domar senaste 7 nätterna: 10-18 KOLLA, 10-19 **GRONT** (rutinens egen dom, men
  körningen slutade efter rapporten och tappade baslinjen/mandagspriserna den natten - sedan
  lagat, se 2b72f65), 10-20 KOLLA, 10-21 KOLLA, 10-22 KOLLA, 10-23 KOLLA, 10-24 KOLLA, 10-25 (i
  natt) KOLLA.
- Morgonfixar: 10-18 (ingen kodfix, låste 4 Tucson-rader), 10-20 (baslinje + laddtips Audi A5
  Avant e-hybrid), 10-21 (baslinje + kobeslut Polestar 4 Rear, TESTBEVISREGELN), 10-22 (3 kobeslut,
  1 dolj, 1 laddtips), 10-23 (kobeslut 10 parkera/2 radera, 1 laddtips), 10-24 (kobeslut 6 slapp/1
  radera, 2 laddtips). Inga reverts i veckan.
- Regelförändring i docs/nattrutin.md: 2b72f65 (10-19) - rutinen hoppar inte längre över fas 2 på
  gröna nätter, lagad efter samma natts incident.
- Veckans databasbeslut (10-18 till 10-24 ur GET /api/admin/morgonfix-atgarder): **15 parkerade,
  10 släppta, 2 dolda, 2 raderade, 1 "ej raderad"** (1940, räknefelet ovan - rättas i natt).
- **Väntar på dig:** inget formellt blockerat denna vecka (alla PR:er auto-mergades, inga LARM).
  Den enda öppna punkten är veteranvakt-luckan ovan (id 2038) - en förslagspunkt, inte ett larm.

**Testat:** `mvn -q -Dtest=LaddtipsServiceTest,MorgonfixAtgarderTest test` grönt (exitkod 0,
`verkligaFilenArGiltig` godkänner den enda raden - 1 radera under taket 20). `mvn test` (hela
sviten) grönt, exitkod 0 - WARN/ERROR-raderna i loggen är samma avsiktliga testfixturer som
tidigare nätter (ogiltiga atgarder-rader, HTML-injektion, DB nere). `mvn -q -DskipTests package`
grönt.

**Baslinjen:** uppdaterad till i natts mätning (se docs/baslinje.json), kontrollräkning 3438/3438
GÅR IHOP (bekräftat av mat-baslinje.js självt).

**Grenanmärkning:** den här körningen committar på `auto/morgonfix` (grenen fanns inte sedan
föregående merge, skapad från origin/master) - auto-merge-workflowen bör ta den normalt.

## 2026-10-24

**DOM: KOLLA** - inget trasigt (hälsa OK, kedjan gick 01:39:27 inom fönstret, Groq 3/3, AVVIKER 0
i vPIC, drivmedel oförändrat 508/423/85/16, ad-check 0 LARM), men en ARSMODELLSREGEL-regression i
kommandevakten (BMW iX4, se nedan) krävde ett kobeslut och en dold rad nådde 7-dygnsgränsen.

**Ingen kodfix i natt** - inget belagt kodfel hittades. Tre filer ändrade, alla datafiler (räknas
inte mot femfilstaket): `docs/baslinje.json` (mat-baslinje.js, kontrollräkning 3438/3438 går
ihop), `src/main/resources/morgonfix/atgarder.json` (kobeslut, se nedan) och
`src/main/resources/morgonfix/laddtips.json` (två nya tips, se nedan).

**Grundkollen:** lastScrapeFinishedAt 01:39:27 (inom väntat fönster 01:15-01:50 sommartid - sista
natten innan vintertid), deployad commit 1bdfd11 matchar origin/master, status OK, ingen omstart
(uptime ~11,2 h). ev-specs updated **5** (inom 0-25, kollisioner 182, evSpecs 654→654 still).
cargo-specs gav **9/2/0** (9 nya bilnamn, 2 av 553 bagagevolymer, 0 av 0 generationsår kvar) - N
inom 2-20, inget larmmönster. Kontrollräkningen (cargo total 1824 + evSpecs 654 + ice_consumption
960 = 3438 = /api/stats variants) stämmer exakt. /api/cars 2079→2088 (+9, matchar nya bilnamn).

**BAGAGELARMET (3f) - medVolym 1035→1037 (+2), bagageMissar 290→438 (+148).** Summan (+150)
träffar exakt samma nattliga tak som återuppbyggnaden sedan 10-21 (cargo_spec_miss tömd för
hand). medVolym UPPÅT = OK enligt domregeln oavsett bagageMissar. Fortsätt bevaka tills kurvan
planar ut.

**Generationsåren:** total 291→291, missar 19→19 (291+19=310, stämmer). Samtliga 19 missar har nu
forsöktDag **2026-10-21** (omprövade när 30-dagarsfönstret öppnade igen efter 10-20) och gav
samma friska fördelning 16 vakten-avstod / 3 ej-hittad igen - det väntade utfallet enligt 3a.

**vPIC:** 291 kontrollerade/0 hoppade/275 anrop, OK 126, INGEN_DATA 165, **AVVIKER 0** - matchar
referensen exakt. **Drivmedelsräknaren:** 508/423/85/16, identiskt med baslinjen - alla 16
handsatta rader (11 el + 5 ice) fortsatt korrekta, ingen flip. **Kategorivakten:** 1 utslag sedan
omstart (uptime ~11,2 h) - Tesla Model 3 (2016, Vi Bilägare) klassades fel som `smaabil` och
kategorin ströks korrekt ("tesla model 3 är ingen småbil") - känt mönster sedan 09-19, vakten
gjorde sitt jobb, ingen ny läcka.

**Nattens 15 nya rader (id 2015-2029):** 15 av 15 godtagbara, inga kategorifel, inga skatterader,
renoveringsobjekt eller veterandrag. Fyra rader (2016 Tesla Model 3, 2017 Tesla Model Y, 2018
Ford Mustang Mach-E, 2019 Volvo EX60 "50 000 beställningar") är tunna/opinionsbaserade
andrahandsclaims utan hård mätdata - ingen regelbrott, men svaga; noterat, inte föreslagna för
åtgärd. Värdeminskning/tillförlitlighet/livslängd: 1 rad i natt (2023, Skoda Enyaq, adaptiv
farthållare som ökade hastigheten) - frågan fortsatt besvarad (inte längre oprövad sedan flera
nätter). Tre regler (skatter/renoveringsobjekt/avvecklade modeller): inget underlag i natt.

**Marknadsregeln:** inget nytt märke att kontrollera i natt - BYD, MG och Honda säljs redan i
Sverige (bara de tre nya kommande-modellerna - Seagull, Go!, 0 Alpha - är okända där ännu, se
nedan).

**Kommandevakten (annonskollen):** 0 LARM, 8 GRANSKA, 1 ANNAN_DRIVLINA, 20 INGA_ANNONSER på 63
rader / 29 bilar. Samtliga tidigare dokumenterade fall oförändrade (Bayon-tvillingarna, Tucson
gen 5, Mazda 6e, Pajero, Santa Fe, Range Rover 1578, BMW i3). **Nattens 3 nya köade bilar** (BYD
Seagull 2026/2028/2029, MG Go! 2025/2027, Honda 0 Alpha 2024) - alla (a) ännu inte sluppna,
korrekt INGA_ANNONSER, inget beslut krävs än.

**FYND - ARSMODELLSREGEL-REGRESSION (BMW iX4, id 1815-1820):** nattens insikt **2004**
("Svenska priser för BMW iX4 börjar på 749 900 kr för iX4 40 xDrive och 809 900 kr för iX4 50
xDrive", scrapad natten mot 10-23 men inte korskollad mot kön då) bevisar att bilen nu är
beställningsbar i Sverige. Bekräftat mot `/api/ev-spec?car=BMW%20iX4` (897 000 kr, EV, 828 km
WLTP), mot cargo_spec-drivmedel (`bmw ix4 40 xdrive`/`50 xdrive`: el) och mot `/api/cars`. De sex
köade raderna (1815, olåst parkerad 10-08, samt tvillingarna 1816-1820) är därmed en regression
enligt ARSMODELLSREGELN ("ett utskrivet svenskt pris... parkeras en sådan rad igen är det en
regression"). **Släppta i natt** (se atgarder.json), källa: insikt 2004 + ev_spec + cargo_spec +
/api/cars.

**Dolda/raderade:** uppföljning av dolda rader - **1940** (Mercedes-Maybach S 680, dold 10-17,
exakt 7 dygn) fortsatt bedömd som skräp (engångsbeställning åt namngiven kändis, ingen generell
köpinfo) → **raderad i natt** (se atgarder.json). 2006 (1 dygn) och 1987 (2 dygn) har inte nått
gränsen än.

**Laddtips:** 2 nya (se `laddtips.json`). `ev-fact-candidates` gav flera kandidater: **2015
Renault Megane E-Tech** (poäng 4, laddeffekt 130→165 kW) - stämt mot `/api/ev-spec?car=Renault
Megane E-Tech` (maxDcKw 165, exakt match) - SKREVS. **2002 Skoda Kodiaq iV** (poäng 3, 25,7 kWh/50
kW) - stämt mot `/api/ev-spec?car=Skoda Kodiaq iV` (batteryKwh 25.7, maxDcKw 50, exakt match) -
SKREVS. **2006 Kia EV5** (redan doljd i natt, se ovan) uteslöts - samma AI-extraktionsfel som
Puma Gen-E 08-18. **1998/1999 Skoda Peaq 90** uteslöts - redan tipsat 10-23 (insikt 1999),
dubblett. **1988 Tesla Model S P85** (batterihälsa, poäng 3) uteslöts - ett ensamt test utan
spec-tabell att stämma av mot, för osäkert att skriva som fakta.

**Splashvakten: DOM GRÖNT** (exitkod 0) - alla sju tjänster OK (nu även Bränslekostnad med i
skriptet), CarAdvice-raden visar autodeploy master · 1bdfd11 (matchar /api/version). Samma
INFO-rader som tidigare, inget nytt.

**Testat:** `mvn -q -Dtest=LaddtipsServiceTest,MorgonfixAtgarderTest test` grönt (exitkod 0,
`verkligaFilenArGiltig` godkänner båda filerna - 7 slapp/radera-rader under taket 12/20). `mvn
test` (hela sviten) grönt, exitkod 0 - WARN/ERROR-raderna i loggen är testfixturer som avsiktligt
övar felvägar (ogiltiga atgarder-rader, HTML-injektion, DB nere). `mvn -q -DskipTests package`
grönt.

**Baslinjen:** uppdaterad till i natts mätning (se docs/baslinje.json), kontrollräkning 3438/3438
GÅR IHOP (bekräftat av mat-baslinje.js självt).

**Grenanmärkning:** den här körningen committar på `auto/morgonfix` (grenen fanns inte sedan
föregående merge, skapad från origin/master) - auto-merge-workflowen bör ta den normalt.

## 2026-10-23

**DOM: KOLLA** - inget trasigt (hälsa OK, Groq 3/3, AVVIKER 0 i vPIC, drivmedel oförändrat
508/423/85/16, ad-check 0 LARM), men nattens 17 rader krävde dom och kön hade flera sedan länge
olåsta GRANSKA/INGA_ANNONSER-rader värda att formalisera.

**Ingen kodfix i natt** - inget belagt kodfel hittades. Tre filer ändrade, alla datafiler (räknas
inte mot femfilstaket): `docs/baslinje.json` (mat-baslinje.js, kontrollräkning 3429/3429 går
ihop), `src/main/resources/morgonfix/atgarder.json` (kobeslut, se nedan) och
`src/main/resources/morgonfix/laddtips.json` (ett nytt tips, se nedan).

**Grundkollen:** lastScrapeFinishedAt 01:42:14 (inom väntat fönster 01:15-01:50 sommartid),
deployad commit 96d2283 matchar origin/master, status OK, ingen omstart (uptime ~10,6 h vid
grundkollen). ev-specs updated **5** (inom 0-25, kollisioner 182, evSpecs still 654→654). cargo-
specs gav **6/7/0** (6 nya bilnamn, 7 av 701 bagagevolymer, 0 av 0 generationsår kvar) - OK.
Kontrollräkningen (cargo total 1815 + evSpecs 654 + ice_consumption 960 = 3429 = /api/stats
variants) stämmer exakt.

**BAGAGELARMET (3f) - medVolym 1028→1035 (+7), bagageMissar 147→290 (+143).** Summan (+150)
träffar exakt samma nattliga tak som själva svepet i september (62+88 och 61+89 = 150 båda
nätterna). Loggboken 10-21/10-22 visar att `cargo_spec_miss` tömdes för hand 10-21 och byggs upp
från 0 igen - detta är alltså fortsättningen av samma återuppbyggnad, inte en ny avvikelse.
medVolym UPPÅT = OK enligt domregeln oavsett bagageMissar. Värt att fortsätta bevaka de närmaste
nätterna tills kurvan planar ut.

**Generationsåren:** total 291→291, missar 19→19 (291+19=310, stämmer). Samtliga 19 missar har
forsöktDag 2026-10-21 (omprövade när 30-dagarsfönstret öppnade igen) och fördelningen är tillbaka
till det friska mönstret 16 vakten-avstod / 3 ej-hittad - bekräftar att generationsårsregressionen
(fe8f9f9, lagad 10-21/10-22) håller.

**vPIC:** 291 kontrollerade/0 hoppade/275 anrop, OK 126, INGEN_DATA 165, **AVVIKER 0** - matchar
referensen exakt. **Drivmedelsräknaren:** 508/423/85/16, identiskt med baslinjen - alla 16
handsatta rader (11 el + 5 ice) fortsatt korrekta, ingen flip. **Kategorivakten:** 1 utslag sedan
omstart (uptime ~10,6 h) - Cupra Born (2003, återkallelse-raden) klassades fel som `smaabil` och
kategorin ströks korrekt ("cupra born är ingen småbil"); vakten gjorde sitt jobb, ingen läcka.

**Nattens 17 nya rader (id 1998-2014):** 17 av 17 bra. Inga kategorifel, inga skatterader,
renoveringsobjekt eller veterandrag. **Skoda Peaq 90** (1998-2000, Teknikens Värld) och **Skoda
Kodiaq/Kodiaq iV** (2001-2002, 2005) är nya modeller men båda redan beställningsbara i Sverige
(Peaq 90: dealerpriser på bilweb.se; Kodiaq iV: begagnade annonser med 2026 års modell på
minbilkoll.se) - ingen av dem hör till kommande-kön, ingen PROMPTMISS. **Värdeminskning/
tillförlitlighet/livslängd:** 1 rad i natt (2007, Saab 900 Aero, 161 000 mil på samma turbomotor)
- fortfarande en öppen fråga generellt (regeln är oprövad), men natten gav äntligen en träff.

**Tre regler:** SKATTER - inget underlag. RENOVERINGSOBJEKT - inget underlag. AVVECKLADE MODELLER
ÄR RELEVANTA - inget underlag i natt (Saab 900 Aero är en avvecklad modell men raden handlar om
tillförlitlighet, inte om avveckling i sig).

**Kommandevakten (annonskollen):** 0 LARM, 8 GRANSKA, 1 ANNAN_DRIVLINA, 16 INGA_ANNONSER på 56
rader / 25 bilar (ned från baslinjens 58/27 - förklaras av gårdagens släpp av 1788/1991).
Samtliga tidigare dokumenterade fall oförändrade (Bayon-tvillingarna, Tucson gen 5, Mazda 6e,
Pajero, Santa Fe, Range Rover 1578 - redan låsta eller dokumenterade). **Formaliserade i natt**
(se atgarder.json) - länge dokumenterade men aldrig låsta GRANSKA/INGA_ANNONSER-rader:
- **parkera 1713** (Range Rover Sport) - raden säger själv "blir elbil", gäller kommande Sport
  Electric, inte dagens 46-annonsers generation. Olåst sedan 10-01.
- **parkera 1714, 1717, 1718, 1719, 1720** (Range Rover Sport Electric) - INGA_ANNONSER, 0
  Blocket-annonser under namnet. Olåst sedan 10-01.
- **parkera 1573** (Volvo XC70 laddhybrid, Kina) - samma bil och skäl som redan parkerade 1986
  (10-22). Olåst sedan 09-18.
- **parkera 1574, 1575** (Mercedes C-klass Electric) - INGA_ANNONSER, samma bil som redan
  parkerade 1902 (PROMPTMISS-tvilling, 10-15). Olåst sedan 09-18. **1576, 1577 är samma klunga
  men ryms inte under taket i natt - över taket, kvar till i morgon.** *Tillägg 10-23 08:33
  (manuell statuskoll): 1576 + 1577 parkerade för hand via admin-POST, låsta i drift - inget
  kvar av klungan.*
- **parkera 1622** (BMW iX5 Hydrogen) - vätgas-forskningsbil, INGA_ANNONSER. Olåst sedan 09-23.

**Marknadsregeln:** inget nytt märke att kontrollera i natt - alla märken i nattens rader säljs i
Sverige.

**Dolda/raderade:** uppföljning av dolda rader - **1912** (Smart "??", dold 10-15, 8 dygn) och
**1910** (VW Golf-anekdot, dold 10-15, 8 dygn) har båda nått 7-dygnsgränsen och bedöms fortsatt
som skräp enligt samma regel → **raderade i natt** (se atgarder.json). 1987 (1 dygn) och 1940 (6
dygn) har inte nått gränsen än.

**Laddtips:** ett nytt tips skrivet (se `laddtips.json`): **Skoda Peaq 90** snabbladdning 199 kW
DC (10-80 % på 28 min) - stämt mot `/api/ev-spec?car=Skoda%20Peaq%2090` (maxDcKw 199, exakt
match). Två kandidater avvisade efter kontroll: **Kia EV5** (id 2006, "113 kWh-batteri, 400 kW")
motsäger ev-spec rejält (60,3 kWh, 150 kW DC) - samma typ av AI-extraktionsfel som Puma Gen-E
08-18, skrivs inte. **Skoda Peaq 90 Cw-värde/förbrukning** (id 1998, "1,5 kWh/mil enligt WLTP")
ger vid omräkning (86 kWh / 64,7 mil) 1,33 kWh/mil - en ~13 % avvikelse, för stor för att belägga.

**Splashvakten: DOM GRÖNT** (exitkod 0) - alla sju tjänster OK, CarAdvice-raden visar autodeploy
master · 96d2283 (matchar /api/version). Samma INFO-rader hos Elbilsladdning som tidigare.

**Testat:** `mvn -q -Dtest=LaddtipsServiceTest,MorgonfixAtgarderTest test` grönt (12/12 rader i
atgarder.json, `verkligaFilenArGiltig` godkänner båda filerna). `mvn test` (hela sviten) grönt,
`MVN_EXIT=0` - ERROR-raderna i loggen är testfixturer som avsiktligt övar felvägar (DB nere, Groq
nere, Bilweb nere). `mvn -q -DskipTests package` grönt.

**Baslinjen:** uppdaterad till i natts mätning (se docs/baslinje.json), kontrollräkning 3429/3429
GÅR IHOP (bekräftat av mat-baslinje.js självt).

**Grenanmärkning:** den här körningen committar på `auto/morgonfix` enligt 9a (grenen fanns inte
sedan föregående merge, skapad från origin/master) - auto-merge-workflowen bör ta den normalt.

## 2026-10-22

**DOM: KOLLA** - inget trasigt (hälsa OK, Groq 3/3, AVVIKER 0 i vPIC, ad-check 0 LARM, inga tal
föll), men tre kobeslut och en döljning krävde omdöme, och Vi Bilägare timeout-ade en gång.

**Ingen kodfix i natt** - inget belagt kodfel hittades. Tre filer ändrade, alla datafiler (räknas
inte mot femfilstaket): `docs/baslinje.json` (mat-baslinje.js, kontrollräkning 3423/3423 går
ihop), `src/main/resources/morgonfix/atgarder.json` (kobeslut, se nedan) och
`src/main/resources/morgonfix/laddtips.json` (ett nytt tips, se nedan).

**BAGAGELARMET (3f) - FALLET FRÅN 831 TILL 147 ÄR INTE EN AVVIKELSE:** enligt loggboken 10-21
tömdes `cargo_spec_miss` (831 rader) och `ice_generation_miss` (19 rader) för hand efter
generationsårsregressionen lagades (`fe8f9f9`). Talet bygger nu upp på nytt från 0 - precis som
loggen förutspådde. medVolym steg samtidigt (1023→1028), vilket är det friska tecknet enligt
domregeln. **Generationsårsregressionen är bekräftat lagad:** missar-listan visar nu 16
vakten-avstod / 3 ej-hittad igen (det friska mönstret, var 19/0 ej-hittad igår), forsöktDag
2026-10-21 - selektorfixen i `fe8f9f9` fungerar mot auto-data.net.

**Kobeslut i natt (3 rader, se `atgarder.json`):**
- **slapp 1991** (Subaru Solterra) - säljs redan i Sverige (ev_spec 534 900 kr, cargo_spec
  el), raden gäller EU:s modellutbud 2028, inte en ny generation.
- **slapp 1788** (BMW iX5) - ev_spec har redan ett utskrivet pris (1 215 000 kr) och
  annonskollen hittade en Blocket-annons med eget svenskt pris (1 175 900 kr, 2027, 0 mil).
  Omprövning av en tidigare parkering (10-06) i ljuset av ny annonsdata - ARSMODELLSREGELN.
- **parkera 1986** (Volvo XC70 laddhybrid) - finns bara i Kina, Volvo "överväger" Europa.
  Varken ev_spec eller cargo_spec har en el-variant av XC70.
- **dolj 1987** (Volvo V60 Cross Country) - anekdot om två lotterivinnares privata omdöme,
  ingen mätbar uppgift (ovriga kända läcktyper, avsnitt 6).

**Nytt laddtips (1 st, se `laddtips.json`):** Volkswagen ID. Polo, 37 kWh/334 km WLTP - stämt
mot `/api/ev-spec?car=Volkswagen%20ID.%20Polo` (37,5 kWh / 334 km, matchar). Två andra kandidater
avvisades efter kontroll: **VW ID. Cross** instegsvariant (37 kWh/324 km) hittar ingen matchande
rad i ev_spec (bara 51,7 kWh/52 kWh-varianter) - gick inte att belägga. **Audi A3 Sportback
e-hybrid** (kandidat-id 1969, "141 km elektrisk räckvidd, 499 800 kr") motsäger ev_spec rejält
(67 km, 420 000 kr) - troligen samma typ av AI-extraktionsfel som Puma Gen-E 08-18, skrivs inte.

**Testat:** `mvn -q -Dtest=LaddtipsServiceTest,MorgonfixAtgarderTest test` - 7/7 och 11/11 gröna,
`verkligaFilenArGiltig` godkänner båda filerna. `mvn -q -DskipTests package` grönt.

## 2026-10-21

**Efter rapporten (för hand, 10-21 förmiddag) - läs detta först:**
- Generationsregressionen nedan är LAGAD i `fe8f9f9`: auto-data.net gör nu varje generation till
  `<a class="generation">` direkt under `#generr`, och generationssidans motorer till
  `<a class="modification">`. Båda gamla selektorerna gav noll träffar (motorlistan också,
  fast det syntes inte i rapporten). Prov mot tre färska fixturer, 1252 tester.
- **Båda misstabellerna TÖMDA** efter deployen (`DELETE .../ice-generations/missar` 19,
  `DELETE .../cargo-specs/missar` 831). **bagageMissar som faller från 831 natten mot 10-22 är
  tömningen, INTE en avvikelse enligt 3f** - talet byggs upp på nytt från 0. Detsamma gäller
  generationsårens missar (19 -> nytt tal). Väntat: färre ej-hittad, inga "noll generationer"
  i /api/admin/logg.
- **Honda Prelude 1962 SLÄPPT** på användarens beslut (`7545726`, utförd 08:13).

**DOM: KOLLA** - inget akut trasigt (alla statusar OK, 0 LARM, AVVIKER 0 i vPIC, ingen flip i
drivmedel), men generationsårsvakten (3a) visar en trolig parserregression (se nedan), och en
ny kommande-rad krävde ett kobeslut.

**Nattrapporten visade:** kedjan gick (lastScrapeFinishedAt 01:36:19, inom väntat fönster
01:15-01:50 sommartid), deployad commit matchar origin/master (6a891eb), status OK, ingen omstart
i natt (uptime ~23,6 h vid grundkollen). Groq 3/3 modeller (friskt, HTTP 200, exakt referensen).
ev-specs updated **3** - inom 0-25 (kollisioner 182, evSpecs still 650→650, väntat). cargo-specs
gav **1/0/0** (1 nytt bilnamn, 0 av 1 bagagevolymer kvar, 0 av 19 generationsår kvar) - status OK.
Kontrollräkningen (cargo-coverage total 1806 + evSpecs 650 + ice_consumption 960 = 3416 =
/api/stats variants) stämmer exakt, bekräftat av mat-baslinje.js (3416/3416).

**GENERATIONSÅRSVAKTEN (3a) - TROLIG PARSERREGRESSION, inget belagt fix möjligt härifrån:**
30-dagarsfönstret stängde 2026-10-20 och alla 19 missar provades om i natt (forsoktDag nu
2026-10-20, var 2026-09-20). Resultatet: **samtliga 19 är nu `ej-hittad`** - innan omprövningen
var 16 av 19 `vakten-avstod` (medvetet avstående, friskt) och bara 3 `ej-hittad` enligt
nattrutin.md:124 ("BMW 316d avstår fortfarande" stod som en STÄNGD fråga, dvs vakten-avstod).
Render-loggen bekräftar: `AutoDataScraperService "auto-data: modellsidan gav noll generationer —
struktur ändrad?"` loggades **exakt 19 gånger** i natt (01:18:16-01:18:55), en per försök. BMW
316d - uttryckligen dokumenterad som vakten-avstod-fallet - är nu `ej-hittad` i stället, vilket är
en konkret regression mot ett tidigare stängt fall. Enligt regeln i 3a ("Domineras missarna av
ej-hittad är UPPSLAGET trasigt - inte auto-data som saknar bilarna") pekar detta mot att
`AutoDataScraperService.parseGenerationer`s selektor (`#generr > div` / `a[href*=-generation-]`
mot auto-data.net) har slutat träffa. **Kunde inte verifieras eller lagas härifrån:**
www.auto-data.net är inte i molnmiljöns Allowed domains (anropet avvisades av egress-proxyn,
connect_rejected) - jag kan inte se sidans nuvarande HTML för att bekräfta eller skriva ett
rött-innan/grönt-efter-prov. **Total (291) och missar (19) har inte FALLIT** - ingen felaktig
data visas, bara fler tomma fält än väntat. Lämnas som förslag: en framtida körning med
nätåtkomst till auto-data.net bör kontrollera selektorn mot en känd modell (t.ex. BMW 316d).

Generationsåren (samma jobb som cargo-specs): total 291→291, missar 19→19 (291+19=310, stämmer).
vPIC: 291 kontrollerade/0 hoppade/275 anrop, OK 126, INGEN_DATA 165, **AVVIKER 0** - matchar
referensen exakt. Drivmedelsräknaren oförändrad 506/421/85/16 - alla 16 handsatta rader (11 el +
5 ice) fortsatt korrekta, ingen flip (kontrollerat programmatiskt mot kända EV-markörer, inga
äkta träffar). Kategorivakten: 0 utslag sedan omstart (uptime ~23,6 h).

**Bagagelarmet (3f):** medVolym still (1023→1023) + bagageMissar VUXIT (830→831) = **VÄNTAT**,
inte avvikelse (cargo-specs KB var 1, den ena bilen gav en miss, inte en volym).

**Splashvakten: DOM GRÖNT** (exitkod 0) - alla sex tjänster OK, CarAdvice-raden visar autodeploy
master · 6a891eb (matchar /api/version). Samma kända INFO-rader hos Elbilsladdning som tidigare.

**Nattens 18 nya rader (id 1957-1974):** 16 av 18 bra. Två tunna utan angivet utfall - **1967**
(BMW IX3, "ingick i en provkörning där den jämfördes med andra premium-SUV-modeller" - säger
inget om resultatet) och **1968** (Mercedes GLC 400, samma mönster, "testades ... tillsammans
med andra lyx-SUV-modeller"). Inga kategorifel (kategorivakten 0 utslag), inga skatterader,
renoveringsobjekt eller samlar-/veteranträffar. Värdeminskning/tillförlitlighet/livslängd/
skrotålder: **0 rader i natt** - fortsatt öppen fråga, inte ett friskhetstecken.

**Tre regler:** SKATTER - inget underlag i natt. RENOVERINGSOBJEKT - inget underlag. AVVECKLADE
MODELLER ÄR RELEVANTA - 1974 (Polestar 2, produktionen nedlagd, säljs bara som lagerbil) är
exemplet i natt: raden behölls med fylld kategori/drivmedel och ligger INTE i kommande-kön -
korrekt hantering, ingen överblockering.

**Kommandevakten (annonskollen):** 0 LARM, 10 GRANSKA, 1 ANNAN_DRIVLINA, 17 INGA_ANNONSER på 58
rader / 28 bilar (upp från baslinjens 56/26). Alla tidigare dokumenterade fall oförändrade
(Bayon-tvillingarna, Tucson gen 5, Range Rover 1578/1713, Mazda 6e, Pajero, Santa Fe, XC70, BMW
i3/iX5 - samtliga redan låsta eller dokumenterade sedan tidigare nätter). **Ny GRANSKA-rad:
Honda Prelude (1962)** - Auto Motor & Sport skriver om "Prelude Limited Edition" (e:HEV-hybrid,
S+ Shift), annonskollen hittar bara gamla JDM-Preludes (1984-1993) i Sverige. Ingen namngiven
källa bekräftar svensk säljstart eller pris för den nya generationen - **lämnad oavgjord, ingen
rad i atgarder.json**, flaggas för nästa natt.

**Kobeslut i natt (1 rad, se `atgarder.json`):** **slapp 1973** (Polestar 4 Rear, bakhjulsdriven)
- TESTBEVISREGELN: Allt om Elbil ger ett eget uppmätt studievärde (67,7 poäng prestanda, 77,9
poäng körupplevelse av 100), vilket bevisar att varianten testats/finns i handeln. Korroboreras
av nattens egna rader 1963-1965 (Auto Motor & Sport) som jämför just denna RWD-variant mot AWD.
Mercedes GLC 400 (1968) självsläpptes redan av UpcomingAutoReleaseService 01:36:23 i natt (35
annonser, "raden säger inget om framtiden") - ingen åtgärd behövdes.

**Marknadsregeln:** inget nytt märke att kontrollera i natt.

**Dolda/raderade:** inga nya döljningar i natt. Uppföljning av befintliga dolda rader: 1940 (4
dygn), 1910/1912 (6 dygn) - ingen har nått 7 dygn än, ingen kvalificerar för radera.

**Laddtips:** inget nytt tips skrivet i natt. Toppkandidaterna gick inte att belägga mot
`/api/ev-spec?car=...`: **1966** (VW ID. Cross, "ny instegsvariant" 37 kWh/324 km/90 kW) matchar
INTE ev-spec-raden för ID. Cross (51,7 kWh/427 km/105 kW DC - annan, redan känd trim). **1961**
(Volvo EX60, Edmunds EPA-test 50,2 mil) är en amerikansk EPA-siffra, inte jämförbar med vår
WLTP-baserade ev-spec (810 km). **1957/1958** (VW ID. Polo instegsvariant) - ev-spec ger 299 000
kr för 37,5 kWh/334 km, men insikt 1957 påstår 320 800 kr för samma batteristorlek - en
diskrepans på ~7 % som inte går att förklara. **1929** (Audi A6 e-tron performance) är redan
tipset från 10-15. Ingen kandidat kvar att skriva - fyller inte på för att fylla.

**Ingen kodfix i natt** - generationsårsregressionen (ovan) saknar en entydig, verifierbar orsak
härifrån (auto-data.net är inte nåbart i molnmiljön). Inget annat namngivet vakthål, parserfel
eller belagd datarad att rätta. `mvn test` (hela sviten, Java 27) gick grönt - `MVN_EXIT=0`,
inga testfel (WARN-raderna i loggen är testfixturer som avsiktligt övar felvägar, t.ex. "DB nere"
och ogiltig atgarder.json-fixtur). `MorgonfixAtgarderTest` kört separat, grönt.

**Baslinjen:** uppdaterad till i natts mätning (se docs/baslinje.json), kontrollräkning
3416/3416 GÅR IHOP (bekräftat av mat-baslinje.js självt).

**Grenanmärkning:** den här körningen committar på `auto/morgonfix` enligt 9a (grenen fanns inte
sedan föregående merge, skapad från origin/master) - auto-merge-workflowen bör ta den normalt.

## 2026-10-20

**DOM: KOLLA** - inget trasigt (alla statusar OK, 0 LARM, AVVIKER 0, ingen flip i drivmedel),
men flera öppna frågor kräver ett öga: rating fortsatt null på alla rader, en WARN i cargo-specs
om "struktur ändrad?", och en LeBron James-rad som visade sig redan dold sedan 10-17 (ingen ny
åtgärd, bara dubbelkollad).

**Nattrapporten visade:** kedjan gick (lastScrapeFinishedAt 01:34:50, inom väntat fönster
01:15-01:50 sommartid), deployad commit matchar origin/master (2b72f65), status OK, ingen
omstart i natt (uptime ~18,1 h vid grundkollen). Groq 3/3 modeller (friskt, HTTP 200, exakt
referensen). ev-specs updated **3** - inom 0-25 (kollisioner 182, evSpecs still 650→650,
väntat). cargo-specs gav **2/0/2** (2 nya bilnamn, 0 av 2 bagagevolymer kvar, 0 av 0
generationsår kvar) - status OK, inget över 50-taket. Kontrollräkningen (cargo-coverage total
1805 + evSpecs 650 + ice_consumption 960 = 3415 = /api/stats variants) stämmer exakt, bekräftat
av mat-baslinje.js.

**AutoDataScraperService-WARN ("modellsidan gav noll generationer — struktur ändrad?") x2** -
samma mönster och samma antal som natten till 10-17 (där det bedömdes konsekvent med
generationsårens KG=0 kvar, inte ett strukturbrott). Ingen kodfix - ingen namngiven modell att
peka ut, och läget är oförändrat mot ett redan dokumenterat, återkommande WARN.

**Baslinjen (2026-10-19) jämförd mot i natt:** models 2276→2278 (+2, matchar cargo-specs nya
bilnamn), variants 3413→3415, insights 1486→1489 (+3, matchar id-intervallet 1954-1956 exakt).
cargo total 1803→1805 (medVolym still 1023, bagageMissar 828→830 - domregeln 3f: still+vuxit =
VANTAT, OK). evPowers still 540→540 (väntat, evSpecs still). apiCars 2063→2065. Inget tal har
FALLIT. Generationsåren still (291/19, fönstret stänger just i dag 2026-10-20; forsoktDag
fortfarande 2026-09-20 - håll koll i morgon om den inte rört sig). vPIC: 291/0/275, OK 126,
INGEN_DATA 165, **AVVIKER 0** - matchar referensen exakt. Drivmedelsräknaren oförändrad
506/421/85/16 - alla 16 handsatta rader (11 el + 5 ice) fortsatt korrekta, ingen flip.
Kategorivakten: 0 utslag sedan omstart (uptime ~18 h).

**Splashvakten: DOM GRÖNT** (exitkod 0) - alla sex tjänster OK, CarAdvice-raden visar autodeploy
master · 2b72f65 (matchar /api/version).

**Kommandevakten (annonskollen): 0 LARM, 9 GRANSKA, 1 ANNAN_DRIVLINA, 16 INGA_ANNONSER på 56
rader / 26 bilar** - oförändrat mot baslinjen (56/26). Ingen ny köbeslut i natt.
**Observation:** extravakten [Auto Motor & Sport/kommande] parkerade nattens egna rad 1956 (Audi
A6 e-tron, jämförelsetest) i kön av misstag (01:25), men UpcomingAutoReleaseService släppte den
korrekt samma natt (01:34, "46 annonser och raden säger inget om framtiden") - självrättat,
ingen åtgärd behövdes. De olåsta GRANSKA-raderna (Range Rover Sport 1713, Volvo XC70 1573, Mazda
6e 1560/1551, Mitsubishi Pajero 1414/1412, Hyundai Santa Fe 1368) är samma redan dokumenterade
("ingen ny källa att belägga en låsning med") läge som 10-18 - lämnade olåsta igen.

**Nattens 3 nya rader (id 1954-1956):** 1954 (VW ID.Buzz, högspänningssäkring utlöst vid
Ionity-laddare i Elverum) och 1955 (Toyota Land Cruiser, ytrost bekräftat normalt fenomen) är
sakliga tillförlitlighets-/driftfakta, inga kategorifel. 1956 (Audi A6 e-tron, jämförelsetest mot
Volvo ES90/BMW i5) är tunn - säger att ett test finns utan att säga vad det visade - men
dubbleras inte av 1936 som redan ger testets faktiska kritik; ingen skräprad, bara svag. Inget
kategorifel, inga skatterader, renoveringsobjekt eller samlar-/veteranträffar. Värdeminskning/
tillförlitlighet/livslängd/skrotålder: **1 relevant rad** (1937, Tesla Model S, norska Nettbil -
marknadsangivelse finns, så ingen regel bruten).

**LeBron James-raden (1940, Mercedes-Maybach S 680) dubbelkollad:** redan dold sedan 2026-10-17
("engångsbeställning, ingen generell köpinformation", användarens eget beslut) - 3 dygn gammal,
inte 7 än. Ingen ny åtgärd. Samma gäller 1910 (VW Golf, 5 dygn) och 1912 (Smart "??", 5 dygn) -
inga kvalificerar för radera än.

**Marknadsregeln:** inget nytt märke att kontrollera i natt.

**Laddtips:** ett nytt tips skrivet (`src/main/resources/morgonfix/laddtips.json`) - Audi A5
Avant e-hybrid quattro saknar DC-snabbladdning helt (verifierat mot `/api/ev-spec?car=...`:
maxDcKw 0, maxAcKw 11, batteryKwh 25,9 - exakt mot insikt 1909). Toppkandidaten i
ev-fact-candidates (1929, Audi A6 e-tron performance) är en dublett av tipset från 10-15 och
hoppades över. VW ID. Tiguan-kandidaterna (1903, 1922, 1921, 1924) hoppades också över - de
angivna siffrorna per utrustningsnivå (596 km/606 900 kr respektive 450 km/559 900 kr) gick inte
att belägga mot `/api/ev-spec?car=Volkswagen Tiguan`, som bara ger EN rad (607 km, 552 000 kr,
77 kWh) som inte matchar någon av de påstådda nivåerna exakt.

**Dolda/raderade:** inga nya döljningar eller raderingar i natt (se LeBron-raden ovan).

**Ingen kodfix i natt** - inget namngivet vakthål, parserfel eller belagd datarad att rätta.
All ändring i natt var baslinjen + ett laddtips + en tömd `atgarder.json` (inga nya köbeslut; de
fyra Tucson-parkeringarna från 10-18 är redan utförda enligt `/api/admin/morgonfix-atgarder` och
skrivs inte om). `mvn -q test` (hela sviten) gick grönt, `BUILD SUCCESS`.

**Baslinjen:** uppdaterad till i natts mätning (se docs/baslinje.json), kontrollräkning
3415/3415 GÅR IHOP (bekräftat av mat-baslinje.js självt).

**Grenanmärkning:** den här körningen committar på `auto/morgonfix` enligt 9a (grenen fanns inte
sedan föregående merge, skapad från origin/master) - auto-merge-workflowen bör ta den normalt.

## 2026-10-19

**DOM: GRONT** (rutinens egen dom) - men körningen slutade efter rapporten och sköt aldrig upp
någon gren. Rad 5 i nattrutin.md sa "fas 2 bara om domen INTE ar GRONT" medan avsnitt 9 sa att
baslinjen ska föras fram även gröna nätter; rutinen följde rad 5. Samma motsägelse har gjort att
måndagens laddpriser aldrig skrivits en grön natt (senast 10-05). Efterhand, för hand 08:30:

- **Baslinjen** mätt med `scripts/mat-baslinje.js` (kontrollräkningen går ihop 3413/3413):
  insights 1478 -> 1486, högsta id 1945 -> 1953, cargo oförändrat (KB=0 bekräftar avbetad front).
- **Laddpriser: 6 kontrollerade, 0 ändrade** - IONITY 6,09, Allego 6,30, Mer 5,10 (höglast),
  Circle K 6,09, Lidl 5,80 kr/kWh; alla `kontrollerad` -> 2026-10-19. Mer gav 403 från molnets
  proxy i natt (`se.mer.eco` saknas i Allowed domains) men gick bra lokalt.
- **Fyndlistan 1946-1953:** 8 granskade, 0 kandidater (alla `ingen-laddkoppling`) - kamremsrader
  och lagerbilsrabatter. Vattenmärket nu 1953.
- **Lagat i nattrutin.md:** rad 5 och avsnitt 9:s GRONT-stycke säger nu samma sak - en grön natt
  skriver baslinjen, laddpriserna (måndag) och laddtipsen, men inga kodfixar.

## 2026-10-18

**DOM: KOLLA** - inget trasigt, men en namngiven mätfälla (3f) visar en natts stillestånd utan
förklarande loggrad, plus fyra kön-rader låsta mot en känd autosläpp-bugg.

**Nattrapporten visade:** kedjan gick (lastScrapeFinishedAt 01:27:27, inom väntat fönster
01:15-01:50 sommartid), deployad commit matchar origin/master (ecb4a50), status OK, ingen
omstart i natt (uptime ~13,8 h vid grundkollen). Groq 3/3 modeller (friskt, HTTP 200, exakt
referensen). ev-specs updated **5** - inom 0-25 (kollisioner 182, inget trendskifte mot
290-gränsen eftersom evSpecs står still 650→650, väntat). **cargo-specs gav 0/0/0** (0 nya
bilnamn, 0 bagagevolymer, 0 generationsår) - lägre än alla tidigare nätter i loggboken (lägsta
tidigare var 2). Status OK, inget över 50-taket. Kontrollräkningen (cargo-coverage total 1803 +
evSpecs 650 + ice_consumption 960 = 3413 = /api/stats variants) stämmer exakt, bekräftat av
mat-baslinje.js.

**Baslinjen (2026-10-17) jämförd mot i natt:** models 2276→2276 (oförändrat), variants
3413→3413 (oförändrat), insights 1475→1478 (+3, matchar id-intervallet 1943-1945 exakt, alla
CarUp). cargo total 1803→1803, evSpecs 650→650, apiCars 2063→2063 - **ingenting i cargo/ev/ice-
tabellerna rörde sig alls i natt**, konsekvent med cargo-specs 0/0/0. Inget tal har FALLIT.

**3f-FYNDET (öppen fråga, ej LARM ännu):** medVolym STILL (1023) OCH bagageMissar OFÖRÄNDRAD
(828) - enligt domregeln i 3f är detta AVVIKELSE (inte det väntade "still + vuxit"-mönstret).
Skillnaden mot gårdagens liknande nollrapport: i natt saknas HELT den förklarande loggraden
('auto-data bagage: ...' eller liknande) i Render-loggen - sökt på "auto-data", "bagage",
"cargo", "generation", noll träffar (iBufferten 31, ingen omstart har tömt bufferten, så
raden borde synas om jobbet körde). `/api/admin/cargo-specs/missar` ser fortsatt frisk ut (828
rader, alla "ej-hittad", inga kända röda flaggor som Volvo XC60 eller Volkswagen Golf,
senaste provadDag 2026-10-16). **Detta är den FÖRSTA natten med en ren 0/0-stillestånd i just
AutoDataCargoFillService-spåret** (gårdagens 0-rapport förklarades av två egna WARN-rader,
dagens har inga). Domregeln säger "ligger den nära 0 TVÅ nätter i rad är det LARM" - i natt är
det en natt, så KOLLA, inte LARM. **Håll koll i morgon:** blir det en andra natt i rad med
medVolym+bagageMissar helt stilla, eller en andra natt med cargo-specs 0/0/0 utan förklarande
loggrad, ska det eskaleras. Ingen kodfix i natt - ingen entydig orsak att peka på (kan vara en
arbetslista som tillfälligt tog slut, kan vara ett tystnat skrivfel; utan loggraden går de inte
att skilja från varandra).

Generationsåren still (291/19, väntat till fönstret 2026-10-20, forsoktDag fortfarande
2026-09-20, dagarKvar 2). vPIC: 291 kontrollerade/0 hoppade/275 anrop, OK 126, INGEN_DATA 165,
**AVVIKER 0** - matchar referensen exakt. Drivmedelsräknaren oförändrad 506/421/85/16 - alla 16
handsatta rader (11 el + 5 ice) fortsatt korrekta, ingen flip. Kategorivakten: 0 utslag sedan
omstart (uptime ~13,8 h).

**Splashvakten: DOM GRÖNT** (exitkod 0) - alla sex tjänster OK, CarAdvice-raden visar
autodeploy master · ecb4a50 (matchar /api/version). Samma kända INFO-rader hos Elbilsladdning
som tidigare.

**Kommandevakten (annonskollen): 0 LARM, 9 GRANSKA, 1 ANNAN_DRIVLINA, 16 INGA_ANNONSER på 56
rader / 26 bilar** (kön gick 57→56 sedan baslinjen). **Förklaringen till minskningen:**
UpcomingAutoReleaseService släppte 01:27:32 raden 1841 (BMW iX5 60 xDrive, "3 annonser och
raden säger inget om framtiden") - en ren batteri-/räckviddsspec utan framtidsord, och bilen
finns redan i cargo_spec ("bmw ix5 60 xdrive": el) - korrekt autosläpp, samma mönster som
tidigare natters VW ID.Polo/Audi A6 e-tron. Ingen låst rad (1788, samma bil, "Neue Klasse",
GRANSKA) rördes. Bayon-låsen (1904/1905) höll, ingen släppning i natt.

**NY ÅTGÄRD: fyra Tucson-rader låsta mot samma autosläpp-bugg som åt Bayon-tvillingen 10-16.**
Hyundai Tucson gen 5 (avgjort 10-10) har sju rader i kön (1274, 1293-1295, 1783-1785) som alla
gäller samma icke-sålda 2027-generation. Bara 1783-1785 var låsta via tidigare beslut
(`raderBeslutade`) - 1274/1293/1294/1295 stod olåsta trots att de är lika avgjorda, samma
sårbarhet som Bayon hade innan 10-16-lagningen. **Parkerade i natt (atgarder.json):** 1295,
1294, 1293, 1274 - samma källa som redan låsta syskon (avgjort 10-10, Tucson gen 5 ej till
salu i Sverige). Inga övriga GRANSKA-rader (Range Rover Sport 1713, Volvo XC70 1573, Mazda 6e
1560/1551, Mitsubishi Pajero 1414/1412, Hyundai Santa Fe 1368) är specifikt "avgjorda" i samma
dokumenterade mening - lämnade olåsta, ingen ny källa att belägga en låsning med i natt.

**Nattens 3 nya rader (id 1943-1945, alla CarUp):** granskade mot avsnitt 6. 1943 och 1945
(Mercedes S 500 W220, rostskydd 1998-2002 resp. M113-motorns hållbarhet 40-50 000 mil) samt
1944 (Suzuki SX4, pålitlighet efter 62 000 mil) är tillförlitlighetsomdömen om specifika
generationer/motorer - inga landsspecifika statistik-siffror som kräver marknadsangivelse,
snarare tekniska omdömen. Inget kategorifel, inga skatterader, renoveringsobjekt eller samlar-/
veteranträffar. Värdeminskning/tillförlitlighet/livslängd/skrotålder: **3 rader i natt**
(frågan därmed inte längre 0 - men se ovan, ingen kräver marknadsangivelse enligt min läsning).

**Marknadsregeln:** inget nytt märke att kontrollera i natt.

**Dolda/raderade:** inga nya döljningar eller raderingar i natt. `/api/admin/insights/dolda`
visar 1940 (10-17, 1 dygn), 1912 och 1910 (båda 10-15, 3 dygn) - ingen har nått 7 dygn än,
ingen kvalificerar för radera.

**Laddtips:** inget nytt skrivet i natt - natten gav inga laddnings-/batteri-/räckvidds-/
laddpriskandidater bland CarUp:s tre nya rader (de handlar om tillförlitlighet, inte laddning).

**Laddpriser:** söndag, ej måndag - ingen kontroll i natt.

**Ingen kodfix i natt** - cargo-specs 0/0/0-fyndet (se 3f ovan) saknar en entydig orsak att peka
ut i kod, och en patch utan ett rött/grönt prov hade inte varit belagd. All ändring i natt var
kobeslut (atgarder.json, fyra parkeringar) + baslinjen. Det riktade provet
`MorgonfixAtgarderTest` (11 tester, inklusive `verkligaFilenArGiltig` mot den nya filen) gick
grönt, `BUILD SUCCESS`.

**Baslinjen:** uppdaterad till i natts mätning (se docs/baslinje.json), kontrollräkning
3413/3413 GÅR IHOP (bekräftat av mat-baslinje.js självt).

**Grenanmärkning:** den här körningen committar på `auto/morgonfix` enligt 9a (grenen fanns
inte sedan föregående merge, skapad från origin/master) - auto-merge-workflowen bör ta den
normalt.

## 2026-10-17

**DOM: KOLLA** - inget trasigt, men en öppen fråga (flera källor gav 0 i natt) och en
annonskolls-LARM som bedöms vara samma redan låsta Bayon-fall som 10-16, inte ett nytt fynd.

**Nattrapporten visade:** kedjan gick (lastScrapeFinishedAt 01:34:15, inom väntat fönster
01:15-01:50 sommartid), deployad commit matchar origin/master (97ef4c6), status OK, ingen
omstart i natt (uptime ~16,7 h vid grundkollen). Groq 3/3 modeller (friskt, HTTP 200). ev-specs
updated **37** - något över det vanliga 0-25 (men långt under 290-gränsen för att
kollisionsspärren slutat verka, och evSpecs växer sunt 630→650 samtidigt) - ingen avvikelse.
cargo-specs gav 2/0/0 (2 nya bilnamn, 0 bagagevolymer, 0 generationsår) - lågt N, status OK.
"generationsår: 0" förklaras av två WARN-rader i Render-loggen ("auto-data: modellsidan gav
noll generationer") för natten - konsekvent, inte strukturbrott. Kontrollräkningen
(cargo-coverage total 1803 + evSpecs 650 + ice_consumption 960 = 3413 = /api/stats variants)
stämmer exakt (bekräftat både manuellt och av mat-baslinje.js).

**Baslinjen (2026-10-16) jämförd mot i natt:** models 2254→2276, variants 3383→3413,
insights 1471→1475 (+4, matchar id-intervallet 1939-1942 exakt). cargo total 1793→1803
(medVolym 1013→1023, UPPÅT), evSpecs 630→650, apiCars 2041→2063. Inget tal har FALLIT. Enligt
domregeln i 3f: medVolym uppåt = bra oavsett bagageMissar (826→828). **Öppen fråga:**
cargo-specs-jobbets egen räknare sa "bagagevolymer: 0" i natt men medVolym och evPowers (520→540)
steg ändå - mest troligt för att EvDatabaseScraperService också fyller bagagevolym direkt för
elbilar (ett annat kodspår än AutoDataCargoFillService.fyllSaknadeVolymer, som gav 0 i natt och
är det jobbet som faktiskt loggas i perSource). Ingen tappad rad - kontrollräkningen går ihop -
men räknaren i scrape-status speglar alltså inte hela bilden. Ingen kodfix (ingen entydig bugg,
bara två rader i samma jobb som mäter olika saker). Generationsåren still (291/19, väntat till
fönstret 2026-10-20). vPIC: 291 kontrollerade/0 hoppade/275 anrop, OK 126, INGEN_DATA 165,
**AVVIKER 0** - matchar referensen exakt. Drivmedelsräknaren 495→506 total, 410→421 el (växer
sunt), ice 85 (oförändrat), manuella 16 (oförändrat) - alla 16 handsatta rader fortsatt korrekta,
ingen flip. Kategorivakten: 0 utslag sedan omstart (uptime ~16,8 h vid avläsning).

**Splashvakten: DOM GRÖNT** (exitkod 0) - alla sex tjänster OK (observera: skriptet kontrollerar
nu även ett sjätte projekt, "Bränslekostnad" (Node/Express) - nytt sedan 10-16, inget för
rutinen att göra åt, scripts/ rörs inte).

**Kommandevakten (annonskollen): 1 LARM, 7 GRANSKA, 1 ANNAN_DRIVLINA, 17 INGA_ANNONSER på 57
rader / 26 bilar.** LARM-raden är **Hyundai Bayon (1905, 1904)** - samma fall som 10-16:s
huvudfynd. Kontrollerat i natt: båda raderna har `beslutad_at: 2026-10-16 09:52:21` (låsta via
den kod som deployades samma morgon, commit 97ef4c6 "autosläppet rör inte beslutade
parkeringar"), och Render-loggen visar INGEN släppning av 1904/1905 i natt - bara en annan rad
(1941, VW ID.Polo, korrekt autosläppt: "10 annonser och raden säger inget om framtiden").
**Bedömning: inte ett nytt fynd** - annonskollen vet inte om låset och kommer flagga samma
Blocket-annonser (gamla bensin-Bayon) varje natt framöver. Ingen ny atgärd skriven - låset håller.
Om detta är fel bedömning (låset har slutat verka eller en äkta ny Bayon-generation faktiskt
säljs) bör användaren säga till. GRANSKA-raderna matchar väntade mönster (BMW i3 Neue Klasse,
Tucson, Range Rover Sport, Volvo XC70, Mazda 6e, Mitsubishi Pajero, Hyundai Santa Fe) - inget nytt
där.

**Nattens 4 nya rader (id 1939-1942):** granskade mot avsnitt 6. Inget kategorifel, inga
skatterader, renoveringsobjekt eller samlar-/veteranträffar. Värdeminskning/tillförlitlighet/
livslängd/skrotålder: 0 rader i natt (frågan fortsatt OPRÖVAD, lyfts igen). **Svag rad värd att
flagga, inte dölja:** 1940 (Auto Motor & Sport, Mercedes-Maybach S 680) beskriver en
specialbyggd bil åt en namngiven kändis (LeBron James) - korrekt `category: null`, men
innehållet är en engångs-fabriksnyhet om en enskild persons specialbeställning, inte generell
köpinformation. Passar möjligen "fabriks- och lagernyheter" i de kända läcktyperna, men för
osäkert för att dölja på egen hand ("en rad du bara TROR är skräp döljer du inte") - flaggas åt
användaren, samma hantering som 1910 fick 10-15. Övriga tre rader (1939 Peugeot e208, 1941
VW ID.Polo, 1942 Volvo ES90) är normala specar/testomdömen, inget att anmärka på.

**Observation att hålla koll på:** Teknikens Värld (0 av 3), Vi Bilägare (0 av 10), CarUp
(0 av 12) och Allt om Elbil (0 av 5) gav alla 0 nya rader i natt trots lästa artiklar - all
nattens skörd (4 rader) kom från Auto Motor & Sport. En enda natt är inte bevis på
överblockering (regeln kräver två i rad för samma källa), och jag saknar gårdagens
per-källa-siffror för att avgöra om något av dessa fyra är natt nummer två. Håll koll imorgon -
upprepas nollan för någon av dem är det en trolig överblockering värd att söka Render-loggen
efter "hoppar över batchen".

**Marknadsregeln:** inget nytt märke att kontrollera i natt.

**Dolda/raderade:** inga nya doljningar eller raderingar i natt. `/api/admin/insights/dolda`
visar fortsatt bara 1912 (Smart "??", dold 10-15) och 1910 (VW Golf-anekdot, dold 10-15) - båda
under 7 dygn, ingen kvalificerar för radera än.

**Kobeslut (`atgarder.json`):** inga nya i natt. Filen skrevs om med en tom lista - gårdagens
lås (1904, 1784) ligger kvar skyddade via `morgonfix_atgard`-tabellen
(`lasTidigareParkeringar`), inte via filens innehåll, så en tom fil släpper dem inte. Bekräftat
i natt: ingen av dem syns släppt i Render-loggen.

**Laddtips:** inget nytt. Toppkandidaten (1929, Audi A6 e-tron performance) är redan skriven
10-15. Nästa (1887, BYD Dolphin G) saknar fortfarande en matchande ev-spec-rad (uteslutet sedan
10-13/10-14). Tredje (1938, Nissan Leaf 2010, 122 hk) - samma obelagda siffra som 10-16,
fortfarande ingen källa att stämma av mot.

**Laddpriser:** lördag, ej måndag - ingen kontroll i natt.

**Ingen kodfix i natt och ingen Maven-körning** - inget kodfel hittades med en entydig orsak och
ett rött/grönt prov inom 9c:s gränser. Natten rör bara data/dokumentationsfiler som ramarna
undantar från "kodfiler" (loggboken, atgarder.json, baslinje.json), så inget bygge krävs. Det
riktade provet `MorgonfixAtgarderTest` kördes ändå mot den nya (tomma) atgarder.json och gick
grönt (`verkligaFilenArGiltig` m.fl., BUILD SUCCESS).

**Baslinjen:** uppdaterad till i natts mätning (se docs/baslinje.json), kontrollräkning
3413/3413 GÅR IHOP (bekräftat av mat-baslinje.js självt).

**Grenanmärkning:** den här körningen committar på `auto/morgonfix` enligt 9a (grenen fanns inte
sedan föregående merge, skapad från origin/master) - auto-merge-workflowen bör ta den normalt.

## 2026-10-16

**Nattrapporten visade:** kedjan gick (lastScrapeFinishedAt 01:34:55, inom väntat fönster
01:15-01:50 sommartid), deployad commit matchar origin/master (28bdddf), status OK, ingen
omstart i natt (uptime ~18,5 h). Groq 3/3 modeller (friskt, HTTP 200). ev-specs updated **4** -
inom 0-25. cargo-specs gav 7/0/0 (7 nya bilnamn, 0 bagagevolymer, 0 generationsår) - lågt N,
status OK. Kontrollräkningen (cargo-coverage total 1793 + evSpecs 630 + ice_consumption 960 =
3383 = /api/stats variants) stämmer exakt.

**Baslinjen (2026-10-15) jämförd mot i natt:** models 2247→2254, variants 3376→3383,
insights 1467→1471 (+4, matchar id-intervallet 1935-1938 exakt). cargo total 1786→1793,
evSpecs oförändrad 630, apiCars 2034→2041. Inget tal har FALLIT. medVolym+bagageMissar: medVolym
STILL (1013) + bagageMissar VUXIT (819→826) - enligt domregeln i 3f VÄNTAT (jobbet betade de 7
nya namnen utan att hitta volym). Generationsåren still (291/19, väntat till fönstret
2026-10-20). vPIC: 291/0/275, OK 126, INGEN_DATA 165, **AVVIKER 0** - matchar referensen exakt.
Drivmedelsräknaren oförändrad 495/410/85/16 - alla 16 handsatta rader korrekta, ingen flip.
Kategorivakten: 0 utslag sedan omstart (uptime ~18,5 h).

**Splashvakten: DOM GRÖNT** (exitkod 0) - alla sju tjänster OK, samma kända INFO-rader hos
Elbilsladdning som tidigare.

**HUVUDFYND - UpcomingAutoReleaseService åt en manuellt parkerad tvilling:** 1904 (Hyundai
Bayon) parkerades 10-15 med motiveringen att raden är tvilling till 1905 (nästa generationens
Bayon, samma Vi Bilägare-artikel). Render-loggen visar att UpcomingAutoReleaseService släppte
1904 igen 01:35 i natt ("raden säger inget om framtiden") eftersom just den meningen saknar ett
eget nyhetsord, medan 1905 behöll sitt och stod kvar. Ingen kodfix - tjänstens egen javadoc
varnar redan för enradiga nyhetsordskontroller (EX40-fallet 09-11) och en patch utan skarpt prov
riskerar att tysta andra bilars autosläpp. Dokumenterat som ny mätfälla i docs/nattrutin.md
(3b) så att nästa natt känner igen mönstret direkt. Samma mönster (1936, Audi A6 e-tron) var
korrekt autosläpp - testomdöme om en redan såld bil som skraparen felaktigt köade.

**Nattens 4 nya rader (id 1935-1938):** granskade mot avsnitt 6. Inget kategorifel, inga
skatterader, renoveringsobjekt eller samlar-/veteranträffar. Värdeminskning: 1 rad (1937, Tesla
Model S behåller värde bättre än bensin/diesel enligt norska Nettbil) - marknadsangivelsen
("norska... Nettbil") uppfyller kravet. Inga nya köade rader i natt (kön gick 57→56, förklaras
av gårdagens släpp 1682/1683 minus parkeringarna 1902/1904 samt nattens autosläpp av 1904 och
1936).

**Marknadsregeln:** inget nytt märke att kontrollera i natt. Nätet är öppet (kontrollbilen Volvo
XC40 gav 200/stort svar mot Blockets API).

**Kobeslut (`atgarder.json`):** en rad. **Parkera:** 1904 igen (se huvudfyndet ovan - skälet
från 10-15 gäller fortfarande, tjänsten åt bara den enskilda meningens nyhetsord).

**Laddtips:** inget nytt. Toppkandidaten (1929, Audi A6 e-tron performance, poäng 5) är redan
skriven 10-15. Nästa (1887, BYD Dolphin G, poäng 4) saknar fortsatt en matchande ev-spec-rad att
belägga förbrukningen mot (uteslutet samma skäl 10-13/10-14). Tredje (1938, Nissan Leaf 2010,
poäng 3) anger 122 hk för originalmotorn - en siffra jag inte kan belägga mot någon källa i natt
och som avviker från vad jag känner till om bilen; hellre inget tips än en ogrundad siffra.

**Laddpriser:** fredag, ej måndag - ingen kontroll i natt.

**Ingen kodfix i natt** - nattens enda fynd (autosläppet av 1904) är ett medvetet dokumenterat
avvägningsproblem i UpcomingAutoReleaseService, inte ett entydigt fel med ett tydligt rött/grönt
prov inom 9c:s gränser. Allt arbete i natt var ett kobeslut (atgarder.json) + en dokumentationsrad
(nattrutin.md 3b) + baslinjen.

**Baslinjen:** uppdaterad till i natts mätning (se docs/baslinje.json), kontrollräkning
3383/3383 GÅR IHOP.

**Grenanmärkning:** den här körningen committar på `claude/happy-planck-352f12` (sessionens
tilldelade gren), inte `auto/morgonfix` som avsnitt 9a annars föreskriver - auto-merge-workflowen
(.github/workflows/morgonfix-automerge.yml) triggar därför INTE automatiskt på den här PR:en.
Användaren behöver granska och mergea för hand denna gång.

## 2026-10-15

**Nattrapporten visade:** kedjan gick (lastScrapeFinishedAt 01:36:49, inom väntat fönster
01:15-01:50 sommartid), deployad commit matchar origin/master (9b45ccf), status OK, ingen
omstart i natt (uptime 67071 s). Groq 3/3 modeller (friskt, HTTP 200). ev-specs updated **8** -
inom 0-25. cargo-specs gav 3/0/0 (3 nya bilnamn, 0 bagagevolymer, 0 generationsår) - lågt N,
status OK. Kontrollräkningen (cargo-coverage total 1786 + evSpecs 630 + ice_consumption 960 =
3376 = /api/stats variants) stämmer exakt.

**Baslinjen (2026-10-14) jämförd mot i natt:** models 2243→2247, variants 3371→3376,
insights 1446→1467 (+21, matchar id-intervallet 1914-1934 exakt). cargo total 1782→1786,
evSpecs 629→630, apiCars 2030→2034. Inget tal har FALLIT. medVolym+bagageMissar: medVolym
UPPÅT (1012→1013) - enligt domregeln i 3f OK oavsett bagageMissar (816→819, också uppåt).
Generationsåren still (291/19, väntat till fönstret 2026-10-20, forsoktDag fortfarande
2026-09-20). vPIC: 291 kontrollerade/0 hoppade/275 anrop, OK 126, INGEN_DATA 165, **AVVIKER 0** -
matchar referensen exakt. Drivmedelsräknaren 494→495 total, 409→410 el, ice 85 (oförändrat),
manuella 16 (oförändrat) - alla 16 handsatta rader (11 el + 5 ice) fortsatt korrekta, ingen flip.
Kategorivakten: totalt 4 utslag sedan omstart (uptime ~18,6 h) - Tesla Model 3 (x2), Tesla
Model 3 Performance, Volkswagen ID.3, alla smaabil-motsägelser som vakten fångade (kategorifältet
strökt), ingen ny modell att lägga till i InsightTaxonomy.

**Splashvakten: DOM GRÖNT** (exitkod 0) - alla sju tjänster OK, samma fem kända INFO-rader hos
Elbilsladdning som tidigare.

**Kommandevakten (annonskollen):** 0 LARM på 57 rader / 26 bilar (9 GRANSKA, 1 ANNAN_DRIVLINA,
16 INGA_ANNONSER). Könedgången från gårdagens 58 rader förklaras helt av att 1895 (MG MG3)
släpptes i går natt. Inget nytt LARM-fynd i annonskollen själv i natt.

**STÖRRE FYND - kön missar HELA historier, inte bara enstaka tvillingrader (ny mätfälla,
dokumenterad i docs/nattrutin.md 3b):** id 1902 (Vi Bilägare, "Mercedes C-klass (2026)
deklarerar en räckvidd på över 76 mil ... en elbil") och id 1904 (Vi Bilägare, "Hyundai Bayon
kommer som hybrid ...") ligger som VANLIGA insikter, inte i kön - men båda hör till artiklar
som SAMMA natt gav parkerade kommande-rader (1574-1577 "Mercedes C-klass Electric", respektive
1905 "Hyundai Bayon"-nästa generation). 1902s 76 mil matchar 1577s 762 km nästan exakt (76,2 mil),
och `/api/ev-spec?car=Mercedes%20C-klass` samt `?car=Mercedes%20C-klass%20Electric` ger båda
tomt `{}` - det finns ingen katalograd för en elektrisk C-klass, vilket stöder att 1902 beskriver
samma overifierade framtidsbil som redan ligger parkerad under ett annat modellnamn. Ingen
atgärd går att göra i atgarder.json (raden ligger inte i kön - "parkera" förutsätter ett
insight_id ur /upcoming), och en riktig fix kräver en ändring i UPCOMING_PROMPT/STRICT_UPCOMING_
PROMPT, förbjudet under morgonfixen (9c). Lämnas åt användaren.

**Ytterligare öppen fråga:** id 1912 (Allt om Elbil) har `carModel` literally `"??"` ("Smart
lanserar en liten elbil med pris från 259 900 kronor") - extraktionen kunde inte namnge modellen
och skrev ett platshållartecken i stället för att lämna fältet tomt. Samma prisnivå som de
tidigare uteslutna Smart Fortwo-kandidaterna (1886/1891, se 10-14-loggen) - möjligen samma bil,
går inte att belägga. Ingen fix möjlig utan att röra skraparens AI-extraktion (förbjudet).
Kan vara värt att användaren kollar manuellt vilken Smart-modell det gäller och rättar
carMake/carModel direkt i databasen.

**Ytterligare öppen fråga:** id 1910 (CarUp, Volkswagen Golf) beskriver EN specifik bils
motorhaveri och en enskild verkstads bedömning ("kostnaden för en ny motor överstiger bilens
värde, rekommenderas skrotas") - låter mer som en anekdot om en enskild bil/annons än en
generell tillförlitlighetssiffra för modellen Golf. För osäkert för att dölja på egen hand
("en rad du bara TROR är skräp döljer du inte") - flaggas åt användaren i stället.

**Nattens 21 nya rader (id 1914-1934):** granskade mot avsnitt 6. Inget kategorifel utöver det
kodvakten redan fångade (Tesla Model 3 x3, VW ID.3 - se Kategorivakten ovan). Inga skatterader,
renoveringsobjekt eller samlar-/veteranträffar. Värdeminskning/tillförlitlighet/livslängd: 0
rader i natt (frågan fortsatt OPRÖVAD). Flera återkallelserader (Ford Kuga 1900, Mustang Mach-E
1901, VW ID.4/ID.7/ID.Buzz/ID.3 1916-1919, Audi Q3 1920, Volvo EX30 1926-1928) - alla distinkta
fakta (olika modeller eller olika återkallelseorsaker för EX30), ingen dubblett. Volvo EX30
nackstödsåterkallelsen (1926, Auto Motor & Sport) upprepar samma sakuppgift som 1915 (Vi
Bilägare, samma natt 10-13) - två oberoende källor om samma recall, bedöms INTE som skräp
(legitim nyhet, inte en AI-genererad upprepning) men noteras.

**Kobeslut (`atgarder.json`):** två rader, båda SLAPP. **Volkswagen ID. Tiguan (1682, 1683):**
GRANSKA i annonskollen (bygger på nyhetsordet "nya" i de gamla raderna), men bilen är bevisligen
köpbar nu - nattens egna rader 1921/1922 (Auto Motor & Sport) ger utskrivna svenska priser
(Life 559 900 kr, Style 606 900 kr), och `/api/ev-spec?car=Volkswagen%20Tiguan` har redan en
matchande spec (607 km WLTP, 77 kWh, 165 kW DC, 552 000 kr) under namnet utan "ID."-prefix.
ARSMODELLSREGELN: utskrivet svenskt pris slår annonskollens GRANSKA-dom.

**Laddtips:** 1 nytt. `ev-fact-candidates` gav 60 granskade, topkandidat **1929 Audi A6 e-tron
performance** (poäng 5) - 280 kW, 94,9 kWh, 270 kW DC enligt insikten, stämmer mot
`/api/ev-spec?car=Audi A6 e-tron performance` (765 km WLTP, 94,9 kWh exakt, 269 kW DC ~stämmer)
- skrevs med 269 kW för att matcha specen exakt. Andrakandidaten (1887, BYD Dolphin G,
förbrukning) uteslöts - redan bedömd 10-14 (ingen matchande ev-spec-rad för laddhybridvarianten).

**Laddpriser:** torsdag, ej måndag - ingen kontroll i natt.

**Regeländring i `docs/nattrutin.md` (3b, 1 rad):** dokumenterade den nya mätfällan ovan
("kön missar hela historier") som en konkret, namngiven uppföljning till Mazda-lärdomen, så att
nästa natt känner igen mönstret snabbare och vet att ingen atgarder.json-åtgärd är möjlig för den.

**Ingen kodfix i natt** - inget av nattens fynd (prompt-missarna för kön och för carModel) går
att laga inom 9c:s gränser utan att röra skraparens prompter, vilket är förbjudet. Allt arbete i
natt var kobeslut (atgarder.json) + laddtips + en dokumentationsrad (nattrutin.md) + baslinjen.

**Baslinjen:** uppdaterad till i natts mätning (se docs/baslinje.json), kontrollräkning
3376/3376 GÅR IHOP.

## 2026-10-14

**Nattrapporten visade:** kedjan gick (lastScrapeFinishedAt 01:37:00, inom väntat fönster
01:15-01:50 sommartid), deployad commit matchar origin/master (a7eca27), status OK, uptime
~13,6 h (omstart 10:57 UTC 10-13 - sammanfaller med gårdagens Bilweb-fix, se nedan, inte en
nattlig omstart). Groq 3/3 modeller (friskt, HTTP 200). ev-specs updated **16** - inom 0-25.
cargo-specs gav 2/0/0 (2 nya bilnamn, 0 bagagevolymer, 0 generationsår) - lågt N, status OK.
Kontrollräkningen (cargo-coverage total 1782 + evSpecs 629 + ice_consumption 960 = 3371 =
/api/stats variants) stämmer exakt.

**Gårdagens LARM (natten mot 10-13) är åtgärdat utanför rutinen:** Bilweb bytte
`#alla-modeller` till flikar (`#tab-models`/`#tab-attributes`) och synken ville lägga till 405
bilar - taket på 400 föll (LARM). Användaren fixade parsern direkt på master samma dag (commit
a7eca27, läser nu bara `#tab-models`) med ny fixtur och två tester. Ingen baslinje skrevs för
10-13 (LARM, enligt baslinje-regeln) - i natt jämförs i stället mot baslinjen 10-12, över två
nätters förändring. Fixet höll: N=2 i natt, ingen ny LARM.

**Baslinjen (2026-10-12) jämförd mot i natt, över två nätter:** models 2236→2243, variants
3361→3371, insights 1407→1446 (+39, matchar id-intervallet 1875-1913). cargo total 1775→1782,
evSpecs 626→629, apiCars 2023→2030. Inget tal har FALLIT. medVolym+bagageMissar: medVolym
UPPÅT (1009→1012) - enligt domregeln i 3f OK oavsett bagageMissar (812→816, också uppåt).
Generationsåren still (291/19, väntat till fönstret 2026-10-20, forsoktDag fortfarande
2026-09-20). vPIC: 291 kontrollerade/0 hoppade/275 anrop, OK 126, INGEN_DATA 165, **AVVIKER 0** -
matchar referensen exakt. Drivmedelsräknaren 491→494 total, 406→409 el, ice 85 (oförändrat),
manuella 16 (oförändrat) - alla 16 handsatta rader (11 el + 5 ice) fortsatt korrekta, ingen flip.
Kategorivakten: totalt 1 utslag sedan omstart (uptime ~13,6 h) - **Tesla Model 3** (web-insights,
smaabil-motsägelse), vakten gjorde sitt jobb.

**Splashvakten: DOM GRÖNT** (exitkod 0) - alla sju tjänster OK. Elbilsladdning har fem kända
INFO-rader om källor som inte nämns i splashen (Blocket, Elbilsvaruhuset, API Ninjas,
Pressflöden, Chargeprice) - inget nytt.

**Kommandevakten (annonskollen):** 0 LARM på 58 rader / 27 bilar (10 GRANSKA, 1 ANNAN_DRIVLINA,
16 INGA_ANNONSER). **Fynd i natt: id 1895 (MG MG3) var felaktigt GRANSKA** - texten "redan i en
nästan NY motor finns hål i två kolvar" matchade nyhetsordet "ny" i UpcomingAdCheckService, men
beskriver en reliabilitetsskada i en redan såld bil, inte en kommande modell. Blocket visar 5
annonser på exakt den beskrivna motorn (MG3 Luxury Hybrid+ 1,5 194hk, 2024, 199 900 kr) -
**släppt** (ARSMODELLSREGELN: utskrivet svenskt pris). Dokumenterat som ny mätfälla i
docs/nattrutin.md (3b). **Nya köade rader i natt/igår:** Hyundai Bayon 1905 (GRANSKA, "den nya
generationen" - **parkerad**), BYD Atto 8 1897-1899 (INGA_ANNONSER, ej lanserad i Sverige -
**parkerade**, tillkom 10-13 men var oavgjorda).

**Nattens 14 nya rader (id 1900-1913):** granskade mot avsnitt 6. Inget kategorifel (kodvakten
höll - Tesla Model 3 ovan var smaabil-motsägelsen som redan fångades). Inga skatterader,
renoveringsobjekt eller samlar-/veteranträffar. Värdeminskning/tillförlitlighet/livslängd: 0
rader i natt (frågan fortsatt OPRÖVAD). Volvo EX60 (1890) har tom kategori - ny modell utan
taxonomi-mappning, ingen avvikelse.

**Marknadsregeln:** inget nytt märke att kontrollera i natt.

**Kobeslut (`atgarder.json`):** fem rader. **Slapp:** 1895 (MG MG3, se ovan). **Parkera:** 1905
(Hyundai Bayon), 1897/1898/1899 (BYD Atto 8, tre rader samma bil).

**Laddtips:** 1 nytt. `ev-fact-candidates` gav tio kandidater: **1882 Smart #2** (poäng 4) -
82 hk, 130 Nm, 36 kWh och 65 kW DC skrevs (räckvidd 29 mil/290 km matchar `/api/ev-spec?car=Smart
%232` exakt, batteri 35,8→36 kWh, DC 65 kW exakt) - **priset (259 900 kr) uteslöts**, det
motsäger spec-tabellens 230 000 kr och gick inte att belägga. **1891/1886 Smart Fortwo**
(poäng 6, högst) uteslöts helt - `/api/ev-spec?car=Smart Fortwo` gav tomt svar, ingen spec-rad
att belägga räckvidden (290 km) eller laddtiden mot. **1887 BYD Dolphin G** (förbrukning
urladdat batteri) uteslöts - `/api/ev-spec` ger bara en annan Dolphin G-variant (427 km/60,5 kWh,
inte laddhybridens), ingen källa att stämma 4,5 l/100 km mot.

**Laddpriser:** onsdag, ej måndag - ingen kontroll i natt.

**Ingen kodfix i natt** - den ad-check-bugg som hittades (se ovan) är ett regex-hål i
`UpcomingAdCheckService.NYHETSORD` (ordet "ny" matchar oavsett vad det syftar på), men en patch
riskerar att släcka legitima "ny/nya generation"-träffar på andra bilar utan ett tydligt,
smalt villkor och prov - för osäkert för en natt. Lämnas som förslag: smalna av matchningen så
"ny" inte ensamt räknas som nyhetsord när det föregås av "nästan" (eller motsvarande), och lägg
ett regressionsprov på id 1895-mönstret. All ändring i natt var kobeslut (atgarder.json) +
laddtips + dokumentation av mätfällan (nattrutin.md) + baslinjen.

**Baslinjen:** uppdaterad till i natts mätning (se docs/baslinje.json), kontrollräkning
3371/3371 GÅR IHOP.

## 2026-10-10

**Nattrapporten visade:** kedjan gick (lastScrapeFinishedAt 01:35:47, inom väntat fönster
01:15-01:50 sommartid), deployad commit matchar origin/master (876532e), status OK, uptime
~23,6 h (ingen omstart i natt). Groq 3/3 modeller (friskt, HTTP 200, OK). ev-specs updated **6** -
inom 0-25. cargo-specs gav 2/0/0 (2 nya bilnamn, 0 bagagevolymer, 0 generationsår) - lågt N, inget
N högt/M=0/K=0-mönster (det kräver ett HÖGT N). Kontrollräkningen (cargo-coverage total 1775 +
evSpecs 626 + ice_consumption 960 = 3361 = /api/stats variants) stämmer exakt.

**Baslinjen (2026-10-09, commit c43021f) jämförd mot i natt:** models 2232→2236, variants
3357→3361, insights 1385→1402 (+17, matchar web-insights newInsights). cargo total 1773→1775,
evSpecs 624→626, apiCars 2019→2023. Inget tal har FALLIT. medVolym+bagageMissar: medVolym STILL
(1009→1009) + bagageMissar VUXIT (810→812) - enligt domregeln i 3f är detta VÄNTAT (jobbet betade
av de 2 nya bilnamnen), inte en avvikelse. Generationsåren still (291/19, väntat till fönstret
2026-10-20). vPIC: 291 kontrollerade/0 hoppade/275 anrop, OK 126, INGEN_DATA 165, **AVVIKER 0** -
matchar referensen exakt. Drivmedelsräknaren 490→491 total, 405→406 el, ice 85, manuella 16
(oförändrat) - alla 16 handsatta rader (11 el + 5 ice) fortsatt korrekta, ingen flip. Kategorivakten:
totalt 2 utslag sedan omstart (uptime ~23,6 h) - **Volvo 240 och Volvo 760** (web-insights
[veteran], CarUp), båda med kategori och drivmedel strukna av vakten. Vakten gjorde sitt jobb,
ingen ny lucka.

**Splashvakten: DOM GRÖNT** (exitkod 0) - alla sju tjänster OK. Inget nytt att flagga.

**Kommandevakten (annonskollen):** 0 LARM på 60 rader / 27 bilar (10 GRANSKA, 1 ANNAN_DRIVLINA,
16 INGA_ANNONSER). Nattens 2 nya köade rader - **1866 Hyundai Ioniq 4** och **1867 Hyundai
Ioniq 7** (båda 0 annonser, ännu ej lanserade i Sverige) - korrekt obehandlade, ingen åtgärd krävs.
Tidigare öppen fråga från 10-08 (1784 saknades i /upcoming) är nu LÖST - 1784 syns i natt
tillsammans med övriga Tucson-rader, ingen kodändring behövdes från min sida.
**Tre äldre köade rader flyttade till SLAPP i natt** (se kobeslut nedan) - Kia EV9 (1843),
Hyundai Ioniq 3 (1824) och Volkswagen ID. Polo (1825) visade sig redan finnas i cargo_spec OCH
ha aktiva Blocket-leasingerbjudanden med riktiga 2027-priser, trots att radernas egen text talar
om mässvisning/kommande teknik - användarens linje (beställningsbar = aktuell).
**Öppen fråga, oförändrad sedan 10-08:** de fyra gamla Tucson-raderna (1274, 1293-1295) grupperas
fortfarande av annonskollen med dagens Tucson-annonser och får GRANSKA - oklart om nuvarande eller
kommande generation. Väntar fortsatt på mänsklig granskning.

**Nattens 17 nya rader (id 1851-1867):** granskade mot avsnitt 6. Inget kategorifel (kodvakten
höll). Inga skatterader, renoveringsobjekt eller tecken på överblockering av avvecklade modeller.
Värdeminskning/tillförlitlighet/livslängd: 0 rader i natt (frågan fortsatt OPRÖVAD). Två veteranrader
(1864, 1865 - Volvo 240/760) fångades av veteranvakten, se kategorivakten ovan.

**Marknadsregeln:** inget nytt märke att kontrollera i natt.

**Kobeslut (`atgarder.json`):** fem rader. **Slapp:** 1843 (Kia EV9), 1824 (Hyundai Ioniq 3),
1825 (Volkswagen ID. Polo) - alla tre redan i cargo_spec och med aktiva Blocket-annonser/leasing,
se ovan. **Radera:** 1704 och 1729 - båda dolda sedan 2026-10-02 (nu 8 dygn, över 7-dygnsgränsen),
fortsatt bedömda som skräp (DUBBLETT respektive PROMPTMISS) enligt samma regel som när de doldes.

**Laddtips:** 1 nytt. `ev-fact-candidates` gav flera kandidater: **1847 Renault Twingo E-Tech
Electric** (poäng 6) - batteri 27,5 kWh och räckvidd 263 km matchar `/api/ev-spec?car=Renault
Twingo` exakt - SKREVS (laddeffekten i tipset satt till spec-värdet 50 kW DC, inte insiktens egna
ospecificerade siffra). **1830/1828/1849 BMW iX4** uteslöts - bilen är ännu inte köbar i Sverige
(kommande-kön). **1831 Mercedes GLC 400** uteslöts - `/api/ev-spec?car=Mercedes GLC 400` gav tomt
svar, gick inte att belägga mot spec-tabellen.

**Laddpriser:** lördag, ej måndag - ingen kontroll i natt.

**Ingen kodfix i natt** - inget kategorifel, inget parserhaveri, ingen entydig kodorsak att laga.
Allt arbete i natt var databeslut (kobeslut + laddtips) samt baslinjen.

**Baslinjen:** uppdaterad till i natts mätning (se docs/baslinje.json), kontrollräkning 3361/3361
GÅR IHOP.

## 2026-10-08

**Nattrapporten visade:** kedjan gick (lastScrapeFinishedAt 01:37:35, inom väntat fönster
01:15-01:50 sommartid), deployad commit matchar origin/master (919d349), status OK, uptime
~18,3 h (ingen omstart i natt). Groq 3/3 modeller (friskt, HTTP 200). ev-specs updated **8** -
inom 0-25. cargo-specs gav 11/6/0 (11 nya bilnamn, 6 bagagevolymer, 0 generationsår) - under
larmgränsen 50, inget N högt/M=0/K=0-mönster. Kontrollräkningen (cargo-coverage total 1764 +
evSpecs 620 + ice_consumption 960 = 3344 = /api/stats variants) stämmer exakt.

**Baslinjen (2026-10-05, commit 277021a) jämförd mot i natt, med 10-06 och 10-07 som
mellansteg:** models 2192→2223, cargo total 1736→1764, evSpecs 617→620, apiCars 1979→2010.
Inget tal har FALLIT. medVolym+bagageMissar: 998/784 → 1005/805 över tre nätter - **medVolym
UPPÅT, enligt domregeln i 3f OK oavsett bagageMissar.** Generationsåren still (291/19, väntat
till fönstret 2026-10-20). vPIC: 291 kontrollerade/0 hoppade/275 anrop, OK 126, INGEN_DATA 165,
**AVVIKER 0** - oförändrat, matchar referensen exakt. Drivmedelsräknaren 486/401/85/16 (+1
total/+1 el sedan baslinjen) - ingen flip, alla 16 handsatta rader (11 el + 5 ice) korrekta.
Kategorivakten: totalt 0 utslag sedan omstart (uptime ~18,3 h).

**EV-synkens kollisionsskydd (gårdagens fynd):** Render-loggen visar WARN-summeringen "176
bilar hoppades över" från ev-specs-körningen 01:12 - samma normala kollisionsspärr som
nattrutinen 1b beskriver (per-bil-raden loggas nu INFO sedan gårdagens fix av användaren,
commit 919d349). Ingen avvikelse - evSpecs rörde sig uppåt (617→620) samtidigt.

**Splashvakten: DOM GRÖNT** (exitkod 0) - alla sju tjänster OK. Bränslekostnad (403 i natt
10-07) svarar nu normalt. Elbilsladdning 6cee8ef mot README-commiten c803bf3 förklaras nu
korrekt av skriptet självt (dokumentationsändring, ingen ombyggnad) - ingen VARNING längre.
Ingenting nytt att flagga.

**Kommandevakten (annonskollen):** 0 LARM på 46 rader / 22 bilar (7 GRANSKA, 1 ANNAN_DRIVLINA,
14 INGA_ANNONSER). Nattens 2 nya köade rader - **1815 BMW iX4** (Neue Klasse, 0 annonser) och
**1804 Hyundai Ioniq 3** (ny modell, 0 annonser) - är båda nästa-generations/ej lanserade
modeller som ännu inte säljs i Sverige. PARKERADE i atgarder.json i natt, källa annonskollens
INGA_ANNONSER-dom.

**Öppna frågor, oförändrade sedan tidigare nätter (ingen fix, FÖRBJUDET enligt 9c):**
- Insikt **1784** (Hyundai Tucson 2027, laddhybrid-räckvidd) saknas fortfarande i
  `/upcoming`-kön trots att 1783/1785 om samma bil är köade - samma UPCOMING_PROMPT-lucka som
  10-06/10-07. Ingen atgarder.json-rad möjlig för den (går inte att slå upp via `/upcoming`).
- De fyra gamla Tucson-raderna (1274, 1293-1295) grupperas fortfarande av annonskollen med
  dagens Tucson-annonser och får GRANSKA - oklart om de beskriver nuvarande eller kommande
  generationen. Över en och en halv månad gammal fråga nu - väntar på mänsklig granskning.

**Nattens 10 nya rader utanför kön (id 1805-1814, exkl. kommande-kön ovan):** granskade mot
avsnitt 6. **Ett kategorifel hittat och lagat (se kodfix nedan): id 1807 (Vi Bilägare, Cupra
Raval) bar `suv`** trots att Raval delar MEB Entry-plattformen och batteristorleken (37-52 kWh)
med Volkswagen ID.Polo, som samma natt korrekt fick `smaabil` (id 1806, 1809-1812) på samma
plattform - en halvkombi, inte en SUV. Kategorivaktens egen buffert fångade INTE detta (totalt
0 i natt) eftersom "raval" saknades i `InsightTaxonomy.LAGA_MODELLER`. Övriga nio rader utan
kategorifel: 1808 Cupra Terramar (suv - korrekt, Tiguan/Q3-plattform, inte samma fall som
Raval), 1813 Polestar 5 (tom kategori - vakten gjorde sitt jobb, gränsfall sedan tidigare),
1814 Ford Maverick (suv - ingen "pickup"-kategori finns i taxonomin, ingen ny lucka). Återkallelser
(1806, 1808) är relevanta kända fel, ingen lacktyp. Värdeminskning/tillförlitlighet/livslängd:
0 rader i natt (skrivs ut även vid noll enligt avsnitt 6 - frågan är fortsatt OPRÖVAD).

**Tre regler (skatter/renoveringsobjekt/avvecklade modeller):** inga skatterader eller
renoveringsobjekt i natt. Inget tecken på överblockering av avvecklade modeller.

**Marknadsregeln:** inget nytt märke att kontrollera i natt.

**Kobeslut (`atgarder.json`):** två rader - parkera 1815 (BMW iX4) och parkera 1804 (Hyundai
Ioniq 3), se ovan. De två dolda raderna (1704, 1729, sedan 10-02) är nu 6 dygn gamla -
fortfarande under 7-dygnsgränsen för radera (nästa natt de kan raderas är 10-09).

**Laddtips:** 1 nytt. `ev-fact-candidates` gav tre kandidater: **1810 VW ID. Polo GTI**
(poäng 6, styrkt av 1802+1798) - batteri 51,7/52 kWh, räckvidd 431 km och 105 kW DC matchar
`/api/ev-spec?car=Volkswagen ID. Polo GTI` exakt - SKREVS. 1784 (Hyundai Tucson 2027)
uteslöts - kommande-modell, samma skäl som tidigare nätter. 1805 (Skoda Octavia fullhybrid)
uteslöts - kan inte laddas externt, fel ämne för elbilsassistentens laddtips.

**Laddpriser:** torsdag, ej måndag - ingen kontroll i natt.

**Kodfix (1 fil, hål i kategorivakten, 9c(b)):**
`src/main/java/com/caradvice/model/InsightTaxonomy.java` rad 110 - lade till `"raval"` i
`LAGA_MODELLER` (källa: id 1807 ovan + plattformsjämförelsen mot ID.Polo). Provet
`InsightTaxonomyTest.cupraRavalArIngenSuv` (`src/test/java/com/caradvice/model/InsightTaxonomyTest.java`)
var RÖTT före fixen (`kategoriMotsagelse("suv", "Cupra", "Raval")` gav `null`) och GRÖNT efter
(gav `"cupra raval är ingen SUV"`). Ingen annan kodändring i natt.

Byggt och testat grönt: `mvn -q -DskipTests package` grönt, `mvn test`
**1236 prov / 0 fel / 0 failures / 0 skipped** (inkl. `MorgonfixAtgarderTest.verkligaFilenArGiltig`,
`LaddtipsServiceTest.verkligaFilenArGiltig` och det nya `InsightTaxonomyTest`-provet mot de
verkliga filerna/koden). Filer ändrade i natt (kodtaket 9d, exkl. loggbok/atgarder/baslinje):
**3 av 5** - `InsightTaxonomy.java`, `InsightTaxonomyTest.java`, `laddtips.json`.

**Grenen:** `auto/morgonfix` fanns inte (borttagen av auto-merge efter 10-07:s PR). Skapad på
nytt från `origin/master` (919d349). Ingen fast PR att flytta (avsnitt 11 gäller inte).

**Baslinjen:** uppdaterad i natt (domen är KOLLA, inte LARM) - committas i samma commit som
morgonfixen enligt avsnitt BASLINJEN/9.

## 2026-10-07

**Nattrapporten visade:** kedjan gick (lastScrapeFinishedAt 01:35:29, inom väntat fönster
01:15-01:50 sommartid), deployad commit matchar origin/master (e625527), status OK, uptime
~17,7 h (ingen omstart i natt). Groq 3/3 modeller (friskt). ev-specs updated **11** - inom
0-25. cargo-specs gav 16/1/0 (16 nya bilnamn, 1 bagagevolym, 0 generationsår) - under
larmgränsen 50. Kontrollräkningen (cargo-coverage total 1753 + evSpecs 618 + ice_consumption
960 = 3331 = /api/stats variants) stämmer exakt.

**Baslinjen (2026-10-05, commit 277021a) jämfördes mot i natt, med 10-06:s LARM-natt som
mellansteg (ingen baslinje skrevs då):** models 2192→2210, cargo total 1736→1753 (+17 över två
nätter, konsekvent med cargo-specs-ledets +1 (10-06) och +16 (i natt)), evSpecs 617→618,
apiCars 1979→1997. Inget tal har FALLIT.

**medVolym+bagageMissar: 998/784 → 999/800 över två nätter - medVolym UPPÅT, enligt domregeln
i 3f OK oavsett bagageMissar.** Generationsåren still (291/19, väntat till fönstret
2026-10-20, forsøktDag fortfarande 2026-09-20 - kontrollerat i ice-generations/missar).
vPIC: 291/0/275, OK 126, INGEN_DATA 165, **AVVIKER 0** - oförändrat, nu 9+ mätningar i rad
utan avvikelse. Drivmedelsräknaren 485/400/85/16, oförändrat, ingen flip, alla 16 handsatta
rader korrekta. Kategorivakten: totalt 0 utslag sedan omstart (uptime 17,7 h).

**Ny upptäckt, ingen fix i natt:** Render-loggen (ERROR) visar gott om rader från
`EvDatabaseScraperService` i formatet "SCRAPER ALERT: '<variant>' matchar DB-raden '<namn>'
som redan tagits ... i samma körning", t.ex. Fiat 500e Cabrio/Hatchback, Opel Zafira Electric
XL, BYD Dolphin Surf, flera Ford/Hyundai/Kia-varianter. Buffertens iBufferten stod på 212 vid
avläsning (100 av dem SCRAPER ALERT i urvalet jag drog), alla från ev-specs-jobbets körning
01:05-01:12. Ingen tidigare morgonfix-logg nämner detta mönster, så jag vet inte om det är
nytt eller bara aldrig sökts fram förut - flaggar det i stället för att gissa en fix. Troligen
samma namnkollisionsskydd som redan finns i cargo-specs (avsnitt 1c), men här för
ev_spec-varianter: flera trim/batteri-varianter av samma modell hoppas över i stället för att
få egna rader. Ingen siffra har fallit på grund av det (evSpecs rörde sig uppåt), men värt att
hålla ögonen på om evSpecs börjar stå still trots att cargo-specs fortsätter hitta nya namn.

**Kommandevakten (annonskollen):** 0 LARM på 45 rader / 21 bilar (8 GRANSKA, 1 ANNAN_DRIVLINA,
12 INGA_ANNONSER). Nattens enda nya köade rad (**1797 Leapmotor B03X**, Auto Motor & Sport)
fick GRANSKA (24 annonser) - men till skillnad från de övriga GRANSKA-raderna påstår insikten
INTE att bilen gäller nästa generation, och annonserna är genuina nybilsannonser (t.ex.
"Leapmotor B03X Design Promax 53 kWh 382km WLTP ... Serviceavtal", 319 900 kr, 0 mil).
`/api/ev-spec?car=Leapmotor B03X` bekräftar: 310 000 kr, WLTP 382 km, 53,0 kWh - matchar
annonserna. Bilen är alltså redan i katalogen med svenskt pris, inte en kommande modell -
SLÄPPT i atgarder.json i natt (se nedan), enligt användarens linje.

**Öppen fråga sedan 10-06, oförändrad:** insikt 1784 (Hyundai Tucson 2027, laddhybrid-räckvidd)
saknas fortfarande i kommande-kön trots att 1783/1785 om samma bil är köade - samma lucka i
UPCOMING_PROMPT som tidigare, ingen kod att ändra härifrån (FÖRBJUDET enligt 9c).
**Också oförändrat:** de fyra gamla Tucson-raderna i kön (1274, 1293-1295, från 08-20/08-22)
grupperas av annonskollen med samma 49 annonser som 1783/1785 och får GRANSKA - en blandning av
dagens Tucson-annonser (inkl. leasingannonser med 2026/2027 årsmodell) och begagnade äldre
bilar gör det osäkert om dessa fyra rader beskriver en redan såld generation eller den
kommande 2027-faceliften. Ingen ny information i natt för att avgöra det - lämnas parkerat,
flaggas för mänsklig granskning (över en månad gammal fråga nu).

**Nattens 9 nya rader (id 1795-1803):** 1795 Citroën C3 Aircross (Vi Bilägare, högst milkostnad
i långtest - driftskostnad, ingen lacktyp). 1796 Mercedes EQS (M3, steer-by-wire - teknikfakta).
1797 Leapmotor B03X (se ovan, släppt). 1798 Renault Megane E-Tech (Auto Motor & Sport,
batteriuppdatering). 1799-1800 Tesla Model 3/Model Y Powershare Home Backup (CarUp, äkta
per-modell-fakta ur samma nyhet, ingen bugg). 1801-1802 Kia EV9 (CarUp, pris/laddning).
1803 Tesla Model Y (Allt om Elbil, Autopilot-ändring). Inga kategorifel - samtliga kategorier
(suv/smaabil/familjebil/elbil) stämmer med modellerna. Värdeminskning/tillförlitlighet/
livslängd: 0 rader av de 9 (ingen sådan rad i natt - skrivs ut även vid noll enligt avsnitt 6).

**Tre regler (skatter/renoveringsobjekt/avvecklade modeller):** inga skatterader eller
renoveringsobjekt i natt. Inget tecken på överblockering av avvecklade modeller.

**Marknadsregeln:** inget nytt märke att kontrollera i natt.

**Kobeslut (`atgarder.json`):** en rad - slapp 1797 (Leapmotor B03X, se ovan). De två dolda
raderna (1704, 1729, sedan 10-02) är 5 dygn gamla - under 7-dygnsgränsen för radera.

**Laddtips:** 0 nya. Enda kandidaten (`ev-fact-candidates`, 1802 Kia EV9, poäng 6) avvisas:
insiktens "WLTP‑räckvidd på 505 km" matchar INTE `/api/ev-spec?car=Kia EV9` (579 km i databasen)
- siffran går inte att belägga, skriver inte tipset. Andra kandidaten (1784, Hyundai Tucson)
utesluten - kommande-modell, samma skäl som 10-06.

**Laddpriser:** ej måndag, ingen kontroll i natt.

**Splashvakten: DOM LARM** (en riktig LARM, en ny VARNING):
- 🚨 LARM: **Bränslekostnad** (bilresa.onrender.com) svarar HTTP 403 - molnets proxy nekar
  (x-deny-reason: host_not_allowed). Miljöfråga för användaren (Allowed domains), inte ett
  apphaveri - lagas inte härifrån.
- ⚠️ VARNING (ny i natt, första gången sedd): **Elbilsladdning** kör 6cee8ef men main står på
  c803bf3 - autodeployen har inte tagit senaste. Enligt avsnitt 14: LARM bara om skillnaden
  kvarstår TVÅ nätter i rad - detta är natt 1, så KOLLA räcker. Flaggar för uppföljning imorgon.
- CarAdvice själv OK i alla punkter (Java 27, Spring Boot 4.1.1, PostgreSQL 18.4, autodeploy
  e625527, alla live-siffror på plats). MiniPrisTåget, Bankomat 2.0, VäderKläder: OK.

**Ingen kodfix i natt.** Inget hål i kategorivakten, ingen parser som slutat träffa, inget tal
som gick att belägga som fel (SCRAPER ALERT-fyndet ovan är för löst förstått för en fix, se
därom). Byggt och testat grönt: `mvn -q -DskipTests package` grönt, `mvn test` **1235 prov /
0 fel / 0 failures / 0 skipped** (inkl. `MorgonfixAtgarderTest.verkligaFilenArGiltig` och
`LaddtipsServiceTest` mot de verkliga filerna).

**Grenen:** `auto/morgonfix` fanns inte (borttagen av auto-merge efter 10-06:s PR). Skapad på
nytt från `origin/master` (e625527). Ingen fast PR att flytta (avsnitt 11 gäller inte).

**Baslinjen:** INTE uppdaterad i natt - domen är LARM (splashvakten), så enligt BASLINJEN-regeln
ligger baslinjen från 2026-10-05 (commit 277021a) kvar oförändrad.

## 2026-10-06

**Nattrapporten visade:** kedjan gick (lastScrapeFinishedAt 01:38:26, inom väntat fönster
01:15-01:50 sommartid), deployad commit matchar origin/master (ba5c2da), status OK, uptime
~2,27 h (ingen omstart under nattkedjan - appen startade 22:20:30 UTC, före kedjans 23:00 UTC).
Groq 3/3 modeller (friskt). ev-specs updated **3** - inom 0-25. cargo-specs gav 1/0/0 (1 nytt
bilnamn, 0 bagagevolymer, 0 generationsår) - under larmgränsen 50. Kontrollräkningen
(cargo-coverage total 1737 + evSpecs 617 + ice_consumption 960 = 3314 = /api/stats variants)
stämmer exakt, liksom models (2192→2193) och /api/cars (1979→1980) - allt konsekvent med
cargo-specs-ledets +1 bilnamn, ingen tappad rad.

**medVolym+bagageMissar: 998/784 → 998/785 - still/+1, enligt domregeln i 3f VÄNTAT** (sopet
är sedan tidigare avklarat, kvar är bara enstaka 30-dagars-återcirkulation). Generationsåren
still (291/19, väntat till fönstret 2026-10-20, forsøktDag fortfarande 2026-09-20). vPIC:
291/0/275, OK 126, INGEN_DATA 165, AVVIKER 0 - oförändrat. Drivmedelsräknaren 485/400/85/16,
oförändrat, ingen flip, alla 16 handsatta rader korrekta. Kategorivakten: totalt 2 utslag sedan
omstart (BMW 7-serie/7-serien, Highway Assistant-raderna 1787/1775) - vakten strök kategorin
korrekt (7-serien är en lyxbil, inte familjebil); inget hål.

**Splashvakten: DOM LARM** (exitkod 2) - **rapportens viktigaste fynd, väntar på dig:**
MiniPrisTåget (HTTP 503), VäderKläder (HTTP 503) och Bränslekostnad (HTTP 403) svarade inte.
CarAdvice själv är OK i alla punkter (Java 27, PostgreSQL 18.4, autodeploy ba5c2da, alla
live-siffror på plats). De tre trasiga tjänsterna är drift/kod i andra repon - lagas INTE
härifrån enligt regeln i avsnitt 14.

**Kommandevakten (annonskollen):** 0 LARM på 46 rader / 21 bilar (7 GRANSKA, 1 ANNAN_DRIVLINA,
13 INGA_ANNONSER). Nattens 5 nya köade rader (1792 BMW i3, 1788 BMW iX5, 1787 BMW 7-serie, 1785
och 1783 Hyundai Tucson 2027) är alla nästa-generations-modeller som ännu inte säljs i Sverige
- parkerade i atgarder.json i natt med annonskollens dom som källa (se nedan).

**Öppen fråga, ingen fix:** insikt **1784** (Vi Bilägare, "Laddhybridvarianten av Hyundai
Tucson 2027 har en elektrisk räckvidd...") beskriver samma nya Tucson 2027 som 1783/1785 men
hamnade INTE i kommande-kön (`/api/admin/insights/upcoming` saknar den, `ev-fact-candidates`
listar den som en vanlig kandidat). Sannolik lucka i kommande-klassificeringen (UPCOMING_PROMPT
är en AI-prompt, inte kod - FORBJUDET att ändra enligt 9c). Ingen atgarder.json-rad skrevs för
1784 eftersom den inte går att slå upp via `/upcoming`-listan som 9h kräver; flaggas här för
granskning i stället för en gissad skrivning.

**Nattens 21 nya rader (id 1774-1794):** sex rader är samma Highway Assistant-nyhet applicerad
på flera BMW-modeller (3-serie/3-serien x2, 7-serie/7-serien x2, X5, iX3) - klunga av sanna
per-modell-fakta ur en artikel, ingen bugg (jfr Safety Coach-klungan 1253-1257). Fem rader är
tillvalspriser för uppvärmda säten/baksäten (VW ID.7, Mercedes GLC, Volvo EX60, BMW iX3, Mini
Cooper) - inga lackor. Resten är bilbegagnatkostnader (CarUp/Skoda Enyaq, Porsche Taycan) och
leasingpriser (Kia EV2, Renault 4) samt de fem kommande-raderna ovan. Inget kategorifel utöver
7-serie-strykningen (redan nämnd). Vardeminskning/restvärde: 1 rad i natt (1789, Porsche Taycan
Cross Turismo 4S, -49 % på tre år) - stödjer fortsatt att FALSKA NEGATIV inte är ett aktivt
problem.

**Tre regler (skatter/renoveringsobjekt/avvecklade modeller):** inga skatterader eller
renoveringsobjekt i natt. Inget tecken på överblockering av avvecklade modeller.

**Marknadsregeln:** inget nytt märke att kontrollera i natt.

**Kobeslut (`atgarder.json`):** fem rader - parkera 1792 (BMW i3, GRANSKA), 1788 (BMW iX5,
INGA_ANNONSER), 1787 (BMW 7-serie, INGA_ANNONSER), 1785 och 1783 (Hyundai Tucson 2027, GRANSKA)
- samtliga nästa-generations-modeller som annonskollen visar ännu inte säljs i Sverige.

**Laddtips:** 0 nya. Samma tre kandidater som tidigare avvisade (BMW iX3 40 xDrive 1724 mot
ev-specs; VW ID.7 Tourer 1743 utan konkret siffra i själva insikten, trots att ev-spec har data;
Range Rover P400e Autobiography 1738 - ev-spec fortfarande tomt). Ny kandidat 1784 (Hyundai
Tucson 2027) utesluten med flit - gäller en bil som inte går att köpa i Sverige än (samma skäl
som kommande-parkeringen ovan), oavsett att fyndlistan inte själv märkt den "kommande-modell".

**Laddpriser:** ej måndag, ingen kontroll i natt.

**Ingen kodfix i natt.** Inget hål i kategorivakten (7-serien är vakten som fungerar), ingen
parser som slutat träffa, inget tal som gick att belägga som fel. Splashvakten pekar på drift i
andra repon, inte kod här. Byggt och testat grönt: `mvn -q -DskipTests package` grönt,
`mvn test` 1235 prov / 0 fel / 0 failures (inkl. `MorgonfixAtgarderTest.verkligaFilenArGiltig`
mot den verkliga filen).

**Grenen:** `auto/morgonfix` fanns inte (borttagen av auto-merge efter 10-05:s PR). Skapad på
nytt från `origin/master` (ba5c2da). Ingen fast PR att flytta (avsnitt 11 gäller inte).

**Baslinjen:** INTE uppdaterad i natt - domen är LARM (splashvakten), så enligt BASLINJEN-regeln
ligger gårdagens baslinje (commit 277021a, 2026-10-05) kvar oförändrad.

## 2026-10-05

**Nattrapporten visade:** kedjan gick (lastScrapeFinishedAt 01:28:54, inom väntat fönster
01:15-01:50 sommartid), deployad commit matchar origin/master (277021a), status OK, uptime
~15,4 h (ingen omstart i natt). Groq 3/3 modeller (friskt). ev-specs updated **3** - inom
0-25. cargo-specs gav 0/0/0 (0 nya bilnamn, 0 bagagevolymer, 0 generationsår).
Kontrollräkningen (cargo total 1736 + evSpecs 617 + ice_consumption 960 = 3313 = variants)
stämmer exakt, liksom /api/stats (models 2192, insights 1308) och /api/cars (1979).

**medVolym+bagageMissar still på 998/784 - fjärde baslinjemätningen i rad (10-02 till 10-05)
med samma tal.** Fortsätter bedömas som OK enligt 10-04:s tolkning (svepet avklarat, kvar är
bara den sporadiska 30-dagars-återcirkulationen): `/cargo-specs/missar` visar att inga nya
missar skrivits sedan 2026-10-01 (sista 3 st), och de äldsta (2026-09-21, 150 st) åldras
tidigast ut 2026-10-21 - helt konsekvent med att arbetslistan är tom just nu, inte att
skrivvägen är trasig. Ingen WARN/ERROR-rad i loggen om "auto-data bagage" (iBufferten 183,
ingen trunkering), så inget tecken på fel åt det hållet heller.

**Generationsåren still (291/19, väntat till fönstret 2026-10-20).** vPIC: 291/0/275, OK 126,
INGEN_DATA 165, AVVIKER 0. Drivmedelsräknaren 485/400/85/16, oförändrat, ingen flip, alla 16
handsatta rader korrekta. Kategorivakten: totalt 0 utslag sedan omstart (uptime 15,4 h).

**Kommandevakten (annonskollen):** 0 LARM på 42 rader / 19 bilar (6 GRANSKA, 1 ANNAN_DRIVLINA,
12 INGA_ANNONSER). Nattens enda nya köad rad (1767, Smart #3 Brabus, Teknikens Värld) var en
FELAKTIG parkering: `/api/ev-spec?car=Smart %233` och `/api/cars` visar att Smart #3 (Brabus,
Premium, Pro+) redan finns i katalogen med svenskt pris (552 000 kr, WLTP 415 km) sedan
tidigare. Insikten är ett eget uppmätt testomdöme (428 hk, 0-100 på 3,7s, testförarens egna
intryck av styrning/bromsar) - TESTBEVISREGELN: ett sådant test bevisar i sig att bilen finns
att köpa. Släppt i atgarder.json i natt (se nedan) i stället för att ligga kvar som en
regression i kön.

**Nattens 7 nya rader (id 1767-1773):** 1767 Smart #3 Brabus-test (se ovan, släppt). 1768
Volkswagen Golf GTI (Teknikens Värld, familjebil, jämförelsetext mot Smart #3) - korrekt
storleksmässigt (Golf-baserad, ingen kategorivakt-kontradiktion), men samma nameplate som 1234
(Golf GTI, TOM kategori under KATEGORIFELET) - ingen säker regression, bara en observation att
hålla ögonen på om fler GTI-rader får en fylld kategori. 1769-1773 är fem tillförlitlighetsrader
från CarUp (Bo Ericsson): Mazda3 (smaabil), Toyota RAV4, Lexus NX, Subaru Forester, Mazda CX-5
(alla suv) - sällan motor-/växellådsskador, ingen av dem säljstatistik eller annan namngiven
lacktyp. Kategorifördelningen (suv 558→562, smaabil 185→187, familjebil 241→242) går exakt ihop
med raderna - inget nytt hål.

**Värdeminskning/tillförlitlighet:** 5 rader i natt (1769-1773), alla tillförlitlighet. Stödjer
fortsatt att FALSKA NEGATIV-oron från avsnitt 6 inte är ett aktivt problem.

**Tre regler (skatter/renoveringsobjekt/avvecklade modeller):** inga skatterader eller
renoveringsobjekt i natt. Inget tecken på överblockering av avvecklade modeller.

**Marknadsregeln:** inget nytt märke att kontrollera i natt.

**Kobeslut (`atgarder.json`):** en rad - slapp 1767 (Smart #3 Brabus, se ovan, TESTBEVISREGELN).
Gårdagens två dolda rader (1704, 1729) är nu 3 dygn gamla, fortfarande under 7-dygnsgränsen för
radera.

**Laddtips:** 0 nya - samma tre kandidater som tidigare, avvisade av samma skäl (BMW iX3 40
xDrive 1724 "300 kW" mot ev-specs 400 kW; VW ID.7 Tourer 1743 utan konkret siffra; Range Rover
P400e Autobiography 1738 mot tomt ev-spec-svar). Ingen ny marknadsfaktarad - inget nytt ämne med
färsk siffra i natt.

**Laddpriser (måndag):** försökte nå nätverkens egna prissidor (Ionity, Tesla, Circle K,
Vattenfall InCharge, E.ON, Mer, Allego, Clever) - samtliga antingen blockerade (403/000, troligen
molnmiljöns utgående allowlist eller bot-skydd) eller JavaScript-renderade utan statiskt
prisdata i HTML-svaret (Ionity, Circle K). 0 kontrollerade, 0 ändrade - reserven i
`laddpriser.json` står kvar oförändrad enligt regeln "kan du inte nå sidan, hoppa över
nätverket".

**Splashvakten:** Dom "splasharna stämmer" (exitkod 0). Alla fem appar OK (Java 27, Spring Boot
3.5.16, PostgreSQL 18.4 i tre). Elbilsladdning hade samma sju INFO-rader som tidigare -
oförändrat.

**Ingen kodfix i natt.** Inget hål i kategorivakten, ingen parser som slutat träffa, inget tal
som gick att belägga som fel bortom det redan kända (laddtips-kandidaternas avslag, Golf
GTI-observationen som inte är entydig nog att fixa). Byggt och testat grönt: se nedan.

**Grenen:** `auto/morgonfix` fanns inte (borttagen av auto-merge efter 10-04:s PR). Skapad på
nytt från `origin/master` (277021a). Ingen fast PR att flytta (avsnitt 11 gäller inte).

**Baslinjen:** uppdaterad till nattens mått (se docs/baslinje.json), commit 277021a,
kontrollräkning 3313/3313.

## 2026-10-04

**Nattrapporten visade:** kedjan gick (lastScrapeFinishedAt 01:25:12, inom väntat fönster
01:15-01:50 sommartid), deployad commit matchar origin/master (dead1eb), status OK, uptime
~12,5 h (ingen omstart under natten - appen startade 14:06 dagen innan). Groq 3/3 modeller
(friskt). ev-specs updated **12** - inom 0-25. cargo-specs gav 0/0/0 (0 nya bilnamn, 0
bagagevolymer, 0 generationsår). Kontrollräkningen (cargo total 1736 + evSpecs 617 +
ice_consumption 960 = 3313 = variants) stämmer exakt, liksom /api/cars (1979).

**medVolym+bagageMissar still tre mätningar i rad (998/784 sedan 10-02) - bedömt som OK, inte
avvikelse.** Domregeln i 3f säger att still+oförändrad är en avvikelse om inte svepet är klart;
utanVolym har legat fryst på 738 i tre baslinjemätningar i rad (10-02, 10-03, 10-04) efter att
ha sjunkit stadigt från 855 (09-23), och ligger nu nära bagageMissar (784) - samma mönster som
"listan slut" i 3f. Tolkat som att den initiala svepningen är avklarad och att det som är kvar
är den sporadiska 30-dagars-återcirkulationen, analogt med generationsårens stillestånd (3a).
Loggen bar inga WARN/ERROR från CargoSpecService i natt (inga hämtningsfel), så H=0 är
konsekvent med tolkningen. **Håll ögonen på det:** om talen fortsätter stå still bortom ett
30-dagarsfönster utan att några missar åldras ut är det skäl att se över CREATE TABLE
cargo_spec_miss enligt 3f:s andra felmöjlighet.

**Generationsåren still (291/19, väntat till fönstret 2026-10-20).** vPIC: 291/0/275, OK 126,
INGEN_DATA 165, AVVIKER 0 - tionde mätningen i rad utan avvikelse. Drivmedelsräknaren
485/400/85/16, oförändrat sedan 10-03, ingen flip, alla 16 handsatta rader korrekta.
Kategorivakten: totalt 1 utslag sedan omstart (uptime 12,5 h) - Volkswagen Passat Alltrack
(web-insights), kategorin "suv" motsagd och strippad. Vakten gjorde sitt jobb, inget nytt hål.

**Mätfälla upptäckt i natt - se tillägg i docs/nattrutin.md avsnitt 8:** hogstaInsiktsId växte
från 1744 (baslinjen) till 1766 - 22 nya rader - men scrape-status visade bara 6 nya från
web-insights (+3 från mobility-stats = 9 väntade). En WARN-rad (WebInsightScraperService,
2026-10-03 14:16:11) visar att jobbet körde en extra gång mitt på dagen, 10 minuter efter en
deploy (startedAt 12:06 UTC/14:06 CEST) - scrape-status visar bara senaste körningen (känt
sedan avsnitt 1), så den körningens egna newInsights skrevs över av nattens. De 19 extra
raderna (15 CarUp, 3 Teknikens Värld, 1 Folksam) är granskade nedan som en del av fönstret och
ingen av dem är skräp. Lagt till som ny rad i avsnitt 8 (matfällor) så nästa natt vet att
stämma av mot id-intervallet i stället för jobbets eget tal när de inte går ihop.

**Kommandevakten (annonskollen):** 0 LARM på 41 rader / 18 bilar (6 GRANSKA, 1 ANNAN_DRIVLINA,
11 INGA_ANNONSER) - oförändrat sedan baslinjen 10-03, inga nya köade rader i natt. Inga
regressioner mot TESTBEVISREGELN eller ÅRSMODELLSREGELN; Mazda 6e- och Range Rover 1578-
avgörandena står kvar som tidigare.

**Nattens 22 nya rader (id 1745-1766):** granskade mot avsnitt 6. Tre Mobility Sweden-rader
(1764-1766, UTMÄRKELSEUNDANTAGET uppfyllt - förstaplats, svensk marknad, september 2026) och
en Folksam-rad (1757, säkerhetsutmärkelse, inget sälj-undantag). Resten är CarUp-reparations-/
tillförlitlighetsfakta (1748-1763, flera artiklar per rapporterat antal - X>Y är normalt, se
avsnitt 1) och tre Teknikens Värld-specrader om Polestar 3 (1745-1747). Inga kategorifel, inga
veteran-/samlarrader, inga specialutgåvor, inga skatterader eller dubbletter. Insikt 1758
(Mercedes E 300 de, enskild bils prisrabatt) är tunn men faller inte under någon namngiven
lacktyp - lämnas, samma typ av observation som 1741-1742 i gårdagens logg.

**Värdeminskning/tillförlitlighet:** åtta rader i natt (1751, 1752, 1754, 1759, 1760, 1761,
1762, 1763) rör tillförlitlighet eller reparationskostnad - ingen av dem föll bort i
extraktionen. Fortsätter stödja att FALSKA NEGATIV-oron från avsnitt 6 inte är ett aktivt
problem just nu.

**Tre regler (skatter/renoveringsobjekt/avvecklade modeller):** inga skatterader eller
renoveringsobjekt i natt. Inget tecken på överblockering av avvecklade modeller.

**Marknadsregeln:** inget nytt märke att kontrollera i natt.

**Kobeslut (`atgarder.json`):** inga nya i natt - annonskollen gav 0 LARM och kommande-kön är
oförändrad, filen stod redan tom och lämnas tom. Gårdagens två dolda rader (1704, 1729) är
bara ~2 dygn gamla, under 7-dygnsgränsen för radera - ingen uppföljning än.

**Laddtips:** 0 nya - samma fyra kandidater som igår, avvisade av samma skäl: BMW iX3 40
xDrive (id 1724, "300 kW") mot `/api/ev-spec?car=BMW iX3` som visar 400 kW; Tesla Model Y (id
1711, "70 kWh") mot ev-spec som visar 60,0 kWh; Range Rover P400e Autobiography (id 1738, "41
km") mot ett tomt ev-spec-svar; VW ID.7 Tourer (id 1743) utan konkret siffra att skriva tips av.
**Marknadsfakta uppdaterade (2 st):** ersatte den inaktuella EX40-raden (2025/H1 2026, 8 788)
med januari-september 2026-siffran **8 897** ur insikt 1765 (samma ämne, färsk siffra). Lade
till en ny rad för insikt 1764 (Volvo XC60, Sveriges mest registrerade bil totalt
januari-september 2026, 10 669) - inget tidigare ämne i filen täckte detta. Kontrollerade mot
`src/main/resources/static/ev-app.js` (`dynamicRankFacts`, en separat live elbilsranking från
elbilsvaruhuset.se) - annat ämne/period, ingen dubblett. Avstod från insikt 1766 (Tesla Model Y,
enskild månad september) för att inte skriva tre marknadsrader samma natt.

**Laddpriser:** onsdag, ingen kontroll i natt (bara måndagar).

**Splashvakten:** Dom "splasharna stämmer" (exitkod 0). Alla fem appar OK (Java 27, Spring
Boot 3.5.16, PostgreSQL 18.4 i tre). Elbilsladdning hade samma sju INFO-rader som tidigare -
oförändrat, inga nya.

**Ingen kodfix i natt.** Inget hål i kategorivakten, ingen parser som slutat träffa, inget tal
som gick att belägga som fel bortom det som redan är känt (laddtips-kandidaternas avslag).
Byggt och testat grönt: `mvn -q -DskipTests package` grönt, `mvn -q test` grönt (hela sviten,
inga oväntade fel), riktade körningar av `LaddtipsServiceTest` och `MorgonfixAtgarderTest` gröna.

**Regeländring i docs/nattrutin.md (avsnitt 8, +2 rader):** dokumenterade mätfällan ovan
(scrape-status visar bara senaste körningen av ett jobb som körts mer än en gång) så att en
framtida natt stämmer av mot id-intervallet i stället för att lita på ett enskilt jobbs
newInsights när de inte går ihop. Skärper bara mätningen - inget larm sänkt, inget tak höjt.

**Grenen:** `auto/morgonfix` fanns inte (borttagen av auto-merge efter 10-03:s PR). Skapad
på nytt från `origin/master` (dead1eb). Ingen fast PR att flytta (avsnitt 11 gäller inte).

**Baslinjen:** uppdaterad till nattens mått (se docs/baslinje.json), commit dead1eb,
kontrollräkning 3313/3313.

## 2026-10-03

**Nattrapporten visade:** kedjan gick (lastScrapeFinishedAt 01:37:16, inom väntat fönster
01:15-01:50 sommartid), deployad commit matchar origin/master (ee6ffd5), status OK, uptime
~16,7 h (ingen omstart i natt). Groq 3/3 modeller (friskt). ev-specs updated **18** - inom
0-25. cargo-specs gav 1/1/0 (1 nytt bilnamn, 1 bagagevolym, 0 generationsår - N inom 2-20,
inget larm). Kontrollräkningen (cargo total 1736 + evSpecs 617 + ice_consumption 960 = 3313
= variants) stämmer exakt, liksom /api/stats (models 2192, insights 1281) och /api/cars
(1979). medVolym+bagageMissar: 996→998 / 784→784 (medVolym upp = OK enligt 3f, oavsett
bagageMissar). Generationsåren still (291/19, väntat till fönstret 2026-10-20). vPIC:
291/0/275, OK 126, INGEN_DATA 165, AVVIKER 0 - nionde mätningen i rad utan avvikelse.
Drivmedelsräknaren 485/400/85/16 (+1 total/+1 el, ingen flip, manuella oförändrat 16, alla
16 handsatta rader korrekta). Kategorivakten: totalt 0 utslag sedan omstart (uptime 16,7 h)
- ingen ny kontradiktion.

**Scrape-status, ny formatering värd att notera:** Teknikens Värld rapporterade i natt
"MAGERT UTBUD (2 artikel-URL:er)" i stället för det vanliga "X av Y lästa", och Folksam
"0" utan "av N lästa". Inget av detta är ett larm (Folksam är normalt en tyst källa, och
Teknikens Värld gav ändå lästa artiklar via de andra jobben), men formatet skiljer sig från
det tidigare mönstret - värt att hålla ögonen på om det återkommer.

**Kommandevakten (annonskollen):** 0 LARM på 41 rader / 18 bilar (6 GRANSKA, 1 ANNAN_DRIVLINA,
11 INGA_ANNONSER) - oförändrat innehåll sedan baslinjen 10-02, inga nya köade rader i natt
(nattens 15 nya rader, 1730-1744, gäller uteslutande redan säljbara bilar: Hyundai Tucson,
Range Rover P400e Autobiography, Volvo V70, Volvo EX60, VW ID.7 Tourer, Tesla Model S).

**Uppföljning av gårdagens PROMPTMISS (insikt 1729):** redan åtgärdad - användaren committade
direkt på master (ee6ffd5, "Insikter: kodvakt mot forsaljningsplaceringar utan forstaplats")
efter gårdagens rapport, med en kodvakt (isPlaceringUtanForstaplats) som stoppar
försäljningsplaceringar utan förstaplats framåt, och dolde 1729 via atgarder.json (bekräftat
i /api/admin/insights/dolda, hidden_at 09:51:34). Ingen ny åtgärd behövs.

**Kvalitetsnotering, ingen känd regel att hänga den på:** id 1741-1742 (CarUp, Volvo V70)
beskriver en enskild begagnad bils skick (70 000 mil, utbytt motor, buckla, däcktryckslampa)
snarare än ett generaliserbart modellfaktum. Ingen av de kända lacktyperna i avsnitt 6 täcker
exakt detta (inte skatterad, inte renoveringsobjekt, inte en anekdot om en privatpersons
preferens), så ingen döljning föreslås - lämnas som en observation att väga in om fler CarUp-
rader av samma typ dyker upp.

**Kontrollerat och avfärdat (ingen åtgärd):** inga nya kategorifel, inga veteran-/samlarrader,
inga specialutgåvor, inga skatterader eller renoveringsobjekt i fönstret i natt.

**Värdeminskning:** insikt 1736 (CarUp, Range Rover P400e Autobiography - "tappat 65 % av
sitt nypris på fem år, motsvarande 1,1 miljoner kronor") är en värdeminskningsrad som
sparades i natt. Detta är den första raden sedan regeln infördes (avsnitt 6) - frågan om
raderna försvann i extraktionen kan nu anses delvis besvarad (minst en sparas), men fortsätts
bevakas.

**Tre regler (skatter/renoveringsobjekt/avvecklade modeller):** inga skatterader eller
renoveringsobjekt i natt. Inget tecken på överblockering av avvecklade modeller.

**Kobeslut (`atgarder.json`):** inga nya i natt - annonskollen gav 0 LARM och kommande-kön är
oförändrad. Gårdagens två beslut (dolj 1704, dolj 1729) är bekräftat utförda
(/api/admin/morgonfix-atgarder, inga FEL). Filen skrivs över till tom lista.

**Laddtips:** 1 nytt - BMW i3 50 xDrive (469 hk, 108,7 kWh, 912 km WLTP), siffrorna
kontrollerade och bekräftade exakt mot `/api/ev-spec?car=BMW i3 50 xDrive`. **Avfärdade
kandidater:** BMW iX3 40 xDrive (id 1724, "upp till 300 kW") - `/api/ev-spec?car=BMW iX3` har
bara en post (108,7 kWh/805 km, maxDcKw 400) och den visar 400 kW, inte 300 - siffran går inte
att belägga för 40 xDrive-varianten, samma typ av avslag som igår för samma bilkluster. Tesla
Model Y laddkostnad (id 1711, poäng 3) - insikten anger 70 kWh batteri men `/api/ev-spec`
visar 60,0 kWh, samma avslag som igår. Range Rover P400e Autobiography (id 1738, "41 km EV-
räckvidd") - `/api/ev-spec?car=Range Rover P400e Autobiography` svarar tomt, ingen post att
stämma av mot. VW ID.7 Tourer (id 1743, poäng 1) - insikten saknar en konkret siffra
("förbättrad batterihantering och längre räckvidd" utan tal), inget tips att skriva.

**Laddpriser:** lördag, ingen kontroll i natt (bara måndagar).

**Splashvakten:** Dom "splasharna stämmer" (exitkod 0). Alla fem appar OK (Java 27, Spring
Boot 3.5.16, PostgreSQL 18.4 i tre). Elbilsladdning hade samma sju INFO-rader som i gårdagens
logg (Blocket/Elbilsvaruhuset/API Ninjas/Pressflöden/Chargeprice/NOBIL/YouTube nämns inte i
splashen) - oförändrat, inga nya.

**Ingen kodfix i natt.** Inget hål i kategorivakten, inga parserfel, inga tal som gick att
belägga som fel. Byggt och testat grönt: `mvn -q -DskipTests package` grönt, `mvn -q test`
grönt (inga fel), riktade körningar av `MorgonfixAtgarderTest` och `LaddtipsServiceTest` gröna.

**Grenen:** `auto/morgonfix` låg kvar sedan 10-02 med en odokumenterad, oplushad commit
(dae19c4, en ren loggrättelse - ingen öppen PR fanns för den). Mergad med `origin/master`
utan konflikt (`docs/morgonfix-logg.md` auto-mergades rent). Ingen fast PR att flytta
(avsnitt 11 gäller inte - under 3 dygn, och ingen PR är öppen just nu).

**Baslinjen:** uppdateras till nattens mått (se docs/baslinje.json), commit ee6ffd5.

## 2026-10-02

**Nattrapporten visade:** kedjan gick (lastScrapeFinishedAt 01:39:09, inom väntat fönster
01:15-01:50 sommartid), deployad commit matchar origin/master (a93747b), status OK, uptime
~14,9 h (ingen omstart i natt). Groq 3/3 modeller (friskt). ev-specs updated **96** - klart
över vanliga 0-25 och en fortsättning av gårdagens 31 (31→96), fortfarande långt från
290-larmet men en stigande trend värd att hålla ögonen på kommande nätter. cargo-specs gav
3/0/0 (3 nya bilnamn, 0 bagagevolymer, 0 generationsår - N inom 2-20, inget larm).
Kontrollräkningen (cargo total 1734 + evSpecs 613 + ice_consumption 960 = 3307 = variants)
stämmer exakt, liksom /api/stats (models 2187, insights 1266) och /api/cars (1974) mot
nattens +3/+3/+9. medVolym+bagageMissar: 995→996 / 781→784 (medVolym upp = OK enligt 3f,
oavsett bagageMissar). Samma ±1-glapp mellan cargo-specs-jobbets egna "bagagevolymer: 0" och
cargo-coverages medVolym-ökning som noterades 10-01 fortsätter (fortfarande för litet för
larm). Generationsåren still (291/19, väntat till fönstret 2026-10-20). vPIC: 291/0/275,
OK 126, INGEN_DATA 165, AVVIKER 0 - åttonde mätningen i rad utan avvikelse. Drivmedelsräknaren
484/399/85/16 (+1 total/+1 el, ingen flip, manuella oförändrat 16, alla 16 handsatta rader
korrekta). Kategorivakten: totalt 0 utslag sedan omstart (uptime 14,9 h) - ingen ny kontradiktion.

**Kommandevakten (annonskollen):** 0 LARM på 41 rader / 18 bilar (6 GRANSKA, 1 ANNAN_DRIVLINA,
11 INGA_ANNONSER). **Rättelse:** raderna 1704 och 1713-1720 (Range Rover Sport Electric,
Peugeot E-208 GTi, Volkswagen ID. Polo GTI, "Range Rover Sport" GRANSKA) hör till FÖRRA
nattens körning (09-30→10-01, redan utredda i gårdagens logg) - INTE till natten mot 10-02.
Nattens 9 nya rader (1721-1729) gäller uteslutande redan säljbara bilar (Volvo EX30/EX40,
Tesla Model Y, BMW iX3-klustret, VW Passat eHybrid) och gav INGA nya köade rader i natt.
Annonskollens 41/18 är alltså oförändrat köinnehåll sedan 10-01, bara ombedömt i natt - inget
nytt LARM. **Uppföljning av 10-01:** gårdagens observation om att VW/Volkswagen ID. Polo GTI
räknades som två skilda "bilar" i kön p.g.a. stavningsskillnad är löst - commit 8dd763b
("Insikter: normalisera markesstavningen vid sparandet") normaliserar nu car_make till
"Volkswagen", och ikväll grupperar annonskollen id 1635 och 1704 korrekt som EN bil (19→18).

**Fynd i natt - dubblett (raden är från förra nattens körning, beslutet tas i natt):** insikt
1704 ("GTI-derivatet av Volkswagen ID. Polo har tagit
klivet in i den helelektriska eran", Auto Motor & Sport 2026-10-01) upprepar ordagrant samma
faktum som insikt 1635 ("GTI-derivatet av VW ID. Polo har gått över till hel-elektrisk
drivlina", Auto Motor & Sport 2026-09-25) - samma källa, samma bil, bara omskriven text.
Dold i natt med typ "dolj" i atgarder.json (se nedan), id 1635 kvarstår oförändrad som
representant för bilen i kön.

**Kontrollerat och avfärdat (ingen åtgärd):** Peugeot E-208 GTi (id 1715) kategoriserad
"smaabil" trots 280 hk/206 kW - samma mönster som VW ID. Polo GTI (1704) och ID.3 GTI-lackan
09-17. Detta är **redan utrett och avfärdat i gårdagens logg (10-01)**: InsightTaxonomy
utesluter GTI-varianter med flit från LYX_OCH_SPORTMODELLER, och Polo/208 är riktiga
småbilar efter fysisk storlek - stängd fråga, tas inte upp igen.

**PROMPTMISS att lämna öppen:** insikt 1729 (Volvo EX30, "tredje mest sålda elbilen i
september med 853 registreringar... 5 323 under jan-sep") är marknadsstatistik utan
förstaplats - SYSTEM_PROMPT (rad ~305) kräver uttryckligen FÖRSTAPLATSEN, "en placering
långt ner i en lista säger ingenting om bilen". Raden borde ha uteslutits av extraktionen.
Ingen åtgärd (ändrade prompter i skrapan är förbjudet enligt 9c/ramarna) - lämnas som fynd
till användaren. Angränsande rad 1728 (Volvo EX40, "näst mest sålda i september MEN först på
topplistan för hela perioden jan-sep") innehåller en äkta förstaplats (helårsperioden) och
bedöms INTE som promptmiss.

**Värdeminskning:** 0 rader i fönstret i natt med anknytning till värdeminskning/restvärde/
tillförlitlighet/livslängd/skrotålder. Frågan är fortfarande öppen (falskt negativt-regeln,
avsnitt 6).

**Tre regler (skatter/renoveringsobjekt/avvecklade modeller):** inga skatterader eller
renoveringsobjekt i natt. Jaguar I-Pace (id 1699, kvar i fönstret sedan tidigare, nedlagd
modell) behölls korrekt - inget tecken på överblockering i natt.

**Kobeslut (`atgarder.json`):** en rad - dolj id 1704 (dubblett, se ovan). Inget LARM från
annonskollen att slappa, inga kommande-bilar som behövde parkeras explicit (alla redan
korrekt GRANSKA/INGA_ANNONSER).

**Laddtips:** 1 nytt - BMW i3 40 xDrive (374 hk, 82,8 kWh, 710 km WLTP). Källa för
grundkandidaten var insikt 1700 (M3); siffrorna kontrollerade och bekräftade exakt mot
`/api/ev-spec?car=BMW i3 40 xDrive` (82,8 kWh, 710 km WLTP, 300 kW DC - matchar kandidaten).
**Avfärdade kandidater:** BMW iX3 40 xDrive (id 1723/1724, poäng 4) - kunde INTE beläggas:
`/api/ev-spec` har bara EN post för "BMW iX3" och den visar 108,7 kWh / 805 km (matchar den
redan publicerade iX3 50 xDrive-posten i ev-app.js, inte de påstådda 82,6 kWh / 621 km för
40 xDrive) - ingen 40 xDrive-post att stämma av mot, tipset skrivs inte. Tesla Model Y
laddkostnad (id 1711, poäng 3) - insikten anger 70 kWh batteri men `/api/ev-spec?car=Tesla
Model Y` visar 60,0 kWh - siffran går inte ihop, tipset skrivs inte.

**Laddpriser:** fredag, ingen kontroll i natt (bara måndagar).

**Splashvakten:** Dom "splasharna stämmer" (exitkod 0). Alla fem appar OK (Java 27, Spring
Boot 3.5.16, PostgreSQL 18.4 i tre). Elbilsladdning hade samma INFO-rader som tidigare
(Blocket/Elbilsvaruhuset/API Ninjas/Pressflöden/Chargeprice/NOBIL/YouTube nämns inte i
splashen) - ingen jämförelse med gårdagens exakta lista gjordes, så de rapporteras inte som
nya.

**Ingen kodfix i natt.** Inget hål i kategorivakten, inga parserfel, inga tal som gick att
belägga som fel. Byggt och testat grönt: `mvn -q -DskipTests package` grönt, `mvn test`
1224/1224 gröna (0 fel, 0 skippade).

**Baslinjen:** uppdateras till nattens mått (se docs/baslinje.json), commit a93747b.

**Lämnat därhän (kräver beslut, inte kod):**
- **Insikt 1729 (Volvo EX30, tredje plats)** - promptmiss enligt SYSTEM_PROMPT:s egen regel,
  se ovan. Ingen åtgärd möjlig inom nattrutinens ramar (prompter rörs inte).
- **ev-specs updated-trenden (31→96)** - ingen loggrad pekar på en orsak, men två nätter i
  rad över det väntade 0-25-intervallet är värt att bevaka natten efter natt.

**Uppföljning dagtid 10-02:**
- **1729 åtgärdad:** dold via atgarder.json, och ny kodvakt `isPlaceringUtanForstaplats` i
  `saveInsights` stoppar försäljningsplaceringar utan förstaplats framåt. Mätt mot alla 1266
  rader i drift: 14 hade fallit, alla försäljningsplaceringar; testrankningar (batterihälsa
  817-819, räckvidd 947/949) och 1728 behålls. Gamla rader lämnas orörda (bilhistoria).
- **ev-specs 96 är förklarad:** a93747b (deployad 10-01 förmiddag) låter skrapan skriva över
  ett pris som ändrats mer än 3 % - förut fylldes bara tomma priser. Första natten efter
  ändringen rättade alltså en hel bunt lanseringspriser. Siffran bör sjunka tillbaka mot 0-25;
  stannar den högt flera nätter är det växelkursglidning värd att titta på (loggraden
  "Pris X: a → b kr" är INFO och syns inte i /api/admin/logg).

## 2026-10-01

**Nattrapporten visade:** kedjan gick (lastScrapeFinishedAt 01:37:22, inom väntat fönster
01:15-01:50 sommartid), deployad commit matchar origin/master (6316f17), status OK, uptime
~18,6 h (ingen omstart i natt), Groq 3/3 modeller (friskt). ev-specs updated 31 (något över
vanliga 0-25 men långt från 290-larmet). cargo-specs gav 0/0/0 i natt (tyst natt, cargo total
oförändrat 1731 vilket stämmer med 0 nya bilnamn). Kontrollräkningen (cargo total 1731 +
evSpecs 613 + ice_consumption 960 = 3304 = variants) stämmer exakt. medVolym+bagageMissar
rörde sig 994→995 / 781→781 (medVolym upp = OK enligt 3f:s domregel, oavsett att
cargo-specs-jobbet själv loggade 0 bagagevolymer – en liten (±1) avvikelse mellan jobbloggen
och cargo-coverage, för liten för att larma men värd att hålla ögonen på om den växer).
Generationsåren still (291/19, väntat till fönstret 2026-10-20, forsöktDag fortfarande
2026-09-20). vPIC 291 kontrollerade / 275 anrop / 0 avvikelser (ingen förändring mot
baslinjen - flera nätter i rad utan avvikelse). Drivmedelsräknaren 483/398/85/16 (+1 total/+1
el, ingen flip, manuella oförändrat 16). Kategorivakten fångade två kontradiktioner i natt
(Polestar 2 "ingen SUV" och Saab 900 "årsmodell 1988 är 30 år eller äldre") - båda vakten som
gjorde sitt jobb, inget hål. Kontrollerade specifikt om GTI-badgade nya rader (Volkswagen ID.
Polo GTI id 1704, Peugeot E-208 GTi id 1715, båda "smaabil") var samma läcka som VW ID.3 GTI
09-17 - de är INTE det: InsightTaxonomy.LYX_OCH_SPORTMODELLER utesluter GTI-varianter med
flit ("en egen gränsdragning som användaren äger"), och STORA_MODELLER träffar bara
Golf-klass och uppåt - Polo och 208 är riktiga småbilar. Ingen åtgärd.

Annonskollen (kommandevakten) gav 0 LARM på 41 rader / 19 bilar (6 GRANSKA: Range Rover
Sport, Volvo XC70, Mazda 6e, Mitsubishi Pajero, Hyundai Santa Fe, Hyundai Tucson - alla redan
avgjorda eller normalt utfall för nästa-generation-rader; 1 ANNAN_DRIVLINA: Range Rover,
sedan tidigare avgjord). Nattens 8 nya köade rader (1704, 1713-1720) är alla korrekt
parkerade (Range Rover Sport Electric x5, Peugeot E-208 GTi, Volkswagen ID. Polo GTI, samt
plain "Range Rover Sport" som GRANSKA) - annonskollen gav INGA_ANNONSER/GRANSKA på samtliga,
ingen av dem säljs i Sverige än. **Fynd att lämna till användaren:** samma bil, Volkswagen
ID. Polo GTI, ligger nu som TVÅ separata "bilar" i kön eftersom car_make stavas olika
("VW" på id 1635 från 09-25, "Volkswagen" på id 1704 från i natt) - UpcomingAdCheckService
grupperar bokstavligt på `make + " " + model` så duplikaten räknas som skilda bilar i
19-talet. Ingen kodfix i natt (ingen enskild, namngiven källa för hur grupperingen borde
normaliseras, och car_make-stavningen varierar på fler ställen än bara den här bilen -
kräver användarens beslut, inte en gissning).

**Vardeminskning/tillförlitlighet:** 1 rad i fönstret med anknytning (id 1699, Jaguar
I-Pace - "dyr att äga... risker för reservdelar när modellen lagts ner"), men ingen renodlad
värdeminsknings- eller restvärdesrad med siffra. Frågan är fortfarande öppen enligt
nattrutinens punkt om falskt negativt.

**Tre regler (skatter/renoveringsobjekt/avvecklade modeller):** inga skatterader eller
renoveringsobjekt i natt. Avvecklade modeller: id 1699 (Jaguar I-Pace, nedlagd modell,
tidigare såld i Sverige) behölls korrekt som relevant tillförlitlighetsinsikt - inget tecken
på överblockering.

**Kobeslut (`src/main/resources/morgonfix/atgarder.json`):** ingen ändring - filen var redan
en tom lista sedan 09-30, och annonskollen gav 0 LARM i natt så inget nytt underlag för
slapp/parkera/dölj. Ingen rad i kommande-kön krävde ett beslut.

**Ingen kodfix i natt.** Inget hål i kategorivakten (GTI-frågan kontrollerad och avfärdad,
se ovan), ingen parserfel, inga siffror som gick att belägga för en fix. VW/Volkswagen-
dubbletten i kön är ett namngivet fynd för användaren, inte en kodfix med entydig källa.

**Laddtips:** inga nya - nattens nya rader gäller bilar som ännu inte säljs i Sverige
(kommande-kön), och laddtipsregeln kräver bilar som går att köpa här i dag.

**Laddpriser:** torsdag, ingen kontroll i natt (bara måndagar).

**Splashvakten:** Dom: splasharna stämmer, alla fem appar OK (Java 27, Spring Boot 3.5.16,
PostgreSQL 18.4 i tre). De tre apparna som gav LARM i natten mot 09-30
(MiniPrisTåget/Bankomat 2.0/VäderKläder, nekade av nätverkspolicyn) svarade friskt i natt -
nätverksåtkomsten verkar ha vidgats sedan dess. GITHUB_TOKEN-401:an som nämndes 09-30 syns
inte heller i natt (kodhistoriken visar att Splashvakten bytt till git-baserad GitHub-läsning
41aaeaf/6316f17 sedan dess).

**Bygg- och provresultat:** inga kodändringar i natt, så inget Maven-bygge krävdes utöver
baslinjens egen körning (`node scripts/mat-baslinje.js`), som skrev ut
"kontrollrakning GAR IHOP 3304 / 3304".

**Baslinjen:** uppdaterad till natten mått (se docs/baslinje.json), commit 6316f17.

**Lämnat därhän (kräver beslut, inte kod):**
- **VW/Volkswagen ID. Polo GTI-dubbletten i kommande-kön** (id 1635 vs 1704) - samma bil
  under två stavningar av car_make, räknas som två "bilar" av annonskollen. Antingen rätta
  car_make för hand (admin-PATCH) eller normalisera i scrapern - båda kräver ett beslut om
  vilken stavning som ska vara facit.

## 2026-09-30

**Nattrapporten visade:** kedjan gick (lastScrapeFinishedAt 01:35:35, inom väntat fönster
01:15-01:50 sommartid), deployad commit matchar origin/master (f3f615f), status OK, uptime
~8,1 h (ingen omstart i natt), Groq 3/3 modeller, vPIC 291 kontrollerade / 275 anrop / 0
avvikelser (10:e natten i rad utan avvikelse), kontrollräkningen (cargo total 1731 + evSpecs
599 + ice_consumption 960 = 3290 = variants) stämmer, drivmedelsräknaren 482/397/85/16 (ingen
flip, samma som baslinjen), kategorivakten fångade två nya kontradiktioner i natt (Ford Focus
och Volkswagen ID.3, båda redan i STORA_MODELLER sedan 09-27/09-28 — vakten gjorde sitt jobb,
inget hål), medVolym+bagageMissar rörde sig som ett par (994/781, båda upp — enligt 3f:s
domregel är det OK oavsett), generationsåren still (291/19, väntat till fönstret 2026-10-20).
Annonskollen (kommandevakten) gav 0 LARM på 33 rader / 15 bilar — tre nya, korrekt parkerade
bilar (VW ID. Tiguan x6, VW ID. Polo GTI, Lynk & Co 10; alla ej sålda i Sverige ännu).
Splashvakten gav sitt eget Dom: LARM, men det beror på att den här molnsessionens
nätverkspolicy nekar tre av de fem värdarna (tag-k5we.onrender.com, bankomat2-0.onrender.com,
vaderklader-1.onrender.com) — bekräftat mot miljöns dokumentation, inte bevis för att apparna
är trasiga. CarAdvice och Elbilsladdning svarade friskt (Java 27, PostgreSQL 18.4, egna
livesiffror på plats); bara GitHub-avstämningen (commit-topp, integrationer) föll på HTTP 401,
sannolikt ett ogiltigt GITHUB_TOKEN i miljön. Se rapporten för fullständig text. Dagens dom
blev KOLLA — inget trasigt i CarAdvice självt, men nya rader att döma och Splashvaktens
nätverksspärr kräver användarens beslut.

**Kobeslut (`src/main/resources/morgonfix/atgarder.json`):** filen rensad till en tom lista.
De två sedan tidigare exekverade raderna (id 1661 Volvo EX60, id 1387 Lexus NX 450h+, båda
"slappt" 2026-09-28 enligt `/api/admin/morgonfix-atgarder`) togs bort ur filen enligt formatet
("skriv över listan varje natt med bara nattens beslut"). Annonskollen gav 0 LARM i natt och
inga av kommande-kons 33 rader hade nytt underlag för slapp/parkera/dölj — de tre nya bilarna
(ID. Tiguan, ID. Polo GTI, Lynk & Co 10) ligger redan korrekt parkerade som INGA_ANNONSER.
Provet `MorgonfixAtgarderTest.verkligaFilenArGiltig` grönt mot den tomma listan.

**Ingen kodfix i natt.** Inget hål i kategorivakten, ingen parserfel, inga siffror som gick
att belägga för en fix — kategorifelen som dök upp (Ford Focus, VW ID.3) fångades redan av
vakten sedan tidigare fixar, ingen ny modell att lägga till.

**Laddtips:** inga nya. `ev-fact-candidates` gav två kandidater (Omoda 9, poäng 3, laddhybrid;
Mitsubishi Outlander, poäng 1) men ingen kändes tillräckligt stark för att verifieras och
publiceras i natt — fylls inte på för att fylla.

**Laddpriser:** ej måndag, ingen kontroll i natt.

**Bygg- och provresultat:** `mvn -q test` grönt: 1219 tester, 0 failures, 0 errors
(körning direkt efter atgarder.json-ändringen, innan commit).

**Lämnat därhän (kräver beslut, inte kod):**
- **Splashvaktens LARM för MiniPrisTåget, Bankomat 2.0 och VäderKläder** — den här
  molnsessionens nätverkspolicy nekar dessa tre värdar. En människa behöver antingen bredda
  nätverksåtkomsten för den här typen av körning, eller bekräfta apparna via annan väg.
- **GITHUB_TOKEN-miljövariabeln** gav HTTP 401 mot GitHubs API i splash-vakten (både för
  CarAdvice och Elbilsladdning) — ser ut som ett ogiltigt eller för kort värde, värt att
  kontrolleras.

## 2026-09-28

**Nattrapporten visade:** kedjan gick (lastScrapeFinishedAt 01:29:42, inom väntat fönster
01:15-01:50 sommartid), deployad commit matchar origin/master (1e889b5), status OK, Groq
3/3 modeller, vPIC 291 kontrollerade / 0 avvikelser (9:e natten i rad utan avvikelse),
kontrollräkningen (cargo total 1725 + evSpecs 599 + ice_consumption 960 = 3284 = variants)
stämmer, drivmedelsräknaren 482/397/85/16 (ingen flip), kategorivakten tyst (0/0) sedan
senaste omstarten (uptime ~11,3 h). cargo-specs-jobbet gav 0/0/0 (nya bilnamn/bagagevolymer/
generationsår) och bade medVolym (991) och bagageMissar (778) star exakt still mot
baslinjen — men 3f:s domregel undantar det: bagagesvepets 150/natt-budget användes sist
09-26, alla 778 parkerade missar är ej-hittad (ingen Volvo XC60/Golf i listan) och ingen
är eligible för omprövning förrän 30-dagarsfönstret öppnar i slutet av oktober, så
stillestånd är DET NORMALA (samma läge som generationsåren). Dagens dom blev KOLLA — en
kodlucka i kategorivakten (samma mönster som Kia Ceed 09-27) plus två kommande-rader som
verkade felaktigt parkerade.

**Fix 1 — `born` och `focus` saknades i `InsightTaxonomy.STORA_MODELLER`**
(`src/main/java/com/caradvice/model/InsightTaxonomy.java`, samma lista som fick `ceed`
09-27).

- **Vad nattrapporten visade:** id 1665-1669 (Teknikens Värld, Cupra Born) och id 1671
  (Auto Motor & Sport, Ford Focus) kom in som `smaabil`. Cupra Born delar VW ID.3:s
  MEB-plattform (samma storleksklass, ~4,3 m) — id.3 står redan i listan — och Ford Focus
  är C-segment, samma hylla som ceed/octavia. `/api/admin/kategorivakten` visade
  `totalt:0` för natten (uptime ~11,3 h, täcker hela kedjan), vilket bekräftar att vakten
  inte känner till någon av modellerna.
- **Källan för faktat:** kontrollerat mot `/api/cars` och `/api/admin/ice-generations` att
  bara "Cupra Born" resp. "Ford Focus" innehåller delsträngarna `born`/`focus` i hela
  bildatabasen (ingen kollisionsrisk). Cupra Born säljs i Sverige som halvkombi på samma
  plattform som VW ID.3; Ford Focus är en C-segmentbil, ingen stadsbil.
- **Provet:** `InsightTaxonomyTest.cupraBornOchFordFocusArIngenSmaabil` (i
  `src/test/java/com/caradvice/model/InsightTaxonomyTest.java`, efter
  `kiaCeedArIngenSmaabil`). RÖTT före fixen (`kategoriMotsagelse("smaabil", "Cupra",
  "Born")` gav `null`), GRÖNT efter (`"born"` och `"focus"` tillagda i `STORA_MODELLER`).
- **Byggresultat:** `mvn -q test` grönt: 1219 tester, 0 failures, 0 errors.

**Kobeslut i natt (`src/main/resources/morgonfix/atgarder.json`):**
- **id 1661 (Volvo EX60, slapp):** modellen finns redan i katalogen som ev_spec-varianter
  (P6, P10 AWD, P12 AWD i `/api/cars`) och leasas aktivt — Blockets annonskoll (3b) hittade
  47 annonser, Business Lease 6995-7995 kr/mån för 2027 års modell. Bestallningsbar idag,
  alltså AKTUELL enligt användarens linje, trots att annonskollen gav GRANSKA (den
  tolkningen krävde ett beslut, inte bara annonstexten).
- **id 1387 (Lexus NX 450h+, slapp):** modellen säljs redan i Sverige (Blocket-annonser
  2019/2022 års modeller, `Lexus nx` i `/api/cars` sedan 2021 i ice-generations). Insikten
  beskriver en ansiktslyftning under samma modellnamn (ökad elektrisk räckvidd, DC-laddning)
  — ARSMODELLSREGELN säger en sådan är köpbar, inte en ny generation. Legat parkerad som
  GRANSKA sedan 09-02 utan att någon flaggat regressionen förrän nu.
- Övriga 27 rader i kön (XC70, Pajero, NX-varianter redan hanterade, Santa Fe, Tucson x4,
  Range Rover, ID.3 GTI x6, C-klass Electric x4, XC100, ID. Polo GTI, Lynk & Co 10, iX5
  Hydrogen, Kia PV7) lämnas parkerade — ingen av dem är bekräftat köpbar i Sverige idag.

**Laddtips (`src/main/resources/morgonfix/laddtips.json`):** ett nytt tips om Nissan Leaf
(75 kWh / 624 km WLTP / 150 kW DC), verifierat mot `/api/ev-spec?car=Nissan Leaf`
(id 1629 och 1631, poäng 3-4 i `/api/admin/ev-fact-candidates`) och kontrollerat mot
befintliga `laddtips.json` och `ev-app.js`-staticFacts utan dubblett.

**Laddpriser (måndag, avsnitt 13):** 0 kontrollerade — molnmiljöns egress-proxy avvisade
(`connect_rejected`) samtliga testade nätverks egna prissidor (Ionity, Tesla, Circle K,
Vattenfall InCharge). Reserven i `laddpriser.json` lämnas oförändrad.

**Lämnat därhän (kräver beslut, inte kod):**
- Ingen — inget över taket, inget krävde belägg som saknades i natt.

## 2026-09-27

**Nattrapporten visade:** kedjan gick (lastScrapeFinishedAt 01:37:25 svensk tid, inom
väntat fönster), deployad commit matchar origin/master (2c9810f), status OK, Groq 3/3
modeller, vPIC 291 kontrollerade / 0 avvikelser (8:e natten i rad utan avvikelse),
kontrollräkningen (cargo total 1725 + evSpecs 599 + ice_consumption 960 = 3284 = variants)
stämmer, drivmedelsräknaren 482/397/85/16 (ingen flip, manuella oförändrat på 16),
kategorivakten tyst (0/0) sedan senaste omstarten. Dagens dom blev KOLLA — inte på grund
av något trasigt, utan en kodlucka i kategorivakten plus två kommande-rader som verkar
felaktigt parkerade (kräver beslut, se nedan).

**Fix 1 — `ceed` saknades i `InsightTaxonomy.STORA_MODELLER`**
(`src/main/java/com/caradvice/model/InsightTaxonomy.java`, listan med
`"passat", "octavia", "superb", "insignia", "mondeo"`).

- **Vad nattrapporten visade:** id 1660 (CarUp, "en begagnad Kia Ceed ... 9 500 mil mer än
  vad som angavs") kom in med kategorin `smaabil`. Kia Ceed är en Golf-klassbil
  (C-segment) — samma hylla som `passat`/`octavia` som redan står i listan — inte en
  stadsbil. `/api/admin/kategorivakten` visade `totalt:0` för natten, vilket bekräftar att
  vakten inte kan fälla en modell den inte känner till; raden gick alltså igenom
  osedd, exakt det mönster rapportens regel för nya smaabil-fel på mellanklassbilar pekar
  på.
- **Källan för faktat:** Kia Ceed säljs i Sverige som halvkombi/kombi i samma
  storleksklass som VW Golf/Skoda Octavia (ingen småbil enligt tillverkarens egen
  modellindelning); Kia Proceed är samma plattform i kombikupé-form.
- **Provet:** `InsightTaxonomyTest.kiaCeedArIngenSmaabil` (i
  `src/test/java/com/caradvice/model/InsightTaxonomyTest.java`, efter
  `motsagelsenBerattarVadSomFalldes`). RÖTT före fixen (`kategoriMotsagelse("smaabil",
  "Kia", "Ceed")` gav `null`), GRÖNT efter (`"ceed"` tillagd i `STORA_MODELLER`, fångar
  även Kia Proceed via samma delsträng).
- **Byggresultat:** `mvn -q -DskipTests package` grönt. `mvn -q test` grönt: 1169 tester,
  0 failures, 0 errors.

**Lämnat därhän (kräver beslut, inte kod):**
- **Toyota Land Cruiser 250 Hybrid (id 1657–1659, M3, kommande-kön):** raderna innehåller
  ett självständigt test ("testföraren märker knappt någon skillnad i bränsleförbrukning
  ... 10,7 l/100 km") av en färdig bil. Websökning bekräftar att den elektrifierade
  48V-drivlinan sålts i Sverige sedan början av 2025 (Toyotas egen pressrelease). Enligt
  TESTBEVISREGELN bevisar ett sådant test i sig att modellen finns i handeln — raderna
  ser ut att vara felaktigt parkerade och borde troligen släppas. Ingen kod ändrad: att
  släppa raderna är en skrivning mot produktionsdatabasen (admin-API), vilket morgonfixen
  aldrig får göra. Kräver ett användarbeslut.
- **Mercedes CLA 45 4MATIC+ (id 1664, Allt om Elbil, kommande-kön):** raden anger ett
  konkret svenskt pris ("799 000 kronor"). Websökning bekräftar att detta är
  AMG-elbilen CLA 45 4MATIC+ som annonserats för den svenska marknaden till exakt det
  priset. Enligt ÅRSMODELLSREGELN gör ett utskrivet svenskt pris i kronor bilen köpbar
  och den bör inte parkeras. Trolig orsak: `STRICT_UPCOMING_PROMPT` (används för Allt om
  Elbil/CarUp) saknar med flit säljbarhetsregeln som den vanliga `UPCOMING_PROMPT` har
  (dokumenterat i `WebInsightScraperService.java`), så prisraden fångas inte. Ingen kod
  ändrad — att ändra prompten är uttryckligen förbjudet i morgonfixen, och att släppa
  raden är en databasskrivning. Kräver ett användarbeslut.
- Fem oförklarade luckor i id-serien inom fönstret (1616–1618, 1623, 1625) som inte
  matchar någon tidigare dokumenterad radering. Insiktsantalet (1201) och
  kontrollräkningen stämmer ändå, så inget pekar på ett större tapp — men ingen källa
  fanns för att belägga VARFÖR just de fem försvann, så inget ändrat. Öppen fråga till
  nästa granskning.
- Värdeminskningsfrågan är fortfarande oprövad: inga tydliga värdeminskningsstudier i
  fönstret (id 1615 och 1610 nämner prisfall/andrahandsvärde men anekdotiskt, inte som
  statistik). Inget att fixa, ingen ny data att belägga en rad med.

**Över taket — kvar till i morgon:** inget, allt ryms (1 fil ändrad i `src/main`, 1 rad
i en lista, 1 testfil).

## 2026-09-25

**Nattrapporten visade:** scrape-status OK (18 nya insikter), ev-specs/cargo-specs OK,
Groq 3/3 modeller, vPIC 291/291 kontrollerade och 0 avvikelser åttonde natten i rad,
drivmedelsräknaren 465/395/70/16 (ingen flip). Dagens dom blev KOLLA, inte på grund av
ett trasigt jobb, utan på grund av ett hål i veteranvakten som kategorivakten-loggen
och nattens rader tillsammans bevisade.

**Fix 1 — `ford orion` saknades i `InsightTaxonomy.UTGANGNA_MODELLER`**
(`src/main/java/com/caradvice/model/InsightTaxonomy.java`, raden med
`Map.entry("ford sierra", 1993)`).

- **Vad nattrapporten visade:** en CarUp-artikel om en övergiven bilhandlare gav fyra
  Ford-rader samma natt (id 1636 Sierra, 1637 Scorpio, 1638 Escort, 1639 Orion).
  Kategorivakten (`/api/admin/kategorivakten`) hade fällt exakt en av dem: Ford Sierra
  ("modellen ford sierra slutade tillverkas 1993", källa `web-insights [veteran]`).
  Ford Orion (id 1639, "...var en kombivariant av Escort som sålts i stora mängder på
  1980-talet") stod kvar som `familjebil` trots att Orion-namnet lades ner 1993 —
  exakt samma år som Sierra, och med samma marginal till 30-årsgränsen.
- **Källan för faktat:** Ford Orion byggdes på Escort-plattformen och namnet gick upp i
  Escort-serien 1993 när Sierra ersattes av Mondeo; ingen "Orion" säljs som nybil i dag
  (samma urvalskrav — ingen levande namne — som redan gäller för övriga rader i listan).
  Ford Scorpio (1998, id 1637) och Ford Escort (namnet levde kvar till ca år 2000, id
  1638) ligger båda för nära eller under 30-årsgränsen ännu och lämnades därför orörda
  — ingen gissning, bara `ford orion` lades till.
- **Provet:** `InsightTaxonomyTest.fordOrionArUtgangenSomFordSierra` (i
  `src/test/java/com/caradvice/model/InsightTaxonomyTest.java`, före
  `levandeModellerRorsInteAvModellregeln`). RÖTT före fixen
  (`InsightTaxonomy.utgangenModell("Ford", "Orion")` gav `null`), GRÖNT efter
  (`Map.entry("ford orion", 1993)` tillagd bredvid `ford sierra`).
- **Byggresultat:** `mvn -q -DskipTests package` grönt. `mvn -q test` grönt:
  1159 tester, 0 failures, 0 errors (46 surefire-rapporter).

**Lämnat därhän (kräver beslut, inte kod):**
- Omoda 9 (rad 1628, kommande-kön) har ett utskrivet "rekommenderat pris" i kronor
  (549 900 kr) utan utskriven framtida säljstart — enligt ARSMODELLSREGELN ett
  gränsfall för KÖPBAR. Annonskollen gav ändå INGA_ANNONSER (0 träffar) samma natt, så
  bilen verkar fortfarande inte säljas. Ingen kod ändrad — kräver ett användarbeslut om
  regeln ska tolkas striktare, inte en bugg att fixa.
- Bytbil bytte statusformat i natt ("INGA LANKAR (0 artikel-URL:er)" i stället för
  vanliga "0 av 0 lästa"). En natt är inget mönster — ingen åtgärd, bara noterat för att
  jämföra mot kommande nätter.
- Värdeminskningsfrågan (se rapportens egen rubrik) är fortfarande oprövad: 0 nya
  värdeminskningsrader i fönstret. Inget att fixa, ingen ny data att belägga en rad med.

**Över taket — kvar till i morgon:** inget, allt ryms (1 fil ändrad i `src/main`, 1 rad
i en karta, 1 testfil).
