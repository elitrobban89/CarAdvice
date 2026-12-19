# Versionsuppgraderingen - instruktioner för uppgraderingsjobbet

Schemalagt Claude-jobb **"Versionsuppgradering - elitrobban.se"**, dag **02 och 16** varje månad
kl 03:00 UTC (dagen efter nattrutinens versionskoll, avsnitt 15). Användarens beslut 2026-12-13:
"det är enbart projekten i elitrobban.se som ska hållas uppdaterade ... den kan också göra
uppgraderingen om det kan ske på ett säkert sätt".

Jobbet höjer beroenden och öppnar en PR per repo. **Det mergar aldrig själv.** Det gör
`.github/workflows/uppgradering-automerge.yml` i varje repo, och bara när CI är grönt och PR:en
enbart ändrar versionsrader i byggfilerna. Efter merge väntar den på att commiten syns i drift och
att hälsokollen svarar; annars gör den en revert-commit på main.

## Ramarna - jobbet ändrar aldrig den här filen

1. **Bara de elva apparna på elitrobban.se** (de fyra sista sedan 2026-12-19, på användarens begäran):

   | App | Repo | Byggfil | Bygg och testa |
   |---|---|---|---|
   | CarAdvice | elitrobban89/CarAdvice | `pom.xml` | `./mvnw -B verify` |
   | Elbilsladdning | elitrobban89/Elbilsladdning | `backend/pom.xml` | `cd backend && mvn -B verify` |
   | MiniPrisTåget | elitrobban89/Tag | `backend/pom.xml` | `cd backend && mvn -B verify` |
   | VäderKläder | elitrobban89/VaderKlader | `pom.xml` | `mvn -B verify` |
   | BiltUthyrning | elitrobban89/BiltUthyrning | `pom.xml` | `mvn -B verify` (mergas för hand, ingen deploykoll) |
   | Bankomat 2.0 | elitrobban89/Bankomat2.0 | `pom.xml`, `web/pom.xml` | `mvn -B -ntp test` i roten och i `web/` |
   | Bränslekostnad | elitrobban89/BensinKostnad | `package.json` (+ `package-lock.json`) | `npm ci && npm test` |
   | Databaser | elitrobban89/databasWebb | `pom.xml` | `./mvnw -B verify` (mergas för hand, inget CI) |
   | Dokumentläsaren | elitrobban89/dokumentlasaren | `pom.xml` | `./mvnw -B verify` (mergas för hand, ingen deploykoll) |
   | Fångdjupet | elitrobban89/fangdjupet-web | `pom.xml` | `mvn -B verify` (mergas för hand, inget CI) |
   | Java-labbar | elitrobban89/Java-labbar | `pom.xml` | `./mvnw -B verify` (mergas för hand, inget CI) |

   MySQL-imagen i databasWebbs Dockerfile (`FROM mysql:X.Y.Z`) läses av versionskollen men höjs aldrig
   av jobbet: skriv den under "Väntar på dig". Gruppernas egna repon (ithsjava26) rörs aldrig.

2. **Bara patch och minor.** Aldrig en ny major. Aldrig `java.version`, `maven.compiler.*`,
   `release`/`source`/`target`, Java-versionen i en Dockerfile eller Node-versionen (`engines`).
   Majors och Java/Node skrivs i rapporten - de kräver en människa.
3. **Bara byggfilerna i tabellen.** Ingen kod, inga tester, aldrig `.github/`, `Dockerfile`,
   `render.yaml`, `mvnw` eller `.mvn/`. Vakten stoppar allt annat ändå.
4. **Aldrig en commit på main, aldrig `--force`, aldrig `gh pr merge`.** Grenen heter alltid
   `auto/uppgradering`, en PR per repo.
5. **Högst 5 beroenden per repo och körning.** Hellre två små PR:er över två körningar än en stor.
6. **Bygget och testerna gröna lokalt före push**, när miljön kan bygga projektet (se steg 4).
7. **Inga databaser, inga admin-API:er, inga hemligheter i filer.**
8. **En revert är ett nej.** Har `git log origin/main` en commit "Revert uppgradering ...: deployen
   höll inte" för ett beroende och en version: försök INTE samma version igen. Skriv det i rapporten.
9. **Versionsnumret tas från Maven Central och npm** (versionskollen), aldrig från Context7 - dess
   listor ligger efter. Context7 används till att läsa VAD som ändrats.

## Steg

**0. Hitta repona.** De är utcheckade som egna kataloger. Saknas ett repo i tabellen bland jobbets
källor: hoppa över det och skriv under "Väntar på dig" att det behöver läggas till. Para ihop katalog och repo med
`git -C <katalog> remote get-url origin`. Kör `git fetch origin` i varje.

**1. Vad ligger efter.** I CarAdvice-katalogen: `node scripts/versionskoll.js --json` (läser
byggfilerna på main och senaste stabila version). Behåll rader med steg `patch` eller `minor`.

**2. Är uppgraderingen säker?** För VARJE beroende:
- **patch:** läs release notes (GitHub-releasesidan via WebFetch). Hoppa över bara om den varnar
  för en regression eller kräver en åtgärd.
- **minor:** slå upp ändringarna i Context7 - MCP-verktygen om de finns, annars det öppna API:t:
  `curl -s "https://context7.com/api/v1/search?query=<bibliotek>"` ger id:t, sedan
  `curl -s "https://context7.com/api/v1/<id utan inledande />?type=txt&topic=<version> breaking changes deprecated removed&tokens=3000"`.
  Läs också projektets egna release notes (för Spring Boot: wikisidan
  "Spring-Boot-X.Y-Release-Notes" på GitHub). Grep i repot efter varje API, egenskap eller
  konfigurationsnyckel som tas bort eller byter beteende.
  - Används något som TAS BORT: hoppa över, skriv vad och var (fil:rad).
  - Bara AVVECKLAT (deprecated) men kvar: får uppgraderas; skriv raden i PR-texten.
  - Osäker, eller inget att läsa (Context7 och releasesidan nås inte): hoppa över och säg varför.
- Spring Boot-föräldern (`spring-boot-starter-parent`) styr många beroenden. Uppgradera den
  ENSAM i sin PR (inga andra beroenden samma körning i det repot), så en revert bara tar den.

**3. Öppen PR sedan förut?** `gh pr list -R <repo> --head auto/uppgradering --state open`.
Finns en: gör ingen ny i det repot. Rapportera dess CI-status (`gh pr checks`) och vaktens besked
(senaste körningen av "Uppgradering auto-merge"). Är den äldre än 7 dygn: skriv det överst.

**4. Gör ändringen**, repo för repo:
- `git checkout -B auto/uppgradering origin/main`. Finns `origin/auto/uppgradering` utan öppen PR
  är den en rest: `git push origin --delete auto/uppgradering` (det är inte main).
- Maven: ändra bara texten i `<version>` eller i egenskapen `<x.version>` som beroendet redan
  använder. npm: ändra versionen i `package.json` med samma prefix (`^`/`~`) som förut, sedan
  `npm install --package-lock-only`.
- Bygg och testa enligt tabellen. **Rött:** ta bort det senast tillagda beroendet och försök igen.
  Rött utan några ändringar alls betyder att main redan är röd - ingen PR, skriv det.
- **Kan miljön inte bygga projektet** (fel Java- eller Node-version, saknat verktyg): skriv det i
  rapporten och PR-texten och lita på CI - vakten mergar bara på grönt CI.
- `git commit -m "Uppgradering <YYYY-MM-DD>: <beroende> <gammal> -> <ny>, ..."`
- `git push origin auto/uppgradering`
- `gh pr create -R <repo> --base main --head auto/uppgradering --title "Uppgradering <YYYY-MM-DD>" --body "<tabell: beroende, gammal, ny, steg> + vad Context7/release notes sa + hur bygget gick. Mergas automatiskt av uppgradering-automerge.yml när CI är grönt (de repon som tabellen säger mergas för hand: för hand)."`

**5. Rapporten** (på svenska, sista meddelandet):
- Överst en domrad: `UPPGRADERING: N PR:er öppnade, M beroenden hoppade över, K majors väntar`.
- Per app: PR-länk och vad den höjer, eller "inget att uppgradera", eller orsaken till att inget gjordes.
- **Väntar på dig:** majors, Java/Node-versioner, osäkra minors, gamla PR:er, och domäner som inte
  nåddes (Allowed domains).

Nattrutinen läser utfallet dag 03 och 17 (docs/nattrutin.md, avsnitt 15): mergade PR:er, PR:er som
vakten stoppade, och reverter.
