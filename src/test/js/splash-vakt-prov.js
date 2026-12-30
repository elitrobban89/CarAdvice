/* CarAdvice — (c) 2026 Robert Andersson Kopler. Alla rattigheter forbehallna. */
/*
 * Prov för splash-vakten (scripts/splash-vakt.js) — de rena delarna, utan nät.
 *
 * Kör:  node src/test/js/splash-vakt-prov.js
 *
 * Det som provas är det som gav fel svar när vakten skrevs (2026-09-29):
 *   · splasharna skriver å, ä, ö som '\xe4' — utan avkodning hittades inte "Räckvidd",
 *   · en KOMMENTAR som nämner en källa är inte en rad på skärmen,
 *   · Java-versionen kommer som "27", "27.0.1" eller gamla "1.8.0_392",
 *   · en okänd värd i koden ska ge VARNING, inte tystnad — det är hela poängen.
 */
const v = require('../../../scripts/splash-vakt.js');

let fel = 0;
function prov(namn, ok, detalj) {
  console.log((ok ? '  ok    ' : '  FEL   ') + namn + (ok ? '' : '\n          ' + detalj));
  if (!ok) fel++;
}

// --- värdar i källkod ---
const vardar = v.vardarI('String URL = "https://api.groq.com/openai/v1"; // och http://Nobil.no/api');
prov('värdar hittas och görs till gemener', vardar.includes('api.groq.com') && vardar.includes('nobil.no'), JSON.stringify(vardar));

// --- splashens synliga text ---
const js = "/* Chargeprice i en kommentar */\n// Blocket i en radkommentar\nvar t = 'R\\xe4ckvidd \\u00b7 Open Charge Map'; var u = 'https://x.se';";
const text = v.splashText(js);
prov('\\x-escapes avkodas', text.includes('räckvidd'), text);
prov('\\u-escapes avkodas', text.includes('·'), text);
prov('blockkommentar räknas inte', !text.includes('chargeprice'), text);
prov('radkommentar räknas inte', !text.includes('blocket'), text);
prov('en URL i en sträng är ingen kommentar', text.includes('https://x.se'), text);

// --- Java-versionen ---
prov('"27" → 27', v.javaMajor('27') === 27, v.javaMajor('27'));
prov('"27.0.1" → 27', v.javaMajor('27.0.1') === 27, v.javaMajor('27.0.1'));
prov('"1.8.0_392" → 8', v.javaMajor('1.8.0_392') === 8, v.javaMajor('1.8.0_392'));
prov('tomt → null', v.javaMajor('') === null, v.javaMajor(''));
const POM_BOOT = '<parent>\n  <groupId>org.springframework.boot</groupId>\n  <artifactId>spring-boot-starter-parent</artifactId>\n  <version>4.1.1</version>\n</parent>\n<artifactId>caradvice</artifactId>\n<version>0.0.1</version>';
prov('pom: starter-parent 4.1.1 → "4.1.1"', v.bootIPom(POM_BOOT) === '4.1.1', v.bootIPom(POM_BOOT));
prov('pom utan starter-parent → null', v.bootIPom('<artifactId>annat</artifactId><version>1.0</version>') === null);
prov('package.json engines ">=24" → 24', v.nodeIPaket('{"engines":{"node":">=24"}}') === 24);
prov('package.json utan engines → null', v.nodeIPaket('{"name":"x"}') === null);
prov('trasig package.json → null', v.nodeIPaket('{inte json') === null);
prov('låst express ur package-lock', v.lastVersion('{"packages":{"node_modules/express":{"version":"5.2.1"}}}', 'express') === '5.2.1');
prov('paket som saknas i låsfilen → null', v.lastVersion('{"packages":{}}', 'express') === null);

// --- skolprojekten (2026-12-19): ren Java och andra databaser än PostgreSQL ---
prov('pom: java.version 27 → 27', v.javaIPom('<java.version>27</java.version>') === 27);
prov('pom: maven.compiler.release 27 → 27', v.javaIPom('<maven.compiler.release>27</maven.compiler.release>') === 27);
prov('pom utan Java-version → null', v.javaIPom('<project/>') === null);
prov('db: true betyder PostgreSQL', v.bedomDatabas(true, 'PostgreSQL 18.4').niva === 'OK' && v.bedomDatabas(true, 'H2 2.4').niva === 'LARM');
prov('MySQL godkänns där MySQL väntas', v.bedomDatabas(/^mysql \d/i, 'MySQL 9.7.4').niva === 'OK');
prov('PostgreSQL där MySQL väntas → LARM', v.bedomDatabas(/^mysql \d/i, 'PostgreSQL 18.4').niva === 'LARM');
prov('tomt databassvar → LARM', v.bedomDatabas(/^mongodb \d/i, null).niva === 'LARM');
const voy = v.bedomIntegrationer(['api.voyageai.com'], 'voyage ai gör text till tal');
prov('Voyage AI är en känd värd', voy[0] && voy[0].niva === 'OK', JSON.stringify(voy));

// --- deploy bakom grenen: bara dokumentation är ingen fastnad deploy (Elbilsladdning 10-07) ---
prov('README ensam = bara dokument', v.baraDokument(['README.md']));
prov('docs/ + NOTICE = bara dokument', v.baraDokument(['docs/nattrutin.md', 'NOTICE']));
prov('kod bredvid README = inte bara dokument', !v.baraDokument(['README.md', 'backend/src/main/resources/static/ev-app.js']));
prov('okänd skillnad (tom lista) = inte bara dokument', !v.baraDokument([]));
// Render bygger bara om för ändringar i Root Directory (Elbilsladdning 10-23: .gitattributes i repots topp)
prov('fil utanför rot backend/ = bygger inte om', v.baraDokument(['.gitattributes', 'README.md'], 'backend/'));
prov('kod i rot backend/ = bygger om', !v.baraDokument(['.gitattributes', 'backend/pom.xml'], 'backend/'));
prov('utan rot räknas .gitattributes som kod', !v.baraDokument(['.gitattributes'], ''));
// Bränslesplashen ligger sist i kalkylatorns fil — kalkylatorns egna fetch-anrop får inte räknas som splashtext
const KALKYL = "fetch('https://nominatim.openstreetmap.org/x');\n// BRÄNSLEKOSTNAD — uppstartssplash\nvar ROWS = [{ s: 'OSRM-rutt' }];";
prov('splashDel klipper bort koden före markören', !v.splashDel(KALKYL, 'uppstartssplash').includes('nominatim')
  && v.splashDel(KALKYL, 'uppstartssplash').includes('OSRM'));
prov('splashDel utan markör → hela texten', v.splashDel(KALKYL) === KALKYL);
prov('splashDel med markör som saknas → tomt (vakten larmar)', v.splashDel(KALKYL, 'finns-inte') === '');
const nom = v.INTEGRATIONER.find(i => i.vard.test('nominatim.openstreetmap.org'));
prov('nominatim.openstreetmap.org räknas som Nominatim, inte som kartan', nom && nom.namn === 'Nominatim', nom && nom.namn);

// --- integrationerna ---
const b = v.bedomIntegrationer(['api.groq.com', 'api.chargeprice.app', 'ny-tjanst.example.io', 'tag-k5we.onrender.com'],
                               'fråga groq om laddning');
const niva = namn => (b.find(x => x.text.includes(namn)) || {}).niva;
prov('känd värd som syns → OK', niva('Groq') === 'OK', JSON.stringify(b));
prov('sekundär källa som inte syns → INFO', niva('Chargeprice') === 'INFO', JSON.stringify(b));
prov('OKÄND värd → VARNING (ny integration)', niva('ny-tjanst.example.io') === 'VARNING', JSON.stringify(b));
prov('egen tjänst ignoreras', !b.some(x => x.text.includes('onrender')), JSON.stringify(b));
const b2 = v.bedomIntegrationer(['api.trafikinfo.trafikverket.se'], 'ingenting här');
prov('känd huvudkälla som saknas → VARNING', b2[0] && b2[0].niva === 'VARNING', JSON.stringify(b2));
const b3 = v.bedomIntegrationer(['www.blocket.se'], 'ingenting', { 'Blocket': 'begagnatpriser' });
prov('per-app-undantag gör huvudkällan sekundär', b3[0] && b3[0].niva === 'INFO', JSON.stringify(b3));
const b4 = v.bedomIntegrationer(['www.naturvardsverket.se'], 'ingenting');
prov('Naturvårdsverkets källänkar → INFO, ingen okänd värd', b4[0] && b4[0].niva === 'INFO', JSON.stringify(b4));
// CarAdvice egen splash ska visa Voyage AI (varnade 2026-12-29 och 12-30)
const caSplash = require('fs').readFileSync(require('path').join(__dirname, '../../main/resources/static/car-advice-splash.js'), 'utf8');
const b5 = v.bedomIntegrationer(['api.voyageai.com'], v.splashText(caSplash).toLowerCase());
prov('CarAdvice splash visar Voyage AI', b5[0] && b5[0].niva === 'OK', JSON.stringify(b5));

// --- omförsök (2026-10-06: 503/503/403 under en samtidig uppvakning blev LARM) ---
prov('503 under uppvakning → försök igen', v.forsokIgen(503, null) === true, '');
prov('403 utan proxyns nej → försök igen', v.forsokIgen(403, null) === true, '');
prov('nätverksfel/timeout (ingen status) → försök igen', v.forsokIgen(undefined, null) === true, '');
prov('proxyns nej (x-deny-reason) → ge upp direkt', v.forsokIgen(403, 'host_not_allowed') === false, '');
prov('404 → ge upp (fel adress blir inte rätt av att vänta)', v.forsokIgen(404, null) === false, '');

console.log(fel ? '\n' + fel + ' prov FÖLL' : '\nAlla prov gröna');
process.exit(fel ? 1 : 0);
