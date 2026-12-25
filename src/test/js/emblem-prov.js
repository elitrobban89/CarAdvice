/* CarAdvice — (c) 2026 Robert Andersson Kopler. Alla rattigheter forbehallna. */
/*
 * Prov för märkesemblemen. Kör:  node src/test/js/emblem-prov.js
 *
 * Tre filer pekar på samma SVG:er. Varje slug måste ha en fil, annars blir det en trasig bild.
 */
const fs = require("fs"), path = require("path"), assert = require("assert");
const S = path.join(__dirname, "..", "..", "main", "resources", "static");
const las = f => fs.readFileSync(path.join(S, f), "utf8").replace(/\r\n/g, "\n");
// Filen ska finnas och rita något. En misslyckad beskärning gav en giltig men tom SVG.
const finns = slug => {
  const f = path.join(S, "ev-emblem", slug + ".svg");
  return fs.existsSync(f) && /<(path|image|polygon|rect|circle|ellipse|use)\b/.test(fs.readFileSync(f, "utf8"));
};

for (const [fil, namn] of [["bensinkostnad.js", "BC_MARKESEMBLEM"], ["ev-app.js", "MARKESEMBLEM"]]) {
  const m = las(fil).match(new RegExp("(?:var|const) " + namn + " = (\\{[^}]*\\})"));
  assert(m, namn + " saknas i " + fil);
  const karta = JSON.parse(m[1]);
  for (const [marke, slug] of Object.entries(karta)) assert(finns(slug), fil + ": " + marke + " saknar " + slug + ".svg");
  for (const marke of ["Peugeot", "Hyundai", "Porsche"]) assert(karta[marke], fil + ": " + marke);
}

const kod = las("car-advice-main.js"), i = kod.indexOf("var CA_EMBLEM = "), j = kod.indexOf("\n}\n", kod.indexOf("function caEmblemHtml("));
const { lista, html } = new Function("CA_API_BASE", kod.slice(i, j + 3) + " return { lista: CA_EMBLEM, html: caEmblemHtml };")("");
lista.forEach(s => assert(finns(s), "CA_EMBLEM: " + s));
for (const [titel, slug] of [["Peugeot 208 (2022)", "peugeot"], ["Seat Leon", "seat"], ["Aston Martin DB9", "astonmartin"],
  ["DS 4", "ds"], ["Dodge Charger", "dodge"], ["Leapmotor C10", "leapmotor"], ["MAXUS MIFA 9", "maxus"], ["XPENG G6", "xpeng"], ["Zeekr X", "zeekr"], ["Abarth 500e", "abarth"], ["Lancia Ypsilon", "lancia"], ["MG4 Trophy", "mg"], ["Mazda3", "mazda"], ["Škoda Kamiq", "skoda"]])
  assert(html(titel).includes("/ev-emblem/" + slug + ".svg"), titel);
assert.strictEqual(html("Lotus Eletre"), "");
console.log("Alla prov gröna");
