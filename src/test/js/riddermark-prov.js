/* CarAdvice — (c) 2026 Robert Andersson Kopler. Alla rattigheter forbehallna. */
/* Prov för länken till Riddermark: bara sidor som finns. Kör: node src/test/js/riddermark-prov.js */
const fs = require("fs"), path = require("path");
const kalla = fs.readFileSync(path.join(__dirname, "..", "..", "main", "resources", "static", "car-advice-main.js"), "utf8").replace(/\r\n/g, "\n");
const i = kalla.indexOf("var CA_RIDDERMARK = {"), j = kalla.indexOf("\n}\n", kalla.indexOf("function caRiddermarkUrl(")) + 3;
const url = new Function(kalla.slice(i, j) + "\nreturn caRiddermarkUrl;")();
const B = "https://www.riddermarkbil.se/bilar/";
let fel = 0;
for (const [titel, vantat, el] of [
  ["MG5 Long Range (2022)", "mg/mg5/"], ["MG 4 Long Range (2023)", "mg/mg4/"], ["MG MG5 (2022)", "mg/mg5/"], ["MG ZS EV Long Range (2022)", "mg/"],
  ["Volkswagen ID.3 Pro 58 kWh (2021)", "volkswagen/id3/"], ["VW ID. 4 (2022)", "volkswagen/id4/"], ["Tesla Model 3 Standard Range (2021)", "tesla/model-3/"],
  ["Hyundai Kona Electric (2021)", "hyundai/kona/"], ["Škoda Enyaq iV 60 (2021)", "skoda/enyaq/"], ["Volvo XC40 Recharge (2022)", "volvo/xc40/"],
  ["Audi Q4 e-tron (2022)", "audi/q4-e-tron/"], ["Mercedes EQA 250 (2022)", "mercedes-benz/eqa/"], ["BMW 320d Touring (2021)", "bmw/3-serien/"],
  ["Toyota Corolla Cross (2023)", "toyota/corolla-cross/"], ["Toyota Corolla Touring Sports (2021)", "toyota/corolla/"], ["Kia Ceed SW (2021)", "kia/ceed-sw/"],
  ["Maxus Euniq 6 (2021)", "maxus/"], ["Renault Mégane (2020)", "renault/megane/"], ["BYD Atto 3 (2023)", "elbil/", true]]) {
  const fick = url(titel, el), ok = fick === B + vantat;
  console.log((ok ? "  ok    " : "  FEL   ") + titel + " -> " + fick); if (!ok) fel++;
}
if (url("Mazda CX-30 (2021)", false) !== "https://www.riddermarkbil.se/kopa-bil/") { fel++; console.log("  FEL   okänt märke"); }
console.log(fel ? fel + " fel" : "Alla prov gröna");
process.exit(fel ? 1 : 0);
