// Mäter hur bra /api/vektor/sok hittar, med en fast lista frågor och vad ett rätt svar innehåller.
// Körs för hand mot den riktiga servern, före och efter en ändring i sökningen:
//   node src/test/js/sokmatning.js            (caradvice.onrender.com)
//   BAS=http://localhost:8080 node src/test/js/sokmatning.js
// Ingår inte i CI: den behöver nätet, och svaren ändras när nya insikter kommer in.
// "rätt" är ett regex mot bilens namn och texten. rätt: null betyder att inget ska komma tillbaka.
const BAS = process.env.BAS || 'https://caradvice.onrender.com';
const FRAGOR = [
  ['insikt', 'rost', /rost/],
  ['insikt', 'rost på Passat', /passat.*rost/],
  ['insikt', 'kamrem Ford', /ford.*kamrem|kamrem.*ford/],
  ['insikt', 'hur länge håller batteriet', /soh|batterihäls|bytas|kapacitet|livslängd|garanti/],
  ['insikt', 'vilken bil är bäst i snö', /snö|vinter|fyrhjul/],
  ['insikt', 'kan man dra släp med elbil', /släp|drag/],
  ['insikt', 'dragkrok elbil', /släp|drag/],
  ['insikt', 'ID.3 räckvidd', /id\.3.*räckvidd/],
  ['insikt', 'Kia EV9 sju säten', /ev9/],
  ['insikt', 'billig att försäkra', /försäkr/],
  ['insikt', 'tyst kupé', /tyst|ljud|buller/],
  ['insikt', 'vilken elbil laddar snabbast', /ladda.*(min|kw)|(min|kw).*ladda/],
  ['insikt', 'krocksäkerhet för barn', /(krock|ncap).*barn|barn.*(krock|ncap)/],
  ['insikt', 'barnsäkerhet', /(krock|ncap).*barn|barn.*(krock|ncap)/],
  ['insikt', 'krocktest', /krock|ncap/],
  ['insikt', 'återkallelse', /återkall/],
  ['insikt', 'räckvidd på vintern', /vinter|kyla|kallt|köld/],
  ['bil', 'MG5 Long Range', /^mg5/],
  ['bil', 'MG5', /^(mg )?mg5/],
  ['bil', 'Kia EV6', /^kia ev6/],
  ['bil', 'Volkswagen ID.4', /^volkswagen id\.4/],
  ['bil', 'Volvo V60 diesel', /^volvo v60.*diesel/],
  ['bil', 'Skoda Kamiq', /^(skoda|škoda) kamiq/],
  ['bil', 'liten snål bensinbil för stan', /bensin.*snål/],
  ['bil', 'elbil med lång räckvidd och stort bagage', /elbil.*lång räckvidd.*stort bagage/],
  ['insikt', 'tack så mycket', null],
  ['insikt', 'hej', null],
];
const vila = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  let forst = 0, andel = 0, med = 0, tysta = 0, tystaAv = 0;
  const svaren = FRAGOR.map(async ([kalla, fraga], i) => {
    await vila(i * 3100); // servern släpper igenom 20 frågor per minut och adress
    const r = await fetch(`${BAS}/api/vektor/sok?k=5&kalla=${kalla}${kalla === 'bil' ? '&min=0.45' : ''}&q=${encodeURIComponent(fraga)}`);
    return { status: r.status, traffar: r.ok ? (await r.json()).traffar : null };
  });
  for (const [i, [kalla, fraga, ratt]] of FRAGOR.entries()) {
    const svar = await svaren[i], t = svar.traffar;
    if (!t) { console.log(`FEL ${svar.status}  ${fraga}`); process.exitCode = 1; continue; }
    if (ratt === null) {
      tystaAv++; if (!t.length) tysta++;
      console.log(`${t.length ? 'BRUS' : 'tyst'}   ${fraga}${t.length ? ': ' + t[0].text.slice(0, 80) : ''}`);
    } else {
      const ok = t.map(x => ratt.test((x.text || '').toLowerCase()));
      med++; if (ok[0]) forst++; andel += ok.filter(Boolean).length / 5;
      console.log(`${ok.map(o => o ? '+' : '-').join('').padEnd(5, '.')}  ${kalla}: ${fraga}`);
    }
  }
  console.log(`\nRätt svar först: ${forst} av ${med}. Rätta bland fem: ${Math.round(andel / med * 100)} %. Tyst när det ska vara tyst: ${tysta} av ${tystaAv}.`);
})();
