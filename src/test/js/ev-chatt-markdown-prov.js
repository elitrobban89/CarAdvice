/* CarAdvice — (c) 2026 Robert Andersson Kopler. Alla rattigheter forbehallna. */
/*
 * Prov för elbilsassistentens chattbubbla: tabeller, listor och vanlig text.
 *
 * Kör:  node src/test/js/ev-chatt-markdown-prov.js
 *
 * Klipper ut chatMarkdown ur den riktiga ev-app.js och kör den. Tillkom 2026-12-19, när ett svar
 * om begagnatpriser visade en tabell som råa streck.
 */
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const kalla = fs.readFileSync(path.join(__dirname, "..", "..", "main", "resources", "static", "ev-app.js"), "utf8")
  .replace(/\r\n/g, "\n");
const start = kalla.indexOf("  function chatMarkdown(text) {");
assert(start > 0, "hittade inte chatMarkdown i ev-app.js");
const chatMarkdown = new Function(kalla.slice(start, kalla.indexOf("\n  }\n", start) + 4) + "\nreturn chatMarkdown;")();

let fel = 0;
function prov(namn, fn) {
  try { fn(); console.log("  ok    " + namn); }
  catch (e) { fel++; console.log("  FEL   " + namn + "\n          " + e.message); }
}

prov("svaret från 2026-12-19 blir en riktig tabell", () => {
  const h = chatMarkdown("Begagnade priser:\n\n| Modell | Pris |\n|--------|------|\n| Volvo EX40 | ~394 tkr |\n| Tesla Model Y | ~309 tkr |\n\nPriset kan variera.");
  assert(h.includes("<th>Modell</th>") && h.includes("<td>Tesla Model Y</td>"), h);
  assert(!h.includes("|") && !h.includes("<br>"), h);
  assert(h.endsWith("</div>Priset kan variera."), h);
});
prov("text mellan två listor hamnar utanför listorna", () => {
  const h = chatMarkdown("Nya:\n- A\n- B\n\nBegagnade:\n\n- C");
  assert.strictEqual(h, "Nya:<ul><li>A</li><li>B</li></ul>Begagnade:<ul><li>C</li></ul>");
});
prov("tomma rader mellan punkter delar inte listan", () => {
  assert.strictEqual(chatMarkdown("- A\n\n- B"), "<ul><li>A</li><li>B</li></ul>");
});
prov("numrerade punkter och punkter med stjärna blir listor", () => {
  assert.strictEqual(chatMarkdown("1. A\n2. B"), "<ul><li>A</li><li>B</li></ul>");
  assert.strictEqual(chatMarkdown("* **A** bra\n* B"), "<ul><li><strong>A</strong> bra</li><li>B</li></ul>");
});
prov("vanlig text behåller radbrytningar och stycken", () => {
  assert.strictEqual(chatMarkdown("Ett\nTvå\n\nTre"), "Ett<br>Två<br><br>Tre");
});
prov("HTML i svaret visas som text", () => {
  assert(!chatMarkdown("| <img src=x onerror=alert(1)> | b |\n|---|---|\n| <script> | d |").match(/<img|<script/));
});
prov("ett ensamt streck är ingen tabell", () => {
  assert.strictEqual(chatMarkdown("| ingen tabell |"), "| ingen tabell |");
});

console.log(fel ? "\n" + fel + " fel" : "\nAlla prov gick igenom");
process.exit(fel ? 1 : 0);
