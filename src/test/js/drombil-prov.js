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
const { BILAR, byggBil, kamera, byt, sok } = fonster.caDrom3d;

let fel = 0;
function prov(namn, f) { try { f(); console.log('  ok    ' + namn); } catch (e) { fel++; console.log('  FEL   ' + namn + '\n          ' + e.message); } }

prov('varje kategori i formuläret har en 3D-bil', () => {
  const rad = huvud.slice(huvud.indexOf('var CA_KAT_ORDNING'), huvud.indexOf('];', huvud.indexOf('var CA_KAT_ORDNING')));
  const kat = rad.match(/'(\w+)'/g).map(s => s.slice(1, -1));
  assert.strictEqual(kat.length, 5);
  kat.forEach(k => assert.ok(BILAR[k], k));
});

prov('karosserna är hela, vänder normalerna rätt och står på marken', () => {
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

prov('kameran ser målet mitt i bild', () => {
  const k = kamera(.7, .1, 10, [1, 1, 0], .16, 2.6), p = [1, 1, 0, 1], ut = [0, 1, 2, 3].map(r => p.reduce((s, v, c) => s + v * k.vp[c * 4 + r], 0));
  assert.ok(Math.abs(ut[0] / ut[3]) < 1e-5 && Math.abs(ut[1] / ut[3]) < 1e-5 && Math.abs(ut[3] - 10) < 1e-4, ut.join(' '));
});

prov('innan grafikkortet svarat rör modulen ingenting', () => {
  assert.strictEqual(fonster.caDrom3d.klar, false);
  assert.strictEqual(byt.call(fonster.caDrom3d, 'suv'), undefined);
  assert.strictEqual(sok.call(fonster.caDrom3d, {}), null);
});

if (fel) process.exit(1);
