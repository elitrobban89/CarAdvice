/* CarAdvice — (c) 2026 Robert Andersson Kopler. Alla rattigheter forbehallna. */
/*
 * Prov för 3D-scenerna i "Hitta din drömbil" (drombil-3d.js), de delar som inte behöver ett grafikkort.
 *
 * Kör:  node src/test/js/drombil-prov.js
 *
 * @author Robert Andersson Kopler
 */
const assert = require('assert'), fs = require('fs'), path = require('path');
const STATIC = path.join(__dirname, '../../main/resources/static/');
const kod = fs.readFileSync(STATIC + 'drombil-3d.js', 'utf8'), huvud = fs.readFileSync(STATIC + 'car-advice-main.js', 'utf8');
const fonster = { addEventListener() {} };
new Function('window', 'document', kod)(fonster, { createElement: () => ({}), readyState: 'loading' });
const { BILAR, byggBil, kamera, byt, sok, korStart, korSteg, vikt, modell, MODELLER, TUNGA, byggTung, BANA, filZ } = fonster.caDrom3d;

let fel = 0;
function prov(namn, f) { try { f(); console.log('  ok    ' + namn); } catch (e) { fel++; console.log('  FEL   ' + namn + '\n          ' + e.message); } }

prov('varje kategori i formuläret har en 3D-bil', () => {
  const rad = huvud.slice(huvud.indexOf('var CA_KAT_ORDNING'), huvud.indexOf('];', huvud.indexOf('var CA_KAT_ORDNING')));
  const kat = rad.match(/'(\w+)'/g).map(s => s.slice(1, -1));
  assert.strictEqual(kat.length, 5);
  kat.forEach(k => assert.ok(BILAR[k], k));
});

prov('karosserna är hela, vänder normalerna rätt och står på marken', () => {
  MODELLER.forEach(r => modell(r[0].replace(/\(\?!.*?\)/g, '')));
  for (const [namn, m] of Object.entries(BILAR)) {
    const n = byggBil(m);
    assert.ok(n.v.length / 10 < 65536, namn + ' ryms i 16 bitar');
    assert.ok(n.v.every(Number.isFinite), namn + ' har bara riktiga tal');
    assert.ok(Math.max(...n.i) < n.v.length / 10, namn + ' pekar inte utanför');
    let hog = 0, lag = 9, ut = 0, antal = 0;
    for (let i = 0; i < n.v.length; i += 10) {
      const [x, y, z, a, b, c] = n.v.slice(i, i + 6);
      hog = Math.max(hog, y); lag = Math.min(lag, y);
      assert.ok(Math.abs(Math.hypot(a, b, c) - 1) < 1e-6, namn + ' normal ' + i);
      assert.ok(Math.abs(x) <= m.L / 2 + .01 && Math.abs(z) < m.B + .2, namn + ' sticker ut');
      if (n.v[i + 6] < 2 && Math.abs(z) > m.B * .8) { antal++; if (c * z > 0) ut++; }
    }
    assert.ok(ut / antal > .97, namn + ' sidorna pekar utåt: ' + ut + '/' + antal);
    assert.ok(Math.abs(hog - m.tak) < .06 && lag > .1, namn + ' höjd ' + hog + ' lägst ' + lag);
  }
});

prov('förslagens namn hittar rätt kaross', () => {
  const L = n => { const k = modell(n); return k && BILAR[k].L; };
  assert.strictEqual(L('Volkswagen ID.4 (2022)'), 4.58); assert.strictEqual(L('Volvo XC60 T8 (2020)'), 4.71); assert.strictEqual(L('Škoda Enyaq iV 80'), 4.65);
  assert.strictEqual(L('Citroën ë-C4'), 4.36); assert.strictEqual(L('Hyundai Ioniq 5 (2023)'), 4.64); assert.strictEqual(L('Hyundai Ioniq Electric'), 4.47); assert.strictEqual(L('Tesla Model Y'), 4.75);
  assert.strictEqual(L('MG MG4'), 4.29); assert.strictEqual(L('MG4 Electric'), 4.29); assert.strictEqual(L('Renault Megane E-Tech'), 4.20); assert.strictEqual(L('BMW 330e'), 4.71); assert.strictEqual(L('BMW iX3'), 4.71); assert.strictEqual(L('Toyota Yaris Cross'), 4.18);
  assert.strictEqual(modell('Ferrari 296'), null);
});

prov('kameran ser målet mitt i bild', () => {
  const k = kamera(.7, .1, 10, [1, 1, 0], .16, 2.6), p = [1, 1, 0, 1], ut = [0, 1, 2, 3].map(r => p.reduce((s, v, c) => s + v * k.vp[c * 4 + r], 0));
  assert.ok(Math.abs(ut[0] / ut[3]) < 1e-5 && Math.abs(ut[1] / ut[3]) < 1e-5 && Math.abs(ut[3] - 10) < 1e-4, ut.join(' '));
});

prov('innan grafikkortet svarat rör modulen ingenting', () => {
  assert.strictEqual(fonster.caDrom3d.klar, false);
  assert.strictEqual(byt.call(fonster.caDrom3d, 'suv'), undefined);
  assert.strictEqual(sok.call(fonster.caDrom3d, {}), null);
});

/** Kör ett helt varv. forare får läget och bestämmer gas, broms och fil. */
function varv(hk, forare) {
  const g = korStart(hk); let topp = 0;
  for (let t = 0; t < 70 && !g.slut; t += 1 / 60) { const styr = { gas: true, broms: false }; forare(g, styr); korSteg(g, styr, 1 / 60, 4.8); topp = Math.max(topp, g.v); }
  return { g, topp };
}
const ledig = (g, fil) => Math.min(...g.trafik.filter(t => !t.trasig && t.fil === fil && t.x > -t.l / 2 - 5).map(t => t.x - (t.l - 4.5) / 2), 999);
/** Byter fil när bilen framför är nära och den andra filen är fri. Annars bromsar den. */
function forsiktig(g, styr) {
  const vav = g.fil > 1 && g.stracka > BANA.smal - 140 && g.stracka < BANA.smal + 60;
  const framme = f => Math.min(...g.trafik.filter(t => !t.trasig && t.x > 0 && (t.fil === f || (vav && t.fil > 1))).map(t => t.x - (t.l - 4.5) / 2), 999);
  const andra = [1, 0, 3, 2][g.fil], pafart = g.fil > 1 && g.stracka > BANA.smal - 40;
  // Accelerationsfältet: in när det är fritt bredvid
  if (pafart) { if (g.stracka > BANA.ihop && g.trafik.every(t => t.trasig || t.fil || Math.abs(t.x) > t.l / 2 + 9)) g.fil = 0; }
  if (g.fil === 3 && vav && ledig(g, 2) > 12) g.fil = 2;
  const fram = framme(g.fil), bredvid = ledig(g, andra), fart = Math.max(0, g.v - [22, 27, 18, 20][g.fil]);
  if (!pafart && !vav && Math.abs(g.z - filZ(g.fil, g.stracka)) < .3 && fram < 30 + fart && bredvid > fram + 6) g.fil = andra;
  const nu = framme(g.fil) < 11 + fart * fart / 13;
  if (nu || (pafart && g.v > 30)) { styr.gas = false; styr.broms = nu; }
}

prov('provkörningen går att köra utan krock, och den som tittar kör om många', () => {
  let krockar = 0, omkorda = 0;
  for (let i = 0; i < 40; i++) { const { g } = varv(204, forsiktig); krockar += g.krockar; omkorda += g.omkorda; assert.ok(g.slut && g.kvar === 0); }
  assert.ok(krockar / 40 < .5, 'krockar per varv ' + krockar / 40);
  assert.ok(omkorda / 40 > 10, 'omkörda per varv ' + omkorda / 40);
});

prov('banan går från kustväg och skog via påfarten till motorvägen', () => {
  const vagar = Object.values(BANA); assert.ok(vagar.every((x, i) => !i || x > vagar[i - 1]), vagar.join());
  for (let x = 0; x < 2500; x += 5) for (let f = 0; f < 4; f++) assert.ok(Math.abs(filZ(f, x + 5) - filZ(f, x)) < 1.3, 'mjuka kurvor ' + f + ' ' + x);
  assert.ok(filZ(2, 0) - filZ(3, 0) === 3.5 && Math.abs(filZ(3, BANA.smal + 60) - filZ(2, BANA.smal + 60)) < .01 && filZ(2, BANA.ihop) === 3.5 && Math.abs(filZ(0, BANA.ihop)) < .01);
  for (const hk of [150, 250, 500]) for (let i = 0; i < 12; i++) {
    const g = korStart(hk); assert.ok(g.fil === 2 && g.trafik.some(t => t.fil > 1) && g.trafik.some(t => t.fil < 2));
    korSteg(g, {}, 1 / 60, 4.8); assert.strictEqual(g.omkorda, 0);
    for (let t = 0; t < 70 && !g.slut; t += 1 / 60) { const styr = { gas: true }; forsiktig(g, styr); korSteg(g, styr, 1 / 60, 4.8); assert.ok(g.fil < 2 || g.stracka <= BANA.slut, 'kör av i slutet av fältet'); }
    assert.ok(g.fil < 2 && Math.abs(g.z) < 4, hk + ' hk: ' + g.fil + ' ' + g.stracka);
  }
});

prov('trafiken kör inte in i varandra', () => {
  let nara = 0, antal = 0;
  for (let i = 0; i < 12; i++) { const g = korStart(200); for (let n = 0; n < 60 * 62; n++) { const styr = { gas: true }; forsiktig(g, styr); korSteg(g, styr, 1 / 60, 4.8); if (n % 30) continue;
    const syns = g.trafik.filter(t => t.x > -20 && t.x < 190); syns.forEach((a, k) => syns.slice(k + 1).forEach(b => { antal++; if (Math.abs(a.z - b.z) < 1.5 && Math.abs(a.x - b.x) < (a.l + b.l) / 2) nara++; })); } }
  assert.ok(nara / antal < .002, nara + ' av ' + antal);
});

prov('lastbilar, buss och skåpbil är hela, och lastbilarna håller sig i högerfilen', () => {
  for (const [namn, m] of Object.entries(TUNGA)) {
    const n = byggTung(m); assert.ok(n.v.every(Number.isFinite) && n.v.length / 10 < 65536, namn);
    if (m.r) for (let i = 0; i < n.v.length; i += 10) assert.ok(Math.abs(n.v[i]) <= m.L / 2 + .15 && n.v[i + 1] >= 0 && n.v[i + 1] <= m.tak + .1, namn + ' sticker ut');
  }
  const sedda = []; for (let i = 0; i < 60; i++) sedda.push(...korStart(150).trafik);
  assert.ok(sedda.filter(t => t.l > 10).length > 40 && sedda.every(t => t.l < 10 || t.fil === 0));
});

prov('fler hästkrafter ger snabbare bil, och den som bara gasar krockar men fastnar inte', () => {
  const tid = hk => { const g = korStart(hk); g.trafik = []; let t = 0; while (g.v < 100 / 3.6 && t < 60) { korSteg(g, { gas: true }, 1 / 60, 4.8); if (g.start <= 0) t += 1 / 60; } return t; };
  assert.ok(tid(300) < tid(150) && tid(150) < tid(75) && tid(204) > 5 && tid(204) < 12, [75, 150, 204, 300].map(tid).map(x => x.toFixed(1)).join(' '));
  const { g } = varv(150, () => {});
  assert.ok(g.krockar > 0 && g.stracka > 600 && Number.isFinite(g.v), g.krockar + ' ' + g.stracka);
});

prov('den man rammar går sönder, kanar ur filen och går att köra om', () => {
  const T = (x, fil, kat, z) => ({ x, fil, kat, l: (TUNGA[kat] || { L: 4.5 }).L, raknad: false, z });
  // [fil, det man rammar, plats, mitt i ett filbyte]
  for (const [fil, kat, plats] of [[2, 'suv', 200], [3, 'elbil', 200], [0, 'sport', 1900], [1, 'elbil', 1900], [0, 'lastbil', 1900], [1, 'skapbil', 1900]]) {
    const g = korStart(200), t = T(TUNGA[kat] ? 14 : 9, fil, kat); g.start = 0; g.stracka = plats; g.v = 34; g.fil = g.forra = g.fran = fil; g.z = filZ(fil, plats); g.trafik = [t];
    let smallar = 0, innan = 0;
    for (let i = 0; i < 60 * 5 && g.trafik[0] === t; i++) { innan = g.v; if (korSteg(g, { gas: true }, 1 / 60, 4.8)) { smallar++; assert.ok(g.v < innan && g.v > innan * .4, 'tappar fart men stannar inte'); }
      if (t.trasig && Math.abs(t.x) < (4.8 + t.l) / 2 - .3) assert.ok(Math.abs(t.z - g.z) > 1.75, kat + ' i fil ' + fil + ' står i vägen: ' + (t.z - g.z).toFixed(2) + ' vid ' + t.x.toFixed(1)); }
    assert.ok(t.trasig && smallar === 1 && g.krossade === 1 && g.omkorda === 0 && t.x < 0, kat + ' i fil ' + fil + ': ' + smallar + ' ' + g.omkorda + ' ' + t.x);
    assert.ok(g.fil === fil && [t.x, t.z, t.gir].every(Number.isFinite));
  }
  // Från sidan: en personbil går sönder, en lastbil håller och man studsar tillbaka
  for (const kat of ['suv', 'lastbil']) {
    const g = korStart(200), t = T(0, 0, kat, 0); g.start = 0; g.stracka = 1900; g.v = 22; g.forra = 1; g.fran = 1; g.z = -3.5; g.fil = 0; g.trafik = [t];
    for (let i = 0; i < 60; i++) korSteg(g, {}, 1 / 60, 4.8);
    assert.strictEqual(!!t.trasig, kat === 'suv', kat); assert.strictEqual(g.fil, kat === 'suv' ? 0 : 1, kat);
  }
});

prov('det lönar sig att köra snyggt i stället för att ramma alla', () => {
  let ramma = 0, snyggt = 0, krossade = 0;
  for (let i = 0; i < 25; i++) { const a = varv(200, () => {}).g; ramma += a.omkorda; krossade += a.krossade; snyggt += varv(200, forsiktig).g.omkorda; }
  assert.ok(krossade / 25 > 2 && snyggt > ramma, 'krossade ' + krossade / 25 + ', omkörda ' + ramma / 25 + ' mot ' + snyggt / 25);
});

prov('snabba bilar är snabbare än långsamma, med 0-100 nära verkligheten', () => {
  const tid = (namn, hk, el) => { const m = BILAR[modell(namn)], g = korStart(hk, vikt(m, el), el); g.trafik = []; g.start = 0; let t = 0; while (g.v < 100 / 3.6 && t < 60) { korSteg(g, { gas: true }, 1 / 60, m.L); t += 1 / 60; } return t; };
  // [bil, hästkrafter, el, ungefärlig verklig tid], långsammast först
  const rad = [['Toyota Aygo', 69, false, 14], ['MG5 Long Range', 156, true, 7.7], ['Volkswagen Golf', 150, false, 8.5], ['Volvo EX30', 272, true, 5.3], ['Tesla Model 3', 498, true, 4.4], ['Porsche Taycan', 761, true, 2.8]];
  const t = rad.map(r => tid(r[0], r[1], r[2])), text = t.map(x => x.toFixed(1)).join(' ');
  t.forEach((x, i) => { assert.ok(!i || x < t[i - 1], text); assert.ok(Math.abs(x / rad[i][3] - 1) < .25, rad[i][0] + ': ' + text); });
});

prov('MG5 är mörkblå och väger som den riktiga', () => {
  const m = BILAR[modell('MG MG5 Electric')];
  assert.strictEqual(vikt(m, true), 1625); assert.ok(/^#[0-9a-f]{6}$/.test(m.egenLack));
  assert.strictEqual((kod.match(/egenLack \|\| /g) || []).length, 2, 'både bilden och provkörningen');
});

prov('varje tecknad bil har en egen front i shadern', () => {
  const fronter = MODELLER.map(r => r[5 + 1]).filter(f => f > 9);
  // EV4 halvkombi och Fastback delar front
  assert.strictEqual(new Set(fronter).size, 17); assert.strictEqual(fronter.length, 18);
  // 13 är den som ligger i #else
  fronter.filter(f => f !== 13).forEach(f => assert.strictEqual((kod.match(new RegExp('#(el)?if FRONT==' + f + '\\b', 'g')) || []).length, 2, 'fram och bak: ' + f));
  assert.ok(BILAR[modell('Polestar 4 Long Range')].stil[0] === 23 && BILAR[modell('Polestar 3')].stil[0] < 9 && BILAR[modell('Kia EV3')].stil[0] === 24);
  assert.ok(BILAR[modell('Kia EV4 Hatchback 81.4 kWh')].L === 4.45 && BILAR[modell('Kia EV4')].L === 4.45 && BILAR[modell('Kia EV4 Fastback 58.3 kWh')].L === 4.73 && BILAR[modell('Kia EV5 81.4 kWh')].stil[0] === 26);
  assert.ok(BILAR[modell('MG ZS EV Long Range')].stil[0] === 19 && BILAR[modell('MG ZS')].stil[0] < 9 && BILAR[modell('Toyota Corolla Touring Sports')].stil[0] === 20 && BILAR[modell('Škoda Enyaq iV 80')].stil[0] === 21 && BILAR[modell('Škoda Kamiq')].stil[0] === 22);
  assert.ok(BILAR[modell('Volvo EX30')].stil[0] === 17 && BILAR[modell('Volvo XC60 T8')].stil[0] === 16 && BILAR[modell('Tesla Model 3')].stil[0] === 18);
});

prov('spelet finns bara medan sökningen pågår, med en slumpad bil bland de tecknade', () => {
  assert.strictEqual(fonster.caDrom3d.kor, undefined);
  assert.ok(huvud.includes(".ca-rubrikrad .ca-vagram{display:none;}"), "scenen överst är dold");
  assert.ok(!/titta-bil|Titta runt|ca-tittlage/.test(huvud + kod), 'Titta runt är borta');
  const { SPELBILAR } = fonster.caDrom3d;
  SPELBILAR.forEach(b => assert.ok(BILAR[modell(b[0])].stil[0] > 9, b[0] + ' ska vara en tecknad bil'));
  assert.strictEqual(new Set(SPELBILAR.map(b => modell(b[0]))).size, MODELLER.filter(r => r[6] > 9).length, 'alla tecknade bilar är med');
  assert.ok(!/>Provkör</.test(huvud) && !/>Provkör</.test(kod), 'ingen provkörknapp utanför sökningen');
  assert.strictEqual((kod.match(/= korRam\(s, bil\)/g) || []).length, 1);
  assert.ok(/s\.slut = true; if \(s\.kor\) \{ s\.kor\.sluta\(\);/.test(kod), 'resultatet avslutar körningen');
  assert.ok(/'<div class="ca-card-body">' \+[^\n]*\n[^\n]*\n\s*caElappBanner\(r, i\)/.test(huvud), 'genvägen till Elbilsladdning ligger överst på kortet');
});

prov('nästa sökning skickar med bilarna man redan sett, men bara för samma val', () => {
  const bit = huvud.slice(huvud.indexOf('var CA_VISADE_KEY'), huvud.indexOf('function caSokIgenText'));
  const lager = {}, ls = { getItem: k => lager[k] || null, setItem: (k, v) => { lager[k] = v; } };
  const { las, spara } = new Function('localStorage', bit + ';return { las: caVisadeBilar, spara: caSparaVisade }')(ls);
  const p = { carCategory: 'elbil', budget: 225000, fuelType: 'el', budgetType: 'köp', newCar: false };
  assert.deepStrictEqual(las(p), []);
  spara(p, ['MG5 (2023)', 'MG4 (2023)']);
  assert.deepStrictEqual(las(p), ['MG5 (2023)', 'MG4 (2023)']);
  assert.deepStrictEqual(las({ ...p, budget: 250000 }), []);
  assert.ok(huvud.includes('payload.undvik = visade'));
});

prov('filbytet lyssnar på pointerdown, så att det går att gasa och svänga samtidigt', () => {
  // click skickas bara för första fingret
  assert.ok(/function ratta\(k, fil\) \{[^}]*addEventListener\('pointerdown'[^}]*byt\(fil\)/.test(kod));
});

prov('väntespelet når mobilen: 3D som blir klart under sökningen tar över, och minskad rörelse döljer inte knappen', () => {
  const a = huvud.indexOf('function caSokScenTill3d'), bit = huvud.slice(a, huvud.indexOf('\n}', a) + 2), anrop = [];
  const till = ram => new Function('document', 'caSokScen', bit + ';caSokScenTill3d();')({ getElementById: () => ram }, v => anrop.push(v));
  till(null); till({ classList: { contains: () => true } });
  assert.deepStrictEqual(anrop, [], 'ingen sökning, eller redan 3D');
  till({ classList: { contains: () => false } });
  assert.deepStrictEqual(anrop, [false, true]);
  assert.ok(huvud.includes("document.addEventListener('ca-3d-klar', caSokScenTill3d)"));
  const v = kod.indexOf('function vantespel');
  assert.ok(!/stilla\(\)\) return/.test(kod.slice(v, v + 300)));
  assert.ok(/kvar && \(!stilla\(\) \|\| spelar\(\)\)/.test(kod), 'klockan går medan man kör');
});

const { nyBuckla, buckla, bucklaNormaler, skadeniva, delSteg, nyDel, DELAR, SAK, VAXT, utplacering, vagkant, Nat, puff, verkstad } = fonster.caDrom3d.skador;

prov('bucklan ligger i en egen kopia: karossens hörn är orörda, och bara plåten runt träffen flyttas', () => {
  for (const kat of ['suv', modell('Volvo V60'), 'lastbil']) {
    const m = BILAR[kat] || TUNGA[kat], n = TUNGA[kat] ? byggTung(m) : byggBil(m), v = new Float32Array(n.v), fore = v.slice(), nv = v.length / 10, b = nyBuckla(v, nv, new Float32Array(nv * 7));
    for (let i = 0; i < 6; i++) buckla(v, nv, b, { x: -m.L / 2, y: .7, z: .4, dx: 1, dz: 0, r: 1, djup: .4, tryck: TUNGA[kat] ? 0 : 1 });
    bucklaNormaler(v, new Uint16Array(n.i), nv, b);
    assert.deepStrictEqual(v, fore, kat + ': karossen ändrades');
    let flyttade = 0;
    for (let i = 0; i < nv; i++) {
      const d = Math.hypot(b[i * 7 + 3], b[i * 7 + 4], b[i * 7 + 5]); if (d > .01) flyttade++;
      assert.ok(d < .63 && b[i * 7 + 6] >= 0 && b[i * 7 + 6] <= 1, kat + ' bucklan är för djup: ' + d);
      assert.ok(Math.abs(Math.hypot(b[i * 7], b[i * 7 + 1], b[i * 7 + 2]) - 1) < 1e-3, kat + ' normal ' + i);
      if (v[i * 10] > 1) assert.strictEqual(d, 0, kat + ' fronten rördes av en smäll bakifrån');
    }
    assert.ok(flyttade > 3, kat + ': ' + flyttade);
  }
});

prov('den egna bilen tar stryk i fem steg, men körningen tar aldrig slut av det', () => {
  assert.deepStrictEqual([0, 7, 8, 30, 55, 80, 100].map(skadeniva), [0, 0, 1, 2, 3, 4, 4]);
  let mest = 0;
  for (let i = 0; i < 20; i++) { const { g } = varv(200, () => {}); mest = Math.max(mest, g.skada); assert.ok(g.skada > 8 && g.skada <= 100 && g.stracka > 600 && g.kvar === 0, g.skada + ' ' + g.stracka); assert.ok(g.handelser.length <= 14 && g.flackar.length <= 8); }
  assert.ok(mest > 55, 'störst skada ' + mest);
  // Högst ungefär en åttondel segare
  const tid = skada => { const g = korStart(200); g.trafik = []; g.start = 0; g.paketOm = 1e9; let t = 0; while (g.v < 100 / 3.6) { g.skada = skada; korSteg(g, { gas: true }, 1 / 60, 4.8); t += 1 / 60; } return t; };
  assert.ok(tid(100) > tid(0) && tid(100) < tid(0) * 1.2, tid(0) + ' ' + tid(100));
});

prov('skadan beror på var och hur hårt man träffar', () => {
  const krock = (fil, franFil, x, v, kat) => { const g = korStart(200), l = (TUNGA[kat] || { L: 4.5 }).L; g.start = 0; g.stracka = 1900; g.v = v; g.fil = g.forra = fil; g.fran = franFil; g.z = -3.5 * franFil; g.trafik = [{ x: x === undefined ? 4.65 + l / 2 : x, fil: 0, kat, l, z: 0, raknad: false }];
    for (let i = 0; i < 90 && !g.handelser.length; i++) korSteg(g, { gas: true }, 1 / 60, 4.8); return g.handelser[0]; };
  const hart = krock(0, 0, undefined, 40, 'suv'), lost = krock(0, 0, undefined, 23, 'suv'), sida = krock(0, 1, 0, 22, 'suv'), lastbil = krock(0, 1, 0, 22, 'lastbil');
  assert.ok(hart.plats === 'bak' && lost.plats === 'bak' && hart.kraft > lost.kraft + .15, hart.kraft + ' ' + lost.kraft);
  assert.ok(hart.lx < -1.5 && hart.px > 1.5, 'dess bakdel och min front');
  assert.ok(sida.plats === 'sida' && sida.typ === 'krasch' && Math.abs(sida.pz) > .5 && lastbil.typ === 'studs', sida.plats + ' ' + sida.pz + ' ' + lastbil.typ);
});

prov('skiftnyckeln lagar bilen, och den ligger bara i en körbar fil', () => {
  const g = korStart(200); g.start = 0; g.stracka = 1300; g.v = 25; g.fil = 0; g.z = 0; g.skada = 90; g.paketOm = 0; g.trafik = [];
  verkstad(g, 1 / 60); assert.ok(g.paket && g.paket.fil < 2 && g.paket.x > 90);
  g.paket.fil = 0; for (let i = 0; i < 60 * 8 && g.paket; i++) verkstad(g, 1 / 60);
  assert.ok(g.skada === 45 && g.plaster && g.handelser.some(h => h.typ === 'lagad'));
  const h = korStart(200); h.skada = 90; h.paketOm = 0; h.stracka = BANA.smal; verkstad(h, 1 / 60); assert.strictEqual(h.paket, null, 'inget där filerna går ihop');
  const hel = korStart(200); hel.paketOm = 0; verkstad(hel, 1 / 60); assert.strictEqual(hel.paket, null, 'inget när bilen är hel');
});

prov('lösa delar och rök har tak, och delarna lägger sig på vägen och försvinner', () => {
  const g = korStart(200); g.v = 0; const delar = Array.from({ length: 5 }, () => ({ typ: null, tid: 0 }));
  for (const typ of Object.keys(DELAR)) { assert.ok(SAK[typ], typ); nyDel(delar, typ, 12, 2, 5, 3, 3, 1); }
  assert.strictEqual(delar.length, 5); assert.ok(delar.every(d => d.typ));
  for (let i = 0; i < 60 * 5; i++) { delSteg(delar, g, 1 / 60, 2.4); delar.forEach(d => assert.ok(!d.typ || (d.y > 0 && [d.x, d.z, d.gir, d.nig, d.rull].every(Number.isFinite)))); }
  assert.ok(delar.every(d => !d.typ || d.y < .6), 'har landat');
  for (let i = 0; i < 60 * 12; i++) delSteg(delar, g, 1 / 60, 2.4);
  assert.ok(delar.every(d => !d.typ), 'är borta');
  const rok = []; for (let i = 0; i < 2000; i++) puff(rok, 0, 0, 0, 0, 0, 0, 1, 1, 1, 2); assert.strictEqual(rok.length, 350);
});

prov('naturen står bredvid vägen, sorterad, och formerna är hela', () => {
  const ut = utplacering(); let antal = 0;
  assert.deepStrictEqual(utplacering(), ut, 'samma varje gång');
  for (const [sort, rad] of Object.entries(ut)) {
    antal += rad.length; const n = new Nat(); VAXT[sort](n);
    assert.ok(n.v.length / 10 < 4000 && n.v.every(Number.isFinite) && Math.max(...n.i) < n.v.length / 10, sort);
    rad.forEach((p, i) => { assert.ok(!i || p[0] >= rad[i - 1][0], sort + ' är osorterad');
      const [x, z] = p, hoger = vagkant(x), vanster = x < BANA.smal + 30 ? 4 : -5.5; assert.ok(z > hoger || z < vanster, sort + ' på vägen vid ' + x + ': ' + z); });
  }
  for (const bygg of Object.values(SAK)) { const n = new Nat(); bygg(n); assert.ok(n.v.every(Number.isFinite) && n.v.length / 10 < 4000); }
  assert.ok(antal > 2000 && ut.hus.length >= 6, antal);
});

prov('när körningen avslutas släpps allt på grafikkortet, och minskad rörelse slipper skak, kast och oskärpa', () => {
  assert.ok(/s\.kor = null; s\.puffar = \[\]; s\.spar = null; stadaSpel\(\);/.test(kod));
  const stada = kod.slice(kod.indexOf('function stadaSpel'), kod.indexOf('// ── Rökens pool'));
  ['platser', 'sakNat', 'natur', 'markVao'].forEach(n => assert.ok(stada.includes(n), n));
  assert.ok(/kast = lugnt \? 0/.test(kod) && /runt = lugnt \? 0/.test(kod) && /skak = lugnt \? 0/.test(kod) && /if \(stilla\(\) \|\| fart/.test(kod) && /!lugnt && v\.tid % \.8/.test(kod));
});

prov('bilarna är klara medan man kör: ett tryck på gasen kör vidare, annars visas de', () => {
  const fraga = kod.slice(kod.indexOf('function fraga()'), kod.indexOf('function mal()'));
  assert.ok(/nedrakning\(ruta, 8, sluta\)/.test(fraga), 'utan tryck visas bilarna');
  assert.ok(/pedal\.addEventListener\('pointerdown'[^}]*vidare\(\); styr\.gas = true/.test(fraga));
  assert.ok(/vad === 'gas' && ned && !h\.repeat/.test(kod), 'den som redan håller gasen har inte svarat');
  assert.ok(/if \(!s\.kor\.paus\) ritaKor/.test(kod), 'spelet står stilla under frågan');
  assert.ok(/if \(vantar\) vantar\(\);/.test(kod), 'bilarna visas när körningen avslutas');
  assert.strictEqual(fonster.caDrom3d.klarMedSok(), null, 'ingen kör: bilarna visas direkt');
});

prov('sökresultatet väntar på spelet bara när det finns bilar att visa', () => {
  const a = huvud.indexOf('async function caVantaPaSpelet'), bit = huvud.slice(a, huvud.indexOf('\n}', a) + 2);
  assert.ok(/if \(!r\.ok \|\| !spel\) return r;/.test(bit) && /d\.recommendations\.length \? window\.caDrom3d\.klarMedSok\(\) : null/.test(bit));
  assert.ok(huvud.indexOf('r = await caVantaPaSpelet(r);') < huvud.indexOf('caStopLoadingText();', huvud.indexOf('r = await caVantaPaSpelet(r);')));
});

if (fel) process.exit(1);
