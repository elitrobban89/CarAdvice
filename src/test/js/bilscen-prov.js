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

const { caTejpRader, caStallning, caRing3d, caScenFakta, caStapelData, caSpecSektioner, caKmTillMil, caRecIMil, caFigur, caLevandeFigur, caSakerhetHtml, caScenFigur, caPrisSpann, caKortDelar, caStortTal, caOnodig, caUtanTal } = new Function(
  "function caPlattRubrik(i, t) { return t; }\nvar caFigurNr = 0, caIsLeasing = false, caCurrentKm = 15000;\nfunction caScenTco(r) { return r.tco ? { perMonth: r.tco } : null; }\n" +
  ["caVerkligKm", "caEsc", "caUppgiftSvg", "caSnabbladdMin", "caLaddVag", "caLaddMatare", "caTejpRader", "caStallning", "caRing3d", "caMil", "caKmTillMil", "caRecIMil", "caFigur", "caCmpVinnare", "caIceSpec", "caParsePrice", "caScenMatt", "caScenFakta", "caStapelData", "caValueLabelCombustion", "caSpecSektioner", "caUppgiftSvg", "caUppgiftLada", "caLevandeFigur", "caSakerhetHtml", "caScenFigur", "caPrisSpann", "caKortDelar", "caStortTal", "caOnodig", "caUtanTal"].map(klippUt).join("\n") +
  "\nreturn { caTejpRader, caStallning, caRing3d, caScenFakta, caStapelData, caSpecSektioner, caKmTillMil, caRecIMil, caFigur, caLevandeFigur, caSakerhetHtml, caScenFigur, caPrisSpann, caKortDelar, caStortTal, caOnodig, caUtanTal };")();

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

prov("korten visar batteriet i stället för totalkostnaden, och bäst märks på rätt bil", () => {
  const f = caScenFakta([diesel, bensin, el]);
  assert.ok(f.every((x) => !rad(x, "Totalkostnad")));
  const ev = (batteryKwh, carType = "EV") => ({ title: "El", evSpec: { carType, wltpKm: 400, batteryKwh } });
  const b = caScenFakta([ev(55.4), ev(77), ev(18, "PHEV"), bensin]).map((x) => rad(x, "Batteri"));
  assert.deepStrictEqual(b.map((x) => x && [x.varde, x.bast]), [["55,4 kWh", false], ["77 kWh", true], undefined, undefined]);
  assert.strictEqual(rad(f[1], "Bagage").bast, true);
});

prov("krocktestet: tända stjärnor och staplar följer texten från backend", () => {
  const h = caSakerhetHtml("★★★★☆ · 91% vuxna · 85% barn · Euro NCAP 2020");
  assert.strictEqual((h.match(/ca-ncap-pa/g) || []).length, 4);
  assert.ok(h.includes("4 av 5") && h.includes("width:91%") && h.includes("width:85%") && h.includes("Euro NCAP 2020"));
  assert.ok(caSakerhetHtml("Ej <b>testad").includes("Ej &lt;b&gt;testad"), "text utan stjärnor visas som den är");
});

prov("en ensam elbil får ingen stjärna för räckvidd", () => {
  assert.strictEqual(rad(caScenFakta([diesel, bensin, el])[2], "Verklig räckvidd").bast, false);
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
  assert.strictEqual(rad(f[2], "Räckvidd el").varde, "6 mil");
});

prov("motorns hk används när bilens egna saknas", () => {
  assert.strictEqual(rad(caScenFakta([diesel, bensin])[1], "Effekt").varde, "150 hk");
});

prov("förbrukningen skrivs per mil med decimalkomma", () => {
  assert.strictEqual(rad(caScenFakta([diesel, bensin])[0], "Förbrukning").varde, "0,51 l/mil");
});

prov("elbilskortet länkar till samma bil i Elbilsladdning, laddhybriden och bensinbilen inte", () => {
  const caElappBanner = new Function("caEsc", "caValIkon", "var caCurrentKm = 5000;\n" + klippUt("caElappLank") + "\n" + klippUt("caElappBanner") + "\nreturn caElappBanner;")((t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"), () => "");
  const html = caElappBanner({ title: "Tesla Model 3 (2021)", evSpec: { carType: "EV", wltpKm: 430, batteryKwh: 55.4 } }, 0);
  assert.ok(html.includes("/elbilsladdning/?bil=Tesla%20Model%203&amp;kwh=55.4&amp;km=430&amp;mil=500"), html.slice(0, 200));
  assert.ok(html.includes("Allt om Tesla Model 3<"));
  assert.strictEqual(caElappBanner({ title: "Volvo XC60 T8", evSpec: { carType: "PHEV", wltpKm: 80 } }, 0), "");
  assert.strictEqual(caElappBanner({ title: "Skoda Kamiq" }, 0), "");
});

const stapel = (bilar, etikett) => rad(caStapelData(bilar), etikett);

prov("staplarnas höjd räknas från noll mot det största värdet", () => {
  const s = stapel([diesel, bensin, { ...el, cargoSpec: { cargoLiters: 320 } }], "Bagage").staplar;
  assert.deepStrictEqual(s.map((x) => +x.hojd.toFixed(3)), [0.827, 1, 0.5]);
  assert.deepStrictEqual(s.map((x) => x.text), ["529", "640", "320"]);
});

prov("ett mått som bara en bil har blir ingen stapelgrupp", () => {
  assert.strictEqual(stapel([diesel, bensin, el], "Verklig räckvidd"), undefined);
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
  assert.deepStrictEqual(Object.values(d["Räckvidd"]), ["~45 mil", "~37 mil", "53 mil"]);
  assert.deepStrictEqual(Object.values(d["Hur ofta ladda?"]), ["var 13:e dag"]);
  assert.deepStrictEqual(d["Batteri"], { Storlek: "77,4 kWh", Typ: "NMC" });
  assert.deepStrictEqual(d["Prisvärdhet"], { "Omdöme": "Bra" });
  assert.deepStrictEqual(d["Bagageutrymme"], { "Utan fällt säte": "490 liter" });
});

prov("laddintervallet räknas på formulärets mil, inte på milen när svaret hämtades", () => {
  const caSattLaddning = new Function(klippUt("caSattLaddning") + "\nreturn caSattLaddning;")();
  const m3 = { carType: "EV", wltpKm: 430, summerKm: 365, daysPerCharge: 6, daysLabel: "ladda var 6:e dag" };
  // Samma tal som servern ger för Tesla Model 3
  for (const [mil, dagar] of [[500, 16], [1243, 6], [3000, 3]]) assert.strictEqual(caSattLaddning({ ...m3 }, mil * 10).daysPerCharge, dagar);
  assert.strictEqual(caSattLaddning({ ...m3 }, 5000).daysLabel, "ladda var 16:e dag");
  assert.strictEqual(caSattLaddning({ carType: "PHEV", wltpKm: 60, summerKm: 51 }, 12430).daysPerCharge, 1);
  assert.strictEqual(caSattLaddning(null, 5000), null);
});

prov("verklig räckvidd är WLTP minus 15 %, som i Elbilsladdning", () => {
  for (const wltp of [320, 400, 455, 528, 611]) {
    const mil = caTejpRader({ wltpKm: wltp }, null)[0].sidor[0].text;
    assert.strictEqual(mil, "~" + Math.round(wltp / 10 * 0.85) + " mil");
  }
});

prov("måttbandet märker bäst åt rätt håll och aldrig vid lika eller när en bil saknar talet", () => {
  const a = { wltpKm: 400, daysPerCharge: 15, maxDcKw: 87, blocketKr: 199900 }, b = { wltpKm: 320, daysPerCharge: 12, maxDcKw: 87, blocketKr: 169900, batteryKwh: 50.3 };
  const r = Object.fromEntries(caTejpRader(a, b).map((x) => [x.etikett, x]));
  assert.strictEqual(r["Verklig räckvidd"].bast, 0);
  assert.strictEqual(r["Pris på Blocket"].bast, 1);
  assert.strictEqual(r["Pris på Blocket"].sidor[0].text, "fr. 200 000 kr");
  assert.strictEqual(r["Snabbladdning"].bast, -1);
  assert.strictEqual(r["Batteri"].bast, -1);
  assert.strictEqual(r["Batteri"].sidor[0].text, "–");
  assert.strictEqual(r["Ladda"].sidor[1].text, "var 12:e dag");
  assert.deepStrictEqual(caTejpRader(null, null), []);
});

prov("märken samlas även när modellen sitter ihop med märket eller stavas olika", () => {
  const i = kalla.indexOf("var CA_MARKE_NAMN"), kod = kalla.slice(i, kalla.indexOf("/** Emblemet för ett MÄRKE", i));
  const { caMarkeAv, caModellLista } = new Function(kod + "return { caMarkeAv, caModellLista };")();
  for (const [bil, marke] of [["MG4 Long Range", "MG"], ["MG MG4 XPOWER", "MG"], ["MG5", "MG"], ["MG ZS EV", "MG"], ["MGB", "MGB"], ["Mazda3", "Mazda"],
    ["Skoda Kamiq", "Škoda"], ["Škoda Enyaq", "Škoda"], ["Citroen C3", "Citroën"], ["Mercedes EQB", "Mercedes-Benz"], ["Range Rover Sport", "Land Rover"], ["Volvo V60", "Volvo"]])
    assert.strictEqual(caMarkeAv(bil), marke, bil);
  // Samma modell ur två källor visas en gång, och värdet är ett av de riktiga namnen.
  assert.deepStrictEqual(caModellLista(["MG MG4 Premium Long Range", "MG5", "MG4 Premium Long Range"]),
    [{ namn: "MG4 Premium Long Range", visa: "MG4 Premium Long Range" }, { namn: "MG5", visa: "MG5" }]);
});

prov("km blir mil även med smala mellanslag och hårda bindestreck", () => {
  assert.strictEqual(caKmTillMil("455–460 km"), "46 mil");
  assert.strictEqual(caKmTillMil("räckvidd på 440\u202fkm"), "räckvidd på 44 mil");
  assert.strictEqual(caKmTillMil("350\u2011400\u2009km"), "35\u201140 mil");
});

prov("delad ledning ger ingen pokal", () => {
  const m = (...b) => ({ staplar: b.map((x) => ({ bast: x })) });
  assert.deepStrictEqual(caStallning([m(true, false), m(false, true)], 2), { poang: [1, 1], ledare: -1 });
  assert.strictEqual(caStallning([m(true, false), m(true, false), m(false, true)], 2).ledare, 0);
  assert.strictEqual(caStallning([], 2).ledare, -1);
});

prov("3D-ringen ritar varje del en gång och utan trasiga tal", () => {
  const s = caRing3d([{ andel: 0.7, farg: "#111", text: "a" }, { andel: 0.3, farg: "#222", text: "b" }, { andel: 0, farg: "#333", text: "c" }]);
  assert.strictEqual(s.split('class="ca-ring-yta"').length - 1, 2);
  assert.ok(!/NaN|undefined/.test(s));
  assert.ok(!/NaN/.test(caRing3d([{ andel: 1, farg: "#111", text: "a" }])));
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

prov("km i löpande text blir mil, hastigheter rörs inte", () => {
  for (const [fran, till] of [
    ["Räckvidd 528 km WLTP", "Räckvidd 53 mil WLTP"], ["69 kWh (436–480 km) · Long Range", "69 kWh (44–48 mil) · Long Range"],
    ["gått 11 800 km", "gått 1 180 mil"], ["48 km på el", "4,8 mil på el"], ["drar 17,5 kWh/100 km", "drar 1,75 kWh/mil"],
    ["5,4 l/100 km", "0,54 l/mil"], ["400 km (40 mil)", "40 mil"],
    ["0-100 km/h på 7,2 s", "0-100 km/h på 7,2 s"], ["175 km/h", "175 km/h"], ["0–100 km på 7 s", "0–100 km på 7 s"], ["2 kmh", "2 kmh"]])
    assert.strictEqual(caKmTillMil(fran).replace(/\u00a0/g, " "), till);
});

prov("rekommendationens texter blir mil, även andra gången", () => {
  const r = caRecIMil(caRecIMil({ title: "MG5", pros: ["400 km räckvidd"], engineOptions: "61.1 kWh (400 km)" }));
  assert.deepStrictEqual(r, { title: "MG5", pros: ["40 mil räckvidd"], engineOptions: "61.1 kWh (40 mil)" });
});

prov("varje mått får en bild utan trasiga tal, även när en uppgift saknas", () => {
  const e = { title: "El", tco: 3000, price: "200 000 kr", horsepower: 200, cargoSpec: { cargoLiters: 450 }, evSpec: { carType: "BEV", wltpKm: 400, winterKm: 280, maxDcKw: 100 } };
  const matt = [...caStapelData([e, { ...e, tco: 4000 }, diesel]), ...caStapelData([diesel, bensin, el])];
  assert.ok(matt.length >= 9);
  for (const m of matt) {
    const svg = caFigur(m);
    assert.ok(!/NaN|undefined|null|Infinity/.test(svg), m.etikett);
    m.staplar.forEach((s, i) => { if (s.hojd !== null) assert.ok(svg.includes('data-kol="' + i + '"'), m.etikett + " bil " + i); });
  }
});

prov("etiketten på fotot säger vad bilen är bäst på", () => {
  const caBastPa = new Function(klippUt("caBastPa") + "\nreturn caBastPa;")();
  const data = [{ etikett: "Pris", staplar: [{ bast: true }, { bast: false }, { bast: false }] }, { etikett: "Bagage", staplar: [{ bast: false }, { bast: true }, { bast: false }] }];
  assert.deepStrictEqual([0, 1, 2].map((i) => caBastPa(data, i)), ["Lägst pris", "Störst bagage", ""]);
});

prov("batterivalen skrivs kort och högst tre", () => {
  const caMotorval = new Function(klippUt("caMotorval") + "\nreturn caMotorval;")();
  assert.deepStrictEqual(caMotorval("50.3 kWh (32 mil) · Standard Range, 61.1 kWh (40 mil) · Long Range"), ["50 kWh, 32 mil", "61 kWh, 40 mil"]);
  assert.deepStrictEqual(caMotorval("1.0 TSI 110 hk, 1.5 TSI 150 hk"), ["1.0 TSI 110 hk", "1.5 TSI 150 hk"]);
  assert.deepStrictEqual(caMotorval("1.0 TSI 95 hk · 1.0 TSI 110 hk · 1.0 TSI 110 hk DSG · 1.5 TSI 150 hk"), ["1.0 TSI 95 hk", "1.0 TSI 110 hk", "1.5 TSI 150 hk"]);
  assert.strictEqual(caMotorval("51 kWh, 58 kWh, 64 kWh, 77 kWh").length, 3);
});

prov("summeringen under fotot är kort och upprepar inte tal ur scenerna", () => {
  const caSummering = new Function("caSpecIkon", "caEsc", ["caSummering", "caOnodig", "caUtanTal"].map(klippUt).join("\n") + "\nreturn caSummering;")(() => "", String);
  const r = { pros: ["Finns till salu inom din budget", "578 l bagage", "snabbladdning 100 kW", "150 hk", "Tillräckligt stor för en familj", "bra sikt", "Tyst", "Snål"], con: "liten lucka", expertOpinion: "Lång text" };
  const html = caSummering(r, false);
  assert.strictEqual((html.match(/<li>/g) || []).length, 3);
  assert.ok(html.includes("Bra sikt") && html.includes("Tyst") && html.includes("Liten lucka"));
  assert.ok(!/578|100 kW|150 hk|budget|familj|Lång text/.test(html));
  assert.ok(caSummering(r, true).includes("Lång text"));
  assert.ok(!caSummering({ con: "Mindre bagageutrymme än Kia EV4 – 35 mm mindre" }, false).includes("35"));
  assert.ok(!/undefined|null/.test(caSummering({}, false)));
});

prov("en resväska är 100 liter, och den sista visas till sin del", () => {
  const svg = caFigur({ etikett: "Bagage", staplar: [{ hojd: 1, text: "450", bast: true }] });
  assert.strictEqual((svg.match(/ca-fig-vaska/g) || []).length, 5);
  assert.ok(svg.includes('width="19.0"'));
});

const { caBurnLage, caVagBil, CA_KAT_BIL, CA_KAROSS } = new Function("var CA_BURN_VARV = 9;" + klippUt("caBurnLage") + klippUt("caVagBil") +
  ["CA_KAROSS", "CA_KAT_BIL"].map(n => kalla.slice(kalla.indexOf("var " + n + " = {"), kalla.indexOf("\n};", kalla.indexOf("var " + n + " = {")) + 3)).join("\n") +
  "\nreturn { caBurnLage, caVagBil, CA_KAT_BIL, CA_KAROSS };")();

prov("burnouten står still medan däcket spinner, drar iväg och börjar om utan hopp", () => {
  const b = caBurnLage(2), f = caBurnLage(6.5);
  assert.ok(b.fart === 0 && b.spinn === 1 && b.varv > .8);
  assert.ok(f.fart > 3 && f.spinn === 0);
  for (let t = 0; t < 27; t += .02) {
    const a = caBurnLage(t), n = caBurnLage(t + .02);
    assert.ok(a.varv >= 0 && a.varv <= 1 && a.fart >= 0, "utanför skalan vid " + t);
    assert.ok(Math.abs(n.fart - a.fart) < .1 && Math.abs(n.lutning - a.lutning) < .4, "hopp vid " + t);
  }
});

prov("varje kategori har en egen bil med egen kaross eller lack", () => {
  assert.deepStrictEqual(Object.keys(CA_KAT_BIL).sort(), ["elbil", "familjebil", "laddhybrid", "smaabil", "suv"]);
  const svg = Object.values(CA_KAT_BIL).map(b => { assert.ok(CA_KAROSS[b[3]], b[3]); return caVagBil("x", ...b); });
  assert.strictEqual(new Set(svg).size, 5);
  svg.forEach(s => assert.ok(!/NaN|undefined/.test(s) && (s.match(/class="ca-vag-hjul"/g) || []).length === 2));
});

prov("de levande figurerna ritar bilens egna tal", () => {
  const mg5 = { price: "200 000 kr", horsepower: 156, evSpec: { carType: "EV", wltpKm: 400, winterKm: 280, daysPerCharge: 8, batteryKwh: 61.1, maxDcKw: 87, valueLabel: "Bra prisvärdhet" }, cargoSpec: { cargoLiters: 578, cargoMaxLiters: 1456 } };
  const antal = (rubrik, klass, bil = mg5) => caLevandeFigur(rubrik, bil).svg.split(klass).length - 1;
  assert.strictEqual(antal("Batteri", 'class="ca-lf-cell"'), 7);
  assert.strictEqual(antal("Hur ofta ladda?", "ca-lf-laddag"), 3);
  assert.strictEqual(antal("Hur snabbt laddar den?", "ca-lf-ladda"), 1);
  assert.strictEqual(antal("Bagageutrymme", "ca-lf-vaska"), 6);
  assert.strictEqual(antal("Prisvärdhet", "ca-lf-hog"), 2);
  const bilar = [mg5, diesel, bensin, el, phev, { evSpec: { carType: "EV" } }, {}];
  bilar.forEach((b) => caSpecSektioner(b).forEach((d) => {
    const f = caLevandeFigur(d.rubrik, b);
    if (f) assert.ok(!/NaN|undefined|Infinity/.test(f.svg), d.rubrik);
  }));
  assert.strictEqual(caLevandeFigur("Batteri", {}), null);
});

prov("bilscenens figurer har samma skala för alla bilar", () => {
  const antal = (e, n, klass) => caScenFigur(e, n).split(klass).length - 1;
  assert.strictEqual(antal("Batteri", 44.5, "ca-lf-cell"), 5);
  assert.strictEqual(antal("Batteri", 81.4, "ca-lf-cell"), 9);
  assert.strictEqual(antal("Batteri", 200, "ca-lf-cell"), 12);
  assert.strictEqual(antal("Bagage", 435, "ca-lf-vaska"), 5);
  assert.strictEqual(antal("Förbrukning", 7.2, "ca-lf-cell"), 8);
  assert.ok(antal("Effekt", 150, "ca-lf-tand") < antal("Effekt", 300, "ca-lf-tand"));
  caScenFakta([diesel, bensin, el, phev, { evSpec: { carType: "EV", wltpKm: 400, batteryKwh: 51.1 } }]).forEach((f) => f.forEach((x) => {
    const svg = caScenFigur(x.etikett, x.tal);
    assert.ok(svg && !/NaN|undefined|Infinity/.test(svg), x.etikett);
  }));
});

prov("priset delas i spann och antal annonser", () => {
  assert.deepStrictEqual(caPrisSpann("148 800 – 339 900 kr (50+ annonser)"), { text: "148 800 – 339 900 kr", not: "50+ annonser", fran: 148800, till: 339900 });
  assert.deepStrictEqual(caPrisSpann("3 995 kr/mån"), { text: "3 995 kr/mån", not: "", fran: 3995, till: 3995 });
  assert.strictEqual(caPrisSpann("Ingen leasing hittad").till, 0);
});

prov("bilkortet upprepar inte talen från bilscenen", () => {
  const bil = { title: "A", horsepower: 204, evSpec: { carType: "EV", wltpKm: 630, winterKm: 440, daysPerCharge: 9, daysLabel: "ladda var 9:e dag", batteryKwh: 81.4, chemistry: "NMC", maxDcKw: 135 }, cargoSpec: { cargoLiters: 435, cargoMaxLiters: 1415 } };
  const scen = caScenFakta([bil, bensin])[0], kort = caKortDelar(bil, scen), text = JSON.stringify(kort.delar);
  // Bagaget står kvar: annars syns bara volymen med fällt säte
  scen.filter((f) => f.etikett !== "Bagage").forEach((f) => assert.ok(!text.includes(f.varde), f.etikett));
  assert.ok(text.includes("435 liter"));
  assert.ok(text.includes("1415 liter") && text.includes("var 9:e dag") && text.includes("44 mil"));
  assert.strictEqual(kort.typ, "NMC");
  // Ett ensamt förslag har ingen scen: då står allt på kortet
  assert.deepStrictEqual(caKortDelar(bil, []), { delar: caSpecSektioner(bil), typ: "", dom: "" });
  // Ett stort tal per ruta, och bagaget utan fällt säte först
  const bagage = caStortTal(kort.delar.find((d) => d.rubrik === "Bagageutrymme"), bil);
  assert.strictEqual(bagage.stor, "435 liter");
  assert.strictEqual(bagage.text, "utan fällt säte, 1415 med");
});

prov("allmänna meningar och upprepade tal faller, men gränser och egna ord står kvar", () => {
  ["Kostar ofta runt 240 000 kr på Blocket", "Ca 48 mil WLTP-räckvidd", "Snabbladdning 77 kW", ""].forEach((s) => assert.ok(caOnodig(s), s));
  ["Hög sittställning till lågt pris", "Snabbladdning under 150 kW är långsammare än konkurrenter"].forEach((s) => assert.ok(!caOnodig(s), s));
  assert.strictEqual(caUtanTal("Långsammare DC-laddning (22 kW)"), "Långsammare DC-laddning");
});

console.log(fel ? "\n" + fel + " fel" : "\nAllt grönt");
process.exit(fel ? 1 : 0);
