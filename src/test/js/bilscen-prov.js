/* CarAdvice — (c) 2026 Robert Andersson Kopler. Alla rattigheter forbehallna. */
/*
 * Prov för siffrorna i bilscenen (de tre förslagen i 3D) och i jämförelsens staplar.
 *
 * Kör:  node src/test/js/bilscen-prov.js
 *
 * Klipper ut caScenFakta med caCmpVinnare och caIceSpec ur den riktiga car-advice-main.js och
 * kör dem. Ingen kopia av logiken finns här. Kalkylen (caScenTco) byts mot ett fast tal per bil:
 * den har sitt eget prov i tco-service-prov.js.
 */
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const APP = path.join(__dirname, "..", "..", "main", "resources", "static", "car-advice-main.js");
const kalla = fs.readFileSync(APP, "utf8").split(String.fromCharCode(13)).join("");

/** Funktioner i kolumn 0 slutar på första raden som är exakt "}". */
function klippUt(namn) {
  const start = kalla.indexOf("function " + namn + "(");
  if (start < 0) throw new Error("hittade inte " + namn);
  const rader = kalla.slice(start).split("\n");
  for (let i = 1; i < rader.length; i++) if (rader[i] === "}") return rader.slice(0, i + 1).join("\n");
  throw new Error("hittade inte slutet på " + namn);
}

const { caScenFakta, caStapelData, caSpecSektioner } = new Function(
  "var caIsLeasing = false, caCurrentKm = 15000;\nfunction caScenTco(r) { return r.tco ? { perMonth: r.tco } : null; }\n" +
  ["caCmpVinnare", "caIceSpec", "caParsePrice", "caScenMatt", "caScenFakta", "caStapelData", "caValueLabelCombustion", "caSpecSektioner"].map(klippUt).join("\n") +
  "\nreturn { caScenFakta, caStapelData, caSpecSektioner };")();

let fel = 0;
function prov(namn, fn) {
  try { fn(); console.log("  ok    " + namn); }
  catch (e) { fel++; console.log("  FEL   " + namn + "\n          " + e.message); }
}
const rad = (fakta, etikett) => fakta.find((f) => f.etikett === etikett);

const diesel = { title: "Volvo V60", tco: 4000, horsepower: 190, fuelSpec: { consumptionLiterPerMil: 5.1 }, cargoSpec: { cargoLiters: 529 } };
const bensin = { title: "Skoda Octavia", tco: 3700, fuelSpec: { consumptionLiterPerMil: 5.4, horsepower: 150 }, cargoSpec: { cargoLiters: 640 } };
const el     = { title: "Kia Niro", tco: 3300, horsepower: 204, evSpec: { carType: "BEV", wltpKm: 455 } };
const phev   = { title: "Kia Sportage", evSpec: { carType: "PHEV", wltpKm: 70 }, fuelSpec: { consumptionLiterPerMil: 1.1 } };

console.log("Bilscenens siffror");

prov("bäst märks på rätt bil: lägst kostnad, störst bagage", () => {
  const f = caScenFakta([diesel, bensin, el]);
  assert.deepStrictEqual(f.map((x) => rad(x, "Totalkostnad").bast), [false, false, true]);
  assert.strictEqual(rad(f[1], "Bagage").bast, true);
});

prov("en ensam elbil får ingen stjärna för räckvidd", () => {
  assert.strictEqual(rad(caScenFakta([diesel, bensin, el])[2], "Räckvidd").bast, false);
});

prov("uppgift som saknas ger ingen rad, inte 0", () => {
  const f = caScenFakta([diesel, bensin, el]);
  assert.strictEqual(rad(f[2], "Bagage"), undefined);
  assert.strictEqual(rad(f[2], "Förbrukning"), undefined);
});

prov("laddhybridens literförbrukning tävlar inte mot bensinbilarna", () => {
  const f = caScenFakta([diesel, bensin, phev]);
  assert.strictEqual(rad(f[2], "Förbrukning"), undefined);
  assert.strictEqual(rad(f[0], "Förbrukning").bast, true);
  assert.strictEqual(rad(f[2], "Räckvidd el").varde, "70 km");
});

prov("motorns hk används när bilens egna saknas", () => {
  assert.strictEqual(rad(caScenFakta([diesel, bensin])[1], "Effekt").varde, "150 hk");
});

prov("förbrukningen skrivs per mil med decimalkomma", () => {
  assert.strictEqual(rad(caScenFakta([diesel, bensin])[0], "Förbrukning").varde, "0,51 l/mil");
});

const stapel = (bilar, etikett) => rad(caStapelData(bilar), etikett);

prov("staplarnas höjd räknas från noll mot det största värdet", () => {
  const s = stapel([diesel, bensin, { ...el, cargoSpec: { cargoLiters: 320 } }], "Bagage").staplar;
  assert.deepStrictEqual(s.map((x) => +x.hojd.toFixed(3)), [0.827, 1, 0.5]);
  assert.deepStrictEqual(s.map((x) => x.text), ["529", "640", "320"]);
});

prov("ett mått som bara en bil har blir ingen stapelgrupp", () => {
  assert.strictEqual(stapel([diesel, bensin, el], "Räckvidd"), undefined);
});

prov("uppgift som saknas blir ett streck utan höjd", () => {
  const s = stapel([diesel, bensin, el], "Förbrukning").staplar;
  assert.deepStrictEqual(s[2], { hojd: null, text: "–", bast: false });
  assert.strictEqual(s[0].text, "0,51");
});

prov("priset tas från annonserna och lägst är bäst", () => {
  const s = stapel([{ ...diesel, price: "300 000 kr", blocketPrice: "205 000–239 000 kr" }, { ...bensin, price: "189 000 kr" }], "Pris").staplar;
  assert.deepStrictEqual(s.map((x) => x.text), ["222", "189"]);
  assert.deepStrictEqual(s.map((x) => x.bast), [false, true]);
});

prov("högst sex staplgrupper, även för tre elbilar", () => {
  const e = (n) => ({ title: "El " + n, tco: 3000 + n, price: 200000 + n * 1000 + " kr", horsepower: 200 + n, cargoSpec: { cargoLiters: 400 + n }, evSpec: { carType: "BEV", wltpKm: 400 + n, winterKm: 300 + n, maxDcKw: 100 + n } });
  assert.strictEqual(caStapelData([e(1), e(2), e(3)]).length, 6);
});

const delar = (bil) => Object.fromEntries(caSpecSektioner(bil).map((d) => [d.rubrik, Object.fromEntries(d.rader.map((x) => [x.etikett, x.varde]))]));

prov("elbilens uppgifter delas upp efter frågan man har", () => {
  const d = delar({ horsepower: 225, price: "400 000 kr", cargoSpec: { cargoLiters: 490, cargoMaxLiters: 0 },
    evSpec: { carType: "EV", wltpKm: 528, summerKm: 448, winterKm: 369, daysLabel: "ladda var 13:e dag", maxDcKw: 233, maxAcKw: 11, batteryKwh: 77.4, chemistry: "NMC", priceKr: 570000, valueLabel: "Bra prisvärdhet" } });
  assert.deepStrictEqual(Object.keys(d), ["Räckvidd", "Hur ofta ladda?", "Hur snabbt laddar den?", "Batteri", "Motorkraft", "Prisvärdhet", "Bagageutrymme"]);
  assert.deepStrictEqual(Object.values(d["Räckvidd"]), ["528 km", "~448 km", "~369 km"]);
  assert.deepStrictEqual(Object.values(d["Hur ofta ladda?"]), ["var 13:e dag"]);
  assert.deepStrictEqual(d["Batteri"], { Storlek: "77,4 kWh", Typ: "NMC" });
  assert.deepStrictEqual(d["Prisvärdhet"], { "Omdöme": "Bra", "Listpris från": "570 000 kr" });
  assert.deepStrictEqual(d["Bagageutrymme"], { "Med baksätet": "490 liter" });
});

prov("en elbil får aldrig förbrukning eller växellåda, en laddhybrid får båda delarna", () => {
  const spec = { consumptionLiterPerMil: 1.1, engineVolumeLiters: 1.6, gearbox: "Automat", horsepower: 265 };
  assert.ok(!("Förbrukning" in delar({ evSpec: { carType: "EV", wltpKm: 500 }, fuelSpec: spec })));
  const d = delar({ evSpec: { carType: "PHEV", wltpKm: 70 }, fuelSpec: spec });
  assert.ok(d["Räckvidd på el"] && d["Förbrukning"]);
  assert.strictEqual(d["Motorkraft"].Effekt, "265 hk");
});

prov("sektioner utan uppgifter visas inte", () => {
  assert.deepStrictEqual(caSpecSektioner({ evSpec: { carType: "EV" } }), []);
});

prov("varje sektion har en ikon", () => {
  const kod = kalla;
  const rubriker = [...kod.matchAll(/sektion\((?:[^\[\n]*\? )?'([^']+)'(?: : '([^']+)')?, \[/g)].flatMap((m) => [m[1], m[2]]).filter(Boolean);
  assert.ok(rubriker.length >= 9, rubriker.join());
  for (const r of rubriker) assert.ok(kod.includes("'" + r + "': ['#") || kod.includes("CA_SPEC_IKON['" + r + "']"), r);
});

console.log(fel ? "\n" + fel + " fel" : "\nAllt grönt");
process.exit(fel ? 1 : 0);
