/* CarAdvice — (c) 2026 Robert Andersson Kopler. Alla rattigheter forbehallna. */
/*
 * Prov för siffrorna i bilscenen (de tre förslagen i 3D).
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

const caScenFakta = new Function(
  "function caScenTco(r) { return r.tco ? { perMonth: r.tco } : null; }\n" +
  klippUt("caCmpVinnare") + "\n" + klippUt("caIceSpec") + "\n" + klippUt("caScenFakta") + "\nreturn caScenFakta;")();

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

console.log(fel ? "\n" + fel + " fel" : "\nAllt grönt");
process.exit(fel ? 1 : 0);
