/* CarAdvice — (c) 2026 Robert Andersson Kopler. Alla rattigheter forbehallna. */
// Versionskollen: ligger något projekt efter senaste stabila version av sina beroenden?
//
//   node scripts/versionskoll.js            → rapport i markdown på stdout
//   node scripts/versionskoll.js --json     → samma sak som JSON
//
// Nattrutinen kör den dag 01 och 15 (docs/nattrutin.md, avsnitt 15), uppgraderingsjobbet dag 02 och 16. Bara GET: byggfilerna
// läses från raw.githubusercontent.com, senaste version från Maven Central och npm. Skriptet
// ändrar ingenting. Nattrutinen rapporterar bara; uppgraderingarna gör uppgraderingsjobbet (docs/versionsuppgradering.md).
//
// Varför inte context7: dess versionslistor ligger efter. 2026-11-10 visade den Spring Boot 4.1.0
// som senaste medan Maven Central hade 4.1.2. context7 är till för att läsa VAD som ändrats, inte
// för att avgöra OM något ändrats.
//
// Exitkod 0 även när något ligger efter (det är en rapport, inget larm). Exitkod 3 om ingen
// register-värd gick att nå, för då säger rapporten ingenting.

// Bara apparna som är live på elitrobban.se (användarens beslut 2026-12-13: "det är enbart
// projekten i elitrobban.se som ska hållas uppdaterade"). De fyra skolprojekten som också ligger live där
// kom med 2026-12-19 på användarens begäran. Samma repon uppgraderas av uppgraderingsjobbet,
// docs/versionsuppgradering.md. En Dockerfile läses för databasens image; den höjs alltid för hand.
const PROJEKT = [
  { namn: 'CarAdvice', repo: 'elitrobban89/CarAdvice', gren: 'main', filer: ['pom.xml'] },
  { namn: 'MiniPrisTåget', repo: 'elitrobban89/Tag', gren: 'main', filer: ['backend/pom.xml'] },
  { namn: 'Elbilsladdning', repo: 'elitrobban89/Elbilsladdning', gren: 'main', filer: ['backend/pom.xml'] },
  { namn: 'VäderKläder', repo: 'elitrobban89/VaderKlader', gren: 'main', filer: ['pom.xml'] },
  { namn: 'BiltUthyrning', repo: 'elitrobban89/BiltUthyrning', gren: 'main', filer: ['pom.xml'] },
  { namn: 'Bankomat 2.0', repo: 'elitrobban89/Bankomat2.0', gren: 'main', filer: ['pom.xml', 'web/pom.xml'] },
  { namn: 'Bränslekostnad', repo: 'elitrobban89/BensinKostnad', gren: 'main', filer: ['package.json'] },
  { namn: 'Databaser', repo: 'elitrobban89/databasWebb', gren: 'main', filer: ['pom.xml', 'Dockerfile'] },
  { namn: 'Dokumentläsaren', repo: 'elitrobban89/dokumentlasaren', gren: 'main', filer: ['pom.xml'] },
  { namn: 'Fångdjupet', repo: 'elitrobban89/fangdjupet-web', gren: 'main', filer: ['pom.xml'] },
  { namn: 'Java-labbar', repo: 'elitrobban89/Java-labbar', gren: 'main', filer: ['pom.xml'] },
];

const TIMEOUT = 30000;

// ---------- rena delar (provas i src/test/js/versionskoll-prov.js) ----------

/** Förhandsversioner räknas aldrig som "senaste": RC, milstolpar, beta, early access, -jdk5 m.fl. */
const FORHAND = /(alpha|beta|[.-]rc|[.-]cr\d|[.-]m\d|milestone|snapshot|[.-]ea\b|\bea[+.-]|preview|-jdk\d|-android|-b\d+$|incubat)/i;
/** Måste också börja med en siffra: Jedis har gamla utgåvor som heter "jedis-3.6.2" och sorterar sist. */
function arStabil(v) { return /^\d/.test(v) && !FORHAND.test(v); }

/** Jämför versioner del för del: siffror som tal, annat som text. "1.10" > "1.9". */
function jamfor(a, b) {
  const da = String(a).split(/[.\-+_]/), db = String(b).split(/[.\-+_]/);
  for (let i = 0; i < Math.max(da.length, db.length); i++) {
    const x = da[i] ?? '0', y = db[i] ?? '0';
    const nx = /^\d+$/.test(x), ny = /^\d+$/.test(y);
    if (nx && ny) { const d = Number(x) - Number(y); if (d) return Math.sign(d); }
    else if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

/** Högsta stabila versionen ur maven-metadata.xml. */
function senasteStabila(metadataXml) {
  const v = [...metadataXml.matchAll(/<version>([^<]+)<\/version>/g)].map(m => m[1].trim()).filter(arStabil);
  return v.sort(jamfor).pop();
}

/** Hur stort steget är: major, minor eller patch. */
function steg(nu, senast) {
  const a = String(nu).split('.'), b = String(senast).split('.');
  const del = (x, i) => Number(x[i] ?? 0);             // "27" är 27.0.0, så 27 → 27.0.1 är patch
  if (del(a, 0) !== del(b, 0)) return 'major';
  if (del(a, 1) !== del(b, 1)) return 'minor';
  return 'patch';
}

/**
 * Ett beroende utan <version> styrs av Spring Boots BOM, utom när pom.xml själv sätter BOM:ens
 * egenskap: <jedis.version> för jedis, <mongodb.version> för mongodb-driver-sync. Utan den här
 * raden syntes aldrig att Jedis 8.0.1 låg efter 8.1.0 (2026-12-19).
 */
function egenVersion(props, artefakt) {
  const bas = String(artefakt).split('-')[0];
  return props[artefakt + '.version'] || (bas === 'java' || bas === 'spring' ? undefined : props[bas + '.version']);
}

/** Beroenden, pluginer och parent ur en pom.xml, med ${egenskaper} upplösta. */
function lasPom(xml) {
  const utanKommentarer = xml.replace(/<!--[\s\S]*?-->/g, '');
  const props = {};
  const propBlock = (utanKommentarer.match(/<properties>([\s\S]*?)<\/properties>/) || [, ''])[1];
  for (const m of propBlock.matchAll(/<([\w.-]+)>([^<]*)<\/\1>/g)) props[m[1]] = m[2].trim();
  const los = v => v && v.replace(/\$\{([^}]+)\}/g, (h, k) => props[k] ?? h);
  const ut = [];
  const parent = utanKommentarer.match(/<parent>([\s\S]*?)<\/parent>/);
  const falt = (blk, f) => { const m = blk.match(new RegExp('<' + f + '>([^<]+)</' + f + '>')); return m ? m[1].trim() : undefined; };
  if (parent) ut.push({ typ: 'parent', g: falt(parent[1], 'groupId'), a: falt(parent[1], 'artifactId'), v: los(falt(parent[1], 'version')) });
  for (const typ of ['dependency', 'plugin']) {
    for (const m of utanKommentarer.matchAll(new RegExp('<' + typ + '>([\\s\\S]*?)</' + typ + '>', 'g'))) {
      const v = los(falt(m[1], 'version')) || egenVersion(props, falt(m[1], 'artifactId'));
      if (!v || v.includes('${')) continue;            // versionen styrs av parent/BOM
      const g = falt(m[1], 'groupId') || (typ === 'plugin' ? 'org.apache.maven.plugins' : undefined);
      if (g) ut.push({ typ, g, a: falt(m[1], 'artifactId'), v });
    }
  }
  const java = props['java.version'] || props['maven.compiler.release'] || props['maven.compiler.source'];
  return { java, beroenden: ut };
}

/** Beroenden ur package.json. "^5.2.1" → 5.2.1. */
function lasPackage(json) {
  const p = JSON.parse(json);
  const alla = { ...(p.dependencies || {}), ...(p.devDependencies || {}) };
  return { node: p.engines?.node, beroenden: Object.entries(alla)
    .map(([namn, spec]) => ({ typ: 'npm', a: namn, v: String(spec).replace(/^[\^~>=<\s]+/, '') }))
    .filter(b => /^\d/.test(b.v)) };
}

/** Databasens image ur en Dockerfile: "FROM mysql:9.7.4" → mysql 9.7.4, även via ARG. Bara exakta X.Y.Z-taggar. */
function lasDocker(dockerfile) {
  const arg = Object.fromEntries([...dockerfile.matchAll(/^ARG\s+(\w+)=(\S+)/gm)].map(m => [m[1], m[2]]));
  const text = dockerfile.replace(/\$\{(\w+)\}/g, (h, k) => arg[k] ?? h);
  return { beroenden: [...text.matchAll(/^FROM\s+(mysql|postgres|mongo|redis):(\d+\.\d+\.\d+)\b/gmi)]
    .map(m => ({ typ: 'docker', a: m[1].toLowerCase(), v: m[2] })) };
}

/** Högsta X.Y.Z i samma serie X.Y. MySQL 9.7 är LTS; nästa serie är ett eget beslut. */
function senasteISerien(taggar, nu) {
  const serie = nu.split('.').slice(0, 2).join('.') + '.';
  return taggar.filter(t => /^\d+\.\d+\.\d+$/.test(t) && t.startsWith(serie)).sort(jamfor).pop();
}

// ---------- nätet ----------

async function hamta(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT), headers: { 'User-Agent': 'caradvice-versionskoll' } });
  if (!r.ok) { const e = new Error(`${r.status} från ${new URL(url).host}`); e.status = r.status; throw e; }
  return r.text();
}
const cache = new Map();
function senasteMaven(g, a) {
  const k = g + ':' + a;
  if (!cache.has(k)) cache.set(k, hamta(`https://repo1.maven.org/maven2/${g.replace(/\./g, '/')}/${a}/maven-metadata.xml`).then(senasteStabila));
  return cache.get(k);
}
function senasteNpm(namn) {
  const k = 'npm:' + namn;
  if (!cache.has(k)) cache.set(k, hamta(`https://registry.npmjs.org/${encodeURIComponent(namn).replace('%40', '@')}/latest`).then(t => JSON.parse(t).version));
  return cache.get(k);
}

function senasteDocker(image, nu) {
  const serie = nu.split('.').slice(0, 2).join('.');
  return hamta(`https://hub.docker.com/v2/repositories/library/${image}/tags?page_size=100&name=${serie}.`)
    .then(t => senasteISerien(JSON.parse(t).results.map(x => x.name), nu));
}

async function granska(projekt) {
  const rader = [], fel = [];
  let java;
  for (const fil of projekt.filer) {
    let text;
    try { text = await hamta(`https://raw.githubusercontent.com/${projekt.repo}/${projekt.gren}/${fil}`); }
    catch (e) { fel.push(`${projekt.namn} (${projekt.gren}:${fil}): ${e.message}`); continue; }
    const las = fil.endsWith('.json') ? lasPackage(text) : fil.endsWith('Dockerfile') ? lasDocker(text) : lasPom(text);
    java = java || las.java || las.node;
    for (const b of las.beroenden) {
      try {
        const senast = b.typ === 'npm' ? await senasteNpm(b.a) : b.typ === 'docker' ? await senasteDocker(b.a, b.v) : await senasteMaven(b.g, b.a);
        if (senast && jamfor(senast, b.v) > 0) rader.push({ fil, namn: b.a, nu: b.v, senast, steg: steg(b.v, senast) });
      } catch (e) { fel.push(`${projekt.namn} ${b.a}: ${e.message}`); }
    }
  }
  return { projekt: projekt.namn, java, efter: rader, fel };
}

async function main() {
  const resultat = [];
  for (const p of PROJEKT) resultat.push(await granska(p));
  const allaFel = resultat.flatMap(r => r.fel);
  const ingenNadd = allaFel.length > 0 && resultat.every(r => r.efter.length === 0) && allaFel.length >= PROJEKT.length;
  if (process.argv.includes('--json')) { console.log(JSON.stringify(resultat, null, 1)); }
  else {
    const efter = resultat.flatMap(r => r.efter.map(e => ({ ...e, projekt: r.projekt })));
    const antal = s => efter.filter(e => e.steg === s).length;
    console.log(`## Versionskollen\n\n${PROJEKT.length} projekt, ${efter.length} beroenden efter (major ${antal('major')}, minor ${antal('minor')}, patch ${antal('patch')}).\n`);
    if (efter.length) {
      console.log('| Projekt | Fil | Beroende | Nu | Senaste stabila | Steg |\n|---|---|---|---|---|---|');
      for (const e of efter.sort((x, y) => ['major', 'minor', 'patch'].indexOf(x.steg) - ['major', 'minor', 'patch'].indexOf(y.steg)))
        console.log(`| ${e.projekt} | ${e.fil} | ${e.namn} | ${e.nu} | ${e.senast} | ${e.steg} |`);
    }
    console.log('\nJava/Node per projekt: ' + resultat.map(r => `${r.projekt} ${r.java || '?'}`).join(', '));
    if (allaFel.length) console.log('\n**Gick inte att läsa:**\n' + allaFel.map(f => '- ' + f).join('\n'));
  }
  process.exit(ingenNadd ? 3 : 0);
}

if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { arStabil, jamfor, senasteStabila, steg, lasPom, lasPackage, lasDocker, senasteISerien };
