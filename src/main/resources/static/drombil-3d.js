/* CarAdvice — (c) 2026 Robert Andersson Kopler. Alla rattigheter forbehallna. */
/*
 * "Hitta din drömbil" i riktig 3D: kustvägen under rubriken, bilarna på kategorikorten, bilen på
 * budgetreglaget, laddbilderna och burnouten medan sökningen pågår.
 *
 * Allt ritas av EN WebGL-yta som aldrig läggs i sidan. Varje plats har en vanlig canvas som får
 * sin bild kopierad därifrån. Då delar de bilar och shaders, och bara det som syns ritas.
 *
 * Bilarna är inga filer. Karossen är två svepta ytor (kropp och kupé) och allt fint (rutor, lyktor,
 * springor, hjulhus) målas i shadern ur läget på bilen, så att det är skarpt i alla storlekar.
 *
 * Filen är ett tillägg. Saknas WebGL 2 eller ett riktigt grafikkort står SVG-scenerna i
 * car-advice-main.js kvar, och formuläret fungerar likadant.
 *
 * @author Robert Andersson Kopler
 */
(function () {
  'use strict';
  if (window.caDrom3d) return;

  // ── Bilarna ───────────────────────────────────────────────────────────────
  // Mått i meter. x är framåt, y uppåt, z åt höger. topp är motorhuvens och midjans höjd längs bilen,
  // kupe är [bakrutans fot, takets bakkant, takets framkant, vindrutans fot].
  var BILAR = {
    smaabil: { lack: '#ff5a45', L: 3.62, B: .86, bas: .18, hjul: [-1.18, 1.2, .325], tak: 1.55, kupe: [-1.79, -1.46, .28, 1.12],
      topp: [[-1, .95], [-.8, .98], [.1, .97], [.55, .96], [.8, .88], [1, .78]], dorr: [-.52, .38, 1] },
    familjebil: { lack: '#a894ff', L: 4.8, B: .92, bas: .17, hjul: [-1.45, 1.45, .345], tak: 1.47, kupe: [-2.32, -1.92, .2, 1.18],
      topp: [[-1, .93], [-.8, .97], [.1, .95], [.48, .94], [.76, .87], [1, .75]], dorr: [-.92, .1, 1.08], reling: true },
    suv: { lack: '#2f9df2', L: 4.62, B: .95, bas: .27, hjul: [-1.36, 1.4, .395], tak: 1.7, kupe: [-2.24, -1.86, .16, 1.05],
      topp: [[-1, 1.05], [-.8, 1.1], [.1, 1.09], [.48, 1.08], [.8, 1.03], [1, .92]], dorr: [-.82, .14, 1.05], reling: true, suv: true },
    elbil: { lack: '#1fd08a', L: 4.74, B: .93, bas: .15, hjul: [-1.45, 1.5, .355], tak: 1.42, kupe: [-2.2, -.75, .22, 1.42], el: true,
      topp: [[-1, .9], [-.8, .95], [.1, .9], [.5, .86], [.78, .79], [1, .67]], dorr: [-.86, .12, 1.12] },
    laddhybrid: { lack: '#ffab1f', L: 4.38, B: .91, bas: .17, hjul: [-1.34, 1.36, .34], tak: 1.45, kupe: [-2.14, -1.02, .16, 1.14],
      topp: [[-1, .93], [-.8, .97], [.1, .94], [.5, .92], [.78, .86], [1, .75]], dorr: [-.78, .16, 1.05] },
    sport: { lack: '#f0283c', L: 4.45, B: .96, bas: .12, hjul: [-1.28, 1.34, .345], tak: 1.2, kupe: [-1.9, -.5, .02, .98],
      topp: [[-1, .86], [-.8, .88], [-.3, .84], [.4, .76], [.74, .71], [1, .58]], dorr: [-.62, .1, .85] }
  };
  var KORT_TON = { smaabil: [1, .42, .3], familjebil: [.72, .5, 1], suv: [.2, .62, 1], elbil: [.1, 1, .6], laddhybrid: [1, .68, .16] };

  // ── Riktiga modeller ──────────────────────────────────────────────────────
  // De vanligaste bilarna i Sverige: [namn, längd, bredd, höjd, hjulbas (meter), form, front, grill, bakljus, tillägg].
  // Måtten är tillverkarnas, avrundade till centimeter. Resten är drag man känner igen bilen på, inga kopior och inga märken.
  // form:    h halvkombi, k kombi, s sedan, f sluttande bak, u suv, c suv-kupé, v skåpform
  // front:   0 smal, 1 liggande T, 2 ljuslist, 3 rund, 4 delad, 5 fyrkantig, 6 svept
  // grill:   0 stängd, 1 bred, 2 hög, 3 två njurar, 4 smal, 5 stående med snedstreck
  // bakljus: 0 två liggande, 1 stående upp längs rutan, 2 list tvärs över, 3 två block, 4 fyrkantiga, 5 runda
  // tillägg: r takräcke, t svart tak, p svart plast runt hjulen
  // Sjutton bilar är tecknade var för sig efter foton (front 10-26): Polestar 2, MG5, Volvo V60, VW ID.4, Tesla Model Y, Kia Niro, Volvo XC60 (2021-), Volvo EX30, Tesla Model 3 (2023-), MG ZS EV (2022-),
  // Toyota Corolla Touring Sports, Skoda Enyaq (2021-2024), Skoda Kamiq, Polestar 4 (utan bakruta), Kia EV3,
  // Kia EV4 (halvkombi och Fastback delar front 25, bakljus .3 är Fastback) och Kia EV5. Deras sista fält är
  // egna profilmått, egenLack och kg (verklig färg och vikt i stället för förslagets och den uträknade), ruta [bakre hörn, lutning, list, glastak] och fälg.
  // Första träffen gäller, så den längre modellbeteckningen står före den kortare.
  var MODELLER = [
    ['volvo ex30', 4.23, 1.84, 1.55, 2.65, 'u', 17, 0, 1, 'tp', { kupe: [-1.99, -1.52, .12, 1.12], topp: [[-1, 1.02], [-.8, 1.06], [0, 1.0], [.5, 1.01], [.8, .97], [1, .88]], kantig: .13, ruta: [-1.5, .3, 0, 1], falg: 8, spoiler: true, svartSpegel: true }], ['volvo ex90', 5.04, 1.96, 1.74, 2.99, 'u', 1, 0, 1, 'r'], ['volvo ex60', 4.80, 1.90, 1.64, 2.97, 'u', 1, 0, 1, ''],
    ['volvo (ex|xc)40|volvo ec40|volvo c40', 4.44, 1.87, 1.65, 2.70, 'u', 1, 5, 1, 'rtp'], ['volvo xc60', 4.71, 1.90, 1.66, 2.87, 'u', 16, 0, 1, 'r', { kupe: [-2.23, -1.68, .16, 1.16], topp: [[-1, 1.08], [-.8, 1.12], [0, 1.06], [.48, 1.09], [.8, 1.05], [1, .95]], kantig: .11, ruta: [-1.72, .3, 0, 0], falg: 7, spoiler: true }], ['volvo xc90', 4.95, 1.92, 1.77, 2.98, 'u', 1, 5, 1, 'rp'], ['volvo xc70', 4.84, 1.87, 1.60, 2.81, 'k', 6, 5, 1, 'rp'],
    ['volvo v90', 4.94, 1.88, 1.48, 2.94, 'k', 1, 5, 1, 'r'], ['volvo v70', 4.81, 1.86, 1.55, 2.82, 'k', 6, 5, 1, 'r'], ['volvo v60', 4.76, 1.85, 1.43, 2.87, 'k', 12, 0, 1, 'r', { kupe: [-2.27, -1.86, .1, 1.13], topp: [[-1, .93], [-.8, .965], [0, .92], [.46, .95], [.8, .925], [1, .85]], kantig: .07, ruta: [-2.0, .5, 1, 1], falg: 2, ljusreling: true, spoiler: true }], ['volvo v[45]0', 4.37, 1.80, 1.44, 2.65, 'h', 6, 5, 1, ''], ['volvo s[69]0', 4.76, 1.85, 1.43, 2.87, 's', 1, 5, 3, ''],
    ['volkswagen id\\.? ?3', 4.26, 1.81, 1.56, 2.77, 'h', 2, 0, 0, 't'], ['volkswagen id\\.? ?4', 4.58, 1.85, 1.64, 2.77, 'u', 13, 0, 2, 'rtp', { kupe: [-2.14, -1.6, .34, 1.4], topp: [[-1, 1.03], [-.8, 1.09], [0, 1.04], [.56, 1.06], [.8, 1.0], [1, .9]], kantig: .09, ruta: [-1.86, .95, 2, 0], falg: 4, ljusreling: true, spoiler: true }], ['volkswagen id\\.? ?5', 4.60, 1.85, 1.61, 2.77, 'c', 2, 0, 2, 'tp'], ['volkswagen id\\.? ?7', 4.96, 1.86, 1.54, 2.97, 'f', 2, 0, 2, ''], ['volkswagen id\\.? ?buzz', 4.71, 1.99, 1.92, 2.99, 'v', 2, 0, 2, 't'],
    ['volkswagen e-?up|volkswagen up', 3.60, 1.65, 1.49, 2.42, 'h', 5, 4, 3, ''], ['volkswagen polo', 4.07, 1.75, 1.45, 2.55, 'h', 6, 4, 3, ''], ['volkswagen (e-?)?golf (variant|sportscombi|kombi)', 4.63, 1.79, 1.48, 2.69, 'k', 6, 4, 0, 'r'], ['volkswagen (e-?)?golf', 4.28, 1.79, 1.48, 2.63, 'h', 6, 4, 0, ''],
    ['volkswagen passat', 4.77, 1.83, 1.48, 2.79, 'k', 6, 1, 0, 'r'], ['volkswagen arteon', 4.87, 1.87, 1.44, 2.84, 'f', 2, 1, 0, ''], ['volkswagen (t-roc|taigo)', 4.24, 1.82, 1.57, 2.60, 'u', 0, 1, 0, 'tp'], ['volkswagen t-cross', 4.11, 1.76, 1.58, 2.55, 'u', 0, 1, 2, 'rp'], ['volkswagen tiguan', 4.51, 1.84, 1.68, 2.68, 'u', 0, 1, 0, 'rp'], ['volkswagen touareg', 4.88, 1.98, 1.72, 2.90, 'u', 0, 2, 0, 'r'], ['volkswagen (touran|sharan|caddy|multivan)', 4.53, 1.83, 1.66, 2.79, 'v', 6, 4, 0, 'r'],
    ['tesla model 3', 4.72, 1.85, 1.44, 2.88, 'f', 18, 0, 0, '', { kupe: [-1.95, -.7, .22, 1.42], topp: [[-1, .97], [-.8, 1.01], [0, .91], [.5, .92], [.8, .83], [1, .69]], kantig: .04, ruta: [-1.5, 1.15, 0, 1], falg: 9 }], ['tesla model y', 4.75, 1.92, 1.62, 2.89, 'c', 14, 0, 0, 'tp', { kupe: [-2.2, -.98, .28, 1.5], topp: [[-1, 1.06], [-.8, 1.12], [0, 1.02], [.56, 1.03], [.8, .95], [1, .81]], kantig: .04, ruta: [-1.72, 1.25, 0, 1], falg: 5 }], ['tesla model s', 4.98, 1.96, 1.44, 2.96, 'f', 6, 0, 0, ''], ['tesla model x', 5.04, 2.00, 1.68, 2.97, 'c', 6, 0, 0, ''],
    ['polestar 2', 4.61, 1.86, 1.48, 2.74, 'f', 10, 0, 2, 'p', { kupe: [-2.02, -1.0, .12, 1.12], topp: [[-1, 1.0], [-.8, 1.06], [0, .98], [.46, 1.0], [.8, .965], [1, .89]], kantig: .07, ruta: [-1.5, 1.05, 0, 1], falg: 1, spegel: 1 }], ['polestar 4(?! suv)', 4.84, 2.01, 1.53, 3.00, 'c', 23, 0, 0, 'p', { kupe: [-2.28, -.62, .24, 1.44], topp: [[-1, 1.0], [-.8, 1.05], [0, .96], [.5, .98], [.8, .92], [1, .81]], kantig: .1, ruta: [-1.62, 1.15, 0, 1], falg: 14 }], ['polestar [34]', 4.87, 1.97, 1.60, 2.98, 'c', 1, 0, 2, ''],
    ['kia (e-)?niro', 4.42, 1.83, 1.57, 2.72, 'u', 15, 0, 1, 'rp', { kupe: [-2.1, -1.64, .22, 1.2], topp: [[-1, 1.0], [-.8, 1.06], [0, 1.0], [.5, 1.03], [.8, 1.0], [1, .92]], kantig: .1, ruta: [-1.62, .3, 0, 0], falg: 6, spoiler: true }], ['kia ev6', 4.68, 1.88, 1.55, 2.90, 'c', 0, 0, 2, 'p'], ['kia ev9', 5.01, 1.98, 1.76, 3.10, 'u', 4, 0, 1, 'rp'], ['kia ev3', 4.30, 1.85, 1.56, 2.68, 'u', 24, 0, 0, 'rp', { kupe: [-2.03, -1.62, .2, 1.1], topp: [[-1, .99], [-.8, 1.04], [0, .99], [.5, 1.02], [.8, .99], [1, .92]], kantig: .14, ruta: [-1.34, .12, 0, 0], falg: 15, spoiler: true }], ['kia ev4.*(fastback|sedan)', 4.73, 1.86, 1.48, 2.82, 'c', 25, 0, .3, 'p', { kupe: [-1.98, -.82, .22, 1.44], topp: [[-1, 1.0], [-.8, 1.04], [0, .93], [.5, .94], [.8, .87], [1, .75]], kantig: .09, ruta: [-1.36, .5, 0, 0], falg: 16, svartSpegel: true }], ['kia ev4', 4.45, 1.86, 1.485, 2.82, 'c', 25, 0, 0, 'p', { kupe: [-2.1, -1.42, .16, 1.32], topp: [[-1, .95], [-.8, 1.0], [0, .93], [.5, .94], [.8, .87], [1, .75]], kantig: .09, ruta: [-1.5, .25, 0, 0], falg: 16, spoiler: true, svartSpegel: true }], ['kia ev5', 4.61, 1.875, 1.68, 2.75, 'u', 26, 0, 0, 'rp', { kupe: [-2.2, -1.8, .26, 1.2], topp: [[-1, 1.07], [-.8, 1.12], [0, 1.07], [.5, 1.1], [.8, 1.07], [1, .99]], kantig: .16, ruta: [-1.78, .1, 0, 0], falg: 17, spoiler: true, svartSpegel: true }], ['kia (e-)?soul', 4.20, 1.80, 1.61, 2.60, 'u', 0, 4, 1, 'tp'],
    ['kia picanto', 3.60, 1.60, 1.49, 2.40, 'h', 6, 4, 3, ''], ['kia (rio|stonic)', 4.07, 1.73, 1.45, 2.58, 'h', 6, 4, 0, ''], ['kia (ceed|cee.?d|proceed).*(sw|kombi|sportswagon)', 4.60, 1.80, 1.47, 2.65, 'k', 6, 4, 0, 'r'], ['kia (xceed|ceed|cee.?d|proceed)', 4.33, 1.80, 1.45, 2.65, 'h', 6, 4, 0, ''], ['kia optima', 4.86, 1.86, 1.47, 2.81, 'k', 6, 4, 0, 'r'], ['kia sportage', 4.52, 1.87, 1.65, 2.68, 'u', 4, 2, 2, 'rp'], ['kia sorento', 4.81, 1.90, 1.70, 2.82, 'u', 5, 2, 3, 'rp'],
    ['hyundai ioniq 5', 4.64, 1.89, 1.61, 3.00, 'h', 5, 0, 4, 'p'], ['hyundai ioniq 6', 4.86, 1.88, 1.50, 2.95, 'f', 5, 0, 4, ''], ['hyundai ioniq 9', 5.06, 1.98, 1.79, 3.13, 'u', 5, 0, 4, ''], ['hyundai ioniq', 4.47, 1.82, 1.45, 2.70, 'f', 6, 4, 0, ''], ['hyundai kona', 4.21, 1.80, 1.57, 2.60, 'u', 4, 0, 4, 'rtp'], ['hyundai (tucson|santa)', 4.51, 1.87, 1.65, 2.68, 'u', 4, 2, 2, 'rp'], ['hyundai i10', 3.67, 1.68, 1.48, 2.43, 'h', 6, 1, 3, ''], ['hyundai (i20|bayon|inster)', 4.04, 1.78, 1.45, 2.58, 'h', 6, 1, 2, 't'], ['hyundai i30.*(kombi|wagon)', 4.59, 1.80, 1.47, 2.65, 'k', 6, 1, 0, 'r'], ['hyundai i30', 4.34, 1.80, 1.46, 2.65, 'h', 6, 1, 0, ''],
    ['skoda enyaq.*(coupe|cupe)', 4.65, 1.88, 1.62, 2.77, 'c', 6, 2, 0, 'p'], ['skoda enyaq', 4.65, 1.88, 1.62, 2.77, 'u', 21, 0, 0, 'rp', { kupe: [-2.2, -1.64, .24, 1.28], topp: [[-1, 1.03], [-.8, 1.07], [0, 1.02], [.5, 1.05], [.8, 1.01], [1, .92]], kantig: .1, ruta: [-1.74, .4, 1, 0], falg: 12, ljusreling: true, spoiler: true, kg: 2075 }], ['skoda elroq', 4.49, 1.88, 1.63, 2.77, 'u', 4, 0, 0, 'r'], ['skoda (superb)', 4.86, 1.86, 1.48, 2.84, 'k', 6, 2, 0, 'r'], ['skoda octavia', 4.69, 1.83, 1.47, 2.69, 'k', 6, 2, 0, 'r'], ['skoda fabia', 4.00, 1.73, 1.47, 2.47, 'h', 6, 2, 3, ''], ['skoda (scala|rapid)', 4.36, 1.79, 1.47, 2.65, 'h', 6, 2, 0, ''], ['skoda citigo', 3.60, 1.65, 1.48, 2.42, 'h', 5, 2, 3, ''], ['skoda kamiq', 4.24, 1.79, 1.53, 2.65, 'u', 22, 0, 0, 'rp', { kupe: [-2.0, -1.6, .16, 1.12], topp: [[-1, .96], [-.8, 1.0], [0, .96], [.5, .98], [.8, .95], [1, .86]], kantig: .11, ruta: [-1.56, .25, 0, 0], falg: 13, spoiler: true }], ['skoda (karoq|yeti)', 4.38, 1.84, 1.60, 2.64, 'u', 4, 2, 0, 'rp'], ['skoda kodiaq', 4.70, 1.88, 1.68, 2.79, 'u', 4, 2, 0, 'rp'],
    ['bmw i3', 4.00, 1.78, 1.58, 2.57, 'h', 5, 3, 3, 't'], ['bmw (i4|4-?serie|4[2-4]\\d)', 4.78, 1.85, 1.45, 2.86, 'f', 0, 3, 0, ''], ['bmw (ix3|x3)', 4.71, 1.89, 1.68, 2.86, 'u', 0, 3, 0, 'r'], ['bmw (ix1|x1|ix2|x2)', 4.50, 1.85, 1.64, 2.69, 'u', 0, 3, 0, 'rp'], ['bmw (ix|x5|x6|x7)', 4.93, 1.98, 1.72, 2.98, 'u', 0, 3, 0, ''], ['bmw (1-?serie|1[1-4]\\d)', 4.32, 1.79, 1.43, 2.67, 'h', 0, 3, 0, ''], ['bmw (2-?serie|2[1-3]\\d)', 4.38, 1.82, 1.58, 2.67, 'v', 0, 3, 0, ''], ['bmw (i5|5-?serie|5[2-5]\\d)', 4.97, 1.87, 1.49, 2.98, 'k', 0, 3, 0, 'r'], ['bmw', 4.71, 1.83, 1.44, 2.85, 'k', 0, 3, 0, 'r'],
    ['mercedes.*(eqa|gla)', 4.46, 1.83, 1.62, 2.73, 'u', 0, 2, 2, 'p'], ['mercedes.*(eqb|glb)', 4.68, 1.83, 1.67, 2.83, 'u', 5, 2, 2, 'rp'], ['mercedes.*(eqc|glc|gle|gl)', 4.72, 1.89, 1.64, 2.87, 'u', 0, 2, 0, 'r'], ['mercedes.*(eqe|eqs|cla)', 4.95, 1.91, 1.50, 3.12, 'f', 6, 2, 2, ''], ['mercedes.*\\ba ?\\d*', 4.42, 1.80, 1.44, 2.73, 'h', 6, 2, 0, ''], ['mercedes.*\\bb ?\\d', 4.42, 1.80, 1.56, 2.73, 'v', 6, 2, 0, ''], ['mercedes', 4.75, 1.82, 1.46, 2.86, 'k', 6, 2, 0, 'r'],
    ['audi q4', 4.59, 1.87, 1.63, 2.76, 'u', 0, 2, 2, 'r'], ['audi (q8 )?e-tron(?! gt)|audi q[78]', 4.90, 1.94, 1.63, 2.93, 'u', 0, 2, 2, 'r'], ['audi (e-tron gt|a[57])', 4.90, 1.93, 1.41, 2.90, 'f', 0, 2, 2, ''], ['audi q[23]', 4.48, 1.85, 1.62, 2.68, 'u', 0, 2, 0, 'rp'], ['audi s?q[56]', 4.68, 1.89, 1.66, 2.82, 'u', 0, 2, 0, 'r'], ['audi a1', 4.03, 1.74, 1.41, 2.56, 'h', 0, 2, 3, ''], ['audi (a|s|rs) ?3', 4.34, 1.82, 1.43, 2.64, 'h', 0, 2, 0, ''], ['audi a6', 4.94, 1.89, 1.47, 2.92, 'k', 0, 2, 2, 'r'], ['audi', 4.76, 1.85, 1.44, 2.82, 'k', 0, 2, 0, 'r'],
    ['toyota aygo x', 3.70, 1.74, 1.53, 2.43, 'u', 6, 2, 3, 'tp'], ['toyota aygo', 3.46, 1.62, 1.46, 2.34, 'h', 6, 1, 1, ''], ['toyota yaris cross', 4.18, 1.77, 1.60, 2.56, 'u', 6, 2, 2, 'rp'], ['toyota yaris', 3.94, 1.75, 1.50, 2.56, 'h', 6, 2, 2, ''], ['toyota corolla (touring|kombi|sports)|toyota corolla$', 4.65, 1.79, 1.46, 2.70, 'k', 20, 0, 0, 'r', { kupe: [-2.2, -1.72, .1, 1.2], topp: [[-1, .9], [-.8, .95], [0, .91], [.5, .93], [.8, .87], [1, .74]], kantig: .06, ruta: [-1.76, .35, 0, 0], falg: 11, spoiler: true }], ['toyota auris', 4.65, 1.79, 1.46, 2.70, 'k', 6, 2, 0, 'r'], ['toyota corolla cross', 4.46, 1.83, 1.62, 2.64, 'u', 6, 2, 0, 'rp'], ['toyota corolla', 4.37, 1.79, 1.44, 2.64, 'h', 6, 2, 0, ''], ['toyota c-?hr', 4.38, 1.80, 1.56, 2.64, 'c', 6, 1, 2, 'tp'], ['toyota rav ?4', 4.60, 1.86, 1.69, 2.69, 'u', 0, 2, 0, 'rp'], ['toyota (bz4x|bz)', 4.69, 1.86, 1.65, 2.85, 'u', 0, 0, 2, 'rtp'], ['toyota prius', 4.60, 1.78, 1.42, 2.75, 'f', 6, 4, 2, ''],
    ['subaru solterra', 4.69, 1.86, 1.65, 2.85, 'u', 0, 0, 2, 'rtp'], ['subaru (outback|legacy|levorg)', 4.87, 1.88, 1.68, 2.75, 'k', 6, 1, 3, 'rp'], ['subaru', 4.64, 1.82, 1.71, 2.67, 'u', 6, 1, 3, 'rp'],
    ['nissan leaf', 4.49, 1.79, 1.54, 2.70, 'h', 6, 1, 1, 't'], ['nissan ariya', 4.60, 1.85, 1.66, 2.78, 'c', 0, 0, 2, 'tp'], ['nissan qashqai', 4.43, 1.84, 1.63, 2.67, 'u', 6, 2, 0, 'rp'], ['nissan (juke|micra)', 4.21, 1.80, 1.60, 2.64, 'c', 3, 1, 0, 'tp'], ['nissan', 4.68, 1.84, 1.73, 2.71, 'u', 4, 2, 0, 'rp'],
    ['renault megane e', 4.20, 1.77, 1.50, 2.69, 'h', 0, 0, 2, 'tp'], ['renault zoe', 4.09, 1.73, 1.56, 2.59, 'h', 6, 4, 3, ''], ['renault (scenic)', 4.47, 1.86, 1.57, 2.78, 'u', 0, 0, 2, 'tp'], ['renault 5', 3.92, 1.77, 1.50, 2.54, 'h', 5, 0, 1, 't'], ['renault clio', 4.05, 1.80, 1.44, 2.58, 'h', 6, 1, 0, ''], ['renault (captur|kadjar|austral|arkana)', 4.23, 1.80, 1.58, 2.64, 'u', 6, 1, 0, 'rtp'], ['renault megane', 4.63, 1.81, 1.45, 2.71, 'k', 6, 1, 2, 'r'],
    ['mg ?4|mg mg4', 4.29, 1.84, 1.50, 2.71, 'h', 0, 0, 2, 't'], ['mg ?5|mg mg5', 4.60, 1.82, 1.54, 2.67, 'k', 11, 0, 0, 'r', { kupe: [-2.2, -1.74, .1, 1.17], topp: [[-1, .98], [-.8, 1.03], [0, .96], [.5, .99], [.8, .93], [1, .82]], kantig: .07, ruta: [-1.78, .3, 1, 0], falg: 3, ljusreling: true, spoiler: true, egenLack: '#152c5a', kg: 1625 }], ['mg.*zs ?(ev|electric|el$)', 4.32, 1.81, 1.65, 2.59, 'u', 19, 0, 0, 'rp', { kupe: [-2.03, -1.55, .1, 1.08], topp: [[-1, 1.03], [-.8, 1.08], [0, 1.02], [.48, 1.05], [.8, 1.0], [1, .9]], kantig: .09, ruta: [-1.42, .3, 1, 0], falg: 10, ljusreling: true, spoiler: true, kg: 1695 }], ['mg.*zs', 4.32, 1.81, 1.65, 2.59, 'u', 6, 0, 0, 'rp'], ['mg', 4.67, 1.92, 1.66, 2.77, 'u', 0, 1, 2, 'rp'],
    ['byd dolphin', 4.29, 1.77, 1.57, 2.70, 'h', 6, 0, 2, 't'], ['byd (seal u|sealion|tang)', 4.79, 1.89, 1.67, 2.77, 'u', 6, 0, 2, 'r'], ['byd (seal|han)', 4.80, 1.88, 1.46, 2.92, 'f', 6, 0, 2, ''], ['byd', 4.46, 1.88, 1.62, 2.72, 'u', 0, 0, 2, 'rp'],
    ['peugeot 10[78]', 3.48, 1.62, 1.46, 2.34, 'h', 6, 1, 3, ''], ['peugeot (e-)?208', 4.06, 1.75, 1.43, 2.54, 'h', 0, 1, 2, 't'], ['peugeot (e-)?308.*(sw|kombi)', 4.64, 1.85, 1.44, 2.73, 'k', 0, 2, 0, 'r'], ['peugeot (e-)?308', 4.37, 1.85, 1.44, 2.68, 'h', 0, 2, 0, ''], ['peugeot (e-)?508', 4.78, 1.86, 1.42, 2.79, 'k', 0, 2, 2, 'r'], ['peugeot (e-)?[2345]00[68]', 4.45, 1.84, 1.62, 2.67, 'u', 0, 2, 2, 'rtp'],
    ['citroen (e-?)?c1', 3.47, 1.62, 1.46, 2.34, 'h', 3, 1, 3, 't'], ['citroen (e-?)?c3', 4.01, 1.75, 1.57, 2.54, 'h', 4, 1, 3, 'tp'], ['citroen (e-?)?c4', 4.36, 1.80, 1.52, 2.67, 'c', 4, 4, 3, 'p'], ['citroen (e-?)?c5', 4.50, 1.84, 1.67, 2.73, 'u', 4, 1, 4, 'rp'], ['citroen.*berlingo|peugeot.*(rifter|partner)|opel combo|renault kangoo|toyota proace city', 4.40, 1.85, 1.80, 2.79, 'v', 4, 1, 1, 'rp'],
    ['opel (corsa|adam|karl)', 4.06, 1.77, 1.43, 2.54, 'h', 0, 4, 0, 't'], ['opel (mokka)', 4.15, 1.79, 1.53, 2.56, 'u', 0, 0, 0, 'tp'], ['opel (ampera)', 4.16, 1.77, 1.60, 2.60, 'h', 4, 0, 2, 't'], ['opel (astra|insignia)', 4.64, 1.86, 1.48, 2.73, 'k', 6, 4, 0, 'r'], ['opel', 4.48, 1.86, 1.61, 2.68, 'u', 6, 1, 0, 'rp'],
    ['ford fiesta', 4.04, 1.74, 1.48, 2.49, 'h', 6, 2, 3, ''], ['ford focus.*(kombi|estate)|ford focus$', 4.67, 1.83, 1.48, 2.70, 'k', 6, 2, 0, 'r'], ['ford focus', 4.38, 1.83, 1.45, 2.70, 'h', 6, 2, 0, ''], ['ford mondeo', 4.87, 1.85, 1.50, 2.85, 'k', 6, 2, 0, 'r'], ['ford mustang mach', 4.71, 1.88, 1.62, 2.98, 'c', 6, 0, 3, 'tp'], ['ford (puma|ecosport)', 4.19, 1.81, 1.54, 2.59, 'u', 3, 2, 0, 'p'], ['ford (kuga|explorer|capri)', 4.61, 1.88, 1.66, 2.71, 'u', 0, 2, 0, 'rp'],
    ['mini', 3.86, 1.73, 1.45, 2.53, 'h', 3, 2, 3, 't'], ['fiat (500e?$|500[ec ]|600)', 3.63, 1.68, 1.53, 2.32, 'h', 3, 0, 3, ''], ['fiat', 4.36, 1.79, 1.50, 2.64, 'h', 6, 1, 0, ''], ['abarth', 3.67, 1.68, 1.52, 2.32, 'h', 3, 1, 3, ''],
    ['dacia spring', 3.70, 1.62, 1.52, 2.42, 'u', 4, 0, 3, 'rp'], ['dacia (sandero|logan)', 4.09, 1.85, 1.50, 2.60, 'h', 0, 1, 3, 'rp'], ['dacia (jogger|lodgy)', 4.55, 1.78, 1.63, 2.90, 'k', 0, 1, 1, 'rp'], ['dacia', 4.34, 1.81, 1.66, 2.66, 'u', 0, 1, 3, 'rp'],
    ['suzuki swift', 3.86, 1.74, 1.49, 2.45, 'h', 6, 2, 3, 't'], ['suzuki (ignis|celerio)', 3.70, 1.66, 1.60, 2.44, 'h', 3, 4, 3, 'tp'], ['suzuki', 4.30, 1.79, 1.59, 2.60, 'u', 0, 2, 0, 'rp'],
    ['mazda ?2', 4.07, 1.70, 1.50, 2.57, 'h', 6, 2, 0, ''], ['mazda ?3', 4.46, 1.80, 1.44, 2.73, 'h', 0, 2, 5, ''], ['mazda ?6', 4.81, 1.84, 1.48, 2.75, 'k', 6, 2, 0, 'r'], ['mazda mx-?30', 4.40, 1.80, 1.56, 2.66, 'c', 6, 4, 5, 'tp'], ['mazda', 4.55, 1.84, 1.68, 2.70, 'u', 6, 2, 0, 'p'],
    ['honda e$|honda e ', 3.89, 1.75, 1.51, 2.53, 'h', 3, 0, 5, ''], ['honda jazz', 4.04, 1.69, 1.53, 2.52, 'v', 6, 1, 1, ''], ['honda civic', 4.55, 1.80, 1.41, 2.73, 'h', 6, 4, 0, ''], ['honda', 4.61, 1.86, 1.68, 2.66, 'u', 6, 2, 1, 'rp'],
    ['cupra born', 4.32, 1.81, 1.54, 2.77, 'h', 6, 0, 2, 't'], ['cupra (leon)|seat leon', 4.64, 1.80, 1.45, 2.69, 'k', 6, 2, 2, 'r'], ['(cupra|seat) (formentor|tavascan|ateca|terramar|arona|tarraco)', 4.45, 1.84, 1.51, 2.68, 'c', 6, 2, 2, 'p'], ['seat (ibiza|mii)', 4.06, 1.78, 1.44, 2.56, 'h', 6, 2, 0, ''],
    ['mitsubishi (outlander|eclipse)', 4.70, 1.80, 1.71, 2.67, 'u', 6, 1, 0, 'rp'], ['jaguar i-?pace', 4.68, 1.90, 1.57, 2.99, 'c', 0, 2, 0, ''], ['porsche taycan', 4.96, 1.97, 1.38, 2.90, 'f', 5, 0, 2, ''], ['porsche (macan|cayenne)', 4.78, 1.94, 1.62, 2.89, 'c', 5, 1, 2, ''], ['lexus', 4.50, 1.84, 1.55, 2.64, 'u', 6, 2, 2, 'p'], ['xpeng|zeekr|nio|lynk', 4.70, 1.90, 1.60, 2.89, 'c', 4, 0, 2, 't'], ['smart', 4.27, 1.82, 1.64, 2.75, 'h', 6, 0, 2, 't']
  ];
  // Rutornas läge som andel av längden, och midjans höjd som andel av bilens höjd
  var FORMER = {
    h: { k: [-.475, -.315, .055, .295], t: [[-1, .64], [-.8, .67], [.1, .635], [.5, .625], [.8, .58], [1, .51]] },
    k: { k: [-.484, -.405, .045, .25], t: [[-1, .635], [-.8, .66], [.1, .645], [.48, .635], [.76, .59], [1, .505]] },
    s: { k: [-.375, -.17, .04, .25], t: [[-1, .66], [-.8, .7], [.1, .65], [.48, .635], [.76, .59], [1, .505]] },
    f: { k: [-.455, -.15, .05, .3], t: [[-1, .64], [-.8, .675], [.1, .635], [.5, .605], [.78, .555], [1, .47]] },
    u: { k: [-.48, -.385, .02, .2], t: [[-1, .655], [-.8, .685], [.1, .665], [.44, .66], [.82, .635], [1, .575]] },
    c: { k: [-.47, -.2, .04, .25], t: [[-1, .65], [-.8, .685], [.1, .645], [.48, .63], [.8, .595], [1, .525]] },
    v: { k: [-.488, -.455, .19, .405], t: [[-1, .55], [-.8, .56], [.1, .555], [.6, .55], [.85, .535], [1, .47]] }
  };
  function platta(namn) { return String(namn || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s*\(.*$/, '').replace(/\s+/g, ' ').trim(); }
  /** Nyckeln i BILAR för en riktig bil, eller null när modellen inte finns i listan. */
  function modell(namn) {
    var s = platta(namn);
    for (var i = 0; i < MODELLER.length; i++) if (new RegExp('^(?:' + MODELLER[i][0] + ')').test(s)) {
      var nyckel = 'modell' + i; if (!BILAR[nyckel]) BILAR[nyckel] = franMatt(MODELLER[i]);
      return nyckel;
    }
    return null;
  }
  function franMatt(r) {
    var L = r[1], H = r[3], form = FORMER[r[5]], hog = r[5] === 'u' || r[9].indexOf('p') >= 0, r0 = Math.min(.395, .2 + H * .062 + L * .012);
    var fram = L / 2 - (L - r[4]) * .47, bak = fram - r[4], bas = r[5] === 'u' ? .26 : r[5] === 'c' || hog ? .205 : .165;
    var b = { lack: '#a894ff', L: L, B: r[2] / 2, bas: bas, hjul: [bak, fram, r0], tak: H, kupe: form.k.map(function (k) { return k * L; }),
      topp: form.t.map(function (t) { return [t[0], t[1] * H]; }), dorr: [bak + .52, (bak + fram) / 2 + .1, fram - .36],
      reling: r[9].indexOf('r') >= 0, hajfena: r[9].indexOf('r') < 0, plast: r[9].indexOf('p') >= 0, kantig: { v: .17, u: .12, h: .05, c: .05 }[r[5]] || 0, stil: [r[6], r[7], r[8], r[9].indexOf('t') >= 0 ? 1 : 0] }, egna = r[10] || {};
    for (var n in egna) b[n] = egna[n];
    if (egna.falg) b.hjul[2] += .018;
    return b;
  }

  function potens(v, p) { return (v < 0 ? -1 : 1) * Math.pow(Math.abs(v), p); }
  function mjuk(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  function kurva(pkt, s) {
    for (var i = 1; i < pkt.length; i++) if (s <= pkt[i][0] || i === pkt.length - 1)
      return pkt[i - 1][1] + (pkt[i][1] - pkt[i - 1][1]) * mjuk(pkt[i - 1][0], pkt[i][0], s);
  }

  /** Samlar hörn: läge, normal och fyra tal till shadern [material, a, b, c]. */
  function Nat() { this.v = []; this.i = []; }
  Nat.prototype.yta = function (nu, nv, lage, extra, vand) {
    var bas = this.v.length / 10, p = [], u, v, w = nv + 1;
    for (u = 0; u <= nu; u++) for (v = 0; v <= nv; v++) p.push(lage(u / nu, v / nv));
    function at(a, b) { return p[Math.max(0, Math.min(nu, a)) * w + Math.max(0, Math.min(nv, b))]; }
    for (u = 0; u <= nu; u++) for (v = 0; v <= nv; v++) {
      var q = at(u, v), a = at(u + 1, v), b = at(u - 1, v), c = at(u, v + 1), d = at(u, v - 1);
      var ax = a[0] - b[0], ay = a[1] - b[1], az = a[2] - b[2], cx = c[0] - d[0], cy = c[1] - d[1], cz = c[2] - d[2];
      var n = [ay * cz - az * cy, az * cx - ax * cz, ax * cy - ay * cx], l = Math.hypot(n[0], n[1], n[2]);
      if (l < 1e-9) { n = [q[0] > 0 ? 1 : -1, 0, 0]; l = 1; } else if (vand) l = -l;
      var e = extra(u / nu, v / nv, q);
      this.v.push(q[0], q[1], q[2], n[0] / l, n[1] / l, n[2] / l, e[0], e[1], e[2], e[3]);
      if (u < nu && v < nv) { var k = bas + u * w + v; this.i.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); }
    }
    return this;
  };
  Nat.prototype.lada = function (x0, x1, y0, y1, z0, z1, e) {
    var h = [[x0, x1], [y0, y1], [z0, z1]], self = this;
    [[0, 1, 2], [1, 2, 0], [2, 0, 1]].forEach(function (o) {
      [0, 1].forEach(function (s) {
        var bas = self.v.length / 10, n = [0, 0, 0]; n[o[0]] = s ? 1 : -1;
        [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(function (k) {
          var q = []; q[o[0]] = h[o[0]][s]; q[o[1]] = h[o[1]][k[0]]; q[o[2]] = h[o[2]][k[1]];
          self.v.push(q[0], q[1], q[2], n[0], n[1], n[2], e[0], e[1], e[2], e[3]);
        });
        self.i.push(bas, bas + 1, bas + 2, bas, bas + 2, bas + 3);
      });
    });
    return this;
  };
  Nat.prototype.klot = function (x, y, z, rx, ry, rz, e) {
    return this.yta(10, 14, function (u, v) {
      var a = u * Math.PI, b = v * Math.PI * 2;
      return [x + rx * Math.cos(a), y + ry * Math.sin(a) * Math.cos(b), z + rz * Math.sin(a) * Math.sin(b)];
    }, function () { return e; }, false);
  };
  /** Svarvad form kring y-axeln (podiet, stolpen) eller z-axeln (däcken). profil är [radie, höjd]. */
  Nat.prototype.svarv = function (profil, delar, e, kringZ, x, z) {
    var n = profil.length - 1;
    return this.yta(n, delar, function (u, v) {
      var p = profil[Math.round(u * n)], a = v * Math.PI * 2;
      return kringZ ? [p[0] * Math.cos(a), p[0] * Math.sin(a), p[1]] : [(x || 0) + p[0] * Math.cos(a), p[1], (z || 0) + p[0] * Math.sin(a)];
    }, function (u) { return typeof e === 'function' ? e(Math.round(u * n)) : e; }, !kringZ);
  };

  function byggBil(m) {
    var n = new Nat(), H = m.L / 2, W = m.B, k = m.kupe.slice(), ka = m.kantig || 0;
    // Baktill: kantigare hörn, en baklucka som lutar in mot rutan och en stötfångare som sticker ut under den. En brant
    // bakruta börjar där luckan slutar. Fronten har sina egna tal.
    var brant = k[1] - k[0] < .8, bs = .36 - ka * .7, bz = .24 - ka * .5, lutar = brant ? .13 : .05;
    if (brant) { k[0] = -H + lutar - .01; k[1] = Math.min(k[1], k[0] + .46); }
    function midja(x) { return kurva(m.topp, x / H); }
    // Kroppen
    n.yta(60, 44, function (u, v) {
      var t = (u - .5) * Math.PI, fram = t > 0;
      if (!fram) t = -Math.PI / 2 * Math.pow(-t / Math.PI * 2, 1.35);
      var s = potens(Math.sin(t), fram ? .5 - ka : bs), bredd = Math.pow(Math.max(0, Math.cos(t)), fram ? .36 - ka * .6 : bz), akter = mjuk(.62, .97, -s);
      var x = s * H, topp = midja(x), bas = m.bas + .05 * mjuk(.8, 1, Math.abs(s)) + .05 * akter;
      var a = v * Math.PI * 2, cy = (topp + bas) / 2, hh = (topp - bas) / 2 * Math.pow(Math.max(.0001, Math.cos(t)), fram ? .07 : .02);
      var c = Math.cos(a), si = Math.sin(a), y = cy - hh * potens(c, .42), h = (y - cy) / hh;
      var z = W * bredd * potens(si, .4 - .12 * akter) * (1 - (.1 - .07 * akter) * Math.pow(Math.max(0, -h), 2) - .055 * Math.pow(Math.max(0, h), 2));
      for (var i = 0; i < 2; i++) z *= 1 + .042 * Math.pow(mjuk(m.hjul[2] * 1.9, m.hjul[2] * .8, Math.abs(x - m.hjul[i])), 1) * mjuk(topp, topp - .3, y);
      if (!fram && bredd < .02) z = si > 0 ? -.006 : .006;   // halvorna går omlott, annars syns en springa mitt på luckan
      if (akter > 0) { var stot = bas + .34; x += akter * (lutar * mjuk(stot, topp, y) + .045 * mjuk(stot - .015, stot + .03, y) + .06 * mjuk(bas + .13, bas, y)); }
      return [x, y, z];
    }, function (u, v, q) { return [0, midja(q[0]), 0, 0]; });
    // Kupén. a = höjd över midjan, b = avstånd ner från taket, c = hur mycket av sluttningen som är kvar (1 = taket)
    function takk(x) {
      var f = Math.min((k[3] - x) / (k[3] - k[2]), (x - k[0]) / (k[1] - k[0]));
      f = Math.max(0, f);
      return f < .82 ? f / 1.0 : Math.min(1, .82 + .18 * (1 - Math.pow(1 - Math.min(1, (f - .82) / .36), 2)));
    }
    function takh(x) { return m.tak - .035 * Math.pow((x - (k[1] + k[2]) / 2) / 1.2, 2); }
    n.yta(56, 36, function (u, v) {
      var x = k[0] + (k[3] - k[0]) * u, f = takk(x), fot = midja(x) - .07;
      var tak = takh(x), h = Math.max(0, tak - fot) * f;
      var a = v * Math.PI, s = Math.pow(Math.max(0, Math.sin(a)), .5), c = potens(Math.cos(a), .42);
      // Kupén följer kroppens rundning i hörnen, annars sticker foten ut som en vinge
      var run = Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(x / H)), 2 / (x > 0 ? .5 - ka : bs * .8))), x > 0 ? .16 : .1);
      var z = c * (W * .925 - W * .2 * s * f) * run;
      var bojd = .2 * Math.pow(z / W, 2);
      x += x > k[2] ? -bojd * mjuk(k[2], k[3], x) * 1.1 : x < k[1] ? bojd * mjuk(k[1], k[0], x) * .7 : 0;
      return [x, fot + h * s, z];
    }, function (u, v, q) {
      var x = k[0] + (k[3] - k[0]) * u, f = takk(x), fot = midja(x) - .07, h = Math.max(0, m.tak - fot) * f;
      return [1, q[1] - midja(x), fot + h - q[1], f];
    });
    n.lada(-H * .9, H * .88, m.bas + .02, .66, -W * .6, W * .6, [4, 0, 0, 0]);
    // Backspeglar, hajfena, reling och takspoiler
    [-1, 1].forEach(function (s) {
      n.yta(12, 16, function (u, v) {
        var a = u * Math.PI, b = v * Math.PI * 2, r = Math.pow(Math.sin(a), .6);
        return [k[3] - .46 + .085 * r * potens(Math.cos(b), .7), midja(k[3] - .46) + .125 + .07 * r * potens(Math.sin(b), .7), s * (W + .015) + .125 * potens(Math.cos(a), .75)];
      }, function () { return [m.svartSpegel ? 4 : 5, 0, 0, 0]; }, false);
      n.lada(k[3] - .5, k[3] - .43, midja(k[3] - .46) + .02, midja(k[3] - .46) + .075, s > 0 ? W * .8 : -W, s > 0 ? W : -W * .8, [4, 0, 0, 0]);
      // Räcket är ett rör som följer taket och böjer ner i ändarna
      if (m.reling) n.yta(18, 8, function (u, v) {
        var x = k[1] + .08 + (k[2] - k[1] - .12) * u, a = v * Math.PI * 2;
        return [x, takh(x) - .1 + (m.egenLack ? .1 : .078) * Math.pow(Math.sin(Math.PI * Math.min(.985, Math.max(.015, u))), .28) + .014 * Math.sin(a), s * W * .6 + .016 * Math.cos(a)];
      }, function () { return [10, m.ljusreling ? 0 : 1, 0, 0]; }, true);
    });
    if (m.spoiler) n.yta(16, 20, function (u, v) {
      var a = v * Math.PI * 2, z = (u - .5) * 2, x = k[1] + .02 + .15 * Math.cos(a) + .07 * z * z;
      return [x, takh(k[1]) - .016 + .016 * Math.sin(a) - .02 * (1 - Math.cos(a)) * 0 - .055 * Math.pow(Math.abs(z), 3), z * W * .64];
    }, function () { return [5, 0, 0, 0]; }, false);
    if (!m.reling) n.klot(k[1] + .2, m.tak - .01, 0, .13, .055, .025, [5, 0, 0, 0]);
    return n;
  }

  // ── Den tunga trafiken på motorvägen ──────────────────────────────────────
  // Byggda av lådor i fasta färger. Man ser dem mest bakifrån, så dörrar, lampor och varningsskyltar sitter där.
  var TUNGA = {
    lastbil: { L: 15.6, B: 1.27, tak: 3.95, r: .5, axlar: [-6.2, -4.9, -3.6, 3.5, 6.6], hytt: [.5, .03, .03], skap: [.62, .62, .66], band: [.5, .03, .03] },
    lastbil2: { L: 15.6, B: 1.27, tak: 3.95, r: .5, axlar: [-6.2, -4.9, -3.6, 3.5, 6.6], hytt: [.62, .62, .66], skap: [.02, .12, .3], band: [.75, .5, .05] },
    tankbil: { L: 14.6, B: 1.25, tak: 3.6, r: .5, axlar: [-5.8, -4.5, -3.2, 3, 6.1], hytt: [.02, .16, .1], tank: true },
    buss: { L: 12.4, B: 1.27, tak: 3.3, r: .48, axlar: [-3.6, 4], buss: [.03, .2, .36] },
    skapbil: { L: 5.9, B: 1, tak: 2.5, r: .36, axlar: [-1.75, 1.95], van: [.6, .6, .64] },
    skylt: { L: .4, B: .1, tak: 7.2, r: 0, axlar: [], skylt: true },
    vagvisare: { L: .4, B: .1, tak: 4.4, r: 0, axlar: [], skylt: true },
    algskylt: { L: .4, B: .1, tak: 3, r: 0, axlar: [], skylt: true }
  };
  function byggTung(m) {
    var n = new Nat(), H = m.L / 2, B = m.B, MORK = [9, .02, .018, .03], GRA = [9, .16, .16, .19], ROD = [8, .75, .02, .03], RUTA = [9, .03, .025, .07];
    function f(c) { return [9, c[0], c[1], c[2]]; }
    function par(x0, x1, y0, y1, z0, z1, e) { n.lada(x0, x1, y0, y1, z0, z1, e); n.lada(x0, x1, y0, y1, -z1, -z0, e); }
    /** Lampor, stötfångare och nummerskylt längst bak. */
    function bak(x, y) { n.lada(x - .06, x + .1, y - .1, y + .1, -B * .95, B * .95, MORK); par(x - .09, x - .05, y - .07, y + .07, B * .66, B * .92, ROD); par(x - .09, x - .05, y - .05, y + .05, B * .54, B * .63, [8, .6, .22, .02]); n.lada(x - .09, x - .05, y - .06, y + .06, -.26, .26, [9, .75, .75, .75]); }
    var VIT = [9, .85, .85, .85];
    /** Rutor ur en bild i text, sedda bakifrån bilen: # är en ruta. */
    function rutor(bild, y, z, s, e) { bild.forEach(function (rad, i) { for (var k = 0; k < rad.length; k++) if (rad[k] === '#') n.lada(-.28, -.24, y - i * s, y - i * s + s, z + k * s, z + k * s + s, e); }); }
    if (m === TUNGA.vagvisare) {
      // Blå skylt till höger om landsvägen: motorvägens symbol, E6 och en pil åt höger
      par(-.08, .08, 0, 4.2, 1.1, 1.25, GRA); n.lada(-.2, -.14, 1.75, 4.4, -2.1, 2.1, [9, .75, .75, .8]); n.lada(-.24, -.2, 1.83, 4.32, -2.02, 2.02, [9, .01, .07, .42]);
      rutor(['###..###', '#....#..', '##...###', '#....#.#', '###..###'], 3.7, -1.7, .2, VIT);
      rutor(['...####', '....###', '...#.##', '..#...#', '.#.....', '#......'], 3.7, .45, .2, VIT);
      rutor(['##################'], 2.25, -1.8, .2, VIT);
      return n;
    }
    if (m === TUNGA.algskylt) {
      n.lada(-.05, .05, 0, 1.6, -.05, .05, GRA);
      for (var h = 0; h < 14; h++) { var bb = .92 * (1 - h / 14); n.lada(-.2, -.14, 1.5 + h * .1, 1.6 + h * .1, -bb, bb, [9, .7, .03, .03]); if (h > 0 && bb > .28) n.lada(-.24, -.2, 1.5 + h * .1, 1.6 + h * .1, -bb + .17, bb - .17, [9, .9, .6, .03]); }
      rutor(['.....#.#', '.....###', '.######.', '######..', '#.#..#..', '#.#..#..'], 2.13, -.34, .085, MORK);
      return n;
    }
    if (m.skylt) {
      // Blå vägvisare över körbanan: stolpar, balk och E6 i vita rutor
      n.lada(-.12, .12, 0, 7, -7.3, -7.05, GRA); n.lada(-.12, .12, 0, 7, 6.1, 6.35, GRA); n.lada(-.1, .1, 6.7, 7, -7.3, 6.35, GRA);
      n.lada(-.2, -.14, 4.9, 7.2, -4.6, 1.2, [9, .75, .75, .8]); n.lada(-.24, -.2, 4.98, 7.12, -4.52, 1.12, [9, .01, .07, .42]);
      var TECKEN = { E: ['111', '100', '110', '100', '111'], 6: ['111', '100', '111', '101', '111'] }, z = -4.1;
      ['E', '6'].forEach(function (t) { TECKEN[t].forEach(function (rad, i) { for (var k = 0; k < 3; k++) if (rad[k] === '1') n.lada(-.28, -.24, 6.6 - i * .27, 6.87 - i * .27, z + k * .27, z + k * .27 + .27, [9, .85, .85, .85]); }); z += 1.05; });
      [-1.1, .2].forEach(function (zz) { n.lada(-.28, -.24, 5.35, 6.4, zz - .07, zz + .07, [9, .85, .85, .85]); for (var k = 0; k < 4; k++) par2(zz, k); });
      n.lada(-.28, -.24, 5.2, 5.34, -4.1, -2.1, [9, .85, .85, .85]);
      return n;
    }
    /** Pilspetsen på portalens skylt. */
    function par2(zz, k) { n.lada(-.28, -.24, 6.62 - k * .11, 6.75 - k * .11, zz - .06 - k * .08, zz + .06 + k * .08, [9, .85, .85, .85]); }
    if (m.buss) {
      n.lada(-H, H, .38, 3.2, -B, B, f(m.buss)); n.lada(-H + .3, H - .5, 3.2, 3.3, -B * .8, B * .8, GRA);
      par(-H + .5, H - .2, 1.55, 2.7, B, B + .012, RUTA); n.lada(-H - .012, -H, 1.75, 2.85, -B * .86, B * .86, RUTA); n.lada(H, H + .012, 1.2, 3, -B * .93, B * .93, RUTA);
      for (var i = 0; i < 6; i++) par(-H + 2 + i * 1.65, -H + 2.07 + i * 1.65, 1.55, 2.7, B + .012, B + .02, f(m.buss));
      n.lada(-H - .02, -H, 1.1, 1.62, -.7, .7, MORK); for (i = 0; i < 4; i++) n.lada(-H - .03, -H - .02, 1.16 + i * .12, 1.2 + i * .12, -.66, .66, GRA);
      par(-H - .03, -H, 1, 1.6, B * .74, B * .93, ROD); n.lada(-H - .02, -H, 2.98, 3.04, -.3, .3, ROD); n.lada(-H - .02, -H, .72, .84, -.26, .26, [9, .75, .75, .75]); n.lada(-H - .05, -H + .1, .38, .62, -B, B, MORK);
      return n;
    }
    if (m.van) {
      n.lada(-H, 1.35, .42, 2.42, -B, B, f(m.van)); n.lada(-H + .1, 1.2, 2.42, 2.5, -B * .88, B * .88, f(m.van)); n.lada(1.35, H, .42, 1.25, -B * .98, B * .98, f(m.van)); n.lada(1.35, 1.9, 1.25, 2.1, -B * .92, B * .92, RUTA);
      par(.4, 1.3, 1.4, 2.05, B, B + .01, RUTA); n.lada(-H - .012, -H, .7, 2.3, -.012, .012, MORK); par(-H - .012, -H, 1.45, 2.15, .08, B * .74, RUTA); par(-H - .03, -H, .95, 1.75, B * .84, B * .98, ROD);
      n.lada(-H - .06, -H + .1, .36, .62, -B, B, MORK); n.lada(-H - .02, -H, .8, .92, -.26, .26, [9, .75, .75, .75]); n.lada(-H - .02, -H, 1.18, 1.24, .05, .3, MORK);
      return n;
    }
    // Dragbilen
    n.lada(-H + .3, H - .6, .7, 1.12, -.5, .5, MORK);
    n.lada(H - 2.6, H - .06, .8, 3.05, -B * .97, B * .97, f(m.hytt)); n.lada(H - 2.6, H - 1.1, 3.05, 3.7, -B * .86, B * .86, f(m.hytt)); n.lada(H - .06, H, 1.85, 2.85, -B * .9, B * .9, RUTA); par(H - 1.35, H - .35, 1.9, 2.75, B * .97, B * .97 + .012, RUTA);
    n.lada(H - .3, H, .35, .85, -B * .97, B * .97, MORK); par(H - .5, H - .35, 1.9, 2.7, B + .08, B + .26, MORK);
    if (m.tank) {
      n.yta(1, 28, function (u, v) { var a = v * Math.PI * 2; return [-H + .35 + (H * 2 - 3.4) * u, 2.3 + 1.2 * Math.sin(a), 1.2 * Math.cos(a)]; }, function () { return [10, 0, 0, 0]; }, true);
      n.klot(-H + .35, 2.3, 0, .34, 1.2, 1.2, [10, 0, 0, 0]);
      n.lada(-H - .03, -H + .1, 1.95, 2.5, -.4, .4, [9, .8, .28, .01]); n.lada(-H - .05, -H - .03, 2.21, 2.24, -.4, .4, MORK);
      par(-H + .3, -H + .36, 1.1, 3.4, .5, .56, GRA); for (i = 0; i < 7; i++) n.lada(-H + .28, -H + .31, 1.3 + i * .3, 1.34 + i * .3, .5, .56, GRA);
    } else {
      var x = -H + .1; n.lada(x, H - 3.05, 1.2, 3.92, -B * .985, B * .985, f(m.skap));
      par(x + .5, H - 3.6, 2.15, 2.75, B * .985, B * .985 + .01, f(m.band));
      // Bakdörrarna: ram, springa, stänger, gångjärn och de rödgula skyltarna
      par(x - .05, x, 1.12, 3.95, B * .92, B, GRA); n.lada(x - .05, x, 3.84, 3.95, -B, B, GRA); n.lada(x - .05, x, 1.12, 1.24, -B, B, GRA); n.lada(x - .015, x, 1.2, 3.9, -.015, .015, MORK);
      par(x - .045, x - .01, 1.24, 3.84, .2, .235, [9, .4, .4, .45]); par(x - .045, x - .01, 1.24, 3.84, .78, .815, [9, .4, .4, .45]); n.lada(x - .02, x, 2.7, 3.3, -.95, .95, f(m.band)); par(x - .06, x - .02, 1.75, 1.8, .2, .5, GRA);
      par(x - .07, x - .05, 1.3, 1.56, .3, 1.12, [9, .6, .02, .02]); par(x - .08, x - .07, 1.34, 1.52, .34, 1.08, [9, .85, .55, .02]);
      par(x - .07, x - .05, 3.86, 3.93, B * .8, B * .97, ROD); par(-1.8, 2, .5, 1.12, B * .93, B * .96, f(m.skap));
    }
    bak(-H + .12, .82); par(-H + .75, -H + .8, .22, 1.05, B * .5, B * .98, MORK);
    return n;
  }
  function kropp(kat) { return BILAR[kat] || TUNGA[kat]; }

  /** Ett hjul runt z-axeln med radien 1. Fälgens ekrar målas i shadern. */
  function byggHjul() {
    var n = new Nat();
    n.svarv([[.3, -.34], [.9, -.34], [.985, -.27], [1, -.18], [1, .18], [.985, .27], [.93, .325], [.8, .345], [.735, .33]], 40, function (i) { return [2, i, 0, 0]; }, true);
    n.svarv([[.735, .33], [.7, .335], [.68, .29], [.67, .16]], 40, [10, 0, 0, 0], true);
    n.svarv([[.68, .17], [.45, .2], [.2, .235], [.0001, .24]], 40, [3, 0, 0, 0], true);
    return n;
  }
  var PODIE = 2.42;
  function byggPodie() {
    var n = new Nat();
    n.svarv([[.0001, 0], [1.2, 0], [1.9, 0], [PODIE, 0]], 56, [6, 0, 0, 0]);
    n.svarv([[PODIE, 0], [PODIE + .05, -.03]], 56, [10, 0, 0, 0]);
    n.svarv([[PODIE + .05, -.03], [PODIE + .05, -.13]], 56, [8, -1, 0, 0]);
    n.svarv([[PODIE + .05, -.13], [PODIE + .2, -.15], [PODIE + .24, -.4]], 56, [9, .05, .035, .12]);
    return n;
  }
  function stolpe(n, x, z) {
    n.lada(x - .2, x + .2, .06, 1.62, z - .13, z + .13, [9, .62, .72, .74]);
    n.lada(x - .2, x + .2, 1.62, 1.72, z - .13, z + .13, [8, .1, 1, .55]);
    n.lada(x - .13, x + .13, 1.08, 1.46, z + .13, z + .15, [8, .05, .5, .36]);
    n.lada(x - .13, x + .13, .66, .92, z + .13, z + .17, [4, 0, 0, 0]);
    n.lada(x - .32, x + .32, 0, .07, z - .24, z + .24, [9, .1, .09, .17]);
    return n;
  }
  function kabel(n, pkt, r, e) {
    return n.yta(24, 8, function (u, v) {
      var s = 1 - u, a = v * Math.PI * 2, q = [0, 1, 2].map(function (j) { return s * s * s * pkt[0][j] + 3 * s * s * u * pkt[1][j] + 3 * s * u * u * pkt[2][j] + u * u * u * pkt[3][j]; });
      return [q[0] + r * Math.cos(a) * .7, q[1] + r * Math.sin(a), q[2] + r * Math.cos(a) * .7];
    }, function () { return e; });
  }
  function byggHus() {
    var n = new Nat(), vagg = [9, .62, .5, .72], tak = [9, .3, .085, .16];
    n.lada(-1.9, 1.9, 0, 1.75, -1.3, 1.3, vagg);
    // Gavlar och sadeltak
    [-1.3, 1.3].forEach(function (z) {
      var b = n.v.length / 10; [[-1.9, 1.75], [1.9, 1.75], [0, 3]].forEach(function (p) { n.v.push(p[0], p[1], z, 0, 0, z > 0 ? 1 : -1, 9, .62, .5, .72); }); n.i.push(b, b + 1, b + 2);
    });
    [-1, 1].forEach(function (s) {
      [0, .13].forEach(function (t) {
        n.yta(1, 1, function (u, v) { return [s * 2.2 * (1 - u), 1.6 + 1.5 * u - t + .06, (v - .5) * 3.1]; }, function () { return tak; }, s < 0);
      });
      n.yta(1, 1, function (u, v) { return [s * 2.2 * (1 - u), 1.66 + 1.5 * u - .15 * v, 1.55]; }, function () { return [9, .82, .7, .86]; }, s > 0);
    });
    n.lada(-1.45, -.65, 0, 1.3, 1.3, 1.34, [9, .13, .07, .2]);
    n.lada(-1.3, -.8, .85, 1.18, 1.34, 1.36, [8, 1.5, .85, .35]);
    n.lada(-.3, .45, .7, 1.3, 1.3, 1.34, [8, 1.6, .9, .38]); n.lada(.05, .1, .7, 1.3, 1.34, 1.37, vagg);
    n.lada(-.25, .25, 1.98, 2.4, 1.3, 1.33, [8, 1.3, .7, .3]);
    // Laddboxen
    n.lada(.95, 1.4, .72, 1.34, 1.3, 1.46, [9, .85, .9, .95]); n.lada(1.02, 1.33, 1.14, 1.25, 1.46, 1.475, [8, .08, 1.6, .75]);
    kabel(n, [[1.17, .76, 1.44], [1.1, -.1, 1.8], [1.9, .1, 2], [1.72, .62, 1.62]], .045, [8, .05, .75, .4]);
    n.lada(-2.6, 2.6, -.1, 0, -1.7, 2.1, [9, .09, .075, .17]);
    return n;
  }

  // ── Shaders ───────────────────────────────────────────────────────────────
  var GEMENSAMT = '#version 300 es\nprecision highp float;\nuniform vec3 uKam,uSol,uNyckel;\n' +
    'float tal(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}\n' +
    'float brus(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(tal(i),tal(i+vec2(1,0)),f.x),mix(tal(i+vec2(0,1)),tal(i+vec2(1,1)),f.x),f.y);}\n' +
    'vec3 ton(vec3 c){c*=.6;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}\n';

  var BIL_VS = '#version 300 es\nprecision highp float;\nlayout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aE;layout(location=3) in vec4 aB;\n' +
    'uniform mat4 uVP;uniform vec4 uPlats;uniform vec4 uNav;uniform vec2 uRull;uniform float uSnurr,uSpegel,uGir;out vec3 vO,vP,vN;out vec4 vE;out float vB;\n' +
    // aB är bucklan: hur långt plåten tryckts in och hur skrapad den är. Måleriet räknas ur läget före bucklan, så lyktor och springor följer med.
    'void main(){vec3 p=aP+aB.xyz,n=aN;vO=aP;vE=aE;vB=aB.w;\n' +
    // Hjulet: skala, sida och snurr. Kroppen: nigning och höjd.
    'if(uNav.w>0.){p*=uNav.w;if(uSnurr>0.)p.z*=1.;p.z*=sign(uNav.z);n.z*=sign(uNav.z);p+=uNav.xyz;}\n' +
    'else{\n' +
    'float c=cos(uPlats.w),s=sin(uPlats.w);p.xy=mat2(c,s,-s,c)*(p.xy-vec2(0,.4))+vec2(0,.4);n.xy=mat2(c,s,-s,c)*n.xy;}\n' +
    // Rullningen: en volt i luften, eller en buss som gungar
    'if(uRull.x!=0.){float rc=cos(uRull.x),rs=sin(uRull.x);mat2 Q=mat2(rc,rs,-rs,rc);p.yz=Q*(p.yz-vec2(uRull.y,0.))+vec2(uRull.y,0.);n.yz=Q*n.yz;}\n' +
    // Giren: bakvagnen slänger runt framaxeln
    'float gc=cos(uGir),gs=sin(uGir);mat2 G=mat2(gc,gs,-gs,gc);p.xz=G*(p.xz-vec2(1.4,0.))+vec2(1.4,0.);n.xz=G*n.xz;\n' +
    'p+=uPlats.xyz;p.y*=uSpegel;n.y*=uSpegel;vP=p;vN=n;gl_Position=uVP*vec4(p,1);}';

  var BIL_FS = GEMENSAMT + 'in vec3 vO,vP,vN;in vec4 vE;in float vB;out vec4 ut;\n' +
    'uniform vec4 uSkada;uniform vec2 uSpel;uniform vec3 uLack,uTon;uniform vec4 uHjul,uMatt,uDorr,uStil,uRuta;uniform float uSnurr,uFart,uSpegel,uPod,uBroms,uGlod,uTona;\n' +
    'vec3 miljo(vec3 d,float r){float y=d.y;\n' +
    'vec3 c=mix(vec3(1.55,.7,.42),vec3(.95,.3,.5),smoothstep(0.,.2+r*.2,y));c=mix(c,vec3(.36,.18,.66),smoothstep(.12,.5,y));c=mix(c,vec3(.12,.09,.36),smoothstep(.45,1.,y));\n' +
    'vec3 m=mix(vec3(.17,.09,.2),vec3(.035,.025,.07),smoothstep(0.,-.55,y));c=mix(m,c,smoothstep(-.03-r*.35,.03+r*.35,y));\n' +
    'float s=max(dot(d,uSol),0.);c+=vec3(1.,.5,.24)*pow(s,10.)*.8+vec3(5.,3.3,1.8)*pow(s,mix(500.,30.,r))*(1.-r*.8);\n' +
    // Studioljuset följer kameran, så att sidan man ser aldrig blir svart. En bred ruta och en smal rand.
    'float k=dot(d,uNyckel);c+=vec3(1.,.93,1.1)*smoothstep(.72-r*.3,.86+r*.1,k)*(1.15-r*.55);\n' +
    'float l=dot(d,normalize(vec3(uNyckel.x*.2,1.,uNyckel.z*.35)));c+=vec3(.95,.85,1.15)*smoothstep(.94-r*.2,.965,l)*(.9-r*.4);return c;}\n' +
    'float kant(float d){float w=fwidth(d)+1e-5;return smoothstep(-w,w,d);}\n' +
    'float linje(float d,float b){float w=fwidth(d)+1e-5;return (1.-smoothstep(b,b+w*1.3,abs(d)))*min(1.,b*2.4/w);}\n' +
    'float ruta(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return r-length(max(q,0.))-min(max(q.x,q.y),0.);}\n' +
    // Avstånd in i en konvex fyrhörning, hörnen motsols
    'float hp(vec2 p,vec2 a,vec2 b){vec2 d=normalize(b-a),e=p-a;return d.x*e.y-d.y*e.x;}\n' +
    'float fyr(vec2 p,vec2 a,vec2 b,vec2 c,vec2 d){return min(min(hp(p,a,b),hp(p,b,c)),min(hp(p,c,d),hp(p,d,a)));}\n' +
    'float natt(vec2 p){vec2 g=vec2(p.x+.5*step(1.,mod(p.y,2.)),p.y);g=abs(fract(g)-.5);return kant(.4-max(g.x,g.y));}\n' +
    // Det som står mellan kameran och den egna bilen löses upp i punkter
    'void main(){if(uTona>0.&&fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584))))<uTona)discard;\n' +
    'if(uSpegel<0.){vec3 d=vP-uKam;vec3 h=uKam+d*(-uKam.y/d.y);if(uPod>0.&&length(h.xz)>uPod)discard;}\n' +
    'vec3 N=normalize(vN),V=normalize(uKam-vP),o=vO;int id=int(vE.x+.5);\n' +
    'vec3 farg=uLack,glod=vec3(0);float metall=.55,skrov=.0,glans=1.;\n' +
    'if(id==0){\n' +
    ' float d0=length(o.xy-vec2(uHjul.x,uHjul.z)),d1=length(o.xy-vec2(uHjul.y,uHjul.z)),dh=min(d0,d1),rh=uHjul.z*1.13;\n' +
    ' if(dh<rh&&abs(o.z)>uMatt.y*.5)discard;\n' +
    ' if(gl_FrontFacing==(uSpegel>0.)){ut=vec4(.012,.01,.022,1);return;}\n' +
    ' float sida=smoothstep(.55,.8,abs(N.z)),fram=smoothstep(.3,.55,N.x)*step(0.,o.x),bak=smoothstep(.3,.55,-N.x)*step(o.x,0.);\n' +
    ' float hojd=vE.y,yl=hojd-.2;\n' +
    // Karaktärslinjen längs sidan och skålningen under den
    ' float dl=o.y-yl-.03*o.x/uMatt.x;N.y+=sida*(.34*clamp(dl/.018,-1.,1.)*exp(-abs(dl)/.085)-.3*exp(-pow((o.y-uMatt.z-.24)/.08,2.)));\n' +
    ' N=normalize(N);\n' +
    // Springor
    ' float f=0.;float dy=kant(o.y-uMatt.z-.17)*kant(hojd-.015-o.y);\n' +
    ' f=max(f,linje(o.x-uDorr.x-.1*smoothstep(.5,.2,o.y-.2),.005)*dy);f=max(f,linje(o.x-uDorr.y,.005)*dy);f=max(f,linje(o.x-uDorr.z+.1*(hojd-o.y),.005)*dy);\n' +
    ' f=max(f,linje(o.y-uMatt.z-.17,.005)*kant(o.x-uDorr.x)*kant(uDorr.z-o.x));f*=sida;\n' +
    ' float huv=smoothstep(.6,.8,N.y);f=max(f,huv*linje(abs(o.z)-uMatt.y*.74,.006)*step(uDorr.z,o.x));\n' +
    ' farg*=1.-.88*f;glans*=1.-.8*f;\n' +
    // Handtag
    ' float hd=max(ruta(vec2(o.x-uDorr.y+.17-.29,o.y-yl-.055),vec2(.085,.013),.012),ruta(vec2(o.x-uDorr.x-.15,o.y-yl-.055),vec2(.085,.013),.012));float hk=kant(hd)*sida;farg=mix(farg,FRONT==18?vec3(.02):uLack*.55+.12,hk);\n' +
    // Svart plast nertill och runt hjulhusen
    ' float pl=kant(uMatt.z+(uMatt.w>1.5&&FRONT!=25?.16:.075)-o.y);if(uMatt.w>1.5)pl=max(pl,kant(rh+.075-dh)*sida);else pl=max(pl,kant(rh+.018-dh)*sida*.9);\n' +
    // Fronten
    ' float yf=hojd-.12;vec2 q=vec2(abs(o.z),o.y);float ly=0.;\n' +
    '#if FRONT>9\n' +
    ' if(o.x>uMatt.x*.55){\n' +
    '  float B=uMatt.y,g=-1.,li=-1.,led=0.,pr=0.,kr=0.,vit=0.,yp=-.23,mon=0.;vec2 p=vec2(q.x+max(0.,uMatt.x*.9-o.x),o.y-uDorr.w);\n' +
    '#if FRONT==10\n' +
    '   g=fyr(p,vec2(-1,-.125),vec2(.47,-.125),vec2(.53,.04),vec2(-1,.04));mon=natt(vec2(o.z*17.,o.y*34.));\n' +
    '   li=fyr(p,vec2(.57,-.1),vec2(.98,-.085),vec2(1.14,.06),vec2(.58,.04));\n' +
    '   led=max(kant(fyr(p,vec2(.58,.012),vec2(1.08,.026),vec2(1.12,.044),vec2(.58,.03))),kant(ruta(p-vec2(.9,-.03),vec2(.011,.05),.004)));led=max(led,kant(ruta(p-vec2(.83,-.036),vec2(.075,.009),.004)));\n' +
    '   pr=kant(.026-length(p-vec2(.66,-.04)))+kant(.026-length(p-vec2(.735,-.04)));\n' +
    '   float n=fyr(p,vec2(-1,-.45),vec2(.7,-.45),vec2(.78,-.315),vec2(-1,-.315));n=min(n,abs(p.y+.385)-.012);g=max(g,max(n,ruta(p-vec2(.95,-.27),vec2(.022,.075),.01)));\n' +
    '#elif FRONT==11\n' +
    '   li=fyr(p,vec2(.4,-.04),vec2(.92,-.115),vec2(1.24,.09),vec2(.64,.045));\n' +
    '   led=max(kant(fyr(p,vec2(.46,-.014),vec2(.64,.018),vec2(1.2,.07),vec2(.64,.036))),kant(fyr(p,vec2(.62,-.066),vec2(.9,-.1),vec2(.95,-.085),vec2(.62,-.052))));\n' +
    '   pr=.8*(kant(.028-length(p-vec2(.76,-.025)))+kant(.028-length(p-vec2(.86,-.02))));\n' +
    // Svart list mellan lyktorna, laddluckan under den, lågt intag med stående ribbor och trekantiga luftintag i hörnen
    '   float lucka=ruta(vec2(o.z,p.y+.075),vec2(.1,.062),.02);g=max(ruta(vec2(o.z,p.y+.006),vec2(.5,.036),.012),fyr(p,vec2(-1,-.52),vec2(.6,-.52),vec2(.78,-.35),vec2(-1,-.35)));g=max(g,min(-lucka,g));\n' +
    '   g=max(g,fyr(p,vec2(.74,-.3),vec2(1.08,-.45),vec2(1.04,-.16),vec2(.74,-.255)));mon=step(p.y,-.33)*step(p.x,.74)*kant(abs(fract(o.z*22.)-.5)-.2);\n' +
    '   farg*=1.-.75*linje(lucka,.004)*fram;kr=.55*linje(p.y+.043,.005)*step(q.x,.5)*step(.1,q.x);yp=-.235;\n' +
    '#elif FRONT==12\n' +
    '   g=fyr(p,vec2(-1,-.17),vec2(.3,-.17),vec2(.37,.035),vec2(-1,.035));kr=kant(g+.016)-kant(g);mon=kant(abs(fract(o.z*24.)-.5)-.22);kr=max(kr,kant(g)*max(linje(p.y+.068-o.z*.3,.011),kant(.045-length(vec2(o.z,p.y+.068)))));\n' +
    '   li=fyr(p,vec2(.43,-.095),vec2(.9,-.09),vec2(1.13,.06),vec2(.43,.035));\n' +
    '   led=max(kant(ruta(p-vec2(.7,-.018),vec2(.27,.0105),.005)),kant(fyr(p,vec2(.8,-.08),vec2(.825,-.08),vec2(.865,.035),vec2(.84,.035))));pr=.5*(kant(ruta(p-vec2(.62,-.058),vec2(.05,.016),.008))+kant(ruta(p-vec2(.62,.016),vec2(.05,.01),.005)));\n' +
    '   g=max(g,fyr(p,vec2(-1,-.44),vec2(.44,-.44),vec2(.54,-.31),vec2(-1,-.31)));float n=fyr(p,vec2(.62,-.44),vec2(.93,-.4),vec2(.96,-.25),vec2(.74,-.31));g=max(g,n);kr=max(kr,kant(n)*linje(p.y+.395-.1*(p.x-.62),.007));\n' +
    '#elif FRONT==14\n' +
    '   li=fyr(p,vec2(.5,-.075),vec2(.92,-.06),vec2(1.16,.115),vec2(.86,.075));\n' +
    '   led=max(kant(fyr(p,vec2(.56,-.055),vec2(.86,.05),vec2(1.12,.098),vec2(.86,.064))),.5*linje(p.y+.05-.05*(p.x-.6),.006)*step(.6,p.x)*step(p.x,.9));pr=kant(.026-length(p-vec2(.77,-.018)))+kant(.026-length(p-vec2(.87,.012)));\n' +
    '   g=fyr(p,vec2(-1,-.46),vec2(.5,-.46),vec2(.6,-.36),vec2(-1,-.355));g=max(g,fyr(p,vec2(.72,-.36),vec2(.98,-.33),vec2(.98,-.29),vec2(.74,-.32)));mon=.4*step(.5,fract(o.y*40.));kr=.6*kant(fyr(vec2(q.x,p.y),vec2(-1,.012),vec2(.012,.012),vec2(.034,.058),vec2(-1,.058)));yp=-.27;\n' +
    '#elif FRONT==15\n' +
    '   li=fyr(p,vec2(.68,-.2),vec2(.93,-.17),vec2(1.02,-.02),vec2(.62,-.045));\n' +
    '   led=kant(.011-abs(li-.02))*max(step(.86,p.x),step(-.075,p.y));led=max(led,kant(fyr(p,vec2(.8,-.12),vec2(.83,-.12),vec2(.88,-.04),vec2(.85,-.04))));pr=kant(ruta(p-vec2(.75,-.085),vec2(.032,.022),.008))+kant(ruta(p-vec2(.75,-.145),vec2(.026,.018),.008));\n' +
    '   g=max(ruta(vec2(o.z,p.y-.012),vec2(.6,.019),.012),fyr(p,vec2(-1,-.37),vec2(.57,-.37),vec2(.63,-.15),vec2(-1,-.15)));g=max(g,fyr(p,vec2(.5,-.47),vec2(1.12,-.42),vec2(1.12,-.24),vec2(.6,-.27)));mon=step(p.y,-.1)*step(p.x,.6)*step(.5,fract(o.y*26.));kr=max(linje(p.y+.012,.004)*step(q.x,.6),kant(fyr(p,vec2(-1,-.49),vec2(.6,-.47),vec2(.74,-.385),vec2(-1,-.4))));yp=-.25;\n' +
    '#elif FRONT==16\n' +
    '   g=ruta(vec2(o.z,p.y+.075),vec2(.4,.125),.05);mon=natt(vec2(o.z*17.,o.y*34.));kr=kant(g)*max(linje(p.y+.075-o.z*.33,.01),kant(.052-length(vec2(o.z,p.y+.075))));\n' +
    '   li=fyr(p,vec2(.44,-.035),vec2(.6,-.115),vec2(1.08,-.085),vec2(1.22,.09));\n' +
    '   led=max(kant(ruta(p-vec2(.83,-.012),vec2(.21,.012),.005)),kant(fyr(p,vec2(.96,-.075),vec2(.99,-.075),vec2(1.05,.055),vec2(1.02,.055))));pr=.45*(kant(ruta(p-vec2(.68,-.07),vec2(.05,.018),.008))+kant(ruta(p-vec2(.82,-.065),vec2(.05,.018),.008)));\n' +
    '   float n=fyr(p,vec2(-1,-.55),vec2(.7,-.55),vec2(.5,-.34),vec2(-1,-.34));kr=max(kr,kant(n+.03)-kant(n));g=max(g,n);g=max(g,fyr(p,vec2(.88,-.42),vec2(1.1,-.42),vec2(1.08,-.2),vec2(.7,-.27)));mon=max(mon*step(-.3,p.y),step(p.y,-.2)*step(.6,p.x)*step(.45,fract(o.y*26.)));yp=-.3;\n' +
    '#elif FRONT==17\n' +
    '   li=fyr(p,vec2(.46,-.02),vec2(.86,-.115),vec2(1.2,.08),vec2(.48,.022));\n' +
    '   led=kant(li-.008)*max(step(abs(p.y+.004),.011)*step(.28,fract(p.x*24.)),step(abs(p.x-.9-.25*p.y),.02)*step(.28,fract(p.y*30.)));\n' +
    '   g=max(ruta(vec2(p.x-.94,p.y+.165),vec2(.026,.1),.006),ruta(vec2(q.x,p.y+.25),vec2(.95,.016),.006));g=max(g,fyr(p,vec2(-1,-.6),vec2(1.3,-.6),vec2(1.3,-.36),vec2(-1,-.3)));mon=step(p.y,-.42)*step(q.x,.6)*step(.5,fract(o.y*30.));\n' +
    '   float em=length(vec2(o.z,p.y+.1));kr=.6*max(linje(p.y+.1-o.z*.4,.006)*step(q.x,.18),kant(.052-em));g=max(g,.043-em);kr*=1.-kant(.043-em);yp=-.345;\n' +
    '#elif FRONT==18\n' +
    '   li=fyr(p,vec2(.46,-.035),vec2(.95,-.04),vec2(1.26,.1),vec2(.9,.06));\n' +
    '   led=max(kant(.009-abs(hp(p,vec2(.9,.06),vec2(.46,-.035))-.014))*step(.52,p.x)*step(p.x,.92),kant(fyr(p,vec2(.9,.036),vec2(1.2,.074),vec2(1.24,.09),vec2(.9,.052))));pr=.5*(kant(ruta(p-vec2(.8,-.008),vec2(.045,.014),.008))+kant(ruta(p-vec2(.92,.002),vec2(.045,.014),.008)));\n' +
    '   g=fyr(p,vec2(-1,-.37),vec2(.46,-.37),vec2(.64,-.29),vec2(-1,-.295));mon=.4*step(.5,fract(o.y*40.));kr=.6*kant(fyr(vec2(q.x,p.y),vec2(-1,.04),vec2(.01,.04),vec2(.03,.08),vec2(-1,.08)));yp=-.18;\n' +
    '#elif FRONT==19\n' +
    '   li=fyr(p,vec2(.5,-.035),vec2(.66,-.1),vec2(1.06,-.075),vec2(1.22,.09));\n' +
    '   led=max(kant(.009-abs(li-.016))*max(step(p.y,-.045),step(p.x,.62)),kant(ruta(p-vec2(.92,-.012),vec2(.15,.008),.004)));pr=.7*(kant(.024-length(p-vec2(.8,-.05)))+kant(.024-length(p-vec2(.92,-.045))));\n' +
    '   float mo=kant(fyr(p,vec2(-1,-.13),vec2(.46,-.13),vec2(.56,.0),vec2(-1,.02)));farg*=1.-.3*mo*fram*(1.-natt(vec2(o.z*20.,o.y*34.)));kr=.8*kant(.01-abs(length(vec2(o.z,(p.y+.05)*.95))-.055));\n' +
    '   g=max(ruta(vec2(o.z,p.y+.175),vec2(.36,.015),.01),fyr(p,vec2(-1,-.41),vec2(.62,-.41),vec2(.48,-.29),vec2(-1,-.29)));g=max(g,ruta(vec2(p.x-1.0-.2*(p.y+.27),p.y+.27),vec2(.016,.08),.008));mon=step(p.y,-.25)*natt(vec2(o.z*22.,o.y*30.));kr=max(kr,.8*linje(p.y+.42,.006)*step(q.x,.75));yp=-.25;\n' +
    '#elif FRONT==20\n' +
    '   float l1=fyr(p,vec2(.84,-.12),vec2(.97,-.09),vec2(1.24,.12),vec2(.86,.03));li=max(fyr(p,vec2(.3,-.035),vec2(.9,-.045),vec2(1.24,.12),vec2(.9,.05)),l1);\n' +
    '   led=max(kant(.012-abs(hp(p,vec2(.97,-.09),vec2(1.24,.12))-.02))*step(-.08,p.y),kant(.01-abs(hp(p,vec2(.84,-.12),vec2(.97,-.09))-.018))*step(.85,p.x)*step(p.x,.98));led=max(led,.6*linje(p.y+.012-.12*(p.x-.5),.005)*step(.45,p.x)*step(p.x,.86));pr=.5*kant(ruta(p-vec2(.76,-.012),vec2(.05,.014),.008));\n' +
    '   g=max(fyr(p,vec2(-1,-.05),vec2(.32,-.03),vec2(.4,.0),vec2(-1,.012)),fyr(p,vec2(-1,-.43),vec2(.74,-.43),vec2(.6,-.13),vec2(-1,-.095)));g=max(g,fyr(p,vec2(.6,-.45),vec2(.96,-.45),vec2(.72,-.3),vec2(.6,-.24)));mon=natt(vec2(o.z*15.,o.y*36.))*step(p.y,-.12)*step(q.x,.58);\n' +
    '   float em=length(vec2(o.z*.75,p.y+.03));kr=kant(.007-abs(em-.043));kr=max(kr,kant(.006-abs(length(vec2(o.z*1.5,p.y+.022))-.03)));kr=max(kr,.8*kant(.024-length(p-vec2(.78,-.375))));yp=-.21;\n' +
    '#elif FRONT==21\n' +
    '   g=fyr(p,vec2(-1,-.17),vec2(.36,-.17),vec2(.46,-.01),vec2(-1,.035));kr=kant(g+.022)-kant(g);mon=kant(abs(fract(o.z*17.)-.5)-.14)*(.5+.5*step(.012,abs(p.y+.075)));\n' +
    '   li=fyr(p,vec2(.5,-.1),vec2(.94,-.115),vec2(1.22,.07),vec2(.52,.025));\n' +
    '   led=max(kant(.009-abs(li-.016))*step(p.x,.98)*step(-.05,p.y),step(.35,fract(p.x*13.))*kant(ruta(p-vec2(.72,.0),vec2(.17,.01),.004)));led=max(led,kant(fyr(p,vec2(.94,-.08),vec2(.97,-.08),vec2(1.05,.03),vec2(1.02,.03))));pr=.6*(kant(.026-length(p-vec2(.68,-.05)))+kant(.026-length(p-vec2(.82,-.05))));\n' +
    '   g=max(g,fyr(p,vec2(-1,-.47),vec2(.6,-.47),vec2(.46,-.34),vec2(-1,-.34)));g=max(g,ruta(vec2(p.x-1.0,p.y+.28),vec2(.014,.1),.008));g=max(g,.007-abs(p.y+.33-.18*(p.x-.5))-step(p.x,.46)-step(.76,p.x));mon=max(mon*step(-.2,p.y),step(p.y,-.33)*natt(vec2(o.z*15.,o.y*28.)));kr=max(kr,.7*kant(.03-length(vec2(o.z,p.y-.075))));yp=-.255;\n' +
    '#elif FRONT==22\n' +
    '   g=fyr(p,vec2(-1,-.18),vec2(.34,-.18),vec2(.45,-.03),vec2(-1,.035));kr=.8*(kant(g+.018)-kant(g));mon=kant(abs(fract(o.z*15.)-.5)-.16);\n' +
    '   float l0=fyr(p,vec2(.5,-.03),vec2(1.12,-.01),vec2(1.2,.055),vec2(.5,.025)),l1=fyr(p,vec2(.66,-.165),vec2(.98,-.145),vec2(1.06,-.06),vec2(.6,-.075));li=max(l0,l1);\n' +
    '   led=kant(l0-.014)*step(.16,fract(p.x*6.5+p.y*4.));pr=.8*kant(ruta(p-vec2(.76,-.112),vec2(.05,.022),.01))+.5*kant(ruta(p-vec2(.9,-.105),vec2(.05,.018),.01));\n' +
    '   g=max(g,fyr(p,vec2(-1,-.43),vec2(.94,-.43),vec2(.72,-.3),vec2(-1,-.28)));mon=max(mon*step(-.2,p.y),step(p.y,-.25)*natt(vec2(o.z*20.,o.y*34.)));kr=max(kr,.7*kant(.03-length(vec2(o.z,p.y-.075))));yp=-.24;\n' +
    '#elif FRONT==23\n' +
    '   float l0=fyr(p,vec2(.46,-.005),vec2(.92,.008),vec2(1.26,.13),vec2(1.02,.105)),l1=fyr(p,vec2(.52,-.105),vec2(1.0,-.135),vec2(1.03,-.03),vec2(.43,-.06));li=max(l0,l1);\n' +
    '   led=max(kant(l0-.006)*max(step(.94,p.x),kant(.012-l0)),kant(l1-.006)*max(step(.965,p.x),kant(.014-hp(p,vec2(1.03,-.03),vec2(.43,-.06)))));pr=.4*(kant(ruta(p-vec2(.72,-.085),vec2(.05,.012),.006))+kant(ruta(p-vec2(.86,-.085),vec2(.05,.012),.006)));\n' +
    '   farg*=1.-.35*kant(ruta(vec2(o.z,p.y+.07),vec2(.44,.032),.01))*fram;g=max(fyr(p,vec2(-1,-.46),vec2(.68,-.46),vec2(.5,-.2),vec2(-1,-.2)),fyr(p,vec2(.5,-.46),vec2(1.3,-.46),vec2(1.3,-.38),vec2(.56,-.3)));g=max(g,ruta(vec2(o.z,p.y+.07),vec2(.022,.013),.006));\n' +
    '   mon=step(p.y,-.22)*step(q.x,.52)*step(.4,fract(o.y*17.));kr=max(.8*linje(p.y+.445,.008)*step(q.x,.62),.6*kant(.008-min(abs(o.z),abs(p.y-.03))-step(.035,max(abs(o.z),abs(p.y-.03)))));yp=-.255;\n' +
    '#elif FRONT==24\n' +
    '   li=fyr(p,vec2(.74,-.2),vec2(.93,-.25),vec2(1.24,.07),vec2(.64,.0));\n' +
    '   led=max(kant(.012-abs(hp(p,vec2(.93,-.25),vec2(1.24,.07))-.02)),kant(.009-abs(hp(p,vec2(1.24,.07),vec2(.64,.0))-.012))*step(.7,p.x));pr=.7*(kant(ruta(p-vec2(.83,-.07),vec2(.045,.022),.006))+kant(ruta(p-vec2(.85,-.14),vec2(.036,.02),.006)));\n' +
    '   float t=fyr(p,vec2(-1,-.62),vec2(.78,-.62),vec2(.6,-.2),vec2(-1,-.17));g=max(min(t,.026-t),min(t,-.345-p.y));g=max(g,ruta(vec2(q.x,p.y-.005),vec2(.68,.008),.004));mon=step(p.y,-.42)*step(q.x,.62)*step(.12,q.x)*step(.45,fract(o.z*30.));\n' +
    '   kr=max(kant(fyr(p,vec2(-1,-.265),vec2(.46,-.265),vec2(.54,-.215),vec2(-1,-.205))),.8*kant(ruta(vec2(o.z,p.y-.05),vec2(.085,.014),.003))*step(.24,fract(o.z*12.+p.y*7.)));yp=-.32;\n' +
    '#elif FRONT==25\n' +
    '   li=fyr(p,vec2(.72,-.21),vec2(.82,-.235),vec2(1.3,.14),vec2(.7,-.025));\n' +
    '   led=max(kant(.012-abs(hp(p,vec2(.82,-.235),vec2(1.3,.14))-.02)),.5*kant(li-.035)*step(.6,fract(p.y*22.)));pr=.6*(kant(ruta(p-vec2(.78,-.09),vec2(.03,.018),.006))+kant(ruta(p-vec2(.78,-.15),vec2(.025,.016),.006)));\n' +
    '   g=max(ruta(vec2(q.x,p.y+.018),vec2(.72,.015),.006),fyr(p,vec2(-1,-.5),vec2(.56,-.5),vec2(.5,-.255),vec2(-1,-.255)));g=max(g,fyr(p,vec2(.5,-.32),vec2(1.3,-.42),vec2(1.3,-.36),vec2(.5,-.255)));mon=step(p.y,-.27)*step(q.x,.5)*step(.45,fract(o.y*24.));kr=.8*kant(ruta(vec2(o.z,p.y-.055),vec2(.085,.014),.003))*step(.24,fract(o.z*12.+p.y*7.));yp=-.2;\n' +
    '#elif FRONT==26\n' +
    '   float l0=fyr(p,vec2(.4,-.035),vec2(1.0,.0),vec2(1.24,.07),vec2(.4,.0)),l1=fyr(p,vec2(.64,-.25),vec2(.98,-.28),vec2(1.04,.02),vec2(.93,.0));li=max(l0,l1);\n' +
    '   led=max(kant(l0-.008),kant(l1-.006)*max(kant(.016-hp(p,vec2(.64,-.25),vec2(.98,-.28))),kant(.016-hp(p,vec2(.98,-.28),vec2(1.04,.02)))));pr=.6*(kant(ruta(p-vec2(.86,-.19),vec2(.04,.018),.006))+kant(ruta(p-vec2(.92,-.12),vec2(.025,.018),.006)));\n' +
    '   g=max(ruta(vec2(q.x,p.y+.02),vec2(.44,.02),.006),fyr(p,vec2(-1,-.65),vec2(.66,-.65),vec2(.58,-.31),vec2(-1,-.31)));g=max(g,fyr(p,vec2(.58,-.42),vec2(1.3,-.55),vec2(1.3,-.46),vec2(.58,-.31)));mon=step(p.y,-.36)*step(q.x,.55)*kant(abs(fract((o.z+o.y)*14.)-.5)-.2);\n' +
    '   kr=max(.6*kant(ruta(vec2(q.x,p.y+.335),vec2(.56,.012),.004)),.8*kant(ruta(vec2(o.z,p.y-.05),vec2(.085,.014),.003))*step(.24,fract(o.z*12.+p.y*7.)));yp=-.415;\n' +
    '#else\n' +
    '   li=fyr(p,vec2(.52,-.09),vec2(.93,-.105),vec2(1.15,.07),vec2(.62,.03));\n' +
    '   float r0=length(p-vec2(.68,-.032)),r1=length(p-vec2(.82,-.032));led=max(kant(.007-abs(r0-.045)),kant(.007-abs(r1-.045)));led=max(led,kant(fyr(p,vec2(.58,.008),vec2(1.08,.034),vec2(1.12,.052),vec2(.6,.024))));pr=kant(.022-r0)+kant(.022-r1);\n' +
    '   vit=linje(p.y-.004,.008)*step(q.x,.56)*step(.075,q.x);kr=kant(.014-abs(length(vec2(o.z,p.y-.004))-.05))*.6;\n' +
    '   g=fyr(p,vec2(-1,-.6),vec2(.7,-.6),vec2(.88,-.23),vec2(-1,-.23));mon=natt(vec2(o.z*15.,o.y*26.));kr=max(kr,linje(p.y+.42,.009)*step(q.x,.7));yp=-.2;\n' +
    '#endif\n' +
    '  float gm=kant(g)*smoothstep(.05,.3,N.x);farg=mix(farg,vec3(.012)+.075*mon,gm);metall*=1.-gm;glans*=1.-.5*gm;kr*=fram;pl*=1.-kr;farg=mix(farg,vec3(.75,.75,.84),kr);\n' +
    '  float lk=kant(li)*smoothstep(.0,.12,N.x);farg=mix(farg,vec3(.022,.022,.035)+.05*smoothstep(.03,.0,li),lk);metall*=1.-lk;glans=mix(glans,1.5,lk);glod+=lk*(led*vec3(3.6,3.7,4.4)+pr*vec3(1.9,1.8,1.8))+vit*fram*vec3(2.6,2.8,3.4);\n' +
    '  vec2 sp=vec2(o.z,p.y-yp);float sk=kant(ruta(sp,vec2(.25,.052),.012))*fram;farg=mix(farg,vec3(.8),sk);farg=mix(farg,vec3(.03,.1,.6),sk*step(.215,o.z));farg*=1.-.8*sk*step(abs(o.z+.02),.18)*step(abs(sp.y),.024)*step(.35,fract(o.z*17.));metall*=1.-sk;\n' +
    ' }\n' +
    '#else\n' +
    ' if(o.x>uMatt.x*.62){\n' +
    '  float ylj=uDorr.w,B=uMatt.y,gi=uStil.y,nd=ruta(vec2(o.z,o.y-ylj+.35),vec2(B*.78,.045),.04),gr=nd;\n' +
    '  if(gi>.5&&gi<1.5)gr=ruta(vec2(o.z,o.y-ylj+.21),vec2(B*.6,.105),.05);else if(gi>1.5&&gi<2.5)gr=ruta(vec2(o.z,o.y-ylj+.15-.05*abs(o.z)),vec2(B*.46,.15),.05);\n' +
    '  else if(gi>2.5&&gi<3.5)gr=ruta(vec2(q.x-.15,o.y-ylj+.045),vec2(.125,.085),.04);else if(gi>3.5&&gi<4.5)gr=ruta(vec2(o.z,o.y-ylj-.005),vec2(B*.5,.034),.02);else if(gi>4.5)gr=ruta(vec2(o.z,o.y-ylj+.075),vec2(.36,.115),.03);\n' +
    '  float g=kant(gr)*fram,kr=(kant(gr+.014)-kant(gr))*fram*step(1.5,gi)*step(.5,abs(gi-4.));farg=mix(farg,vec3(.012)+.05*step(.5,fract(gi>2.5&&gi<3.5?o.z*46.:o.y*42.)),max(g,kant(nd)*fram));metall*=1.-g;glans*=1.-.5*g;\n' +
    '  if(gi>4.5)kr=max(kr,g*linje(o.y-ylj+.075-o.z*.3,.009));farg=mix(farg,vec3(.72,.72,.8),kr);\n' +
    '  float fs=uStil.x,li,led,pr=0.;vec2 a=vec2(q.x-B*.74,o.y-ylj);\n' +
    // 0 smal och 2 ljuslist
    '  if(fs<.5||(fs>1.5&&fs<2.5)){a.y-=.06*(q.x/B-.74);li=ruta(a,vec2(B*.27,.052),.04);led=kant(ruta(a-vec2(0,.022),vec2(B*.25,.013),.01));pr=kant(.03-length(a+vec2(B*.06,.018)))+kant(.03-length(a-vec2(B*.08,-.012)));}\n' +
    // 1 liggande T
    '  else if(fs<1.5){li=ruta(a,vec2(B*.25,.072),.03);led=max(kant(ruta(a,vec2(B*.25,.012),.006)),kant(ruta(a+vec2(.01,0),vec2(.016,.056),.008)));}\n' +
    // 3 rund
    '  else if(fs<3.5){float r=length(vec2(q.x-B*.67,a.y+.02));li=.125-r;led=kant(.012-abs(r-.103));pr=kant(.05-r);}\n' +
    // 4 delad: smal list högt upp, lampan under
    '  else if(fs<4.5){float n=ruta(a+vec2(-B*.03,.17),vec2(.125,.06),.03);li=max(ruta(a-vec2(0,.03),vec2(B*.25,.02),.014),n);led=kant(ruta(a-vec2(0,.03),vec2(B*.24,.012),.008));pr=kant(.034-length(a+vec2(-B*.03-.05,.17)))+kant(.034-length(a+vec2(-B*.03+.05,.17)));}\n' +
    // 5 fyrkantig
    '  else if(fs<5.5){li=ruta(a,vec2(B*.24,.066),.012);vec2 p=vec2(abs(a.x)-.075,a.y);float r=ruta(p,vec2(.058,.05),.01);led=kant(r)*(1.-kant(r-.014));pr=kant(ruta(p,vec2(.02,.018),.004));}\n' +
    // 6 svept
    '  else{a.y-=.2*(q.x/B-.74);li=ruta(a,vec2(B*.22,.06),.05);led=kant(ruta(a+vec2(0,.036),vec2(B*.19,.009),.006));pr=kant(.034-length(a+vec2(.06,-.008)))+kant(.034-length(a-vec2(.05,.014)));}\n' +
    '  float lk=kant(li)*smoothstep(.02,.2,N.x);farg=mix(farg,vec3(.03,.03,.05),lk);glod+=lk*(led*vec3(3.4,3.5,4.2)+pr*vec3(3.,2.7,2.2));\n' +
    '  if(fs>1.5&&fs<2.5)glod+=fram*linje(o.y-ylj-.02,.008)*vec3(1.8,2.2,2.8)*step(q.x,B*.5);\n' +
    '  float sk=kant(ruta(vec2(o.z,o.y-ylj+.235),vec2(.25,.052),.012))*fram;farg=mix(farg,vec3(.8),sk);farg=mix(farg,vec3(.03,.1,.6),sk*step(o.z*-1.,-.215));farg*=1.-.8*sk*step(abs(o.z+.02),.18)*step(abs(o.y-ylj+.235),.024)*step(.35,fract(o.z*17.));metall*=1.-sk;\n' +
    ' }\n' +
    '#endif\n' +
    '#if FRONT>9\n' +
    ' if(o.x<-uMatt.x*.7){\n' +
    '  float B=uMatt.y,la=-1.,led=0.,g=-1.,kr=0.,rf=-1.,mon=0.,yp=-.3;vec2 p=vec2(q.x+1.25*max(0.,uMatt.x*.9+o.x),o.y-hojd+.17);\n' +
    '#if FRONT==10\n' +
    '   la=max(ruta(vec2(o.z,p.y),vec2(B*1.2,.03),.01)-step(1.13,p.x),fyr(p,vec2(.76,-.13),vec2(1.13,-.11),vec2(1.13,.045),vec2(.72,.045)));\n' +
    '   led=max(linje(p.y-.004,.011),kant(la-.012)*step(.79,p.x)*step(p.y,-.02)*step(.38,fract(p.x*19.)));\n' +
    '   g=fyr(p,vec2(-1,-.75),vec2(1.3,-.75),vec2(1.3,-.43),vec2(-1,-.43));g=max(g,fyr(p,vec2(-1,-.46),vec2(.48,-.46),vec2(.4,-.27),vec2(-1,-.27)));rf=ruta(p-vec2(.85,-.36),vec2(.13,.012),.008);yp=-.345;\n' +
    '#elif FRONT==11\n' +
    '   la=min(fyr(p,vec2(.36,.012),vec2(.8,-.12),vec2(1.3,-.1),vec2(1.3,.09)),1.17-p.x);\n' +
    '   led=max(kant(.011-abs(la-.022)),kant(la-.035)*step(.5,fract((p.x+abs(p.y+.015)*1.3)*12.)));\n' +
    '   g=fyr(p,vec2(-1,-.75),vec2(.7,-.75),vec2(.86,-.37),vec2(-1,-.37));mon=kant(abs(fract(o.z*20.)-.5)-.2);g=max(g,min(min(hp(p,vec2(.8,-.35),vec2(1.08,-.35)),hp(p,vec2(1.08,-.35),vec2(1.06,-.19))),hp(p,vec2(1.06,-.19),vec2(.8,-.35))));rf=ruta(p-vec2(.98,-.32),vec2(.07,.014),.008);yp=-.09;kr=linje(p.y-.012,.007)*step(q.x,.3);\n' +
    '#elif FRONT==12\n' +
    '   float l0=fyr(p,vec2(.46,-.115),vec2(1.16,-.13),vec2(1.16,-.035),vec2(.55,-.035)),l1=fyr(p,vec2(.86,-.13),vec2(1.16,-.13),vec2(1.1,.3),vec2(.84,.3));la=max(l0,l1);\n' +
    '   led=max(kant(.011-abs(p.y+.1+.02*(p.x-.5)))*step(.5,p.x),kant(.012-abs(p.x-.89+.03*p.y))*step(-.1,p.y));led=max(led,.35*kant(l1-.04)*step(.5,fract(p.y*22.)));\n' +
    '   g=fyr(p,vec2(-1,-.75),vec2(1.3,-.75),vec2(1.3,-.41),vec2(-1,-.38));float av=ruta(p-vec2(.62,-.45),vec2(.1,.034),.03);kr=kant(av)-kant(av-.012);rf=ruta(p-vec2(.92,-.33),vec2(.12,.012),.008);yp=-.18;\n' +
    '#elif FRONT==14\n' +
    '   la=fyr(p,vec2(.47,-.075),vec2(1.0,-.085),vec2(1.17,.075),vec2(.5,.045));\n' +
    '   led=kant(.011-abs(la-.02))*max(step(.88,p.x),step(p.y,-.03));led=max(led,.5*kant(la-.036)*step(p.x,.78)*step(.45,fract(p.x*13.)));\n' +
    '   g=fyr(p,vec2(-1,-.8),vec2(1.3,-.8),vec2(1.3,-.38),vec2(-1,-.42));kr=.7*linje(p.y-.06,.006)*step(q.x,.2);rf=ruta(p-vec2(.88,-.45),vec2(.11,.012),.008);yp=-.07;\n' +
    '#elif FRONT==15\n' +
    '   la=max(fyr(p,vec2(.86,-.06),vec2(.98,-.09),vec2(1.12,.3),vec2(.86,.3)),fyr(p,vec2(.62,-.47),vec2(1.02,-.45),vec2(1.02,-.37),vec2(.7,-.385)));\n' +
    '   led=max(kant(.011-abs(p.x-.92-.12*p.y))*step(-.06,p.y),linje(p.y+.42,.011)*step(p.y,-.3));\n' +
    '   g=fyr(p,vec2(-1,-.8),vec2(1.3,-.8),vec2(1.3,-.31),vec2(-1,-.35));kr=kant(fyr(p,vec2(-1,-.62),vec2(.72,-.62),vec2(.56,-.43),vec2(-1,-.43)));yp=-.2;\n' +
    '#elif FRONT==16\n' +
    '   float l0=fyr(p,vec2(.56,-.15),vec2(1.3,-.17),vec2(1.3,-.06),vec2(.44,-.075)),l1=fyr(p,vec2(.88,-.15),vec2(1.3,-.16),vec2(1.05,.3),vec2(.84,.3));la=max(l0,l1);\n' +
    '   led=max(kant(.012-abs(p.y+.085))*step(.5,p.x),kant(.012-abs(p.x-.9+.05*p.y))*step(-.1,p.y));led=max(led,.45*kant(la-.02)*step(.45,fract(p.y*24.)));\n' +
    '   g=fyr(p,vec2(-1,-.85),vec2(.78,-.85),vec2(.6,-.5),vec2(-1,-.5));kr=kant(g+.022)-kant(g);kr=max(kr,.7*kant(ruta(vec2(o.z,p.y-.035),vec2(.25,.014),.003))*step(.55,fract(o.z*9.+.27)));rf=ruta(p-vec2(.86,-.37),vec2(.16,.013),.008);yp=-.14;\n' +
    '#elif FRONT==17\n' +
    '   la=ruta(p-vec2(.95,-.07),vec2(.23,.12),.02);\n' +
    '   led=kant(la-.02)*step(.9,p.x)*step(.4,fract(p.y*26.))*step(.1,fract(p.x*9.));led=max(led,kant(la-.02)*linje(p.x-.86,.012));\n' +
    '   g=max(max(ruta(vec2(q.x,p.y-.04),vec2(.8,.013),.005),ruta(vec2(q.x,p.y+.18),vec2(.8,.013),.005)),fyr(p,vec2(-1,-.85),vec2(1.6,-.85),vec2(1.6,-.36),vec2(-1,-.28)));\n' +
    '   kr=.7*kant(ruta(vec2(o.z,p.y+.03),vec2(.25,.014),.003))*step(.55,fract(o.z*9.+.27));rf=ruta(p-vec2(.52,-.315),vec2(.12,.014),.008);yp=-.365;\n' +
    '#elif FRONT==18\n' +
    '   la=fyr(p,vec2(.5,-.1),vec2(1.3,-.11),vec2(1.3,.05),vec2(.38,.05));la=min(la,-fyr(p,vec2(.2,-.07),vec2(.84,-.055),vec2(.9,.012),vec2(.2,.02)));\n' +
    '   led=max(kant(.009-abs(la-.014))*step(p.x,1.02),kant(la-.03)*step(.92,p.x)*.5);\n' +
    '   g=fyr(p,vec2(-1,-.85),vec2(1.1,-.85),vec2(.8,-.47),vec2(-1,-.45));kr=.8*kant(ruta(vec2(o.z,p.y-.03),vec2(.22,.011),.003))*step(.6,fract(o.z*10.+.3));rf=ruta(p-vec2(.66,-.52),vec2(.09,.014),.008);yp=-.12;\n' +
    '#elif FRONT==19\n' +
    '   la=fyr(p,vec2(.56,-.14),vec2(1.22,-.13),vec2(1.34,.045),vec2(.4,.02));\n' +
    '   led=max(kant(.01-abs(la-.018)),kant(la-.05)*step(.62,p.x)*step(.5,fract(p.y*28.)));\n' +
    '   g=fyr(p,vec2(-1,-.85),vec2(1.6,-.85),vec2(1.6,-.47),vec2(-1,-.47));g=max(g,fyr(p,vec2(.86,-.42),vec2(1.12,-.42),vec2(1.08,-.28),vec2(.74,-.33)));kr=.8*kant(.01-abs(length(vec2(o.z,p.y+.05))-.055));kr=max(kr,.5*linje(p.y+.53,.006)*step(q.x,.6));rf=ruta(p-vec2(.96,-.335),vec2(.06,.018),.01);yp=-.38;\n' +
    '#elif FRONT==20\n' +
    '   la=fyr(p,vec2(.36,-.02),vec2(.8,-.14),vec2(1.3,-.13),vec2(1.3,.07));la=min(la,.052-p.y+.25*max(0.,p.x-1.));\n' +
    '   led=max(kant(.01-abs(la-.016))*step(.5,p.x),kant(fyr(p,vec2(.84,-.1),vec2(.88,-.1),vec2(1.02,.03),vec2(.98,.03))));\n' +
    '   g=fyr(p,vec2(-1,-.75),vec2(.98,-.75),vec2(.8,-.42),vec2(-1,-.4));mon=natt(vec2(o.z*18.,o.y*36.))*step(-.5,p.y);kr=kant(.007-abs(length(vec2(o.z*.75,p.y-.055))-.042));rf=ruta(p-vec2(1.02,-.36),vec2(.012,.07),.006);yp=-.13;\n' +
    '#elif FRONT==21\n' +
    '   la=fyr(p,vec2(.66,-.13),vec2(1.14,-.125),vec2(1.36,.035),vec2(.36,.03));\n' +
    '   led=max(kant(.01-abs(la-.018))*max(step(p.y,-.02),step(.86,p.x)),kant(la-.03)*step(.5,fract((p.x-p.y)*9.))*.6);\n' +
    '   g=fyr(p,vec2(-1,-.9),vec2(1.6,-.9),vec2(1.6,-.38),vec2(-1,-.42));kr=.8*kant(ruta(vec2(o.z,p.y-.0),vec2(.24,.013),.003))*step(.5,fract(o.z*10.+.25));rf=ruta(p-vec2(.74,-.5),vec2(.12,.014),.008);yp=-.2;\n' +
    '#elif FRONT==22\n' +
    '   la=max(fyr(p,vec2(.86,-.16),vec2(1.3,-.17),vec2(1.3,.06),vec2(.76,.055)),fyr(p,vec2(.6,-.05),vec2(.9,-.065),vec2(.9,.055),vec2(.42,.03)));\n' +
    '   led=max(kant(.011-abs(la-.018))*step(.78,p.x),kant(la-.03)*step(.5,fract((p.x+p.y)*11.))*.45);\n' +
    '   g=fyr(p,vec2(-1,-.85),vec2(.95,-.85),vec2(.72,-.43),vec2(-1,-.43));kr=.8*kant(ruta(vec2(o.z,p.y-.025),vec2(.24,.013),.003))*step(.5,fract(o.z*10.+.25));rf=ruta(p-vec2(.98,-.27),vec2(.14,.014),.008);yp=-.13;\n' +
    '#elif FRONT==23\n' +
    '   la=max(ruta(vec2(o.z,p.y-.02),vec2(B*1.2,.034),.006)-step(1.2,p.x),fyr(p,vec2(.72,-.1),vec2(1.24,-.085),vec2(1.36,.054),vec2(.72,.054)));\n' +
    '   led=max(linje(p.y-.036,.009)*step(q.x,.86),max(kant(ruta(p-vec2(.83,-.022),vec2(.035,.062),.004)),kant(la-.014)*step(.9,p.x)*step(.55,fract(p.y*34.))*.7));\n' +
    '   g=max(fyr(p,vec2(-1,-.85),vec2(1.6,-.85),vec2(1.6,-.42),vec2(-1,-.42)),fyr(p,vec2(-1,-.45),vec2(.4,-.45),vec2(.34,-.24),vec2(-1,-.24)));g=max(g,fyr(p,vec2(.94,-.45),vec2(1.2,-.45),vec2(1.14,-.36),vec2(.86,-.24)));kr=.7*kant(.007-min(abs(o.z),abs(p.y+.12))-step(.035,max(abs(o.z),abs(p.y+.12))));rf=ruta(p-vec2(.62,-.54),vec2(.2,.01),.006);yp=-.335;\n' +
    '#elif FRONT==24\n' +
    '   la=fyr(p,vec2(1.0,-.26),vec2(1.24,-.26),vec2(1.24,.0),vec2(.8,.16));la=max(la,fyr(p,vec2(.42,.0),vec2(.92,-.02),vec2(.86,.07),vec2(.36,.065)));\n' +
    '   led=max(kant(.013-abs(hp(p,vec2(1.24,.0),vec2(.8,.16))-.022))*step(.8,p.x)*step(-.02,p.y),kant(.013-abs(p.x-1.16))*step(p.y,.02));led=max(led,linje(p.y-.03,.009)*step(.44,p.x)*step(p.x,.8));led=max(led,.45*kant(la-.03)*step(.9,p.x)*step(.55,fract(p.y*26.)));\n' +
    '   g=max(ruta(vec2(q.x,p.y-.055),vec2(.85,.06),.01),fyr(p,vec2(-1,-.9),vec2(1.6,-.9),vec2(1.6,-.4),vec2(-1,-.36)));mon=step(p.y,-.42)*step(.32,q.x)*step(q.x,.56)*step(.45,fract(o.z*28.));\n' +
    '   kr=max(kant(ruta(vec2(q.x,p.y+.375),vec2(.86,.026),.01)),.8*kant(ruta(vec2(o.z,p.y+.06),vec2(.085,.014),.003))*step(.24,fract(o.z*12.+p.y*7.)));rf=ruta(p-vec2(.86,-.45),vec2(.018,.06),.006);yp=-.26;\n' +
    '#elif FRONT==25\n' +
    '   la=fyr(p,vec2(1.0,-.21),vec2(1.17,-.26),vec2(1.28,.05),vec2(.8,.085));\n' +
    '   led=max(kant(.013-abs(p.x-1.13-.28*p.y))*step(p.y,.05),kant(.01-abs(hp(p,vec2(1.28,.05),vec2(.8,.085))-.016)));led=max(led,.45*kant(la-.03)*step(p.x,1.1+.28*p.y)*step(.5,fract(p.y*26.)));\n' +
    '   g=max(uStil.z<.2?ruta(vec2(q.x,p.y-.065),vec2(.86,.024),.006):-1.,fyr(p,vec2(-1,-.7),vec2(.74,-.7),vec2(.62,-.27),vec2(-1,-.27)));g=max(g,fyr(p,vec2(.62,-.36),vec2(1.4,-.46),vec2(1.4,-.4),vec2(.62,-.27)));\n' +
    '   kr=.8*kant(ruta(vec2(o.z,p.y+.02),vec2(.085,.014),.003))*step(.24,fract(o.z*12.+p.y*7.));rf=fyr(p,vec2(.74,-.47),vec2(.79,-.47),vec2(.75,-.32),vec2(.71,-.32));yp=-.35;\n' +
    '#elif FRONT==26\n' +
    '   float l0=fyr(p,vec2(-1,.0),vec2(1.25,.0),vec2(1.25,.055),vec2(-1,.055)),l1=fyr(p,vec2(.76,-.23),vec2(1.25,-.23),vec2(1.25,.055),vec2(1.0,.055));la=max(l0,l1);\n' +
    '   led=max(linje(p.y-.03,.01)*step(.24,q.x)*step(p.x,1.12),max(kant(.012-abs(p.x-1.12))*step(-.2,p.y)*step(p.y,.03),linje(p.y+.2,.01)*step(.8,p.x)*step(p.x,1.12)));led=max(led,.4*kant(l1-.03)*step(p.x,1.1)*step(.55,fract(p.y*24.)));\n' +
    '   g=fyr(p,vec2(-1,-.52),vec2(.72,-.52),vec2(.68,-.29),vec2(-1,-.29));mon=step(.34,q.x)*step(.5,fract((q.x-p.y)*13.));kr=.8*kant(ruta(vec2(o.z,p.y+.045),vec2(.085,.014),.003))*step(.24,fract(o.z*12.+p.y*7.));rf=ruta(p-vec2(.46,-.55),vec2(.22,.012),.006);yp=-.4;\n' +
    '#else\n' +
    '   la=max(ruta(vec2(o.z,p.y),vec2(B*1.2,.045),.01)-step(1.15,p.x),fyr(p,vec2(.66,-.1),vec2(1.15,-.085),vec2(1.15,.055),vec2(.6,.05)));\n' +
    '   led=max(linje(p.y-.022,.009),kant(la-.014)*step(.7,p.x)*step(p.y,.0)*kant(abs(fract((p.x-p.y*.5)*11.)-.5)-.2));\n' +
    '   g=fyr(p,vec2(-1,-.8),vec2(1.3,-.8),vec2(1.3,-.29),vec2(-1,-.33));kr=max(linje(p.y+.47,.012)*step(q.x,.72),kant(.012-abs(length(vec2(o.z,p.y+.004))-.05))*.6);rf=ruta(p-vec2(.93,-.36),vec2(.1,.014),.008);yp=-.215;\n' +
    '#endif\n' +
    '  float gm=kant(g)*smoothstep(.03,.2,-N.x);farg=mix(farg,vec3(.013)+.05*mon,gm);metall*=1.-gm;glans*=1.-.6*gm;farg=mix(farg,vec3(.72,.72,.8),kr*bak);pl*=1.-kr*bak;\n' +
    '  float bl=kant(la)*smoothstep(.0,.14,-N.x),rl=kant(rf)*smoothstep(.03,.2,-N.x);farg=mix(farg,vec3(.035,.003,.008),bl);metall*=1.-bl;glans=mix(glans,1.4,bl);farg=mix(farg,vec3(.5,.01,.02),rl);glod+=bl*(led*vec3(2.1,.06,.09)*(1.+uBroms*1.4)+vec3(.012,.0,.001)*(1.+uBroms*8.))+rl*vec3(.25,.005,.01);\n' +
    '  vec2 sp=vec2(o.z,p.y-yp);float sk=kant(ruta(sp,vec2(.25,.052),.012))*bak;farg=mix(farg,vec3(.8),sk);farg=mix(farg,vec3(.03,.1,.6),sk*step(o.z,-.215));farg*=1.-.8*sk*step(abs(o.z-.02),.18)*step(abs(sp.y),.024)*step(.35,fract(o.z*17.));metall*=1.-sk;\n' +
    '  float lu=max(linje(p.x-.8,.004)*kant(p.y+.29),linje(p.y+.29,.004)*kant(.8-p.x))*(1.-bl)*(1.-gm)*(1.-sk)*smoothstep(.1,.3,-N.x);farg*=1.-.85*lu;glans*=1.-.7*lu;\n' +
    ' }\n' +
    '#else\n' +
    ' if(o.x<-uMatt.x*.8){\n' +
    '  float yb=hojd-.17,bs=uStil.z,B=uMatt.y,b0,bd;vec2 a=vec2(q.x-B*.8,o.y-yb);\n' +
    '  if(bs<.5){b0=ruta(a,vec2(B*.27,.055),.03);bd=kant(ruta(a,vec2(B*.25,.014),.01));}\n' +
    '  else if(bs<1.5){b0=max(ruta(a-vec2(B*.06,.06),vec2(B*.12,.2),.03),ruta(a-vec2(-B*.02,-.1),vec2(B*.2,.035),.02));bd=kant(ruta(a-vec2(B*.06,.06),vec2(.014,.2),.01))+kant(ruta(a-vec2(-B*.02,-.1),vec2(B*.19,.011),.008));}\n' +
    '  else if(bs<2.5){b0=ruta(vec2(o.z,a.y),vec2(B*1.17,.042),.03);bd=kant(ruta(vec2(o.z,a.y),vec2(B*1.1,.013),.01));}\n' +
    '  else if(bs<3.5){b0=ruta(a,vec2(B*.18,.1),.04);bd=kant(.014-abs(ruta(a,vec2(B*.15,.075),.03)));}\n' +
    '  else if(bs<4.5){b0=ruta(a,vec2(B*.27,.06),.01);vec2 p=abs(fract(a/vec2(.062,.055)+.5)-.5);bd=kant(.33-max(p.x,p.y));}\n' +
    '  else{float r=length(vec2(q.x-B*.66,a.y));b0=.1-r;bd=kant(.013-abs(r-.07));}\n' +
    '  float bl=kant(b0)*smoothstep(.05,.25,-N.x);farg=mix(farg,vec3(.22,.004,.012),bl);bd=max(bd*bl,bl*kant(.006-abs(b0-.011))*.75);farg=mix(farg,vec3(.04,.003,.009),bl);glans=mix(glans,1.4,bl);glod+=bd*vec3(2.1,.06,.09)*(1.+uBroms*1.4)+bl*vec3(.03,.0,.002)*(1.+uBroms*6.);\n' +
    '  float sk=kant(ruta(vec2(o.z,o.y-yb+.19),vec2(.25,.052),.012))*bak;farg=mix(farg,vec3(.8),sk);farg*=1.-.8*sk*step(abs(o.z),.18)*step(abs(o.y-yb+.19),.024)*step(.35,fract(o.z*17.));\n' +
    '  metall*=1.-max(sk,bl);float lu=max(linje(q.x-B*.84,.004+.004*uSpel.x)*kant(o.y-yb+.29),linje(o.y-yb+.29,.004+.004*uSpel.x)*kant(B*.84-q.x))*(1.-bl)*(1.-sk)*smoothstep(.1,.3,-N.x);farg*=1.-.85*lu;glans*=1.-.7*lu;\n' +
    '  float gb=kant(ruta(vec2(o.z,o.y-yb+.115),vec2(.27,.011),.006))*bak*(1.-bl);farg=mix(farg,vec3(.6,.6,.68),gb);\n' +
    ' }\n' +
    '#endif\n' +
    ' if(o.x<-uMatt.x*.8){float y0=o.y-uMatt.z,di=kant(ruta(vec2(o.z,y0-.135),vec2(uMatt.y*.66,.055),.03))*bak;pl=max(pl,di);\n' +
    '  float fe=kant(.009-abs(abs(q.x-uMatt.y*.22)-.11))*di,li=kant(ruta(vec2(o.z,y0-.075),vec2(uMatt.y*.6,.009),.004))*bak;\n' +
    '#if FRONT<10\n' +
    '  float re=kant(ruta(vec2(q.x-uMatt.y*.78,y0-.25),vec2(.1,.013),.008))*smoothstep(.03,.2,-N.x);farg=mix(farg,vec3(.5,.01,.02),re);glod+=re*vec3(.25,.005,.01);\n' +
    '#endif\n' +
    '  farg=mix(farg,vec3(.014,.012,.02),pl);farg=mix(farg,vec3(.06),fe);farg=mix(farg,vec3(.42,.42,.5),li);pl*=1.-li;metall*=1.-pl;glans*=1.-.75*pl;skrov=max(skrov,pl*.7);}else{\n' +
    ' farg=mix(farg,vec3(.014,.012,.02),pl);metall*=1.-pl;glans*=1.-.75*pl;skrov=max(skrov,pl*.7);}\n' +
    '}else if(id==1){\n' +
    ' if(gl_FrontFacing==(uSpegel>0.)){ut=vec4(.01,.01,.02,1);return;}\n' +
    ' float k=abs(vE.w),sida=smoothstep(.5,.72,abs(N.z)),lut=1.-smoothstep(.9,.985,k);\n' +
    ' float stig=FRONT==11?.065*smoothstep(.4,-1.8,o.x):FRONT==16?.09*smoothstep(-.6,-1.8,o.x):FRONT==17?.15*smoothstep(-.2,-1.6,o.x):FRONT==18?.05*smoothstep(-.6,-1.6,o.x):FRONT==19?.15*smoothstep(-.3,-1.5,o.x):FRONT==23?.09*smoothstep(-.4,-1.7,o.x):FRONT==24?.02:FRONT==26?.2*smoothstep(-.95,-1.8,o.x):FRONT>19?.06*smoothstep(-.5,-1.7,o.x):0.;float g1=kant(vE.y-.028-stig)*kant(vE.z-.05-.045*lut)*sida;\n' +
    ' float lst=0.;if(FRONT>9){float rk=o.x-uRuta.x-uRuta.y*vE.y,in0=min(min(vE.y-.028-stig,vE.z-.05-.045*lut),rk);lst=(kant(in0+.017)-kant(in0))*sida*step(.5,uRuta.z)*step(uRuta.z,1.5);if(FRONT==11||FRONT==19)lst*=step(vE.y,.03+stig);g1*=kant(rk);if(uRuta.z>1.5)lst=linje(vE.z-.1,.013)*sida*kant(k-.12);}\n' +
    ' float g2=kant(vE.y-.03)*kant(.955-k)*(1.-sida)*kant(uMatt.y*.8-abs(o.z))*kant(k-.03);\n' +
    ' if(FRONT==23)g2*=step(0.,o.x);if(FRONT==24)farg=mix(farg,vec3(.012,.011,.018),kant(uRuta.x+uRuta.y*vE.y-o.x)*kant(vE.y-.27)*kant(vE.z-.05)*sida);\n' +
    ' float gl=max(g1,g2);float st=max(max(linje(o.x-uDorr.y-.03,.04),linje(o.x-uDorr.x+.02,.028)),FRONT==11?linje(o.x-uDorr.x-.3-.12*vE.y,.012):FRONT>15?linje(o.x-uDorr.x+.27-.3*vE.y,.014):0.)*g1;\n' +
    ' float list=linje(vE.y-.02,.006)*sida;if(FRONT>9)list=0.;\n' +
    ' if(uStil.w>.5)farg=mix(farg,vec3(.012,.011,.018),smoothstep(.1,.085,vE.z)*smoothstep(.86,.92,k));\n' +
    ' if(uRuta.w>.5){float tg=kant(k-.985)*kant(uMatt.y*.5-abs(o.z))*step(.5,N.y);farg=mix(farg,vec3(.012,.011,.02),tg);metall*=1.-tg;}\n' +
    ' if(uStil.z>.5&&uStil.z<1.5&&o.x<0.){float bp=kant(abs(o.z)-uMatt.y*(FRONT==15?.76-.2*vE.y:.67))*(FRONT==17?kant(o.y-1.24):1.)*smoothstep(.12,.3,-N.x)*kant(.86-k);gl*=1.-bp;farg=mix(farg,vec3(.22,.004,.012),bp);{glod+=bp*vec3(2.1,.06,.09)*linje(abs(o.z)-uMatt.y*((FRONT==15?.83:.8)-.16*vE.y),.011)*(1.+uBroms*1.4);farg=mix(farg,vec3(.05,.003,.009),bp);}}\n' +
    ' float br=step(o.x,0.)*(1.-sida)*step(.3,-N.x),ram=0.,tk=0.,b3=0.;if(FRONT!=23&&br>0.){float in1=min(min(vE.y-.03,.955-k<.0?-1.:(.955-k)*.45),uMatt.y*.8-abs(o.z));ram=br*g2*(1.-kant(in1-.035));tk=br*g2*step(k,.9)*max(linje(vE.y-.055-.05*o.z,.009)*step(-.02,o.z)*step(o.z,uMatt.y*.5),kant(.03-length(vec2(o.z,vE.y-.05))));b3=br*kant(ruta(vec2(o.z,k-.93),vec2(.17,.016),.008));}\n' +
    ' if(gl>.001){vec3 in_=mix(vec3(.055,.035,.09),vec3(.012,.01,.03),smoothstep(0.,.3,vE.y));in_+=vec3(.16,.07,.05)*exp(-vE.y*14.)*(1.-st)*(1.-br);in_+=.012*br*step(.88,fract(vE.y*24.))*(1.-ram);in_=mix(in_,vec3(.006),max(ram,tk));glod+=b3*vec3(.55,.01,.02)*(1.+uBroms*5.);farg=mix(farg,in_*(1.-.75*st),gl);metall*=1.-gl;skrov*=1.-gl;glans=mix(glans,1.7-.5*st,gl);}\n' +
    ' else farg*=1.-.7*0.;farg=mix(farg,vec3(.6),list*.9);farg=mix(farg,vec3(.78,.78,.86),lst);metall=mix(metall,1.,lst);\n' +
    '}else if(id==2){farg=vec3(.012,.011,.018);metall=0.;glans=.08;skrov=.9;if(vE.y>5.5){float r=length(o.xy);farg*=1.+.9*linje(r-.86,.008);}\n' +
    '}else if(id==3){\n' +
    ' float r=length(o.xy),v=atan(o.y,o.x)-uSnurr,blur=clamp(uFart/16.,0.,.55);\n' +
    ' float e=abs(fract(v/6.2832*5.+.5)-.5)/5.*6.2832*r;float delad=abs(e-.075-.02*r);\n' +
    ' float ek=max(kant(.044-delad),kant(.17-r));ek=max(ek,kant(r-.615));float ske=.42;ek=mix(ek,max(ske,kant(.17-r)),blur*step(.17,r)*step(r,.615));\n' +
    ' float ljus=1.;\n' +
    '#if FRONT>9\n' +
    ' {float s=5.,e1=abs(fract(v/6.2832*s+.5)-.5)/s*6.2832*r,w;\n' +
    '  if(FRONT==10){w=.075+.13*r;ek=kant(w-e1);ljus=max(kant(e1-w+.035),.03);}\n' +
    '  else if(FRONT==12){w=.2*smoothstep(.2,.64,r);ek=kant(.047-abs(e1-w));ljus=max(kant(.026-abs(e1-w)),.04);}\n' +
    '  else if(FRONT==11||FRONT==26){w=.03+.1*r;ek=kant(.046-abs(e1-w));ljus=max(kant(.03-abs(e1-w)),.04);}\n' +
    '  else if(FRONT==16||FRONT==20){w=.03+.13*r;ek=kant(.062-abs(e1-w));ljus=max(kant(.02-abs(e1-w-.02)),.035);}\n' +
    '  else if(FRONT==22||FRONT==25){w=.03+.11*r;ek=kant(.05-abs(e1-w));ljus=max(kant(.011-abs(e1-w-.036)),.035);}\n' +
    '  else if(FRONT==24){float cx=abs(r*cos(v)),cy=abs(r*sin(v));ek=1.;ljus=max(kant(.085-abs(cx-.27))*kant(cy-.2)*kant(cy-cx*.7),.03);}\n' +
    '  else if(FRONT==17){ek=1.;w=.05+.3*r;ljus=max(kant(e1-w)*kant(r-.3),.03);}\n' +
    '  else if(FRONT==18){float u=abs(fract((v+r*.9)/6.2832*10.)-.5)/10.*6.2832*r;ek=kant(u-.012-.02*r);ljus=.04+.12*linje(u-.05-.05*r,.012)*step(.2,r);}\n' +
    '  else if(FRONT==15){w=.02+.2*r;ek=kant(w-e1);ljus=max(kant(e1-w+.045),.03);}\n' +
    '  else if(FRONT==14){w=.07+.17*r;ek=kant(w-e1);ljus=.035+.3*kant(.012-abs(e1-w*.55))*step(.2,r);}\n' +
    '  else{w=.05+.22*r;ek=kant(w-e1);ljus=max(kant(e1-w*.52)*kant(r-.2),.03);}\n' +
    '  ek=max(max(ek,kant(.15-r)),kant(r-.625));ljus=mix(ljus,FRONT==14||FRONT==18?.07:1.,kant(r-.64));ek=mix(ek,max(.42,kant(.17-r)),blur*step(.17,r)*step(r,.615));}\n' +
    '#endif\n' +
    ' farg=mix(vec3(.02,.018,.03),vec3(.5,.52,.62)*ljus,ek);metall=ek*.9;glans=ek*mix(.3,1.,ljus);skrov=.25;\n' +
    ' float sb=kant(.47-r)*kant(r-.2)*(1.-ek);farg=mix(farg,vec3(.16),sb*.8);float a=atan(o.y,o.x);float ok=sb*step(.5,sin(a+.5))*kant(r-.27);farg=mix(farg,FRONT==11||FRONT>15?vec3(.2):vec3(.8,.05,.06),ok);\n' +
    ' N=normalize(N+vec3(0,0,0)+vec3(cos(v+uSnurr),sin(v+uSnurr),0.)*.25*ek*(e-.05)*6.);\n' +
    '}else if(id==4){farg=vec3(.014,.012,.022);metall=0.;glans=.25;skrov=.8;\n' +
    '}else if(id==6){\n' +
    ' vec2 a=abs(o.xz)-vec2(uMatt.x-.35,uMatt.y-.25);float sk=length(max(a,0.))+min(max(a.x,a.y),0.);float r=length(o.xz);\n' +
    ' farg=vec3(.055,.04,.12);float mr=0.;mr+=linje(r-2.2,.016);metall=0.;skrov=.35;glans=.8;\n' +
    ' farg*=mix(.12,1.,smoothstep(-.3,.6,sk));glod+=uTon*(mr*1.3+.22*smoothstep(1.2,2.42,r));float fr=pow(1.-abs(V.y),3.);\n' +
    ' vec3 c=farg*1.5+glod*uGlod+miljo(reflect(-V,vec3(0,1,0)),.5)*(.05+.35*fr);ut=vec4(ton(c),.72);ut.rgb*=ut.a;return;\n' +
    '}else if(id==8){vec3 e=vE.y<0.?uTon*2.4*uGlod:vE.yzw*1.5;ut=vec4(ton(e),1);return;\n' +
    '}else if(id==9){farg=vE.yzw;metall=0.;glans=.4;skrov=.8;\n' +
    '}else if(id==10){farg=vE.y>.5?vec3(.16,.15,.2):vec3(.75,.75,.84);metall=1.;skrov=.2;}\n' +
    // I spelet ser man bilen bakifrån hela tiden: veck i plåten, djupare springor och ljusare lyktor
    'if(uSpel.x>0.&&id<2){float bakat=smoothstep(.25,.6,-N.x)*step(o.x,0.);if(id==0){float bl=o.y-vE.y+.3,sl=abs(o.z)-uMatt.y*.3;N.y+=bakat*metall*(.5*clamp(bl/.02,-1.,1.)*exp(-abs(bl)/.07)-.35*exp(-pow((o.y-uMatt.z-.36)/.05,2.)));N.z+=bakat*metall*.25*sign(o.z)*exp(-pow(sl/.05,2.));N=normalize(N);\n' +
    ' farg*=1.-bakat*.3*smoothstep(.34,.05,o.y-uMatt.z);}glod*=1.+.35*step(o.x,0.);}\n' +
    // Krockskadan: hål där luckan satt, balk där stötfångaren satt, skrapad lack, sprucket glas och släckta lyktor
    'if(uSkada.w>0.&&id!=2&&id!=3){float yl=o.y-uMatt.z,ab=abs(o.z)/uMatt.y;\n' +
    ' if(id==0){float hal=uSkada.x*step(o.x,-uMatt.x*.78)*kant(ruta(vec2(o.z,o.y-(uMatt.z+.37+vE.y-.05)*.5),vec2(uMatt.y*.68,max(.05,(vE.y-uMatt.z-.42)*.5)),.05));float utan=max(uSkada.y*step(o.x,-uMatt.x*.84),uSkada.z*step(uMatt.x*.84,o.x))*kant(.33-yl);\n' +
    '  float balk=utan*kant(ruta(vec2(o.z,yl-.2),vec2(uMatt.y*.74,.04),.01));farg=mix(farg,vec3(.012,.01,.018),max(hal,utan));farg=mix(farg,vec3(.3,.29,.34),balk);metall*=1.-max(hal,utan);glans*=1.-.85*max(hal,utan);glod*=1.-max(hal,utan);}\n' +
    ' float rep=brus(vec2(o.x*5.+o.z*7.,o.y*46.))*.6+brus(vec2(o.x*19.,o.y*13.+o.z*17.))*.4,skr=smoothstep(1.-vB*.72,1.06-vB*.62,rep);\n' +
    ' if(id==1&&metall<.3&&vB>.04){vec2 g=abs(o.z)>uMatt.y*.72?o.xy:o.zy;float s=max(linje(brus(g*9.)-.5,.008),linje(brus(g*17.+7.)-.5,.008))*smoothstep(.04,.3,vB);farg=mix(farg,vec3(.85,.9,1.),s*.8);}\n' +
    ' else{farg=mix(farg,vec3(.36,.34,.4),skr*.85);farg*=1.-.35*smoothstep(.3,1.,vB)*(1.-skr);skrov=max(skrov,.5*skr);glans*=1.-.4*skr;}glod*=1.-smoothstep(.22,.5,vB);}\n' +
    'if(dot(N,V)<0.)N=normalize(N-V*dot(N,V)*1.02);\n' +
    'float nv=max(dot(N,V),0.),F=.045+.955*pow(1.-nv,5.);vec3 R=reflect(-V,N);\n' +
    'vec3 him=mix(vec3(.14,.08,.17),vec3(.5,.36,.78),N.y*.5+.5)+vec3(.75,.33,.2)*max(dot(N,normalize(vec3(uSol.x,.12,uSol.z))),0.);\n' +
    'float ny=max(dot(N,uNyckel),0.);vec3 lj=him+vec3(1.25,1.12,1.25)*ny*(1.-.68*uSpel.x);\n' +
    'vec3 c=farg*lj*(1.-metall*.45);c+=farg*miljo(R,.55)*metall*1.25;c+=miljo(R,skrov)*F*glans*(skrov>.5?.5:1.15);\n' +
    // Himlen speglas i lacken: molnstråk, och skogsranden som drar förbi när bilen rör sig
    'if(uSpel.x>0.&&id<6&&id!=2&&id!=4&&skrov<.5){float az=atan(R.z,R.x),rand=.1+.2*brus(vec2(az*5.+uSpel.y*.1,3.))+.08*brus(vec2(az*17.+uSpel.y*.1,9.)),moln=brus(vec2(R.x*2.+uSpel.y*.03,R.y*9.));vec3 hi=mix(vec3(1.5,.62,.38),vec3(.5,.3,.85),smoothstep(.1,.55,R.y))*(.55+.9*smoothstep(.45,.75,moln));hi=mix(vec3(.05,.025,.08),hi,smoothstep(rand-.03,rand+.03,R.y));c+=hi*glans*(id==1?.03:.05)+hi*glans*.42*pow(1.-nv,3.);}\n' +
    // Marken skuggar underredet
    'float mork=id==9||id==4?1.:mix(.35,1.,smoothstep(.05,.62,abs(vP.y)));c=c*mork+glod;\n' +
    'if(uSpegel<0.)c*=mix(1.,.35,smoothstep(0.,1.6,abs(vP.y)));ut=vec4(ton(c),1);}';

  /** Bilens program. Front 10-26 är de tecknade bilarna: var och en får ett eget, annars tar starten tre gånger så lång tid. */
  function bilFs(front) { return BIL_FS.replace('precision highp float;', 'precision highp float;\n#define FRONT ' + front + '\n'); }

  // Provkörningens bana i meter: kustväg, skog från skog, påfart mellan ramp och ihop, accelerationsfält till slut, motorväg vid
  // vattnet och motorväg genom skog från skog2. Landsvägens vänstra fil tar slut vid smal. Shadern och reglerna läser samma tal.
  var BANA = { skog: 215, smal: 580, ramp: 680, ihop: 780, slut: 1080, skog2: 1560 };
  function glsl(n) { return n.toFixed(1); }
  var VAG_VS = '#version 300 es\nout vec2 vU;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vU=p;gl_Position=vec4(p,.9999,1);}';
  var VAG_FS = GEMENSAMT + 'in vec2 vU;out vec4 ut;uniform vec3 uHoger,uUpp,uFram;uniform vec2 uTan;uniform float uGatt,uTid,uLjus,uFart,uVand,uSkog;uniform vec4 uSkugga[4],uSpar,uPa;\n' +
    'float aa(float d,float w){return smoothstep(w,-w,d);}\n' +
    'vec3 himmel(vec3 d,float full){float e=d.y,az=atan(d.x,-d.z)-uVand;\n' +
    'vec3 c=mix(vec3(2.3,.78,.3),vec3(1.25,.27,.36),smoothstep(0.,.06,e));c=mix(c,vec3(.42,.1,.5),smoothstep(.035,.14,e));c=mix(c,vec3(.1,.055,.3),smoothstep(.1,.24,e));c=mix(c,vec3(.03,.022,.13),smoothstep(.2,.5,e));\n' +
    'float s=max(dot(d,uSol),0.);float v=acos(min(s,1.));c+=vec3(1.5,.42,.12)*exp(-v*8.)*.9+vec3(1.6,.75,.25)*exp(-v*30.);\n' +
    'if(full<.5)return c;\n' +
    // Solstrålar som sakta vrider sig
    'float saz=atan(uSol.x,-uSol.z)-uVand,sv=atan(e-uSol.y,az-saz);c+=vec3(1.5,.55,.3)*smoothstep(.42,.9,brus(vec2(sv*5.+9.,uTid*.12))*.6+brus(vec2(sv*13.+30.,uTid*.2))*.4)*exp(-v*4.2)*smoothstep(.045,.12,v)*.75;\n' +
    'c=mix(c,mix(vec3(4.2,1.15,.5),vec3(5.,2.9,.95),smoothstep(-.03,.04,e-uSol.y)),aa(v-.047,.0012));\n' +
    'float st=step(.9965,tal(floor(vec2(az*230.,e*230.))));c+=st*vec3(.8,.8,1.)*smoothstep(.09,.2,e)*(.55+.45*sin(uTid*2.+az*900.));\n' +
    'float mo=brus(vec2(d.x*8.+uTid*.006,e*62.+d.z*1.6))*.62+brus(vec2(d.x*21.+uTid*.01,e*130.-d.z*2.))*.38;mo=smoothstep(.53,.8,mo)*smoothstep(.028,.06,e)*smoothstep(.27,.12,e);c=mix(c,mix(vec3(2.4,.72,.42),vec3(.8,.18,.55),smoothstep(.05,.15,e)),mo*.75);\n' +
    'float w=fwidth(e)*.8;float m1=.03+.017*sin(az*6.+2.)+.011*sin(az*14.)+.005*sin(az*37.)+.003*sin(az*83.);c=mix(c,mix(vec3(.75,.24,.4),vec3(.42,.13,.36),clamp(e/m1,0.,1.)),aa(e-m1,w));\n' +
    // Staden vid viken
    'float cx=az*62.,ci=floor(cx),bh=(.012+.05*pow(tal(vec2(ci,3.)),1.6))*smoothstep(-1.5,-1.12,az)*smoothstep(-.62,-.8,az);float hb=aa(e-bh,w)*step(.05+.1*tal(vec2(ci,8.)),fract(cx))*step(.001,bh);vec2 fv=vec2(fract(cx)*6.,e*430.);\n' +
    'float ly=step(.52,tal(floor(fv)+ci*7.))*step(.3,fract(fv.x))*step(.35,fract(fv.y))*step(e,bh-.003);c=mix(c,mix(vec3(.2,.075,.27),vec3(.105,.045,.2),e/.05)+ly*vec3(1.8,1.05,.4),hb);\n' +
    'float m2=.013+.009*sin(az*4.+.6)+.006*sin(az*11.)+.002*sin(az*47.);c=mix(c,vec3(.17,.06,.24),aa(e-m2,w)*(1.-hb*.9));\n' +
    // Två segelbåtar och några måsar
    'for(int i=0;i<2;i++){float k=float(i);vec2 b=vec2(az-saz+mix(-.17,.3,k)+step(.1,abs(uVand))*k*.2-.012*sin(uTid*.05+k*2.),e)/mix(.03,.019,k);b.x+=.05*sin(uTid*.8+k)*b.y;float ww=w/mix(.03,.019,k);float sg=max(aa(b.x-.62*(1.-b.y),ww)*step(.05,b.x)*step(.14,b.y),aa(-b.x-.36*(.86-b.y),ww)*step(b.x,.0)*step(.18,b.y));c=mix(c,mix(vec3(2.1,.95,.62),vec3(.62,.2,.34),smoothstep(.0,.5,b.x)),sg*step(b.y,1.));c=mix(c,vec3(.09,.03,.13),aa(abs(b.x-.08)-.5+max(0.,.12-b.y)*1.6,ww)*step(0.,b.y)*step(b.y,.12));}\n' +
    'for(int i=0;i<4;i++){float k=float(i);vec2 g=vec2(az-saz+.34-.13*k-.05*sin(uTid*.11+k*1.7),e-.135-.022*sin(k*2.4)-.006*sin(uTid*.5+k*2.));float vi=.55+.45*sin(uTid*(3.2+k*.4)+k*2.);float gd=abs(g.y-abs(g.x)*vi*.8+abs(g.x)*abs(g.x)*38.);c=mix(c,vec3(.12,.04,.16),aa(gd-.0009,w*.8)*aa(abs(g.x)-.0125,.001));}\n' +
    // Skogsranden längst bort, med en öppning där vägen går
    'if(uSkog>.01){float ts=(.035+.045*brus(vec2(az*9.+40.,2.))+.022*abs(fract(az*46.)-.5)+.014*abs(fract(az*113.+.3)-.5))*uSkog*(.3+.7*smoothstep(.02,.3,abs(az-1.5708+uVand)));c=mix(c,mix(vec3(.2,.07,.24),vec3(.06,.03,.13),clamp(e/max(ts,.001),0.,1.)),aa(e-ts,w));}\n' +
    'return c;}\n' +
    // Banans meter i en punkt. Burnouten ligger alltid på motorvägen vid vattnet.
    'float bana(float x){return uPa.w>.5?x+uPa.x:1500.;}\n' +
    // En rad träd i planet z=Z mellan två punkter på banan: granar och höga tallar
    'void trad(inout vec3 c,inout float al,vec3 d,float Z,float fr,float till,float tath,float hb,float mb){float t=(Z-uKam.z)/d.z;if(t<.5||t>200.)return;vec3 q=uKam+d*t;if(q.y<-.4||q.y>hb*1.6)return;\n' +
    ' float gx=(q.x+uGatt)/5.5,ci=floor(gx),X=bana(q.x)+(ci+.5-gx)*5.5,h1=tal(vec2(ci,Z)),h2=tal(vec2(ci,Z+5.));if(X<fr||X>till||h1>tath)return;\n' +
    ' float hh=hb*(.75+.75*h2),lx=(fract(gx)-.5+.2*(tal(vec2(ci,Z+9.))-.5))*5.5*mix(1.,max(.75,abs(d.z)),step(.1,abs(uVand))),w=t*uTan.y*.004+.006,yy=(hh-q.y)/hh,br,gm;\n' +
    ' if(h2<.66||hb<4.){br=(yy*.62+.38*fract(yy*5.6)*yy)*.22*hh;gm=aa(abs(lx)-br,w*1.2+mb)*step(0.,yy);}\n' +
    ' else{float cr=(q.y/hh-.74)/.26;br=.17*hh*sqrt(max(0.,1.-cr*cr))*(.7+.6*brus(vec2(lx*1.3+ci,q.y*1.5)));gm=max(aa(abs(lx)-br,w*1.2+mb)*step(.48*hh,q.y),aa(abs(lx)-.06-.07*yy,w+mb)*step(q.y,hh*.8));}\n' +
    ' vec3 gc=mix(vec3(.05,.026,.1),vec3(.62,.2,.22),smoothstep(br*.35,br,sign(uSol.x-d.x)*lx)*.55*smoothstep(0.,.5,1.-yy*.8));gc=mix(gc,vec3(.3,.1,.27),(1.-exp(-t*.009))*.8);c=mix(c,gc,gm);al=mix(al,1.,gm);}\n' +
    // Räcket och lyktorna på vägens vänstra sida
    'void racke(inout vec3 c,inout float al,vec3 d,float o,float fr,float till,float mb){float t=(-6.7+o-uKam.z)/d.z;vec3 q=uKam+d*t;float X=bana(q.x),gx=q.x+uGatt,w=fwidth(q.y)+.003,mx=mod(gx,19.)-9.5,wx=fwidth(q.x)+.003+mb;\n' +
    ' if(t>0.&&t<90.&&X>fr&&X<till){float lp=aa(abs(mx)-.045,wx)*aa(q.y-2.65,w)*step(0.,q.y);c=mix(c,vec3(.035,.02,.07),lp);float kl=length(vec2(mx,q.y-2.75));c=mix(c,vec3(3.4,2.3,1.2),aa(kl-.15,w));c+=vec3(1.5,.75,.32)*exp(-kl*3.2)*.8;al=max(al,lp);}\n' +
    ' t=(-6.+o-uKam.z)/d.z;q=uKam+d*t;X=bana(q.x);gx=q.x+uGatt;w=fwidth(q.y)+.003;if(t>0.&&t<160.&&X>fr&&X<till){float ps=aa(abs(mod(gx,3.)-1.5)-.05,wx)*aa(q.y-.6,w)*step(0.,q.y);c=mix(c,vec3(.07,.045,.12),ps);float rk=aa(abs(q.y-.62)-.13,w);vec3 rf=mix(vec3(.16,.1,.24),vec3(1.05,.52,.42),smoothstep(.5,.72,q.y)-.75*exp(-pow((q.y-.62)/.03,2.)));c=mix(c,rf,rk);al=max(al,max(ps,rk));}}\n' +
    // Kantstolpar med reflex
    'void stolpar(inout vec3 c,inout float al,vec3 d,float Z,float fr,float till,float mb){float t=(Z-uKam.z)/d.z;if(t<.5||t>110.)return;vec3 q=uKam+d*t;float X=bana(q.x);if(X<fr||X>till||q.y<0.||q.y>1.2)return;float w=t*uTan.y*.004+.004,m=abs(mod(q.x+uGatt,15.)-7.5),p=aa(m-.06,w+mb*.6)*aa(q.y-.95,w);c=mix(c,mix(vec3(.72,.62,.7),vec3(2.4,1.3,.5),aa(abs(q.y-.76)-.07,w)),p);al=mix(al,1.,p);}\n' +
    'void main(){vec3 d=normalize(uFram+uHoger*vU.x*uTan.x+uUpp*vU.y*uTan.y);vec3 c;float al=1.;\n' +
    'if(d.y>0.)c=himmel(d,1.);else{\n' +
    ' float t=-uKam.y/d.y;vec2 p=uKam.xz+d.xz*t;float gx=p.x+uGatt,fz=t*t/uKam.y*.0016*uTan.y*1.6+.004,fx=fwidth(p.x)+.002;vec3 dis=himmel(vec3(d.x,.001,d.z),0.);\n' +
    // px är banans meter. Motorvägen kommer in från vänster med förskjutningen bo, och y räknas från dess högra fil.
    ' float px=bana(p.x),bo=-30.*(1.-smoothstep('+glsl(BANA.smal+10)+','+glsl(BANA.ihop)+',px)),y=p.y-bo,mw=step('+glsl(BANA.smal+10)+',px),vag=mw*aa(y-2.5,fz)*aa(-5.5-y,fz);\n' +
    // Landsvägen har två filer, smalnar av till påfartens enda och går ihop med motorvägen. pz är dess högra fil, ph och pv kanterna.
    ' float pz=3.5+6.*(1.-smoothstep('+glsl(BANA.ramp)+','+glsl(BANA.ihop)+',px)),sm=smoothstep('+glsl(BANA.smal)+','+glsl(BANA.smal+80)+',px),ph=mix(mix(12.,pz+1.95,sm),2.3,smoothstep('+glsl(BANA.slut-70)+','+glsl(BANA.slut)+',px)),pv=mix(4.,pz-1.95,sm),ihop=step('+glsl(BANA.ramp)+',px)*smoothstep(2.9,2.4,pv),pa=uPa.w*step(px,'+glsl(BANA.slut)+')*aa(p.y-ph,fz)*aa(pv-p.y,fz);vag=max(vag,pa);\n' +
    // Asfalten: korn, hjulspår och kvällssolens strimma
    ' float fb=clamp((uFart-1.2)*.5,0.,1.);float ko=mix(brus(vec2(gx,p.y)*24.),brus(vec2(gx*.45,p.y*30.)),fb)*exp(-t*.09)+brus(vec2(gx*.7,p.y*3.))*.6;vec3 as=vec3(.05,.042,.078)*(.72+.42*ko);float glatt=0.;if(uPa.w>.5&&uPa.y<.5){\n' +
    // (uPa.y är 1 på en långsam maskin, då hoppas det dyra över) Lagningar, sprickor, våta stråk och reflexknoppar
    '  float ce=floor(gx/13.),h1=tal(vec2(ce,3.)),h2=tal(vec2(ce,7.)),pk=min(3.+2.5*h2-abs(fract(gx/13.)*13.-6.5),.55+.75*h1-abs(p.y-pz+3.5*step(.5,h2)+.5*(h1-.5))),la=step(.5,h1)*aa(-pk,fz+fx*.3),sm2=step(.5,h1)*aa(abs(pk)-.035,fz+fx*.3);as=mix(as,vec3(.03,.026,.05)*(.8+.5*ko),la*.8);as*=1.-.55*sm2;\n' +
    '  float sp1=abs(brus(vec2(gx*.9,p.y*1.5))-.5)+.02*brus(vec2(gx*9.,p.y*9.));as*=1.-.6*aa(sp1-.014,.006+fz*.05)*smoothstep(.45,.7,brus(vec2(gx*.07,p.y*.3+4.)))*exp(-t*.05)*(1.-fb*.5);glatt=smoothstep(.56,.8,brus(vec2(gx*.045,p.y*.42+9.)))*(1.-la*.7);}\n' +
    'float yy=mix(y,p.y-pz,step(.5,pa));as*=1.-.2*(exp(-pow((abs(yy)-.78)/.24,2.))+exp(-pow((abs(yy+3.5)-.78)/.24,2.)));\n' +
    // Gummispåren efter burnouten
    ' float gs=(aa(abs(abs(p.y-9.5*uPa.w)-uSpar.z)-.115,fz+.012)*(.72+.28*brus(vec2(gx*1.6,p.y*46.))))*smoothstep(uSpar.x-.25,uSpar.x+.15,p.x)*smoothstep(uSpar.y+.15,uSpar.y-.1,p.x)*uSpar.w;as*=1.-.86*gs;\n' +
    ' vec3 r=vec3(d.x,-d.y,d.z);float sp=max(dot(normalize(r+vec3(0,.02,0)),uSol),0.);float fr=pow(1.-abs(d.y),6.);as+=himmel(normalize(vec3(d.x,max(.02,-d.y),d.z)),0.)*(.01+.065*fr)*(.6+.4*ko)+vec3(1.8,.6,.2)*pow(sp,70.)*.6*(.6+.4*ko);if(uPa.w>.5&&uPa.y<.5){as=mix(as,as*.55+himmel(normalize(vec3(d.x,max(.02,-d.y),d.z)),0.)*(.05+.2*fr),glatt*.8);as+=vec3(1.9,.8,.32)*pow(sp,11.)*(.05+.28*smoothstep(.85,1.25,ko)+.3*glatt);}\n' +
    ' float oppen=uPa.w*ihop*step(px,'+glsl(BANA.slut-25)+');float li=mw*(aa(abs(y-2.15)-.065,fz)*(1.-oppen*step(.4,fract(gx/5.)))+aa(abs(y+5.15)-.065,fz))+uPa.w*step(px,'+glsl(BANA.slut-8)+')*(aa(abs(p.y-ph+.35)-.065,fz)+aa(abs(p.y-pv-.35)-.065,fz)*(1.-ihop));float dm=abs(mod(gx,9.)-1.7)-1.7;li+=(mw*aa(abs(y+1.75)-.07,fz)+uPa.w*step(px,'+glsl(BANA.smal)+')*aa(abs(p.y-7.75)-.07,fz))*aa(dm,fx+fb*1.1);as=mix(as,vec3(.86,.74,.66),min(li,1.)*(.85-.5*gs));\n' +
    // Marken bredvid
    ' float gn=brus(vec2(gx,p.y)*2.6)*.6+brus(vec2(gx,p.y)*13.)*.4*exp(-t*.05);vec3 gr=mix(vec3(.03,.024,.075),vec3(.11,.05,.13),gn);gr+=dis*.02;if(uPa.w>.5&&uPa.y<.5){float ga=brus(vec2(gx*.16,p.y*.22)),st2=brus(vec2(gx*7.,p.y*1.4))*exp(-t*.045);gr=mix(vec3(.035,.045,.05),vec3(.15,.085,.06),ga)*(.55+.55*gn+.9*st2*st2);gr+=vec3(.75,.27,.12)*pow(max(dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(uSol.x,0.,uSol.z))),0.),12.)*(.05+.16*st2);gr=mix(gr,vec3(.12,.1,.13)*(.6+.7*gn),aa(min(abs(p.y-ph-.35)*uPa.w*step(px,'+glsl(BANA.slut)+'),mw>.5?min(abs(y-2.95),abs(y+5.95)):9.)-.4,fz+.1));}\n' +
    // Havet med solgatan
    ' float vg=brus(vec2(p.x*.55+uTid*.5,p.y*2.2-uTid*.3))+.5*brus(vec2(p.x*1.6-uTid*.7,p.y*6.));vec3 sj=mix(vec3(.26,.07,.36),dis*.6,pow(1.-abs(d.y),16.)*.95)*(.72+.3*vg);\n' +
    ' float az=atan(d.x,-d.z),as2=atan(uSol.x,-uSol.z);float sg=exp(-pow((az-as2)/(.035+abs(d.y)*.75),2.));sj+=vec3(3.2,1.75,.75)*sg*smoothstep(.72,1.12,vg)*1.1+vec3(1.,.42,.2)*sg*.35;\n' +
    // Stadens ljus i vattnet
    ' az-=uVand;float sc=floor(az*124.);sj+=vec3(1.7,.8,.3)*step(.45,tal(vec2(sc,4.)))*smoothstep(.5,.1,abs(fract(az*124.)-.5))*smoothstep(-1.5,-1.12,az)*smoothstep(-.62,-.8,az)*exp(-abs(d.y)*26.)*smoothstep(.55,1.05,vg)*.9;\n' +
    ' float strand=uPa.w<.5?-11.:px<500.?mix(-1.5,-400.,smoothstep('+glsl(BANA.skog)+','+glsl(BANA.skog+120)+',px)):mix(mix(-400.,-11.,smoothstep('+glsl(BANA.ihop-20)+','+glsl(BANA.ihop+180)+',px)),-400.,smoothstep('+glsl(BANA.skog2)+','+glsl(BANA.skog2+140)+',px));float hav=aa(p.y-strand,fz*2.);vec3 mk=mix(gr,sj,hav);c=mix(mk,as,vag);al=mix(1.,mix(.86,.62,fr)-.22*glatt,vag*smoothstep(mix(14.,40.,glatt),8.,t));\n' +
    // Bilarnas skuggor och strålkastarnas ljus på vägen
    ' float sk=1.;for(int i=0;i<4;i++){vec4 b=uSkugga[i];vec2 a=abs(p-b.xy)-b.zw+.32;float q=length(max(a,0.))+min(max(a.x,a.y),0.);sk*=mix(.12,1.,smoothstep(-.12,.75,q));}c*=sk;al=mix(1.,al,smoothstep(0.,.5,sk+.35));\n' +
    ' vec2 h=p-uSkugga[0].xy-vec2(uSkugga[0].z,0.);float st=smoothstep(.0,1.3,h.x)*exp(-h.x*.16)*(exp(-pow((h.y-.55)/(.28+h.x*.2),2.))+exp(-pow((h.y+.55)/(.28+h.x*.2),2.)));c+=vec3(1.,.66,.36)*st*.17*uLjus*step(0.,h.x);\n' +
    ' c=mix(c,mix(dis*.5,vec3(.17,.06,.24),smoothstep(-.02,.22,d.z)*.85),(1.-exp(-t*.008))*(1.-hav*.85));\n' +
    '}\n' +
    // Träden, räcket och stolparna står i plan bredvid vägen, det bortersta först
    'float mb=max(0.,uFart-1.2)*.11;if(d.z<-.02){\n' +
    ' trad(c,al,d,-17.,'+glsl(BANA.skog2+40)+',9e4,.95,6.6,mb*.6);trad(c,al,d,-12.6,'+glsl(BANA.skog2+20)+',9e4,.92,5.6,mb*.8);trad(c,al,d,-9.,'+glsl(BANA.ihop+20)+','+glsl(BANA.skog2)+',.6,3.3,mb);trad(c,al,d,-9.1,'+glsl(BANA.skog2)+',9e4,.85,4.8,mb);\n' +
    ' trad(c,al,d,-9.2,'+glsl(BANA.skog+15)+','+glsl(BANA.smal+15)+',.95,6.6,mb*.6);trad(c,al,d,-4.5,'+glsl(BANA.skog+5)+','+glsl(BANA.smal+20)+',.92,5.6,mb*.8);trad(c,al,d,.4,-900.,'+glsl(BANA.skog)+',.45,3.3,mb);trad(c,al,d,.8,'+glsl(BANA.skog)+','+glsl(BANA.smal+30)+',.85,4.8,mb);\n' +
    ' if(uPa.w>.5){racke(c,al,d,9.5,-900.,'+glsl(BANA.skog)+',mb);stolpar(c,al,d,3.3,'+glsl(BANA.skog+8)+','+glsl(BANA.smal)+',mb);}racke(c,al,d,0.,'+glsl(BANA.ihop)+',9e4,mb);\n' +
    '}else if(d.z>.02){\n' +
    ' trad(c,al,d,24.,'+glsl(BANA.skog-20)+','+glsl(BANA.ihop+120)+',.95,6.6,mb*.6);trad(c,al,d,19.6,'+glsl(BANA.skog-10)+','+glsl(BANA.ihop+80)+',.92,5.6,mb*.8);trad(c,al,d,16.,-900.,'+glsl(BANA.skog-10)+',.5,3.3,mb);trad(c,al,d,15.4,'+glsl(BANA.skog-10)+','+glsl(BANA.ihop+30)+',.85,4.8,mb);trad(c,al,d,15.,'+glsl(BANA.ihop+30)+',1300.,.5,3.3,mb);\n' +
    ' trad(c,al,d,17.,'+glsl(BANA.skog2+20)+',9e4,.95,6.6,mb*.6);trad(c,al,d,12.4,'+glsl(BANA.skog2)+',9e4,.92,5.6,mb*.8);trad(c,al,d,8.,1300.,'+glsl(BANA.skog2)+',.6,3.3,mb);trad(c,al,d,8.1,'+glsl(BANA.skog2)+',9e4,.8,4.8,mb);\n' +
    ' if(uPa.w>.5)stolpar(c,al,d,12.7,-900.,'+glsl(BANA.ramp)+',mb);\n' +
    '}\n' +
    'c=ton(c);c=mix(vec3(dot(c,vec3(.3,.55,.15))),c,1.14);c=clamp(mix(c,c*c*(3.-2.*c),.32),0.,1.);c*=1.-.16*dot(vU*vec2(.75,.8),vU*vec2(.75,.8));ut=vec4(c*al,al);}';

  var ROK_VS = '#version 300 es\nlayout(location=0) in vec4 aP;layout(location=1) in vec4 aQ;uniform mat4 uVP;uniform float uHojd;out vec4 vQ;void main(){vQ=aQ;gl_Position=uVP*vec4(aP.xyz,1);gl_PointSize=min(480.,aP.w*uHojd/gl_Position.w);if(vQ.y<1.5){vQ.x*=smoothstep(1.2,4.5,gl_Position.w);vec4 b=gl_Position;b.w+=smoothstep(.02,.3,vQ.w)*1.8;b.z+=(b.w-gl_Position.w)*1.0015;gl_Position.z=b.z/b.w*gl_Position.w;}}';
  // vQ: styrka, typ (under 1 rök, 2 gnista, 3 strålkastare, 4 bakljus, 5 glöd, 6 glas, 7 blå gnista, 8 glitter, 9 stänk), frö och ålder.
  var ROK_FS = '#version 300 es\nprecision highp float;in vec4 vQ;out vec4 ut;uniform sampler2D uBrus;uniform vec2 uLj;void main(){vec2 p=gl_PointCoord*2.-1.;p.y=-p.y;float r=length(p);if(r>1.)discard;\n' +
    'if(vQ.y>1.5){float s=(1.-r)*(1.-r);vec3 c=vQ.y<2.5?vec3(1.,.72,.35)*smoothstep(1.,.3,r):vQ.y<3.5?vec3(1.,.9,.78)*(s*s*1.1+exp(-abs(p.y)*46.)*(1.-abs(p.x))*.55*(1.-r)):vQ.y<4.5?vec3(1.,.1,.12)*(s+.2*exp(-r*9.)):vQ.y<5.5?vec3(1.,.42,.14)*s:vQ.y<6.5?vec3(.75,.95,1.)*step(abs(p.x)+abs(p.y)*(.6+vQ.z),.8):vQ.y<7.5?vec3(.35,.65,1.)*smoothstep(1.,.2,r):vQ.y<8.5?vec3(.35,1.,.65)*max(smoothstep(.16,0.,abs(p.x*p.y)*6.),0.)*(1.-r):vec3(0);if(vQ.y>8.5){float a=smoothstep(1.,.5,r)*vQ.x;ut=vec4(mix(vec3(.1,.04,.16),vec3(.8,.45,.75),smoothstep(.1,.9,-p.x+p.y))*a,a);return;}ut=vec4(c*vQ.x,0.);return;}\n' +
    // Molnigheten äter av kanten, och solen lyser på ena sidan
    'float v=vQ.z*6.2832+vQ.w*(vQ.z-.5)*3.;vec2 q=mat2(cos(v),sin(v),-sin(v),cos(v))*p;float f=texture(uBrus,q*.2+vQ.z*vec2(3.7,1.9)).r*.6+texture(uBrus,q*.52+vQ.z*5.1).r*.4;\n' +
    'float a=smoothstep(.95,.1,r+(f-.5)*1.25)*smoothstep(1.,.78,r)*vQ.x;float l=clamp(.46+.42*dot(p,uLj)+(f-.5)*1.15,0.,1.);\n' +
    'vec3 c=mix(vec3(.34,.23,.52),vec3(1.12,.9,.8),smoothstep(.12,.82,l));c=mix(c,vec3(.93,.87,.95),vQ.y*.3);c+=vec3(1.,.36,.14)*smoothstep(.3,0.,vQ.w)*.4*(1.-f);ut=vec4(min(c,vec3(1.))*a,a);}';

  // ── Skadorna ──────────────────────────────────────────────────────────────
  // Plåten bucklas i en egen kopia per bil. Karossens egna hörn rörs aldrig, för de delas med korten och resten av sidan.
  // En buckla är sju tal per hörn: normalen, förskjutningen och hur skrapad lacken är (0-1).
  var SKROT = 7;
  function nyBuckla(v, nv, b) {
    for (var i = 0; i < nv; i++) { b[i * 7] = v[i * 10 + 3]; b[i * 7 + 1] = v[i * 10 + 4]; b[i * 7 + 2] = v[i * 10 + 5]; b[i * 7 + 3] = b[i * 7 + 4] = b[i * 7 + 5] = b[i * 7 + 6] = 0; }
    return b;
  }
  /** Trycker in plåten runt h (x, y, z) i riktningen dx, dz. r är bucklans radie och tryck drar ihop hela änden som ett dragspel. */
  function buckla(v, nv, b, h) {
    for (var i = 0; i < nv; i++) {
      var x = v[i * 10], y = v[i * 10 + 1], z = v[i * 10 + 2], k = i * 7, ax = (x - h.x) / h.r, ay = (y - h.y) / (h.r * .85), az = (z - h.z) / h.r, q = ax * ax + ay * ay + az * az;
      if (q < 1) {
        var w = (1 - q) * (1 - q), d = h.djup * w, n = .5 * Math.sin(x * 9 + y * 13 + z * 7) + .35 * Math.sin(y * 21 - z * 17 + x * 5);
        b[k + 3] += h.dx * d * (1 + .6 * n); b[k + 4] += d * (.3 * n - .12); b[k + 5] += h.dz * d * (1 + .6 * n); b[k + 6] = Math.min(1, b[k + 6] + w * 1.3 * Math.min(1, h.djup * 3));
      }
      var s = h.tryck ? Math.max(0, Math.min(1.6, h.dx > 0 ? -.7 - x : x - .9)) : 0;
      if (s > 0) { b[k + 3] += h.dx * s * h.tryck * (.24 + .05 * Math.sin(y * 9 + z * 5)); b[k + 4] += s * h.tryck * .045 * Math.sin(x * 15 + z * 2); b[k + 5] += z * s * h.tryck * .035 * Math.sin(x * 15); b[k + 6] = Math.max(b[k + 6], .3 * s * h.tryck); }
      var l = Math.hypot(b[k + 3], b[k + 4], b[k + 5]); if (l > .62) { l = .62 / l; b[k + 3] *= l; b[k + 4] *= l; b[k + 5] *= l; }
    }
    return b;
  }
  var summa = null;
  /** Räknar om normalerna där plåten har flyttats, så att ljuset bryts i vecken. */
  function bucklaNormaler(v, index, nv, b) {
    if (!summa || summa.length < nv * 3) summa = new Float32Array(nv * 3); else summa.fill(0, 0, nv * 3);
    for (var t = 0; t < index.length; t += 3) {
      var a = index[t], c = index[t + 1], d = index[t + 2], ka = a * 7 + 3, kc = c * 7 + 3, kd = d * 7 + 3;
      if (!b[ka + 3] && !b[kc + 3] && !b[kd + 3]) continue;
      var x0 = v[a * 10] + b[ka], y0 = v[a * 10 + 1] + b[ka + 1], z0 = v[a * 10 + 2] + b[ka + 2];
      var ux = v[c * 10] + b[kc] - x0, uy = v[c * 10 + 1] + b[kc + 1] - y0, uz = v[c * 10 + 2] + b[kc + 2] - z0, wx = v[d * 10] + b[kd] - x0, wy = v[d * 10 + 1] + b[kd + 1] - y0, wz = v[d * 10 + 2] + b[kd + 2] - z0;
      var nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      for (var j = 0; j < 3; j++) { var o = index[t + j]; if (nx * v[o * 10 + 3] + ny * v[o * 10 + 4] + nz * v[o * 10 + 5] < 0) { summa[o * 3] -= nx; summa[o * 3 + 1] -= ny; summa[o * 3 + 2] -= nz; } else { summa[o * 3] += nx; summa[o * 3 + 1] += ny; summa[o * 3 + 2] += nz; } }
    }
    for (var i = 0; i < nv; i++) { var l = Math.hypot(summa[i * 3], summa[i * 3 + 1], summa[i * 3 + 2]); if (l > 1e-9) for (j = 0; j < 3; j++) b[i * 7 + j] = summa[i * 3 + j] / l; }
  }
  /** Hel (0), repad, stötfångaren hänger, ånga ur huven och till sist en rullande rishög (4). */
  function skadeniva(s) { return s < 8 ? 0 : s < 30 ? 1 : s < 55 ? 2 : s < 80 ? 3 : 4; }

  // Lösa delar och last: [studs, halva höjden i vila, rullar]
  var DELAR = { stot: [.3, .09], kaps: [.45, .05], spegel: [.4, .08], vaska: [.35, .12], anka: [.6, .22], boll: [.78, .3, 1], kartong: [.25, .24], ost: [.4, .2, 1], lucka: [.25, .06] };
  /** Delarna i luften och på vägen. x räknas från den egna bilen, vx är farten över marken. */
  function delSteg(delar, g, dt, halvL) {
    for (var i = 0; i < delar.length; i++) {
      var d = delar[i], D; if (!d.typ) continue;
      D = DELAR[d.typ]; d.tid += dt; d.vy -= 9.8 * dt; d.x += (d.vx - g.v) * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.gir += d.vg * dt; d.nig += d.vn * dt; d.rull += d.vr * dt;
      var vila = D[1] * d.s;
      if (d.y < vila) {
        d.y = vila; var ute = Math.abs(d.vy) < 1.1;
        d.vy = ute ? 0 : -d.vy * D[0]; d.vx *= D[2] ? .97 : .72; d.vz *= .8; d.vg *= .7;
        if (D[2]) { d.vn = -d.vx / vila; d.vr *= .5; } else if (ute) { var br = Math.exp(-dt * 12); d.vn = d.vr = 0; d.nig += (Math.round(d.nig / Math.PI) * Math.PI - d.nig) * (1 - br); d.rull += (Math.round(d.rull / Math.PI) * Math.PI - d.rull) * (1 - br); d.vg *= br; d.vx *= br; }
      }
      // Saker som träffar den egna bilen studsar upp över den
      if (Math.abs(d.x) < halvL + .15 && Math.abs(d.z - g.z) < .95 && d.y < 1.1 && d.vx < g.v && !d.slog) { d.slog = true; d.vy = 3.2 + Math.random() * 2; d.vx = g.v + 1 + Math.random() * 3; d.vz += (d.z > g.z ? 1 : -1) * (1.5 + Math.random() * 2.5); d.vn = 6; d.y = Math.max(d.y, .7); d.x = halvL + .2; }
      if (d.x < -16 || d.tid > 14) d.typ = null;
    }
  }
  /** Lägger en del i poolen. Är den full får den äldsta ge plats. */
  function nyDel(delar, typ, x, y, z, vx, vy, vz, c, s) {
    var d = delar[0]; for (var i = 0; i < delar.length; i++) { if (!delar[i].typ) { d = delar[i]; break; } if (delar[i].tid > d.tid) d = delar[i]; }
    d.typ = typ; d.x = x; d.y = y; d.z = z; d.vx = vx; d.vy = vy; d.vz = vz; d.c = c || VITT; d.s = s || 1; d.tid = 0; d.slog = false;
    d.gir = slump(-3, 3); d.nig = slump(-1, 1); d.rull = slump(-1, 1); d.vg = slump(-5, 5); d.vn = slump(-8, 8); d.vr = slump(-7, 7); return d;
  }
  var VITT = [.8, .8, .84];

  // ── Naturen längs vägen ───────────────────────────────────────────────────
  // Skog, stenar, gräs, stugor och skyltar som riktiga former. De läggs ut en gång, sorterade längs banan, och varje sort ritas i
  // ett enda anrop med bara den del av raden som syns. Inget räknas om medan man kör.
  function slumpkalla(a) { return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  /** Ojämn klump: lövkrona, buske eller sten. */
  Nat.prototype.klump = function (x, y, z, rx, ry, rz, e, nu, nv, ojamn, fro) {
    return this.yta(nu, nv, function (u, v) {
      var a = u * Math.PI, b = (v % 1) * Math.PI * 2, r = 1 + ojamn * Math.sin(a) * (Math.sin(b * 3 + fro + a * 2) * .6 + Math.sin(b * 5 - fro * 2 + a * 5) * .4);
      return [x + rx * r * Math.sin(a) * Math.cos(b), y - ry * r * Math.cos(a), z + rz * r * Math.sin(a) * Math.sin(b)];
    }, function () { return e; }, true);
  };
  var VAXT = {
    gran: function (n) {
      n.svarv([[.16, 0], [.1, 1.4]], 6, [9, .1, .05, .06]);
      for (var i = 0; i < 6; i++) { var t = i / 6, y = .7 + t * 5, r = 1.75 * (1 - t * .86), h = 1.75 - t * .6;
        n.yta(2, 18, function (u, v) { var a = (v % 1) * Math.PI * 2 + i, tagg = Math.round(v * 18) % 2 ? .72 : 1, rr = u < .1 ? .02 : u < .6 ? r * .5 : r * tagg; return [rr * Math.cos(a), y + h * (1 - u) - (u > .9 ? (tagg === 1 ? .16 : -.06) : 0), rr * Math.sin(a)]; },
          function (u) { return [11, .02 + .035 * u, .05 + .05 * u, .065 + .03 * u]; }, false); }
    },
    tall: function (n) {
      n.svarv([[.2, 0], [.15, 3], [.1, 6.3]], 7, [9, .34, .13, .08]);
      [[0, 6.5, 0, 1.5, .75], [.9, 5.6, .3, 1, .5], [-.8, 5.2, -.4, .95, .45], [.1, 7.2, -.2, .9, .6]].forEach(function (k, i) { n.klump(k[0], k[1], k[2], k[3], k[4], k[3], [11, .035, .085, .075], 6, 9, .3, i * 2); });
    },
    bjork: function (n) {
      n.svarv([[.13, 0], [.1, 2], [.05, 4.4]], 6, function (i) { return i % 2 ? [9, .3, .26, .3] : [9, .62, .58, .6]; });
      [[0, 4.5, 0, 1.35, 1.5], [.7, 3.5, .4, .95, .95], [-.7, 3.7, -.3, .95, 1]].forEach(function (k, i) { n.klump(k[0], k[1], k[2], k[3], k[4], k[3], [11, .2, .13, .05], 7, 10, .24, i * 3 + 1); });
    },
    buske: function (n) { [[0, .45, 0, .8, .6], [.7, .32, .3, .55, .42], [-.6, .34, -.2, .6, .45]].forEach(function (k, i) { n.klump(k[0], k[1], k[2], k[3], k[4], k[3], [11, .05, .09, .06], 5, 8, .28, i * 2); }); },
    sten: function (n) { n.klump(0, .3, 0, .95, .55, .75, [9, .2, .16, .24], 5, 7, .22, 1); n.klump(.9, .12, .5, .4, .28, .35, [9, .17, .14, .21], 4, 6, .2, 4); },
    gras: function (n) {
      for (var i = 0; i < 11; i++) { var a = i * 2.4, r = .1 + .04 * i, h = .34 + .3 * ((i * 7 % 5) / 5), x = r * Math.cos(a), z = r * Math.sin(a), ut = .22 * Math.cos(a), dz = .22 * Math.sin(a);
        [[-.035, 0], [.035, 0], [0, 1]].forEach(function (k) { n.v.push(x + k[1] * ut, k[1] * h, z + k[0] + k[1] * dz, -.5, .8, .3, 11, k[1] ? .42 : .04, k[1] ? .24 : .05, k[1] ? .12 : .06); }); n.i.push(i * 3, i * 3 + 1, i * 3 + 2); }
    },
    hus: function (n) {
      var V = [9, .7, .66, .68], F = [12, 0, 0, 0], L = [8, 1.5, .85, .32];
      n.lada(-2.6, 2.6, 0, .25, -3.6, 3.6, [9, .15, .13, .17]); n.lada(-2.5, 2.5, .25, 2.7, -3.5, 3.5, F);
      // Gavlarna och taket: två lutande ytor med utsprång, och skorsten
      [-1, 1].forEach(function (s) { var b = n.v.length / 10; [[-2.5, 2.7], [2.5, 2.7], [0, 4.5]].forEach(function (k) { n.v.push(k[0], k[1], s * 3.5, 0, 0, s, 12, 0, 0, 0); }); n.i.push(b, b + 1, b + 2);
        n.yta(1, 1, function (u, v) { return [s * (2.95 - 2.95 * u), 2.45 + 2.2 * u, (v - .5) * 7.9]; }, function () { return [9, .09, .05, .08]; }, s < 0);
        n.yta(1, 1, function (u, v) { return [s * (2.97 - 2.97 * u), 2.37 + 2.2 * u + .1 * v, 3.97 * -1]; }, function () { return V; }, s > 0);
        [-1, 1].forEach(function (t) { n.lada(s * 2.5 - .09, s * 2.5 + .09, .25, 2.7, t * 3.5 - .09, t * 3.5 + .09, V); }); });
      n.lada(-.3, .3, 3.6, 5, 1, 1.6, [9, .22, .09, .1]);
      [-1.3, 1.3].forEach(function (x) { n.lada(x - .55, x + .55, 1.05, 2.15, -3.56, -3.5, V); n.lada(x - .44, x + .44, 1.15, 2.05, -3.58, -3.56, L); n.lada(x - .03, x + .03, 1.15, 2.05, -3.6, -3.58, V); });
      [-2, 0, 2].forEach(function (z) { n.lada(-2.56, -2.5, 1.05, 2.15, z - .55, z + .55, V); n.lada(-2.58, -2.56, 1.15, 2.05, z - .44, z + .44, L); n.lada(-2.6, -2.58, 1.15, 2.05, z - .03, z + .03, V); });
    },
    staket: function (n) { var T = [9, .26, .17, .2]; n.lada(-1.5, 1.5, .38, .48, -.03, .03, T); n.lada(-1.5, 1.5, .76, .86, -.03, .03, T); [-1.5, 0].forEach(function (x) { n.lada(x - .05, x + .05, 0, 1.05, -.05, .05, T); }); },
    bal: function (n) { n.svarv([[.0001, -.6], [.62, -.6], [.68, -.5], [.68, .5], [.62, .6], [.0001, .6]], 12, [9, .62, .5, .58], true); for (var i = 1; i < n.v.length; i += 10) n.v[i] += .66; },
    lykta: function (n) { n.lada(-.07, .07, 0, 7.6, -.07, .07, [9, .13, .11, .17]); n.lada(-.06, .06, 7.5, 7.62, -2.3, 0, [9, .13, .11, .17]); n.lada(-.14, .14, 7.42, 7.52, -2.7, -1.9, [8, 2.6, 1.6, .8]); },
    fart: function (n) {
      n.lada(-.04, .04, 0, 2.2, -.04, .04, [9, .2, .2, .25]);
      [[.46, .0, [9, .62, .03, .04]], [.36, -.02, [9, .85, .6, .04]]].forEach(function (k) { n.yta(1, 16, function (u, v) { var a = v * Math.PI * 2; return [-.06 + k[1], 2.5 + u * k[0] * Math.sin(a), u * k[0] * Math.cos(a)]; }, function () { return k[2]; }, true); });
      // 80
      [['111', '101', '111', '101', '111'], ['111', '101', '101', '101', '111']].forEach(function (t, j) { t.forEach(function (rad, i) { for (var k = 0; k < 3; k++) if (rad[k] === '1') n.lada(-.1, -.09, 2.6 - i * .065, 2.665 - i * .065, -.23 + j * .26 + k * .066, -.164 + j * .26 + k * .066, [9, .02, .02, .03]); }); });
    },
    kurva: function (n) { n.lada(-.04, .04, 0, 1.3, -.5, -.44, [9, .2, .2, .25]); n.lada(-.04, .04, 0, 1.3, .44, .5, [9, .2, .2, .25]); n.lada(-.1, -.05, .8, 1.5, -.8, .8, [9, .02, .07, .36]); [-.5, 0, .5].forEach(function (z) { for (var i = 0; i < 5; i++) { var q = Math.abs(i - 2) * .1; n.lada(-.12, -.1, .9 + i * .1, 1 + i * .1, z + q - .06, z + q + .1, [9, .85, .8, .5]); } }); },
    brygga: function (n) { n.lada(-.55, .55, .28, .36, -5, 1, [9, .3, .2, .22]); [-4.5, -2, .4].forEach(function (z) { n.lada(-.6, -.45, -.3, .7, z - .07, z + .07, [9, .2, .13, .16]); n.lada(.45, .6, -.3, .7, z - .07, z + .07, [9, .2, .13, .16]); }); }
  };
  /** Körbanans högra kant på banan, som i vägens shader. */
  function vagkant(x) { var sm = mjuk(BANA.smal, BANA.smal + 80, x), k = 12 + (filZ(2, Math.max(x, BANA.smal)) + 1.95 - 12) * sm; return k + (2.3 - k) * mjuk(BANA.slut - 70, BANA.slut, x); }
  /** Var allt står: {sort: [x, z, skala, vrid, ton, höjd, ...]}, sorterat i x. Samma varje gång. */
  function utplacering() {
    var r = slumpkalla(20270101), ut = {}, slutet = 3300;
    function stall(sort, x, z, s, v, ton, h) { (ut[sort] = ut[sort] || []).push([x, z, s, v === undefined ? r() * 6.283 : v, ton === undefined ? r() : ton, h || 1]); }
    function skog(fran, till, kant, sida, tat) {
      for (var x = fran; x < till; x += 1.1 / tat) { var d = 1.6 + Math.pow(r(), 1.5) * 13, k = r(), z = kant(x) + sida * (d + 1), s = .75 + r() * .75;
        if (d < 3.4) { k < .4 ? stall('buske', x, z, .6 + r() * .7) : k < .6 ? stall('sten', x, z, .5 + r() * .9) : stall('gran', x, z, .22 + r() * .25); }
        else stall(k < .62 ? 'gran' : k < .8 ? 'tall' : k < .93 ? 'bjork' : 'sten', x, z, k > .93 ? .8 + r() : s, undefined, undefined, .9 + r() * .35); }
    }
    function gras(fran, till, kant, sida, tat, bredd) { for (var x = fran; x < till; x += .8 / tat) stall('gras', x, kant(x) + sida * (.75 + Math.pow(r(), 1.8) * bredd), .7 + r() * .9); }
    function hoger(x) { return vagkant(x) + .4; } 
    // Bakom vägräcket börjar växterna så långt ut att de inte täcker det
    function lv(x) { return x < BANA.skog ? 1.5 : 3.4; } function mv() { return -8; }
    function gard(x, z, ton, vrid) { stall('hus', x, z, 1, vrid, ton); stall('bjork', x + 6, z + 3, 1.15); stall('bjork', x - 7, z + 2, .9); stall('buske', x - 3.6, z - 3.4, .8); stall('buske', x + 3.8, z - 3.8, .7); for (var i = -4; i < 5; i++) stall('staket', x + i * 3, z - 6.6, 1, 0); }
    // Kusten: öppna gärden med stugor till höger, klippor och bryggor mot vattnet
    gras(-20, BANA.skog, hoger, 1, 2.1, 7); gras(-20, BANA.skog, lv, -1, 1, 2);
    gard(44, 24.5, .05, .25); gard(112, 26, .8, -.2); gard(172, 24, .3, .15);
    [66, 71, 78, 140, 146].forEach(function (x, i) { stall('bal', x, 19 + i % 3 * 2.6, 1, i); });
    for (var x = -10; x < BANA.skog; x += 7) { stall('sten', x + r() * 5, -.1 - r() * 1.6, .5 + r() * .9); if (r() < .6) stall(r() < .5 ? 'buske' : 'sten', x + r() * 6, 14.4 + r() * 9, .6 + r() * .6); if (r() < .28) stall(r() < .5 ? 'bjork' : 'tall', x, 18 + r() * 9, .8 + r() * .4); }
    stall('brygga', 60, -3.4, 1, 0); stall('brygga', 128, -3.4, 1, .1); stall('fart', 24, 13.4, 1.1, 0, .5);
    // Skogen
    skog(BANA.skog - 14, BANA.ihop + 30, hoger, 1, 1); skog(BANA.skog + 4, BANA.smal + 20, lv, -1, .85);
    gras(BANA.skog, BANA.ihop + 30, hoger, 1, 1.7, 3); gras(BANA.skog, BANA.smal + 15, lv, -1, 1.3, 2.4);
    stall('fart', BANA.skog + 150, 13.4, 1.1, 0, .5); [0, 1, 2].forEach(function (i) { stall('kurva', BANA.ramp + 8 + i * 24, vagkant(BANA.ramp + 8 + i * 24) + 2.1, 1.1, 0, .5); });
    // Motorvägen vid vattnet: gatlyktor, gles skog, gårdar en bit bort och klippor mot havet
    gras(BANA.ihop + 30, BANA.skog2, hoger, 1, 1.9, 6); gras(BANA.ihop + 30, BANA.skog2, mv, -1, .9, 3);
    for (x = BANA.ihop + 50; x < BANA.skog2 - 10; x += 42) stall('lykta', x, hoger(x) + 1.5, 1, 0, .5);
    for (x = BANA.ihop + 30; x < BANA.skog2; x += 5) { stall('sten', x + r() * 4, -9.1 - r() * 1.8, .5 + r() * .9); if (r() < .75) { var k = r(); stall(k < .35 ? 'gran' : k < .55 ? 'bjork' : k < .8 ? 'buske' : 'sten', x + r() * 4, hoger(x) + 3.4 + r() * 11, .65 + r() * .6); } }
    [1130, 1215, 1330, 1450].forEach(function (x, i) { gard(x, hoger(x) + 15 + i % 2 * 2, [.1, .85, .4, .0][i], i % 2 ? .3 : -.2); [14, 19, 25].forEach(function (d, j) { stall('bal', x + d, hoger(x) + 9 + j * 1.7, 1, j); }); });
    // Motorvägen genom skogen
    skog(BANA.skog2 - 10, slutet, hoger, 1, .95); skog(BANA.skog2 + 10, slutet, mv, -1, .75); gras(BANA.skog2, slutet, hoger, 1, 1.5, 3); gras(BANA.skog2, slutet, mv, -1, 1, 2);
    for (x = BANA.skog2 + 200; x < slutet; x += 330) stall('fart', x, hoger(x) + 1.5, 1.3, 0, .5);
    Object.keys(ut).forEach(function (s) { ut[s].sort(function (a, b) { return a[0] - b[0]; }); });
    return ut;
  }
  // Hur långt fram varje sort ritas, i meter
  var SIKT = { gras: 62, sten: 95, buske: 105, staket: 130, hus: 190, lykta: 190 }, natur = null;
  function byggNatur() {
    var ut = utplacering(); natur = [];
    Object.keys(ut).forEach(function (sort) {
      var n = new Nat(), rad = ut[sort], data = new Float32Array(rad.length * 6); VAXT[sort](n); rad.forEach(function (p, i) { data.set(p, i * 6); });
      var m = ladda(n), buf = gl.createBuffer(); m.v = m.index = null; gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      natur.push({ m: m, buf: buf, x: rad.map(function (p) { return p[0]; }), sikt: SIKT[sort] || 145 });
    });
  }
  /** Första platsen i raden med x minst v. */
  function forsta(x, v) { var a = 0, b = x.length; while (a < b) { var c = a + b >> 1; if (x[c] < v) a = c + 1; else b = c; } return a; }
  function ritaNatur(kam, stracka, tid) {
    var p = P.natur; if (!p || !p.u) return;
    if (!natur) byggNatur();
    gl.useProgram(p); gl.uniformMatrix4fv(p.u.uVP, false, kam.vp); gl.uniform3fv(p.u.uKam, kam.pos); gl.uniform3fv(p.u.uSol, SOL); gl.uniform1f(p.u.uBort, stracka); gl.uniform1f(p.u.uTid, stilla() ? 0 : tid % 1000);
    var nara = kam.pos[0] - 8, tat = svag() ? .45 : 1;
    for (var i = 0; i < natur.length; i++) {
      var s = natur[i], sikt = s.sikt * tat, a = forsta(s.x, stracka + nara), b = forsta(s.x, stracka + sikt); if (b <= a) continue;
      gl.bindVertexArray(s.m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, s.buf);
      gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 24, a * 24); gl.vertexAttribDivisor(4, 1);
      gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 2, gl.FLOAT, false, 24, a * 24 + 16); gl.vertexAttribDivisor(5, 1);
      gl.uniform1f(p.u.uSikt, sikt); gl.drawElementsInstanced(gl.TRIANGLES, s.m.antal, gl.UNSIGNED_SHORT, 0, b - a);
    }
    gl.bindVertexArray(null);
  }
  var NATUR_VS = '#version 300 es\nprecision highp float;layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aE;layout(location=4) in vec4 aI;layout(location=5) in vec2 aT;uniform mat4 uVP;uniform float uBort,uTid,uSikt;out vec3 vP,vN;out vec4 vE;out vec2 vT;\n' +
    'void main(){float x=aI.x-uBort,c=cos(aI.w),s=sin(aI.w),sk=aI.z*(1.-smoothstep(uSikt*.82,uSikt,x));vec3 p=aP*sk;p.y*=aT.y;if(aE.x>10.5&&aE.x<11.5)p.x+=.018*p.y*sin(uTid*1.7+aI.x+p.y*.7);\n' +
    'mat2 R=mat2(c,s,-s,c);p.xz=R*p.xz;vec3 n=aN;n.xz=R*n.xz;vP=p+vec3(x,0.,aI.y);vN=n;vE=aE;vT=vec2(aT.x,aP.y);gl_Position=uVP*vec4(vP,1);}';
  var NATUR_FS = GEMENSAMT + 'in vec3 vP,vN;in vec4 vE;in vec2 vT;out vec4 ut;\n' +
    'void main(){vec3 d=vP-uKam;float t=length(d);d/=t;vec3 N=normalize(vN);if(dot(N,d)>0.)N=-N;vec3 f=vE.yzw,g=vec3(0);\n' +
    // Solen står framför bilen: kanterna mot den glöder och sidan mot kameran ligger i kvällsljus
    'float mot=pow(max(dot(d,uSol),0.),5.),kant=pow(1.-max(dot(N,-d),0.),2.5);\n' +
    'if(vE.x>11.5){f=mix(vec3(.42,.035,.03),vT.x>.6?vec3(.62,.45,.2):vec3(.3,.03,.035),step(.2,vT.x));f*=.86+.14*step(.14,fract((vP.x+vP.z)*3.4));}\n' +
    'else if(vE.x>10.5)f*=.7+.75*vT.x;else if(vE.x<8.5)g=f;\n' +
    'vec3 lj=mix(vec3(.2,.11,.26),vec3(.52,.4,.74),N.y*.5+.5)+vec3(2.1,.85,.34)*pow(max(dot(N,normalize(uSol+vec3(-.1,.3,0.))),0.),2.);\n' +
    'vec3 c=f*lj*1.15+vec3(1.5,.5,.2)*kant*(.035+.55*mot)*.32+g;if(vE.x>10.5&&vE.x<11.5)c*=mix(.5,1.,smoothstep(0.,1.6,vT.y));\n' +
    'c=mix(c,mix(vec3(.3,.1,.27),vec3(.85,.3,.26),mot),(1.-exp(-t*.0075))*.8);c=ton(c);c=mix(vec3(dot(c,vec3(.3,.55,.15))),c,1.14);ut=vec4(c,1);}';

  // ── Ritaren ───────────────────────────────────────────────────────────────
  var duk = document.createElement('canvas'), gl = null, P = {}, natet = {}, dod = false;

  function normera(v) { var l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; }
  function kryss(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function prick(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function lin(hex) { return [1, 3, 5].map(function (i) { return Math.pow(parseInt(hex.substr(i, 2), 16) / 255, 2.2); }); }

  /** Kameran på avståndet d i riktningen (vrid, lyft) mot malet. */
  function kamera(vrid, lyft, d, mal, tanV, bh, skift) {
    var c = Math.cos(lyft), pos = [mal[0] + d * Math.sin(vrid) * c, mal[1] + d * Math.sin(lyft), mal[2] + d * Math.cos(vrid) * c];
    var f = normera([mal[0] - pos[0], mal[1] - pos[1], mal[2] - pos[2]]), r = normera(kryss(f, [0, 1, 0])), u = kryss(r, f);
    var n = .3, l = 400, sx = 1 / (tanV * bh), sy = 1 / tanV, a = (l + n) / (n - l), b = 2 * l * n / (n - l);
    var tx = -prick(r, pos), ty = -prick(u, pos), tz = prick(f, pos);
    // Projektion gånger vy, kolumnvis
    var vp = new Float32Array([sx * r[0], sy * u[0], -a * f[0], f[0], sx * r[1], sy * u[1], -a * f[1], f[1], sx * r[2], sy * u[2], -a * f[2], f[2], sx * tx, sy * ty, a * tz + b, -tz]);
    return { pos: pos, f: f, r: r, u: u, vp: vp, tan: [tanV * bh, tanV], nyckel: normera([-f[0] + r[0] * .45, 1.05, -f[2] + r[2] * .45]) };
  }
  var KVALL = normera([-.50, .052, -.86]), SOL = KVALL, MOTSOL = normera([1, .062, -.06]);

  function program(namn, vs, fs) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) {
      var o = gl.createShader(s[0]); gl.shaderSource(o, s[1]); gl.compileShader(o); gl.attachShader(p, o); (p.delar = p.delar || []).push(o);
    });
    gl.linkProgram(p); P[namn] = p;
  }
  /** Läser av programmen först när de är klara, så att sidan aldrig står och väntar på dem. */
  function nerKlar(alla, klar, miss) {
    var ext = gl.getExtension('KHR_parallel_shader_compile');
    (function kolla() {
      if (dod) return;
      if (ext && alla.some(function (n) { return !gl.getProgramParameter(P[n], ext.COMPLETION_STATUS_KHR); })) { setTimeout(kolla, 30); return; }
      for (var i = 0; i < alla.length; i++) {
        var p = P[alla[i]];
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
          try { console.warn('CarAdvice: 3D-scenen kunde inte byggas', p.delar.map(function (d) { return gl.getShaderInfoLog(d); }).join(' ')); } catch (e) {}
          if (miss) miss();
          return;
        }
        p.u = {};
        for (var k = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); k < n; k++) {
          var namn = gl.getActiveUniform(p, k).name; p.u[namn.replace('[0]', '')] = gl.getUniformLocation(p, namn);
        }
      }
      klar();
    })();
  }
  function ladda(n) {
    var vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    var v = new Float32Array(n.v), index = new Uint16Array(n.i), vb = gl.createBuffer(), ib = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    [[3, 0], [3, 12], [4, 24]].forEach(function (a, i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, a[0], gl.FLOAT, false, 40, a[1]); });
    gl.bindVertexArray(null);
    return { vao: vao, antal: n.i.length, vb: vb, ib: ib, v: v, index: index, nv: v.length / 10 };   // hörnen sparas till bucklorna i spelet
  }
  function hamta(namn) {
    if (!natet[namn]) natet[namn] = ladda(namn === 'hjul' ? byggHjul() : namn === 'podie' ? byggPodie() : namn === 'hus' ? byggHus() :
      namn === 'stolpe' ? stolpe(new Nat(), 0, 0) : namn === 'laddplats' ? laddplats() : TUNGA[namn] ? byggTung(TUNGA[namn]) : byggBil(BILAR[namn]));
    return natet[namn];
  }
  function laddplats() {
    var n = stolpe(new Nat(), 0, 0);
    n.lada(-.85, 1, -.1, 0, -.7, .8, [9, .09, .075, .17]);
    kabel(n, [[.12, .8, .16], [.5, -.35, .7], [.9, .1, .6], [.62, .95, .12]], .04, [8, .05, .75, .4]);
    return n;
  }
  function rita(n) { gl.bindVertexArray(n.vao); gl.drawElements(gl.TRIANGLES, n.antal, gl.UNSIGNED_SHORT, 0); }

  function borja(b, h) {
    if (duk.width < b || duk.height < h) { duk.width = Math.max(duk.width, b); duk.height = Math.max(duk.height, h); }
    gl.viewport(0, 0, b, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, b, h);
  }
  /** Programmet för en tecknad bil. Tills det är byggt ritas bilen med det vanliga. */
  function tecknad(m, klar) {
    var front = m.stil && m.stil[0] > 9 ? m.stil[0] : 0, namn = 'bil' + front, p = P[namn];
    if (!front || (p && (p.u || p.trasig))) { if (klar) klar(); return p && p.u ? p : null; }
    if (!p) {
      program(namn, BIL_VS, bilFs(front)); p = P[namn]; p.vantar = [];
      var kom = function () { p.vantar.splice(0).forEach(function (f) { f(); }); vack(); };
      nerKlar([namn], kom, function () { p.trasig = true; kom(); });
    }
    if (klar) p.vantar.push(klar);
    return null;
  }
  var senast = null, spelljus = [0, 0], INGET = [0, 0, 0, 0];
  function anvandBil(kam, pod, ton, p) {
    if (!p) { p = P.bil; senast = [kam, pod, ton]; }
    var u = p.u; gl.useProgram(p);
    gl.uniformMatrix4fv(u.uVP, false, kam.vp); gl.uniform3fv(u.uKam, kam.pos); gl.uniform3fv(u.uSol, SOL); gl.uniform3fv(u.uNyckel, kam.nyckel);
    gl.uniform1f(u.uPod, pod || 0); gl.uniform3fv(u.uTon, ton || [1, 1, 1]); gl.uniform1f(u.uGlod, 1); gl.uniform1f(u.uSpegel, 1);
    gl.uniform4f(u.uNav, 0, 0, 0, 0); gl.uniform4f(u.uPlats, 0, 0, 0, 0); gl.uniform1f(u.uSnurr, 0); gl.uniform1f(u.uGir, 0); gl.uniform2f(u.uRull, 0, 0); gl.uniform4fv(u.uSkada, INGET); gl.uniform2fv(u.uSpel, spelljus);
    return u;
  }
  /** En bil. lage: x, z, y (fjädring), nig (radianer), snurr och bak (hjulens vinklar), fart och broms. */
  function ritaBil(u, kat, l, spegel) {
    if (TUNGA[kat]) { ritaTung(u, kat, l, spegel); return; }
    var m = BILAR[kat], h = m.hjul, eget = tecknad(m);
    if (eget) u = anvandBil(senast[0], senast[1], senast[2], eget);
    gl.uniform1f(u.uSpegel, spegel ? -1 : 1); gl.uniform1f(u.uTona, l.tona || 0);
    gl.uniform3fv(u.uLack, l.rgb || m.rgb || (m.rgb = lin(m.lack)));
    gl.uniform4f(u.uHjul, h[0], h[1], h[2], 0); gl.uniform4f(u.uMatt, m.L / 2, m.B, m.bas, m.suv || m.plast ? 2 : m.el ? 1 : 0); gl.uniform4fv(u.uRuta, m.ruta || [0, 0, 0, 0]); gl.uniform4fv(u.uStil, m.stil || [m.el ? 2 : 0, m.el ? 0 : 1, 2, 0]);
    gl.uniform4f(u.uDorr, m.dorr[0], m.dorr[1], m.dorr[2], kurva(m.topp, .97) - .1);
    gl.uniform1f(u.uFart, l.fart || 0); gl.uniform1f(u.uBroms, l.broms || 0); gl.uniform1f(u.uGir, l.gir || 0);
    gl.uniform4f(u.uNav, 0, 0, 0, 0); var lyft = l.lyft || 0; gl.uniform4f(u.uPlats, l.x || 0, (l.y || 0) + lyft, l.z || 0, l.nig || 0); gl.uniform2f(u.uRull, l.rull || 0, l.axel || 0);
    if (l.plats) { gl.uniform4fv(u.uSkada, l.skada); gl.bindVertexArray(l.plats.vao); gl.drawElements(gl.TRIANGLES, l.plats.n.antal, gl.UNSIGNED_SHORT, 0); gl.uniform4fv(u.uSkada, INGET); } else rita(hamta(kat));
    gl.uniform4f(u.uPlats, l.x || 0, lyft, l.z || 0, 0);
    var hj = hamta('hjul');
    for (var i = 0; i < 4; i++) {
      if (l.hjul && i === l.hjul.nr) {   // hjulet som lossnat rullar vidare för sig självt
        gl.uniform1f(u.uGir, 0); gl.uniform2f(u.uRull, 0, 0); gl.uniform1f(u.uSnurr, -l.hjul.snurr); gl.uniform4f(u.uNav, l.hjul.x - (l.x || 0), h[2] + l.hjul.y - lyft, (l.hjul.s || 1) * .001 + l.hjul.z - (l.z || 0), h[2]); rita(hj); gl.uniform1f(u.uGir, l.gir || 0); gl.uniform2f(u.uRull, l.rull || 0, l.axel || 0);
        continue;
      }
      gl.uniform1f(u.uSnurr, -((i < 2 ? l.bak : l.snurr) || 0) + (i % 2 ? 1 : 0));
      gl.uniform4f(u.uNav, h[i < 2 ? 0 : 1], h[2], (i % 2 ? -1 : 1) * (m.B - h[2] * .4), h[2]);
      rita(hj);
    }
    gl.uniform4f(u.uNav, 0, 0, 0, 0); gl.uniform1f(u.uTona, 0); gl.uniform2f(u.uRull, 0, 0);
    if (eget) gl.useProgram(P.bil);
  }

  function ritaTung(u, kat, l, spegel) {
    var m = TUNGA[kat];
    gl.uniform1f(u.uSpegel, spegel ? -1 : 1); gl.uniform1f(u.uFart, l.fart || 0); gl.uniform1f(u.uBroms, 0); gl.uniform1f(u.uGir, l.gir || 0); gl.uniform1f(u.uGlod, 1); gl.uniform1f(u.uTona, l.tona || 0);
    gl.uniform4f(u.uNav, 0, 0, 0, 0); gl.uniform4f(u.uPlats, l.x, l.lyft || 0, l.z || 0, 0); gl.uniform2f(u.uRull, l.rull || 0, 0);
    if (l.plats) { gl.uniform4f(u.uMatt, m.L / 2, m.B, .4, 0); gl.uniform4fv(u.uSkada, l.skada); gl.bindVertexArray(l.plats.vao); gl.drawElements(gl.TRIANGLES, l.plats.n.antal, gl.UNSIGNED_SHORT, 0); gl.uniform4fv(u.uSkada, INGET); } else rita(hamta(kat));
    var hj = hamta('hjul'); gl.uniform1f(u.uSnurr, -(l.snurr || 0));
    m.axlar.forEach(function (x) { [-1, 1].forEach(function (s) { gl.uniform4f(u.uNav, x, m.r, s * (m.B - m.r * .3), m.r); rita(hj); }); });
    gl.uniform4f(u.uNav, 0, 0, 0, 0); gl.uniform1f(u.uTona, 0); gl.uniform1f(u.uGir, 0); gl.uniform2f(u.uRull, 0, 0);
  }

  /** Moln i 128 x 128 punkter som går att lägga kant i kant. Röken läser dem i stället för att räkna brus per punkt. */
  function brusbild(n) {
    var ut = new Uint8Array(n * n), summa = new Float32Array(n * n), vikt = .5;
    for (var o = 4; o <= 32; o *= 2, vikt *= .55) {
      var g = []; for (var i = 0; i < o * o; i++) g.push(Math.random());
      for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
        var u = x * o / n, v = y * o / n, a = Math.floor(u), b = Math.floor(v), c = (a + 1) % o, d = (b + 1) % o;
        u = mjuk(0, 1, u - a); v = mjuk(0, 1, v - b);
        summa[y * n + x] += vikt * ((g[b * o + a] * (1 - u) + g[b * o + c] * u) * (1 - v) + (g[d * o + a] * (1 - u) + g[d * o + c] * u) * v);
      }
    }
    for (var k = 0; k < ut.length; k++) ut[k] = Math.max(0, Math.min(255, (summa[k] - .2) * 420));
    return ut;
  }
  /** Skenet runt lyktorna: strålkastarna när man ser fronten, bakljusen när man ser bilen bakifrån. */
  function lampor(kam, bilar) {
    var ut = [], fram = Math.max(0, Math.min(1, -kam.f[0] * 1.9)), bak = Math.max(0, Math.min(1, kam.f[0] * 1.9));
    bilar.forEach(function (l) {
      if (l.tona > .2 || l.slackt) return;
      if (TUNGA[l.kat]) {
        if (bak > .05 && TUNGA[l.kat].r) [-1, 1].forEach(function (s) { ut.push({ x: l.x - TUNGA[l.kat].L / 2 - .1, y: l.kat === 'buss' || l.kat === 'skapbil' ? 1.3 : .82, z: l.z + s * TUNGA[l.kat].B * .82, r: .6, a: bak * .22, typ: 4 }); });
        return;
      }
      var m = BILAR[l.kat], y = kurva(m.topp, .97) - .1, gir = l.gir || 0;
      [-1, 1].forEach(function (s) {
        var z = s * m.B * .72, xb = -m.L / 2 - .06;
        if (fram > .05) ut.push({ x: (l.x || 0) + m.L / 2 + .02, y: y, z: (l.z || 0) + z, r: 1.15, a: fram * .4, typ: 3 });
        if (bak > .05 && l.lyktaAv !== s) ut.push({ x: (l.x || 0) + xb, y: kurva(m.topp, -.97) - .17, z: (l.z || 0) + z + gir * (xb - 1.4), r: .62 + .5 * (l.broms || 0), a: bak * (.2 + .4 * (l.broms || 0)), typ: 4 });
      });
    });
    return ut;
  }

  // Röken. Varje puff är en punkt som växer och stiger.
  var rokBuf = null, rokVao = null, rokData = new Float32Array(8 * 420), brusTex = null;
  function ritaRok(kam, puffar, h) {
    if (!puffar.length) return;
    if (!rokVao) {
      rokVao = gl.createVertexArray(); rokBuf = gl.createBuffer(); gl.bindVertexArray(rokVao); gl.bindBuffer(gl.ARRAY_BUFFER, rokBuf);
      gl.bufferData(gl.ARRAY_BUFFER, rokData.byteLength, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
      brusTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, brusTex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 128, 128, 0, gl.RED, gl.UNSIGNED_BYTE, brusbild(128)); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    }
    var n = Math.min(420, puffar.length);
    for (var i = 0; i < n; i++) { var p = puffar[i], k = p.liv / p.max; var o = i * 8; rokData[o] = p.x; rokData[o + 1] = p.y; rokData[o + 2] = p.z; rokData[o + 3] = p.r; rokData[o + 4] = p.a !== undefined ? p.a : p.typ > 1 ? 1 - k : Math.min(1, k * 9) * Math.pow(1 - k, 1.3) * (p.s || .62); rokData[o + 5] = p.typ; rokData[o + 6] = p.fro || 0; rokData[o + 7] = p.typ > 2 ? 0 : k; }
    gl.useProgram(P.rok); gl.uniformMatrix4fv(P.rok.u.uVP, false, kam.vp); gl.uniform1f(P.rok.u.uHojd, h / kam.tan[1]);
    var sx = prick(SOL, kam.r), sy = .45, sl = Math.hypot(sx, sy); gl.uniform2f(P.rok.u.uLj, sx / sl, sy / sl); gl.bindTexture(gl.TEXTURE_2D, brusTex);
    gl.bindVertexArray(rokVao); gl.bindBuffer(gl.ARRAY_BUFFER, rokBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, rokData, 0, n * 8);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.drawArrays(gl.POINTS, 0, n); gl.depthMask(true); gl.disable(gl.BLEND);
  }

  /** Kustvägen med bilar. bilar är [{kat, ...läge}], den första är huvudbilen. spel finns bara under körningen. */
  function ritaVag(kam, b, h, bilar, gatt, tid, puffar, vand, spel) {
    borja(b, h);
    gl.clearColor(.17, .1, .24, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    var u = anvandBil(kam);
    // Först spegelbilden, sedan vägen halvt genomskinlig ovanpå, sedan bilarna. Det ger en blank asfalt utan extra ytor.
    bilar.forEach(function (l) { if ((l.x || 0) < (spel && svag() ? 14 : 45)) ritaBil(u, l.kat, l, true); });
    var v = P.vag.u; gl.useProgram(P.vag);
    gl.uniform3fv(v.uKam, kam.pos); gl.uniform3fv(v.uSol, SOL); gl.uniform3fv(v.uHoger, kam.r); gl.uniform3fv(v.uUpp, kam.u); gl.uniform3fv(v.uFram, kam.f);
    gl.uniform2fv(v.uTan, kam.tan); gl.uniform1f(v.uGatt, gatt % 6270); gl.uniform1f(v.uTid, tid % 1000); gl.uniform1f(v.uLjus, 1); gl.uniform1f(v.uFart, bilar[0].vag || 1); gl.uniform1f(v.uVand, vand || 0); gl.uniform1f(v.uSkog, bilar[0].skog || 0); gl.uniform4fv(v.uSpar, bilar[0].spar || [0, 0, 0, 0]); gl.uniform4fv(v.uPa, bilar[0].pafart || [0, 0, 0, 0]);
    var sk = [];
    for (var i = 0; i < 4; i++) { var l = bilar[i], m = l && kropp(l.kat); sk.push(l ? l.x || 0 : 900, l ? l.z || 0 : 0, m ? m.L / 2 : 1, m ? m.B : 1); }
    gl.uniform4fv(v.uSkugga, sk);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND);
    if (spel) ritaMarken(kam);
    gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
    if (spel) ritaNatur(kam, spel.g.stracka, tid);
    u = anvandBil(kam);
    bilar.forEach(function (l) { ritaBil(u, l.kat, l, false); });
    if (spel) ritaSaker(kam, spel, spel.g, bilar, tid);
    ritaRok(kam, lampor(kam, bilar).concat(puffar || []), h);
  }

  /** Bilen på sin podie, med genomskinlig bakgrund. */
  function ritaKort(kat, vrid, b, h, vald) {
    borja(b, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    var kam = kamera(vrid, .235, 13, [0, .72, 0], Math.max(.158, .212 * h / b), b / h), u = anvandBil(kam, PODIE, KORT_TON[kat]);
    gl.uniform1f(u.uGlod, vald ? 1 : .5);
    var l = { snurr: .4, bak: .9 };
    ritaBil(u, kat, l, true);
    gl.uniform1f(u.uSpegel, 1); gl.uniform4f(u.uPlats, 0, 0, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clear(gl.DEPTH_BUFFER_BIT);
    rita(hamta('podie')); gl.disable(gl.BLEND);
    if (kat === 'elbil') { gl.uniform4f(u.uPlats, -2.05, 0, -1.45, 0); rita(hamta('stolpe')); }
    ritaBil(u, kat, l, false);
  }
  function ritaSida(kat, b, h) {
    borja(b, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    ritaBil(anvandBil(kamera(.3, .1, 26, [0, .78, 0], .0365, b / h)), kat, { snurr: .3, bak: .8 }, false);
  }
  function ritaSak(namn, b, h) {
    borja(b, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    var hus = namn === 'hus';
    anvandBil(kamera(hus ? .5 : .55, .2, 20, [hus ? 0 : .1, hus ? 1.32 : .82, 0], hus ? .098 : .054, b / h)); rita(hamta(namn));
  }
  /** Kopierar det nyss ritade till en canvas i sidan. */
  function kopiera(c, b, h) {
    if (c.width !== b || c.height !== h) { c.width = b; c.height = h; }
    var x = c.x2d || (c.x2d = c.getContext('2d')); x.globalCompositeOperation = 'copy'; x.drawImage(duk, 0, duk.height - h, b, h, 0, 0, b, h);
  }

  // ── Platserna i sidan ─────────────────────────────────────────────────────
  var stillaFraga = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  function stilla() { return stillaFraga.matches; }
  var skarpa = 1, scener = [], kort = [], vaktad = null, hjulet = 0;

  function ny(klass) { var c = document.createElement('canvas'); c.className = klass; c.setAttribute('aria-hidden', 'true'); return c; }
  function matt(c) {
    var b = c.clientWidth, h = c.clientHeight, s = Math.min(2, Math.max(1.5, window.devicePixelRatio || 1)) * skarpa;
    return b && h ? [Math.round(b * s), Math.round(h * s)] : null;
  }
  function valdKat() { var e = document.getElementById('ca-category'), v = e && e.value; return v === 'ekonomibil' ? 'smaabil' : BILAR[v] ? v : 'familjebil'; }
  function vakta(el, ob) {
    ob.syns = !('IntersectionObserver' in window);
    if (ob.syns) return;
    vaktad = vaktad || new IntersectionObserver(function (l) { l.forEach(function (p) { p.target.ca3d.syns = p.isIntersecting; }); vack(); }, { rootMargin: '60px' });
    el.ca3d = ob; vaktad.observe(el);
  }

  function slump(a, b) { return a + Math.random() * (b - a); }
  // ── Lösa delar, märken på vägen och glöd ──────────────────────────────────
  var SAK = {
    stot: function (n) { n.yta(18, 8, function (u, v) { var z = (u - .5) * 2, a = v * Math.PI * 2; return [.17 * Math.pow(Math.abs(z), 4) + .06 * potens(Math.cos(a), .6), .13 * potens(Math.sin(a), .6), z * .86]; }, function (u, v) { return Math.sin(v * 6.283) < -.3 ? [9, .03, .03, .04] : [5, 0, 0, 0]; }, true); n.lada(-.075, -.06, -.06, .05, -.25, .25, [9, .7, .7, .7]); },
    kaps: function (n) { n.svarv([[.0001, .05], [.1, .05], [.12, .03], [.2, .035], [.22, .0], [.0001, -.01]], 14, function (i) { return i === 2 || i === 4 ? [9, .06, .06, .08] : [9, .6, .6, .68]; }, true); },
    spegel: function (n) { n.klot(0, 0, 0, .1, .085, .14, [5, 0, 0, 0]); n.lada(-.11, -.07, -.05, .05, -.1, .1, [9, .5, .6, .8]); },
    lucka: function (n) { n.lada(-.03, .03, -.5, 0, -.6, .6, [5, 0, 0, 0]); n.lada(-.045, -.03, -.4, -.29, -.26, .26, [9, .75, .75, .75]); n.lada(.03, .04, -.46, -.05, -.54, .54, [9, .05, .045, .07]); },
    vaska: function (n) { n.lada(-.13, .13, -.3, .3, -.22, .22, [5, 0, 0, 0]); n.lada(-.135, .135, -.02, .02, -.225, .225, [9, .05, .04, .07]); n.lada(-.03, .03, .3, .36, -.1, .1, [9, .05, .04, .07]); n.lada(-.14, .14, .1, .2, .1, .19, [9, .8, .7, .3]); [-1, 1].forEach(function (s) { n.lada(-.1, .1, -.35, -.29, s * .15 - .03, s * .15 + .03, [9, .03, .03, .03]); }); },
    anka: function (n) { var G = [9, .95, .58, .02]; n.klot(0, 0, 0, .33, .22, .25, G); n.klot(.2, .27, 0, .17, .17, .16, G); n.klot(-.29, .1, 0, .12, .1, .1, G); n.klot(.39, .24, 0, .1, .035, .08, [9, .95, .22, .02]); [-1, 1].forEach(function (s) { n.klot(.3, .32, s * .1, .035, .04, .035, [9, .01, .01, .02]); }); },
    boll: function (n) { var F = [[.9, .9, .92], [.9, .08, .1], [.95, .7, .05], [.04, .35, .8]]; for (var k = 0; k < 8; k++) n.yta(8, 3, function (u, v) { var a = u * Math.PI, b = (k + v) * Math.PI / 4; return [.3 * Math.sin(a) * Math.cos(b), .3 * Math.sin(a) * Math.sin(b), .3 * Math.cos(a)]; }, function () { return [9].concat(F[k % 2 ? 0 : 1 + (k / 2) % 3]); }, true); },
    kartong: function (n) { n.lada(-.3, .3, -.24, .24, -.26, .26, [9, .5, .29, .13]); n.lada(-.305, .305, -.245, .245, -.04, .04, [9, .72, .55, .3]); n.lada(-.31, -.3, -.05, .1, .08, .2, [9, .8, .1, .1]); },
    ost: function (n) { n.svarv([[.0001, -.13], [.2, -.13], [.21, .0], [.2, .13], [.0001, .13]], 18, function (i) { return i > 0 && i < 4 ? [9, .75, .07, .04] : [9, .95, .6, .1]; }, true); [[.08, .05], [-.07, .1], [-.02, -.1]].forEach(function (p) { n.klot(p[0], p[1], .125, .03, .03, .015, [9, .6, .32, .03]); }); },
    platta: function (n) { n.lada(-.5, .5, 0, 1, 0, 1, [5, 0, 0, 0]); },
    flagga: function (n) { n.lada(-.02, .02, 0, 1.25, -.02, .02, [9, .4, .3, .2]); n.yta(10, 1, function (u, v) { return [-u * .8, 1.22 - .52 * v + .05 * Math.sin(u * 7), .07 * Math.sin(u * 8 + .5) * u]; }, function () { return [9, .9, .9, .95]; }, true); },
    nyckel: function (n) { var M = [8, .12, 1.15, .62], a; n.lada(-.07, .07, -.55, .3, -.11, .11, M); for (a = 0; a < 9; a++) { var v = (a / 8 * 260 - 40) * Math.PI / 180, z = .25 * Math.cos(v + .0), y = .5 - .25 * Math.sin(v); n.lada(-.08, .08, y - .09, y + .09, z - .09, z + .09, M); } n.klot(0, -.55, 0, .08, .17, .17, M); n.klot(0, -.55, 0, .09, .07, .07, [9, .02, .06, .05]); },
    plaster: function (n) { [[.085, .3], [.3, .085]].forEach(function (k, i) { n.lada(-.012 - i * .004, .01, -k[0], k[0], -k[1], k[1], [9, .85, .55, .38]); }); n.lada(-.022, 0, -.08, .08, -.08, .08, [9, .9, .82, .76]); }
  }, sakNat = null;
  var SAK_VS = '#version 300 es\nprecision highp float;layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aE;uniform mat4 uVP;uniform mat3 uM;uniform vec3 uP,uS;out vec3 vP,vN;out vec4 vE;void main(){vP=uM*(aP*uS)+uP;vN=uM*(aN/uS);vE=aE;gl_Position=uVP*vec4(vP,1);}';
  var SAK_FS = GEMENSAMT + 'in vec3 vP,vN;in vec4 vE;out vec4 ut;uniform vec3 uC;void main(){vec3 V=normalize(uKam-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;vec3 f=vE.x<5.5?uC:vE.yzw;if(vE.x>7.5&&vE.x<8.5){ut=vec4(ton(f*(1.05+.6*pow(1.-dot(N,V),2.))),1);return;}\n' +
    'float F=pow(1.-max(dot(N,V),0.),4.);vec3 c=f*(mix(vec3(.24,.14,.3),vec3(.62,.46,.9),N.y*.5+.5)+vec3(1.,.9,1.)*max(dot(N,uNyckel),0.)+vec3(2.2,.95,.45)*max(dot(N,uSol),0.))+vec3(1.3,.55,.35)*F*.35;ut=vec4(ton(c),1);}';
  var MARK_VS = '#version 300 es\nlayout(location=0) in vec4 aP;layout(location=1) in vec4 aQ;uniform mat4 uVP;out vec2 vU;out vec4 vQ;void main(){vU=aP.zw;vQ=aQ;gl_Position=uVP*vec4(aP.x,0.,aP.y,1);}';
  // vQ: sort (0 skugga, 1 däckspår, 2 fläck, 3 sken, 4 solens långa skugga), styrka, frö och avstånd
  var MARK_FS = GEMENSAMT + 'in vec2 vU;in vec4 vQ;out vec4 ut;void main(){vec2 u=vU;float a=vQ.y*exp(-max(vQ.w,0.)*.012);int s=int(vQ.x+.5);\n' +
    'if(s==0){vec2 q=u*u;q*=q;a*=1.-smoothstep(.25,1.,sqrt(q.x+q.y));ut=vec4(0,0,0,a);}\n' +
    'else if(s==1){a*=1.-smoothstep(.45,1.,abs(u.y));ut=vec4(vec3(.02,.012,.03)*a,a);}\n' +
    'else if(s==2){float d=length(u)+.34*(brus(u*2.6+vQ.z*9.)-.5);a*=1.-smoothstep(.82,.9,d);vec3 r=.5+.5*cos(6.283*(d*1.7+brus(u*3.)*.8+vec3(0.,.33,.67)));vec3 c=mix(vec3(.05,.025,.1),r*vec3(.75,.5,.8),.28+.3*smoothstep(.4,.8,d))+vec3(.9,.45,.25)*smoothstep(.62,.7,brus(u*vec2(1.2,4.)+3.))*.35;ut=vec4(c*a,a);}\n' +
    'else if(s==3){float d=length(u);a*=pow(max(0.,1.-d),2.);ut=vec4((vQ.z<.5?vec3(1.,.07,.08):vec3(.25,1.,.62))*a,0.);}\n' +
    'else{float t=(1.-u.x)*.5;a*=(1.-t)*(1.-t)*(1.-smoothstep(.55+.1*t,1.,abs(u.y)));ut=vec4(vec3(.02,.005,.04)*a,a);}}';

  /** Långsam maskin: klockan har redan fått sänka upplösningen eller takten. Då ritas färre delar, mindre rök och ingen glöd. */
  function svag() { return skarpa < 1 || halv; }
  function spelProgram() {
    if (P.sak) return;
    program('sak', SAK_VS, SAK_FS); program('mark', MARK_VS, MARK_FS); program('natur', NATUR_VS, NATUR_FS);
    ['sak', 'mark', 'natur'].forEach(function (n) { nerKlar([n], vack); });
  }
  var M_BIL = new Float32Array(9), M_DEL = new Float32Array(9), M_UT = new Float32Array(9), PKT = [0, 0, 0];
  /** Vridningen i samma ordning som bilens shader: rull runt x, nigning runt z och gir runt y. Kolumnvis. */
  function vridning(ut, gir, nig, rull) {
    var cg = Math.cos(gir), sg = Math.sin(gir), cn = Math.cos(nig), sn = Math.sin(nig), cr = Math.cos(rull), sr = Math.sin(rull);
    ut[0] = cg * cn; ut[1] = sn; ut[2] = sg * cn;
    ut[3] = -cg * sn * cr - sg * sr; ut[4] = cn * cr; ut[5] = -sg * sn * cr + cg * sr;
    ut[6] = cg * sn * sr - sg * cr; ut[7] = -cn * sr; ut[8] = sg * sn * sr + cg * cr;
  }
  /** Punkten (x, y, z) på bilen l i världen, räknad som i BIL_VS. M_BIL ska vara bilens vridning. */
  function lagePa(ut, l, x, y, z) {
    var c = Math.cos(l.rull || 0), s = Math.sin(l.rull || 0), h = l.axel || 0, y1 = c * (y - h) - s * z + h, z1 = s * (y - h) + c * z, cn = Math.cos(l.nig || 0), sn = Math.sin(l.nig || 0), x2 = cn * x - sn * (y1 - .4), y2 = sn * x + cn * (y1 - .4) + .4, cg = Math.cos(l.gir || 0), sg = Math.sin(l.gir || 0);
    ut[0] = (l.x || 0) + 1.4 + cg * (x2 - 1.4) - sg * z1; ut[1] = y2 + (l.y || 0) + (l.lyft || 0); ut[2] = (l.z || 0) + sg * (x2 - 1.4) + cg * z1; return ut;
  }
  function gangra(ut, a, b) { for (var k = 0; k < 3; k++) for (var r = 0; r < 3; r++) ut[k * 3 + r] = a[r] * b[k * 3] + a[3 + r] * b[k * 3 + 1] + a[6 + r] * b[k * 3 + 2]; }
  function ritaDel(namn, m, x, y, z, sx, sy, sz, c) {
    var u = P.sak.u, n = sakNat[namn]; if (!n) { n = new Nat(); SAK[namn](n); n = sakNat[namn] = ladda(n); n.v = n.index = null; }
    gl.uniformMatrix3fv(u.uM, false, m); gl.uniform3f(u.uP, x, y, z); gl.uniform3f(u.uS, sx, sy, sz); gl.uniform3fv(u.uC, c || VITT); rita(n);
  }
  /** En del som sitter på bilen l, med egen vridning runt sitt fäste. */
  function ritaPa(namn, l, x, y, z, gir, nig, rull, sx, sy, sz, c) { vridning(M_BIL, l.gir || 0, l.nig || 0, l.rull || 0); vridning(M_DEL, gir, nig, rull); gangra(M_UT, M_BIL, M_DEL); lagePa(PKT, l, x, y, z); ritaDel(namn, M_UT, PKT[0], PKT[1], PKT[2], sx, sy, sz, c); }

  // Märkena på vägen: en enda buffert som fylls om varje bild, högst 150 rutor
  var markData = new Float32Array(150 * 48), markAntal = 0, markBuf = null, markVao = null, HORN = [-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1];
  function marke(x, z, hx, hz, vrid, sort, a, fro) {
    if (markAntal >= 150 || a < .01) return;
    var c = Math.cos(vrid), s = Math.sin(vrid), k = markAntal++ * 48;
    for (var i = 0; i < 12; i += 2, k += 8) { var u = HORN[i], v = HORN[i + 1]; markData[k] = x + c * u * hx - s * v * hz; markData[k + 1] = z + s * u * hx + c * v * hz; markData[k + 2] = u; markData[k + 3] = v; markData[k + 4] = sort; markData[k + 5] = a; markData[k + 6] = fro || 0; markData[k + 7] = x; }
  }
  function ritaMarken(kam) {
    var p = P.mark; if (!p || !p.u || !markAntal) return;
    if (!markVao) { markVao = gl.createVertexArray(); markBuf = gl.createBuffer(); gl.bindVertexArray(markVao); gl.bindBuffer(gl.ARRAY_BUFFER, markBuf); gl.bufferData(gl.ARRAY_BUFFER, markData.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16); }
    gl.useProgram(p); gl.uniformMatrix4fv(p.u.uVP, false, kam.vp); gl.bindVertexArray(markVao); gl.bindBuffer(gl.ARRAY_BUFFER, markBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, markData, 0, markAntal * 48);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES, 0, markAntal * 6); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
  }

  // Bucklorna på grafikkortet: en plats per vrak och en till den egna bilen. Är alla upptagna tas den som ligger längst bak.
  var platser = [];
  function nyPlats(agare, kat) {
    var n = hamta(kat), tak = svag() ? 4 : 6, p = null;
    platser.forEach(function (q) { if (!q.agare) p = p || q; });
    if (!p && platser.length < tak) { p = { b: null, buf: gl.createBuffer(), vao: gl.createVertexArray() }; platser.push(p); }
    if (!p) { platser.forEach(function (q) { if (!q.egen && (!p || q.agare.x < p.agare.x)) p = q; }); p.agare.plats = null; }
    if (!p.b || p.b.length < n.nv * SKROT) { p.b = new Float32Array(Math.max(6400, n.nv) * SKROT); gl.bindBuffer(gl.ARRAY_BUFFER, p.buf); gl.bufferData(gl.ARRAY_BUFFER, p.b.byteLength, gl.DYNAMIC_DRAW); }
    p.agare = agare; p.n = n; p.egen = false; p.tryck = 0; nyBuckla(n.v, n.nv, p.b);
    gl.bindVertexArray(p.vao); gl.bindBuffer(gl.ARRAY_BUFFER, n.vb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 40, 0); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 40, 24);
    gl.bindBuffer(gl.ARRAY_BUFFER, p.buf); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 28, 12); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, n.ib); gl.bindVertexArray(null);
    return p;
  }
  function slaIn(p, h) { buckla(p.n.v, p.n.nv, p.b, h); if (h.tryck && h.dx > 0) p.tryck += h.tryck; p.smuts = true; }
  /** Flera bucklor i samma smäll ger bara en omräkning, sist i steget. */
  function laddaPlats(p) { p.smuts = false; bucklaNormaler(p.n.v, p.n.index, p.n.nv, p.b); gl.bindBuffer(gl.ARRAY_BUFFER, p.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, p.b, 0, p.n.nv * SKROT); }
  /** Verkstaden: bucklorna krymper till andelen kvar av sitt djup. */
  function lagaPlats(p, kvar) { var b = p.b; for (var i = 0; i < p.n.nv * SKROT; i += SKROT) { b[i] = p.n.v[i / 7 * 10 + 3]; b[i + 1] = p.n.v[i / 7 * 10 + 4]; b[i + 2] = p.n.v[i / 7 * 10 + 5]; for (var k = 3; k < 7; k++) b[i + k] *= kvar; } p.tryck *= kvar; laddaPlats(p); }
  /** Spelet är slut: allt det skapade på grafikkortet släpps. Programmen ligger kvar till nästa gång. */
  function stadaSpel() {
    platser.forEach(function (p) { if (p.agare) p.agare.plats = null; gl.deleteBuffer(p.buf); gl.deleteVertexArray(p.vao); }); platser = []; summa = null;
    function slapp(n) { gl.deleteBuffer(n.vb); gl.deleteBuffer(n.ib); gl.deleteVertexArray(n.vao); }
    if (sakNat) Object.keys(sakNat).forEach(function (k) { slapp(sakNat[k]); }); sakNat = null;
    if (natur) natur.forEach(function (s) { slapp(s.m); gl.deleteBuffer(s.buf); }); natur = null;
    if (markVao) { gl.deleteBuffer(markBuf); gl.deleteVertexArray(markVao); markVao = markBuf = null; } markAntal = 0;
    lagda.length = 0; suddig = glod = null;
  }

  // ── Rökens pool ───────────────────────────────────────────────────────────
  var lagda = [];
  /** En puff eller gnista ur poolen. typ under 1 är rök, 2 gnista, 6 glas och 7 blå gnista. s är rökens täthet. */
  function puff(lista, x, y, z, vx, vy, vz, r, v, max, typ, s) {
    if (lista.length >= (svag() ? 170 : 350)) return;
    var p = lagda.pop() || {}; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.r = r; p.v = v; p.liv = 0; p.max = max; p.typ = typ; p.fro = Math.random(); p.s = s || 0; lista.push(p);
  }
  /** En skur gnistor (2), glassplitter (6) eller blixtar (7) från en punkt. */
  function skur(lista, n, x, y, z, vx, typ, kraft) { if (svag()) n = n >> 1; while (n-- > 0) puff(lista, x + slump(-.15, .15), y + slump(-.15, .2), z + slump(-.3, .3), vx + slump(-6, 4) * kraft, slump(.8, 5) * kraft, slump(-4, 4) * kraft, typ > 5.5 && typ < 6.5 ? slump(.03, .06) : slump(.02, .045), 0, slump(.35, .95), typ); }

  // Glöden och fartoskärpan läggs på i den lilla bilden i sidan, i en åttondel av storleken, så att de nästan inte kostar något
  var suddig = null, glod = null;
  function liten(c, b, h) { c = c || document.createElement('canvas').getContext('2d'); if (c.canvas.width !== b || c.canvas.height !== h) { c.canvas.width = b; c.canvas.height = h; c.mask = null; } return c; }
  function linsen(c, fart) {
    if (svag()) return;
    var x = c.x2d, b = c.width, h = c.height, lb = b >> 3, lh = h >> 3;
    // Bilden gånger sig själv lämnar bara det ljusa: solen, bromsljusen och fönstren
    glod = liten(glod, lb, lh); glod.globalCompositeOperation = 'copy'; glod.drawImage(c, 0, 0, lb, lh); glod.globalCompositeOperation = 'multiply'; glod.drawImage(glod.canvas, 0, 0); glod.drawImage(glod.canvas, 0, 0);
    x.globalCompositeOperation = 'lighter'; x.globalAlpha = .15; x.imageSmoothingQuality = 'medium'; x.drawImage(glod.canvas, 0, 0, b, h); x.globalAlpha = .09; x.drawImage(glod.canvas, -b * .03, -h * .05, b * 1.06, h * 1.1);
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    if (stilla() || fart < .06) return;
    // Kanterna dras utåt från punkten dit vägen försvinner
    lb = b >> 2; lh = h >> 2; suddig = liten(suddig, lb, lh); var s = suddig, mx = lb * .5, my = lh * .22;
    s.globalCompositeOperation = 'copy'; s.globalAlpha = 1; s.drawImage(c, 0, 0, lb, lh); s.globalCompositeOperation = 'source-over';
    for (var i = 1; i < 4; i++) { var k = 1 + i * .035 * (.4 + fart); s.globalAlpha = 1 / (i + 1); s.drawImage(c, mx - mx * k, my - my * k, lb * k, lh * k); }
    if (!s.mask) { var m = s.createRadialGradient(0, 0, .5, 0, 0, 1); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(.5, 'rgba(0,0,0,0)'); m.addColorStop(.75, 'rgba(0,0,0,.6)'); m.addColorStop(1, '#000'); s.mask = m; }
    s.globalAlpha = 1; s.globalCompositeOperation = 'destination-in'; s.save(); s.translate(lb * .5, lh * .55); s.scale(lb * .62, lh * .8); s.fillStyle = s.mask; s.fillRect(-2, -2, 4, 4); s.restore();
    x.globalAlpha = Math.min(1, fart); x.drawImage(s.canvas, 0, 0, b, h); x.globalAlpha = 1;
  }

  /** Rök och gnistor från hjulen. l: spinn (0-1) och bromsar. dx är hur långt vägen rullade. */
  function rokSteg(puffar, m0, l, bilZ, dx, dt) {
    var i, p;
    for (i = 0; i < 2; i++) {
      var sz = bilZ + (i ? -1 : 1) * m0.B * .84, antal = l.spinn * (l.tunn ? 26 : 58) * dt, n = Math.floor(antal) + (Math.random() < antal % 1 ? 1 : 0);
      if (l.bromsar && Math.random() < dt * 26) puff(puffar, m0.hjul[1] - .1, .06, sz, slump(-1, 1), slump(.1, .5), slump(-.3, .3), .16, slump(.5, .9), slump(.6, 1.1), Math.random());
      while (n-- > 0) puff(puffar, m0.hjul[0] - .1 + slump(-.15, .1), slump(.04, .2), sz + slump(-.12, .12), slump(-3.4, -.4), slump(.1, .95), slump(-.9, .35), slump(.2, .38), slump(.75, 1.6) * (l.tunn ? .7 : 1), slump(1.4, 3.1) * (l.tunn ? .5 : 1), Math.random());
      if (l.spinn > .5 && Math.random() < dt * 30) puff(puffar, m0.hjul[0] - .15, .04, sz, slump(-7, -3), slump(.6, 2.4), slump(-.6, .8), slump(.016, .036), 0, slump(.2, .5), 2);
    }
    for (i = puffar.length - 1; i >= 0; i--) { p = puffar[i]; p.liv += dt; if (p.liv > p.max || p.y < -.3) { lagda.push(p); puffar[i] = puffar[puffar.length - 1]; puffar.pop(); continue; } p.vx *= 1 - .9 * dt; if (p.typ > 1) { p.vy -= 7 * dt; if (p.y < .05 && p.vy < 0) { p.vy *= -.4; p.vx *= .6; } } p.x += p.vx * dt - dx; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.v * dt; }
  }
  /** Glöden under däcken lyser upp röken nerifrån. */
  function dackglod(m0, spinn, z) {
    return spinn > .1 ? [1, -1].map(function (s) { return { x: m0.hjul[0] - .1, y: .1, z: z + s * m0.B * .86, r: 1.1, a: spinn * slump(.4, .55), typ: 5, liv: 0, max: 1 }; }) : [];
  }

  // ── Provkörningen ─────────────────────────────────────────────────────────
  // Ett litet spel medan sökningen pågår: kustväg, skog, påfart och motorväg, byt fil och kör om så många som möjligt på en minut.
  // Reglerna är rena funktioner av läget (korStart, korSteg), så att de går att prova utan grafikkort.
  // Fil 0 är motorvägens högerfil med lastbilarna och 1 omkörningsfilen. Fil 2 är landsvägens högerfil, som blir påfart och
  // accelerationsfält, och 3 dess vänsterfil.
  var TRAFIK = [22, 27, 18, 20], KORTID = 60;
  /** Filens mitt i sidled på banan. Motorvägen svänger in från vänster och landsvägen går ihop med den. */
  function filZ(fil, x) {
    if (fil < 2) return -30 * (1 - mjuk(BANA.smal + 10, BANA.ihop, x)) - 3.5 * fil;
    return 3.5 + 6 * (1 - mjuk(BANA.ramp, BANA.ihop, x)) - (fil === 3 ? 3.5 * (1 - mjuk(BANA.smal - 20, BANA.smal + 60, x)) : 0);
  }

  /** Ungefärlig tjänstevikt ur karossens mått. Batteriet gör elbilar och laddhybrider tyngre. */
  function vikt(m, el) { return m && m.kg ? m.kg : m ? Math.round(m.L * m.B * 2 * m.tak * (el ? 140 : 120)) : 1750; }

  /** kg och el är frivilliga: utan dem körs en medeltung bil med förbränningsmotor. */
  function korStart(hk, kg, el) {
    var g = { kg: kg || 1750, el: !!el, hk: Math.max(60, Math.min(1000, hk || 150)), v: 0, z: filZ(2, 0), fil: 2, fran: 2, forra: 2, vz: 0, stracka: 0, omkorda: 0, krockar: 0, krossade: 0, kvar: KORTID, start: 3, spinn: 0, skak: 0, slut: false, trafik: [], skada: 0, handelser: [], flackar: [], hal: 0, paket: null, paketOm: 5, plaster: false };
    while (g.trafik.filter(function (t) { return t.fil < 2; }).length < 7) g.trafik.push(nyTrafik(g, g.trafik.length));
    return g;
  }
  /** Nästa bil läggs så långt fram att det alltid finns plats att byta fil emellan. */
  function nyTrafik(g, n) {
    function langst(motorvag, minst) { return g.trafik.reduce(function (a, b) { return b.fil < 2 === motorvag ? Math.max(a, b.x + b.l / 2) : a; }, minst); }
    // Landsvägen fylls fram till där den smalnar av, sedan läggs trafiken på motorvägen
    var x = langst(false, 14) + slump(20, 38);
    if (g.stracka + x < BANA.smal - 60) return { x: x + 2.3, fil: Math.random() < .6 ? 2 : 3, kat: BLANDAT[(n + Math.floor(Math.random() * 6)) % 6], l: 4.5, raknad: false };
    var t = pavag(n); t.x = langst(true, Math.max(30, BANA.ihop + 10 - g.stracka)) + slump(22, 40) + t.l / 2;
    return t;
  }
  var BLANDAT = ['suv', 'smaabil', 'laddhybrid', 'elbil', 'familjebil', 'sport'];
  /** Ett fordon på motorvägen: mest tunga i högerfilen och mest personbilar i den vänstra. */
  function pavag(n) {
    var fil = Math.random() < .55 ? 0 : 1, tung = fil ? Math.random() < .18 : Math.random() < .62;
    var val = tung ? fil ? ['skapbil'] : ['lastbil', 'lastbil2', 'tankbil', 'buss', 'skapbil'] : BLANDAT, kat = val[(n + Math.floor(Math.random() * val.length)) % val.length];
    return { x: 0, fil: fil, kat: kat, l: TUNGA[kat] ? TUNGA[kat].L : 4.5, raknad: false };
  }
  /** Filerna som blir en: landsvägens två före smal, och accelerationsfältet med högerfilen. Där lämnar alla lucka för varandra. */
  function vavs(a, b, plats) { return a === b || (a > 1 && b > 1 && plats > BANA.smal - 140) || (a + b === 2 && a !== b && plats > BANA.ihop - 30 && plats < BANA.slut + 20); }
  /** Var och hur hårt det tog: träffpunkten på båda bilarna, sidan och kraften 0-1. Påkörd bakifrån, i sidan eller i fronten ger olika skador. */
  function smallen(g, t, langd, typ) {
    var L = (langd || 4.6) / 2, H = t.l / 2, mitt = (Math.max(-L, t.x - H) + Math.min(L, t.x + H)) / 2, B = t.l > 5 ? 1.25 : .92, dz = t.z - g.z, zm = (Math.max(g.z - .92, t.z - B) + Math.min(g.z + .92, t.z + B)) / 2;
    var djup = Math.min(L, t.x + H) - Math.max(-L, t.x - H), plats = t.x > 0 && (djup < 1.5 || Math.abs(dz) < .9) ? 'bak' : t.x - mitt < -H * .55 ? 'front' : 'sida', dv = Math.abs(g.v - (t.v === undefined ? g.v : t.v));
    return { typ: typ, t: t, plats: plats, sida: dz > 0 ? -1 : 1, lx: Math.max(-H, Math.min(H, mitt - t.x)), lz: Math.max(-B, Math.min(B, zm - t.z)), px: Math.max(-L, Math.min(L, mitt)), pz: Math.max(-.92, Math.min(.92, zm - g.z)),
      kraft: Math.max(.15, Math.min(1, plats === 'bak' ? .22 + dv / 17 : .2 + Math.abs(g.vz) / 9 + dv / 26)) };
  }
  /** Den egna bilen tar också stryk, men aldrig så att körningen tar slut. */
  function taStryk(g, h) { g.skada = Math.min(100, g.skada + 5 + 17 * h.kraft * (h.t && h.t.l > 5 ? 1.3 : 1)); if (g.handelser.length < 12) g.handelser.push(h); }
  /** Bilen man rammar går sönder: den får en knuff framåt, snurrar ut på vägrenen och stannar där. Filen blir fri att köra om i. */
  function krossa(g, t, h) {
    var tung = t.l > 5, dz = t.z - g.z, ut = Math.abs(dz) > .8 ? (dz > 0 ? 1 : -1) : t.fil === 0 || t.fil === 2 ? 1 : -1, mitt = filZ(t.fil, g.stracka + t.x), kr = h.kraft, slag = Math.random();
    // Från accelerationsfältet knuffas den förbi båda filerna, annars bara ut åt sitt eget håll
    t.trasig = { tid: 0, ut: ut, av: t.z - mitt, mal: ut * (t.fil === 0 && ut < 0 ? 7 : tung ? 3.4 : 2.9), gir0: t.gir || 0, gir: tung ? -ut * .1 : -ut * (.5 + 1.3 * kr) * slump(.8, 1.25), tung: tung, buss: t.kat === 'buss', tank: t.kat === 'tankbil' };
    // Ibland en volt som landar på hjulen, ibland en piruett
    if (!tung && kr > .5 && (h.plats === 'sida' ? slag < .5 : slag < .22)) t.trasig.volt = ut;
    else if (!tung && kr > .5 && slag > .68) { t.trasig.piruett = true; t.trasig.gir -= ut * Math.PI * 2; }
    if (!tung && (kr > .45 || h.plats === 'sida')) t.trasig.hjul = { nr: ut > 0 ? 0 : 1, s: ut, x: t.x - 1.3, y: 0, z: t.z + ut * .8, vx: g.v + 3, vy: 3.6, vz: ut * 2.6, snurr: 0 };
    var fore = g.v; g.krossade++;
    g.v = tung ? Math.min(g.v, t.v * .8) : Math.max(Math.min(g.v, t.v * .85), g.v * .8);
    t.v = tung ? t.v + 1 : Math.max(t.v, fore) + 2;
  }
  function vrakSteg(g, t, dt) {
    var k = t.trasig, h = k.hjul; k.tid += dt;
    t.v = Math.max(0, t.v - (k.tung ? 5 : 8) * dt); t.x += (t.v - g.v) * dt;
    k.av += (k.mal - k.av) * (1 - Math.exp(-dt * (k.tung ? 2.4 : 3.4)));
    t.z = filZ(t.fil, g.stracka + t.x) + k.av; t.gir = k.gir0 + (k.gir - k.gir0) * (1 - Math.exp(-k.tid * 2.2));
    if (k.volt) { var p = Math.min(1, k.tid / 1.05); t.rull = k.volt * 2 * Math.PI * mjuk(0, 1, p); t.lyft = p < 1 ? 1.35 * Math.sin(Math.PI * p) : .22 * Math.abs(Math.sin((k.tid - 1.05) * 7)) * Math.exp(-(k.tid - 1.05) * 3); }
    else { t.rull = k.ut * (k.buss ? .2 : k.tung ? .07 : .06) * Math.sin(k.tid * (k.buss ? 4.2 : 7)) * Math.exp(-k.tid * (k.buss ? .55 : 1.6)); t.lyft = k.tung ? 0 : .42 * Math.max(0, Math.sin(Math.min(1, k.tid * 2.4) * Math.PI)); }
    // Tankbilen lämnar hala fläckar efter sig
    if (k.tank && t.v > 1 && k.tid > (k.flack || .15) && g.flackar.length < 8) { k.flack = k.tid + .3; g.flackar.push({ x: t.x - t.l / 2 - 1, z: t.z - k.ut * slump(0, 1.6), r: slump(1.1, 1.7), fro: Math.random() }); }
    if (h) { h.vx = Math.max(0, h.vx - 2.5 * dt); h.vy -= 9.8 * dt; h.y += h.vy * dt; if (h.y < 0) { h.y = 0; h.vy = Math.abs(h.vy) > 1 ? -h.vy * .45 : 0; } h.x += (h.vx - g.v) * dt; h.z += h.vz * dt; h.vz *= 1 - .8 * dt; h.snurr += h.vx / .33 * dt; }
  }
  /** Skiftnyckeln som ligger på vägen när bilen är skadad: kör igenom den och en del av skadan är lagad. */
  function verkstad(g, dt) {
    var p = g.paket, i;
    for (i = g.flackar.length - 1; i >= 0; i--) { var f = g.flackar[i]; f.x -= g.v * dt; if (f.x < -14) g.flackar.splice(i, 1); else if (Math.abs(f.x) < f.r + 1.6 && Math.abs(f.z - g.z) < f.r + .5 && g.v > 5) { if (g.hal <= 0) g.handelser.push({ typ: 'halka' }); g.hal = .9; } }
    g.hal = Math.max(0, g.hal - dt);
    if (p) {
      p.x -= g.v * dt; p.z = filZ(p.fil, g.stracka + p.x);
      if (Math.abs(p.x) < 3 && Math.abs(p.z - g.z) < 1.7) { g.paket = null; g.paketOm = 8; g.skada = g.skada < 50 ? 0 : g.skada - 45; g.plaster = g.skada > 0; if (g.handelser.length < 12) g.handelser.push({ typ: 'lagad' }); }
      else if (p.x < -8) { g.paket = null; g.paketOm = 4; }
    } else if (g.skada >= 18 && !g.slut && (g.paketOm -= dt) <= 0) {
      var vid = g.stracka + 115; if (vid < BANA.smal - 70 || vid > BANA.slut + 20) { var fil = (vid < BANA.smal ? 2 : 0) + (Math.random() < .5 ? 0 : 1); g.paket = { x: 115, fil: fil, z: filZ(fil, vid) }; }
    }
  }
  /** Trafikens fart, avstånd och filer. Alla håller avstånd till den framför, även till den egna bilen. */
  function trafikSteg(g, dt) {
    if (!g.trafik.length) return;
    // Motorvägens ström syns redan från påfarten: nya fordon rullar in där vägen börjar, dold av skogen
    var start = BANA.smal + 16 - g.stracka;
    if (g.stracka > BANA.smal - 300 && g.stracka < BANA.ihop && g.trafik.length < 34 && g.trafik.every(function (t) { return t.fil > 1 || Math.abs(t.x - start) > t.l / 2 + (g.lucka || 30); })) { var ny = pavag(g.trafik.length); ny.x = start; g.trafik.push(ny); g.lucka = slump(24, 46); }
    g.trafik.forEach(function (t) {
      if (t.trasig) { vrakSteg(g, t, dt); return; }
      var plats = g.stracka + t.x;
      if (t.fil === 3 && plats > BANA.smal - 20) { t.sido = filZ(3, plats) - filZ(2, plats); t.fil = 2; }
      if (t.fil === 2 && plats > BANA.ihop + 40 && g.trafik.every(function (o) { return o === t || o.trasig || o.fil !== 0 || Math.abs(o.x - t.x) > (o.l + t.l) / 2 + 2; }) && (g.fil > 1 || Math.abs(t.x) > t.l / 2 + 5)) { t.sido = filZ(2, plats) - filZ(0, plats); t.fil = 0; }
      // Den som är långt fram väntar tills man närmar sig
      var fart = t.x > 420 && t.fil < 2 ? g.v * .7 : Math.min(TRAFIK[t.fil], (g.stracka > BANA.smal - 200 && g.stracka < BANA.slut ? 14 : 8) + g.v * .85);
      if (t.fil === 2 && plats > BANA.slut - 30) fart = 0;
      g.trafik.forEach(function (o) { if (o !== t && !o.trasig && o.x > t.x && vavs(t.fil, o.fil, plats)) { var lucka = o.x - t.x - (o.l + t.l) / 2; if (lucka < 20) fart = Math.min(fart, Math.max(0, (o.v === undefined ? fart : o.v) + (lucka - 6) * .7)); } });
      if (t.x < 0 && t.x > -(4.6 + t.l) / 2 - 9 && (Math.abs((t.z === undefined ? 99 : t.z) - g.z) < 1.75 || (g.fil > 1 && t.fil !== g.fil && t.x < -(4.6 + t.l) / 2 - 1 && vavs(t.fil, g.fil, g.stracka)))) fart = Math.min(fart, g.v * .96);
      t.v = fart;
      if (g.start <= 0) t.x += (fart - g.v) * dt;
      t.sido = (t.sido || 0) * Math.exp(-dt * 1.5);
      plats = g.stracka + t.x; t.z = filZ(t.fil, plats) + t.sido;
      t.gir = (filZ(t.fil, plats + 2) - filZ(t.fil, plats - 2)) / 4 - t.sido * 1.5 / Math.max(12, fart);
    });
  }
  /** Ett tidssteg. styr: gas och broms. Ger tillbaka true om bilen slog i något. */
  function korSteg(g, styr, dt, langd) {
    var small = false;
    g.skak = Math.max(0, g.skak - dt * 2.2);
    if (g.start > 0) { g.start -= dt; g.spinn = styr.gas ? Math.min(1, g.spinn + dt * 2) : Math.max(0, g.spinn - dt * 3); }
    else if (!g.slut) {
      g.kvar -= dt; if (g.kvar <= 0) { g.kvar = 0; g.slut = true; }
    }
    if (g.start <= 0) {
      // Motorns effekt genom massan. Taket från stillastående följer hästkrafter per ton: starka bilar har bredare däck och oftast
      // fyrhjulsdrift. En elmotor har fullt vrid direkt och slipper växla.
      var tak = Math.min(g.el ? 9.5 : 8.5, (g.el ? 3.2 : 2.8) + .0155 * g.hk / g.kg * 1000);
      var gas = styr.gas && !g.slut, kraft = gas ? (1 - .0012 * g.skada) * Math.min(tak, g.hk * 735 * (g.el ? .76 : .69) / g.kg / Math.max(g.v, 4)) : 0;
      var vill = gas && g.v < 11 ? Math.min(1, g.hk / 170) * (1 - mjuk(5, 11, g.v)) : 0;
      g.spinn += (vill - g.spinn) * Math.min(1, dt * 6);
      g.v += (kraft - .00026 * g.v * g.v - (gas ? 0 : g.v > .1 ? .7 : 0) - (styr.broms || g.slut ? 8.5 : 0)) * dt;
      g.v = Math.max(0, Math.min(50, g.v));
    }
    if (g.fil !== g.forra) { g.fran = g.forra; g.forra = g.fil; }
    // Landsvägens vänsterfil tar slut och går ihop med den högra
    if (g.fil === 3 && g.stracka > BANA.smal + 40) g.fil = 2;
    // Accelerationsfältet tar slut: bilen glider in om det är fritt, annars bromsar den och väntar på en lucka
    if (g.fil === 2 && g.stracka > BANA.slut - 75) {
      if (g.trafik.every(function (t) { return t.trasig || t.fil !== 0 || t.x > t.l / 2 + 5 || t.x < -t.l / 2 - 3.2; })) g.fil = 0;
      else g.v = Math.min(g.v, Math.sqrt(14 * Math.max(0, BANA.slut - 14 - g.stracka)));
    }
    var fz = filZ(g.fil, g.stracka), z0 = g.z; g.z += (fz - g.z) * (1 - Math.exp(-dt * Math.min(6.5, 1 + g.v * .5) * (g.hal > 0 ? .5 : 1 - .0015 * g.skada))); g.vz = (g.z - z0) / dt;
    g.stracka += g.v * dt;
    trafikSteg(g, dt); verkstad(g, dt);
    g.trafik.forEach(function (t, i) {
      var lang = ((langd || 4.6) + t.l) / 2;
      if (!g.slut && !t.trasig && Math.abs(t.x) < lang && Math.abs(t.z - g.z) < 1.75) {
        small = true; g.krockar++; g.skak = 1; var h = smallen(g, t, langd, 'krasch');
        var ifil = Math.abs(filZ(g.fil, g.stracka) - g.z) < 1.2; g.kross = false;
        // Sidan av en lastbil eller buss: tillbaka till sin fil. Blir man själv påkörd bakifrån håller båda. Annars går den man rammar sönder.
        if (t.l > 5 && g.fil === t.fil && Math.abs(filZ(g.fil, g.stracka) - g.z) > 1.2 && Math.abs(t.x) < lang - .8 && (g.fran < 2 || g.stracka < (g.fran === 3 ? BANA.smal : BANA.slut - 80))) { h.typ = 'studs'; taStryk(g, h); g.fil = g.fran; g.z += (filZ(g.fil, g.stracka) - g.z) * .35; g.v *= .82; }
        else if (t.x < 0 && (ifil || t.l > 5)) { h.typ = 'bakifran'; h.px = -(langd || 4.6) / 2; h.kraft *= .6; taStryk(g, h); t.x = -lang - .8; }
        else { g.kross = true; if (t.x > lang - 1) t.x = lang + .3; krossa(g, t, h); taStryk(g, h); }
      }
      if (t.raknad && t.x > lang) t.raknad = false;   // den som kört om en går att köra om igen
      if (!t.raknad && t.x < -lang) { t.raknad = true; if (!g.slut && !t.trasig) g.omkorda++; }
      if (t.x < -26 - t.l / 2) g.trafik[i] = nyTrafik(g, i);
    });
    return small;
  }

  /** Spelets ram i sidan: pedaler, filbyte, mätare och resultat. */
  function korRam(s, val) {
    var ram = s.c.parentNode, hud = document.createElement('div'), styr = { gas: false, broms: false }, g = korStart(val.hk, val.kg, val.el), namn = val.namn, rekord = 0, nodslapp = [];
    try { rekord = +localStorage.getItem('ca-kor-rekord') || 0; } catch (e) {}
    function knapp(klass, text, inne) { return '<button type="button" class="ca-kor-k ' + klass + '" aria-label="' + text + '">' + inne + '</button>'; }
    var pil = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
    hud.className = 'ca-kor-hud';
    hud.innerHTML = '<div class="ca-kor-topp"><b class="ca-kor-namn"></b><span><i class="ca-kor-om">0</i> omkörda</span><span><i class="ca-kor-tid">60</i> s</span><span class="ca-kor-skick" role="img" aria-label="Bilens skick 100 procent"><svg viewBox="0 0 34 18" aria-hidden="true"><path d="M2 12.500V9.500q0-1.500 2-2l4-1 4-4q1-1 2.500-1h7q1.500 0 2.500 1l3.500 4 3 .8q1.500.5 1.500 2v3.200z"/><circle cx="9" cy="13" r="3.300"/><circle cx="25" cy="13" r="3.300"/></svg><em><u></u></em></span></div>' +
      (window.caVarvraknare ? window.caVarvraknare() : '') + '<div class="ca-kor-ord" aria-live="polite"></div>' +
      '<div class="ca-kor-ratt">' + knapp('ca-kor-v', 'Byt fil till vänster', pil) + knapp('ca-kor-h', 'Byt fil till höger', pil) + '</div>' +
      '<div class="ca-kor-pedal">' + knapp('ca-kor-b', 'Bromsa', 'Broms') + knapp('ca-kor-g', 'Gasa', 'Gas') + '</div>' +
      '<button type="button" class="ca-kor-x" aria-label="Avsluta provkörningen">Avsluta</button>';
    ram.appendChild(hud);
    function q(k) { return hud.querySelector(k); }
    q('.ca-kor-namn').textContent = namn;
    var ord = q('.ca-kor-ord'), sagt = null, visare = q('.ca-varv-visare'), tal = q('.ca-varv-tal'), om = q('.ca-kor-om'), tidf = q('.ca-kor-tid'), skick = q('.ca-kor-skick'), skickTal = 100;
    function sag(t) { if (t !== sagt) { sagt = t; ord.textContent = t; ord.classList.toggle('ca-kor-lang', t.length > 9); ord.classList.remove('ca-kor-pop'); void ord.offsetWidth; ord.classList.add('ca-kor-pop'); } }
    function pa(mal, typ, f, val2) { mal.addEventListener(typ, f, val2); nodslapp.push(function () { mal.removeEventListener(typ, f, val2); }); }
    function hall(k, vad) {
      var e = q(k);
      e.addEventListener('pointerdown', function (h) { h.preventDefault(); styr[vad] = true; e.classList.add('ca-kor-ned'); try { e.setPointerCapture(h.pointerId); } catch (x) {} });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { e.addEventListener(t, function () { styr[vad] = false; e.classList.remove('ca-kor-ned'); }); });
      e.addEventListener('contextmenu', function (h) { h.preventDefault(); });
    }
    hall('.ca-kor-g', 'gas'); hall('.ca-kor-b', 'broms');
    // På landsvägen byter man mellan dess två filer. Från påfarten går det bara åt vänster, när den ligger bredvid motorvägen.
    function byt(f) {
      if (g.slut || g.start > 0 || g.v <= 1.5) return;
      if (g.fil < 2) g.fil = f; else if (g.stracka < BANA.smal) g.fil = 2 + f; else if (f === 1 && g.stracka > BANA.ihop - 10) g.fil = 0;
    }
    // Webbläsaren skickar click bara för första fingret, så med tummen på gasen måste filbytet lyssna på pointerdown.
    // Click utan föregående tryck (detail 0) är tangentbord och skärmläsare.
    function ratta(k, fil) {
      var e = q(k);
      e.addEventListener('pointerdown', function (h) { if (h.button) return; h.preventDefault(); e.classList.add('ca-kor-ned'); byt(fil); });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) { e.addEventListener(t, function () { e.classList.remove('ca-kor-ned'); }); });
      e.addEventListener('click', function (h) { if (h.detail === 0) byt(fil); });
      e.addEventListener('contextmenu', function (h) { h.preventDefault(); });
    }
    ratta('.ca-kor-v', 1); ratta('.ca-kor-h', 0);
    q('.ca-kor-x').addEventListener('click', sluta);
    var TANG = { ArrowUp: 'gas', w: 'gas', W: 'gas', ' ': 'gas', ArrowDown: 'broms', s: 'broms', S: 'broms' };
    function tangent(h) {
      if (h.ctrlKey || h.metaKey || h.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test((h.target && h.target.tagName) || '') || (h.target && h.target.isContentEditable)) return;
      var ned = h.type === 'keydown', vad = TANG[h.key];
      // Efter målgång ska mellanslag och pilar fungera som vanligt på sidan
      if (h.key === 'Escape' && ned) { sluta(); return; }
      // Ett nytt tryck på gasen kör vidare. Den som redan håller tangenten nere (repeat) har inte svarat än.
      if (spel.paus) { if (vad === 'gas' && ned && !h.repeat && !(h.key === ' ' && h.target.closest && h.target.closest('button'))) { h.preventDefault(); vidare(); styr.gas = true; } return; }
      if (g.slut) return;
      if (vad) { styr[vad] = ned; q(vad === 'gas' ? '.ca-kor-g' : '.ca-kor-b').classList.toggle('ca-kor-ned', ned); h.preventDefault(); }
      else if (/^(ArrowLeft|a|A)$/.test(h.key)) { if (ned) byt(1); h.preventDefault(); }
      else if (/^(ArrowRight|d|D)$/.test(h.key)) { if (ned) byt(0); h.preventDefault(); }
    }
    pa(document, 'keydown', tangent); pa(document, 'keyup', tangent); pa(window, 'blur', function () { styr.gas = styr.broms = false; });
    var klar = false, sluten = false, vantar = null, rakna = 0;
    /** Räknar ner i rutan och kör sedan f. Talet läses inte upp, annars pratar skärmläsaren varje sekund. */
    function nedrakning(ruta, sek, f) {
      var tal = ruta.querySelector('.ca-kor-sek'); clearInterval(rakna); tal.textContent = sek;
      rakna = setInterval(function () { if (--sek > 0) tal.textContent = sek; else { clearInterval(rakna); f(); } }, 1000);
    }
    function omstart() { g = korStart(val.hk, val.kg, val.el); spel.g = g; nolla(spel); klar = false; s.puffar = []; s.spar = null; sagt = null; }
    /**
     * Bilarna är klara medan man kör. Spelet pausas och en gaspedal visas: trycker man på den kör man vidare,
     * annars visas bilarna. Löftet infrias när man är färdig.
     */
    function fraga() {
      return new Promise(function (ok) {
        if (sluten) { ok(); return; }
        vantar = ok; spel.paus = true; styr.gas = styr.broms = false;
        var gammal = q('.ca-kor-mal'), ruta = document.createElement('div'); if (gammal) gammal.remove();
        [].forEach.call(hud.querySelectorAll('.ca-kor-ned'), function (e) { e.classList.remove('ca-kor-ned'); });
        ruta.className = 'ca-kor-mal ca-kor-fraga'; ruta.setAttribute('role', 'status');
        ruta.innerHTML = '<strong>Dina bilar är klara!</strong><p>Tryck på gasen om du vill köra vidare. Annars visas bilarna<span aria-hidden="true"> om <b class="ca-kor-sek"></b> s</span>.</p><div>' +
          '<button type="button" class="ca-kor-gaspedal"><svg viewBox="0 0 40 56" aria-hidden="true"><rect x="6" y="2" width="28" height="46" rx="8"/><path d="M13 13h14M13 21h14M13 29h14M13 37h14M12 54h16"/></svg>Kör vidare</button>' +
          '<button type="button" class="ca-kor-nu">Visa bilarna</button></div>';
        var pedal = ruta.querySelector('.ca-kor-gaspedal');
        pedal.addEventListener('pointerdown', function (h) {
          if (h.button) return; h.preventDefault(); vidare(); styr.gas = true;
          function slapp() { styr.gas = false; window.removeEventListener('pointerup', slapp); window.removeEventListener('pointercancel', slapp); }
          window.addEventListener('pointerup', slapp); window.addEventListener('pointercancel', slapp);
        });
        pedal.addEventListener('click', function (h) { if (h.detail === 0) vidare(); });
        ruta.querySelector('.ca-kor-nu').addEventListener('click', sluta);
        hud.classList.add('ca-kor-over'); hud.appendChild(ruta); nedrakning(ruta, 8, sluta);
      });
    }
    function vidare() {
      if (!spel.paus) return;
      clearInterval(rakna); spel.paus = false; q('.ca-kor-mal').remove(); hud.classList.remove('ca-kor-over'); if (klar) omstart();
      var x = q('.ca-kor-x'); x.textContent = 'Visa bilarna'; x.removeAttribute('aria-label'); x.classList.add('ca-kor-x-klar'); vack();
    }
    function sparaRekord() {
      if (g.omkorda <= rekord) return false;
      rekord = g.omkorda; try { localStorage.setItem('ca-kor-rekord', rekord); } catch (e) {}
      return true;
    }
    function mal() {
      klar = true; styr.gas = styr.broms = false;
      var nytt = sparaRekord();
      var ruta = document.createElement('div'); ruta.className = 'ca-kor-mal'; ruta.setAttribute('role', 'status');
      ruta.innerHTML = '<strong></strong><p></p><div><button type="button" class="ca-kor-igen">Kör igen</button><button type="button" class="ca-kor-klar">' + (vantar ? 'Visa bilarna<span aria-hidden="true"> (<b class="ca-kor-sek"></b>)</span>' : 'Klar') + '</button></div>';
      ruta.querySelector('strong').textContent = g.omkorda + (g.omkorda === 1 ? ' omkörd bil' : ' omkörda bilar');
      ruta.querySelector('p').textContent = (g.stracka / 1000).toFixed(1).replace('.', ',') + ' km på en minut. ' + (nytt ? 'Nytt rekord!' : 'Ditt rekord är ' + rekord + '.') + (g.krossade ? ' Du krossade ' + g.krossade + (g.krossade === 1 ? ' bil.' : ' bilar.') : g.krockar ? '' : ' Inte en enda smäll.') + ['', ' Din bil fick några repor.', ' Din bil är rejält tilltufsad.', ' Din bil ryker betänkligt.', ' Din bil är en rullande rishög.'][skadeniva(g.skada)];
      ruta.querySelector('.ca-kor-igen').addEventListener('click', function () { clearInterval(rakna); ruta.remove(); hud.classList.remove('ca-kor-over'); omstart(); vack(); });
      ruta.querySelector('.ca-kor-klar').addEventListener('click', sluta);
      hud.classList.add('ca-kor-over'); hud.appendChild(ruta); ord.textContent = '';
      if (vantar) nedrakning(ruta, 12, sluta);   // bilarna väntar: visa dem om ingen vill köra igen
    }
    function sluta() {
      if (sluten) return; sluten = true; clearInterval(rakna); sparaRekord();
      nodslapp.forEach(function (f) { f(); }); hud.remove(); ram.parentNode.classList.remove('ca-korlage');
      s.kor = null; s.puffar = []; s.spar = null; stadaSpel(); vack();
      if (vantar) vantar();
    }
    var spel = { g: g, styr: styr, sluta: sluta, fraga: fraga, paus: false, val: val, bak: 0, fram: 0,
      visa: function () {
        var kmh = Math.round(g.v * 3.6), vaxel = g.v / 13, varv = g.spinn > .3 ? .8 + .12 * g.spinn : g.v < 1 ? .14 : .4 + .5 * (vaxel % 1);
        if (visare) { visare.setAttribute('transform', 'rotate(' + (-120 + 240 * varv).toFixed(1) + ' 40 40)'); visare.parentNode.style.setProperty('--v', varv.toFixed(3)); }
        if (tal && tal.textContent !== String(kmh)) tal.textContent = kmh;
        if (om.textContent !== String(g.omkorda)) om.textContent = g.omkorda;
        var sek = String(Math.ceil(g.kvar)); if (tidf.textContent !== sek) tidf.textContent = sek;
        if (g.start > 0) sag(String(Math.ceil(g.start))); else if (g.kvar > KORTID - 1.2) sag('Kör!'); else if (spel.ropTid > 0) sag(spel.rop); else if (g.stracka > BANA.ramp - 60 && g.stracka < BANA.ramp + 30) sag('Påfart!'); else if (g.fil === 2 && (g.stracka > BANA.slut - 190 || g.stracka > BANA.ihop - 10 && g.stracka < BANA.ihop + 60)) sag('Byt fil!'); else if (sagt) sag('');
        var kvar = Math.round(100 - g.skada); if (kvar !== skickTal) { skickTal = kvar; var fa = kvar > 70 ? '#7dffc6' : kvar > 45 ? '#ffd04e' : kvar > 20 ? '#ff9a4d' : '#ff6376'; skick.style.setProperty('--skick', kvar / 100); skick.style.setProperty('--fa', fa); skick.setAttribute('aria-label', 'Bilens skick ' + kvar + ' procent'); }
        if (g.slut && !klar) mal();
      } };
    ram.parentNode.classList.add('ca-korlage'); nolla(spel); spelProgram();
    return spel;
  }

  var GODS = { lastbil: ['anka', 'kartong', 'ost'], lastbil2: ['anka', 'boll', 'kartong'], skapbil: ['kartong', 'boll'] };
  var ROP = { anka: 'Ankor på rymmen!', boll: 'Badbollar!', kartong: 'Paketregn!', ost: 'Ostlass!' }, RESGODS = [[.75, .1, .12], [.06, .4, .6], [.9, .5, .05], [.35, .12, .5], [.1, .5, .25]];
  function valj(l) { return l[Math.floor(Math.random() * l.length)]; }
  function ropa(k, text) { k.rop = text; k.ropTid = 1.1; }
  /** En smäll ur reglerna blir bucklor, delar, splitter och ord. */
  function skadeEffekt(s, k, g, h, m0) {
    var t = h.t, m = t && kropp(t.kat), P0 = s.puffar, z = g.z + h.pz;
    if (h.typ === 'lagad') {
      if (k.plats) { if (g.skada < 1) { k.plats.agare = null; k.plats = null; } else lagaPlats(k.plats, .35); }
      for (var i = 0; i < 14; i++) puff(P0, slump(-2, 2), slump(.3, 1.6), g.z + slump(-1, 1), g.v + slump(-1, 1), slump(1, 3), slump(-1, 1), slump(.05, .1), 0, slump(.4, .9), 8);
      k.niva = skadeniva(g.skada); ropa(k, g.skada < 1 ? 'Som ny!' : 'Lagad!'); return;
    }
    if (h.typ === 'halka') { ropa(k, 'Halt!'); return; }
    // Den egna bilen
    if (!k.plats) { k.plats = nyPlats(k, k.val.kat); k.plats.egen = true; }
    var hogt = m0.tak * .44, sid = h.pz > 0 ? 1 : -1, djup = .07 + .2 * h.kraft;
    if (h.plats === 'sida' || h.typ === 'studs') slaIn(k.plats, { x: h.px, y: hogt + .05, z: sid * m0.B, dx: 0, dz: -sid, r: .6 + .5 * h.kraft, djup: djup * 1.1, tryck: 0 });
    else { var fram = h.typ !== 'bakifran'; slaIn(k.plats, { x: (fram ? 1 : -1) * m0.L / 2, y: hogt, z: h.pz, dx: fram ? -1 : 1, dz: 0, r: .6 + .5 * h.kraft, djup: djup, tryck: .12 * h.kraft }); }
    var niva = skadeniva(g.skada);
    if (niva > k.niva) {
      // Varje nytt steg syns bakifrån, för det är så man ser sin bil
      if (niva > 1 && !k.trasigLykta) k.trasigLykta = sid;
      slaIn(k.plats, { x: -m0.L / 2, y: hogt + .12, z: (k.trasigLykta || sid) * m0.B * .8, dx: 1, dz: 0, r: .5 + .1 * niva, djup: .1 + .04 * niva, tryck: 0 });
      if (niva === 2) skur(P0, 10, -m0.L / 2, .8, g.z + k.trasigLykta * .7, g.v, 6, .5);
      if (niva > 3) nyDel(k.delar, 'stot', -m0.L / 2 - .2, .5, g.z, g.v - 2, 2.4, slump(-2, 2), k.val.rgb);
      if (niva > 2) nyDel(k.delar, 'kaps', -1.3, .4, g.z + sid, g.v - 1, 2.5, sid * 2.5);
    }
    k.niva = niva; k.kast = Math.min(1, .35 + h.kraft); k.sidan = t ? (t.z > g.z ? 1 : -1) : 1;
    if (h.kraft > .6 && !stilla() && k.lugn <= 0) { k.trog = .34; k.lugn = 5; }
    skur(P0, 8 + Math.round(18 * h.kraft), h.px, .55, z, g.v, 2, .6 + .6 * h.kraft); skur(P0, 4 + Math.round(12 * h.kraft), h.px, 1, z, g.v, 6, .7);
    if (h.typ === 'studs') { ropa(k, 'Oj!'); return; }
    if (h.typ === 'bakifran') { ropa(k, 'Hallå där!'); return; }
    // Den andra bilen
    var v = t.trasig, bak = h.plats === 'bak', B = m.B, tung = v.tung, fx = t.x + h.lx, hast = t.v; v.lack = tung ? null : (m.rgb || (m.rgb = lin(m.lack))); v.niva = h.kraft;
    t.plats = nyPlats(t, t.kat);
    var hy = tung ? .95 : m.tak * .45, r = (tung ? 1.3 : .75) + .55 * h.kraft, dj = (.13 + .36 * h.kraft) * (tung ? 1.25 : 1);
    slaIn(t.plats, bak ? { x: -t.l / 2, y: hy, z: h.lz, dx: 1, dz: 0, r: r, djup: dj, tryck: tung ? 0 : h.kraft } : h.plats === 'front' ? { x: m.L / 2, y: hy, z: h.lz, dx: -1, dz: 0, r: r, djup: dj, tryck: tung ? 0 : h.kraft * .8 } : { x: h.lx, y: hy + .05, z: h.sida * B, dx: 0, dz: -h.sida, r: r * 1.15, djup: dj, tryck: 0 });
    if (m.el) skur(P0, 12, fx, .8, t.z, t.v, 7, .7);
    if (!tung) {
      if (bak) { v.oppen = 1; for (i = 0; i < (svag() ? 3 : 4 + Math.round(3 * h.kraft)); i++) { var q = i === 2 ? 'boll' : i === 4 ? 'anka' : 'vaska'; nyDel(k.delar, q, t.x - m.L / 2, 1, t.z + slump(-.4, .4), hast + slump(-5, 1), slump(3.5, 7), slump(-3.4, 3.4), valj(RESGODS), q === 'boll' ? 1 : 1.1); } }
      if (h.kraft > .4 && h.plats !== 'sida') { v.stot = bak ? 1 : 2; nyDel(k.delar, 'stot', t.x + (bak ? -1 : 1) * m.L / 2, .6, t.z, hast + (bak ? -3 : 5), 3, slump(-2, 2), v.lack); }
      if (h.plats === 'sida') nyDel(k.delar, 'spegel', t.x + .6, 1, t.z + h.sida * B, hast - 2, 3.4, h.sida * 3, v.lack);
      nyDel(k.delar, 'kaps', t.x - 1.3, .4, t.z + h.sida * B, hast - 3, 3, h.sida * 2.6);
      ropa(k, v.volt ? 'Volt!' : v.piruett ? 'Piruett!' : bak ? valj(['Krasch!', 'Bagaget flyger!', 'Pang på!']) : valj(['Skrap!', 'Plåt mot plåt!', 'Krasch!']));
      return;
    }
    nyDel(k.delar, 'kaps', t.x, .5, t.z + h.sida * B, hast - 2, 3, h.sida * 3, null, 1.5); nyDel(k.delar, 'kaps', t.x - t.l * .3, .5, t.z + h.sida * B, hast - 4, 4, h.sida * 2, null, 1.5);
    if (GODS[t.kat]) { v.gods = valj(GODS[t.kat]); v.kvar = svag() ? 6 : 13; v.nasta = 0; v.oppen = 1; ropa(k, ROP[v.gods]); }
    else if (t.kat === 'tankbil') { v.lacka = 3.2; ropa(k, 'Den läcker!'); }
    else { for (i = 0; i < 5; i++) nyDel(k.delar, i === 2 ? 'boll' : 'vaska', t.x - t.l / 2 + i * .5, 1.3, t.z + h.sida * B, hast + slump(-4, 0), slump(2, 5), h.sida * slump(1, 4), RESGODS[i], 1.1); ropa(k, 'Gungigt värre!'); }
  }
  /** Däckspår: den senaste punkten binds ihop med den nya. Äldsta spåret skrivs över. */
  function spara(k, o, x, z, a) {
    if (o.sx !== undefined && x - o.sx < .5 && x >= o.sx) return;
    if (o.sx !== undefined && x - o.sx < 4 && x > o.sx) { var d = k.spar[k.sparNr++ % k.spar.length]; d.x = o.sx; d.z = o.sz; d.x1 = x; d.z1 = z; d.a = a; }
    o.sx = x; o.sz = z;
  }
  /** Allt som rör sig efter en smäll: last som ramlar ut, läckor, rök, ånga, gnistor och däckspår. */
  function skadeSteg(s, k, g, m0, dt) {
    var P0 = s.puffar, h, i;
    while ((h = g.handelser.shift())) skadeEffekt(s, k, g, h, m0);
    for (i = 0; i < platser.length; i++) if (platser[i].smuts) laddaPlats(platser[i]);
    k.kast = Math.max(0, k.kast - dt * 1.3); k.ropTid -= dt; k.lugn -= dt;
    for (i = 0; i < g.trafik.length; i++) {
      var t = g.trafik[i], v = t.trasig; if (!v || t.x > 90 || t.x < -16) continue;
      if (v.kvar > 0 && (v.nasta -= dt) < 0) { v.kvar--; v.nasta = slump(.05, .16); nyDel(k.delar, v.gods, t.x - t.l / 2 - .3, slump(1.5, 2.9) * (t.l < 8 ? .7 : 1), t.z + slump(-.8, .8), t.v + slump(-7, 0), slump(1, 5), slump(-3.4, 3.4), null, slump(.9, 1.35)); }
      if (v.lacka > 0) { v.lacka -= dt; for (var n = svag() ? 1 : 3; n--;) puff(P0, t.x - t.l / 2, 2.3, t.z + slump(-.2, .2), t.v - slump(2, 7), slump(0, 2.4), slump(-1, 1), slump(.07, .13), .1, slump(.5, .9), 9); }
      if (Math.random() < dt * (v.tid < 1.2 ? 30 : 10)) puff(P0, t.x + (v.tung ? t.l / 2 - 1 : slump(.4, 1.7)), slump(.7, 1.1), t.z + slump(-.5, .5), t.v, slump(.9, 1.9), slump(-.3, .3), slump(.22, .42), slump(.6, 1.1), slump(.9, 1.9), v.niva > .6 ? 0 : slump(.5, 1));
      if (t.v > 3 && !(t.lyft > .05)) { var sg = Math.sin(t.gir || 0); v.s0 = v.s0 || {}; v.s1 = v.s1 || {}; spara(k, v.s0, g.stracka + t.x - 1, t.z - 2.4 * sg - .75, .5); spara(k, v.s1, g.stracka + t.x - 1, t.z - 2.4 * sg + .75, .5); if (v.stot === 1 && Math.random() < dt * 30) skur(P0, 2, t.x - t.l / 2, .1, t.z, t.v, 2, .4); }
    }
    if (k.styr.broms && g.v > 9) { spara(k, k.s0, g.stracka - 1.3, g.z - m0.B * .84, .42); spara(k, k.s1, g.stracka - 1.3, g.z + m0.B * .84, .42); } else k.s0.sx = k.s1.sx = undefined;
    if (k.niva > 2 && Math.random() < dt * (k.niva > 3 ? 20 : 11)) puff(P0, m0.L * .36, m0.topp[3] ? m0.topp[3][1] : .9, g.z + slump(-.4, .4), g.v * .72, slump(1.2, 2.2), slump(-.3, .3), slump(.12, .22), slump(.5, .9), slump(.5, .9), k.niva > 3 ? .2 : .9, .34);
    if (k.niva === 2 || k.niva === 3) if (g.v > 4 && Math.random() < dt * 26) skur(P0, 2, -m0.L / 2 - .1, .05, g.z - (k.trasigLykta || 1) * .7, g.v * .6, 2, .35);
    delSteg(k.delar, g, dt, m0.L / 2);
  }
  /** Skuggor, däckspår, fläckar och bromsljusets sken på vägen. */
  function laggMarken(k, g, bilar) {
    markAntal = 0; var lag = svag(), i, d;
    for (i = 0; i < k.spar.length; i++) { d = k.spar[i]; if (!d.a) continue; var x0 = d.x - g.stracka, x1 = d.x1 - g.stracka; if (x1 < -12 || x0 > 70) continue; marke((x0 + x1) / 2, (d.z + d.z1) / 2, Math.hypot(x1 - x0, d.z1 - d.z) / 2 + .03, .12, Math.atan2(d.z1 - d.z, x1 - x0), 1, d.a); }
    for (i = 0; i < g.flackar.length; i++) { d = g.flackar[i]; marke(d.x, d.z, d.r * 1.25, d.r, 0, 2, .9, d.fro); }
    bilar.forEach(function (l, i) {
      var m = kropp(l.kat); if (m.skylt || l.x > 110 || l.tona > .6) return;
      var gir = l.gir || 0, cx = l.x + 1.4 - 1.4 * Math.cos(gir), cz = l.z - 1.4 * Math.sin(gir), hog = Math.min(1, (l.lyft || 0) * .6), a = (1 - hog * .7) * (1 - (l.tona || 0));
      if (!lag) marke(cx - m.L / 2 - (TUNGA[l.kat] ? 6.5 : 3.1), cz + .2, TUNGA[l.kat] ? 7 : 3.6, m.B * 1.02, .06, 4, .6 * a);
      marke(cx, cz, m.L / 2 + .42, m.B + .32, gir, 0, .78 * a); marke(cx, cz, m.L / 2 + .02, m.B - .02, gir, 0, .9 * a);
      if (!l.slackt && l.x < 60) marke(l.x - m.L / 2 - 1.2, cz, 1.9, m.B * 1.3, gir, 3, (l.broms ? .55 : .17) * a, 0);
    });
    for (i = 0; i < k.delar.length; i++) { d = k.delar[i]; if (d.typ && d.x < 60) marke(d.x, d.z, .32 * d.s, .32 * d.s, 0, 0, .6 * Math.max(0, 1 - d.y * .5)); }
    if (g.paket) marke(g.paket.x, g.paket.z, 1.6, 1.4, 0, 3, .75, 1);
  }
  /** Delar som sitter kvar på bilarna, och de lösa. */
  function ritaSaker(kam, k, g, bilar, tid) {
    var p = P.sak; if (!p || !p.u) return; if (!sakNat) sakNat = {};
    gl.useProgram(p); gl.uniformMatrix4fv(p.u.uVP, false, kam.vp); gl.uniform3fv(p.u.uKam, kam.pos); gl.uniform3fv(p.u.uNyckel, kam.nyckel); gl.uniform3fv(p.u.uSol, SOL);
    for (var i = 0; i < k.delar.length; i++) { var d = k.delar[i]; if (d.typ && d.x < 90) { vridning(M_DEL, d.gir, d.nig, d.rull); ritaDel(d.typ, M_DEL, d.x, d.y, d.z, d.s, d.s, d.s, d.c); } }
    bilar.forEach(function (l, nr) {
      var m = kropp(l.kat), v = l.v, H = m.L / 2; if (l.tona > .45 || m.skylt || (!v && nr)) return;
      var tryck = l.plats ? Math.min(.55, l.plats.tryck * 1.6 * .24) : 0;
      if (!nr) {
        var n = k.niva, sid = k.trasigLykta || 1, skvall = stilla() ? 0 : Math.min(1, g.v / 20);
        if (n === 2 || n === 3) { var rv = (.2 + .035 * skvall * Math.sin(tid * 31)) * sid, half = m.B * .9; ritaPa('stot', l, -H + tryck - .05 - .05 * Math.cos(rv), m.bas + .3 - Math.abs(Math.sin(rv)) * half, sid * half - sid * Math.cos(rv) * half, .07 * sid, 0, rv, 1, .9, m.B / .93, l.rgb); }
        if (n > 3) ritaPa('lucka', l, -H + .1 + tryck, kurva(m.topp, -.97) - .03, 0, 0, -1.25 - .5 * skvall * Math.sin(tid * 13), .05 * Math.sin(tid * 9) * skvall, 1, 1, m.B / .9, l.rgb);
        else if (g.plaster) ritaPa('plaster', l, -H + tryck - .1, kurva(m.topp, -.97) - .33, -sid * m.B * .42, 0, 0, .5, 1, .55, .55);
        return;
      }
      var fladd = Math.exp(-v.tid * .9) * Math.sin(v.tid * 12) + (t_fart(l) * .14) * Math.sin(tid * 15);
      if (!v.tung) { if (v.oppen) ritaPa('lucka', l, -H + .1 + tryck, kurva(m.topp, -.97) - .03, 0, 0, -1.55 * Math.min(1, v.tid * 7) - .5 * fladd, 0, 1, 1, m.B / .9, v.lack); }
      else if (v.oppen) {
        var van = l.kat === 'skapbil', y0 = van ? .66 : 1.2, hh = van ? 1.66 : 2.66, b = van ? .9 : 1.2, x = -H - (van ? .05 : .0), c = f3(van ? m.van : m.skap, .8), v0 = Math.min(1, v.tid * 5);
        ritaPa('platta', l, x - .01, y0, -b, 0, 0, 0, .04, hh, b * 2, MORKT); for (i = 0; i < Math.min(4, v.kvar); i++) ritaPa(v.gods, l, x - .1, y0 + .3 + (i >> 1) * .5, (i % 2 ? .4 : -.4), i, 0, 0, 1.1, 1.1, 1.1);
        [-1, 1].forEach(function (q) { ritaPa('platta', l, x - .05, y0, q * b, -q * v0 * (1.9 + .5 * fladd), 0, 0, .05, hh, -q * b, c); });
      }
      // Vit flagga: här gav någon upp, oskadd
      if (v.tid > .7 && l.x < 60) ritaPa('flagga', l, v.tung ? H - 1.4 : .1, m.tak - .1, 0, 0, 0, stilla() ? .2 : .55 * Math.sin(tid * 7), 1.25, 1.25 * Math.min(1, (v.tid - .7) * 4), 1.25);
    });
    if (g.paket) { vridning(M_DEL, stilla() ? .8 : tid * 2.4, .25, 0); ritaDel('nyckel', M_DEL, g.paket.x, 1.15 + (stilla() ? 0 : .12 * Math.sin(tid * 4)), g.paket.z, 1.25, 1.25, 1.25); }
  }
  var MORKT = [.012, .008, .02];
  function f3(c, k) { return [c[0] * k, c[1] * k, c[2] * k]; }
  function t_fart(l) { return Math.min(1, (l.fartNu || 0) / 15); }

  /** Ny körning: hel bil, tom väg. Delarna och däckspåren skapas här och återanvänds sedan. */
  function nolla(k) {
    platser.forEach(function (p) { if (p.agare) p.agare.plats = null; p.agare = null; });
    k.plats = null; k.niva = 0; k.kast = 0; k.trog = 0; k.lugn = 0; k.sidan = 1; k.trasigLykta = 0; k.rop = ''; k.ropTid = 0; k.slutTid = 0; k.sparNr = 0; k.s0 = {}; k.s1 = {}; k.kz = k.acc = k.sida = undefined; k.vidd = 0;
    k.delar = []; for (var i = 0; i < (svag() ? 12 : 26); i++) k.delar.push({ typ: null, tid: 0 });
    k.spar = []; for (i = 0; i < (svag() ? 24 : 60); i++) k.spar.push({ x: 0, z: 0, x1: 0, z1: 0, a: 0 });
  }
  function ritaKor(s, m, dt, tid) {
    var k = s.kor, g = k.g, m0 = BILAR[k.val.kat], bh = m[0] / m[1], fore = g.v, lugnt = stilla();
    // Ett kort ögonblick i ultrarapid vid de hårdaste smällarna
    if (k.trog > 0) { k.trog -= dt; dt *= .3; }
    korSteg(g, k.styr, dt, m0.L); var dx = g.v * dt;
    s.gatt += dx; k.fram += dx / m0.hjul[2]; k.bak += dx / m0.hjul[2] + g.spinn * 34 * dt;
    if (g.spinn > .2 && g.stracka < 60 && g.fil === 2) { if (!s.spar || s.spar.klar) s.spar = { fran: s.gatt + m0.hjul[0] - .7, till: 0, klar: false }; s.spar.till = s.gatt + m0.hjul[0] + .05; } else if (s.spar) s.spar.klar = true;
    rokSteg(s.puffar, m0, { spinn: g.spinn, tunn: true, bromsar: k.styr.broms && g.v > 6 }, g.z, dx, dt);
    skadeSteg(s, k, g, m0, dt);
    k.acc = (k.acc || 0) + (((g.v - fore) / dt) - (k.acc || 0)) * Math.min(1, dt * 8);
    var skak = lugnt ? 0 : g.spinn * .012 + g.skak * .07 + Math.max(0, g.v - 25) * .0006, smal = bh < 1.5;
    // Rakt bakom bilen, i den egna filen, så att lastbilarna bredvid aldrig hamnar mellan kameran och bilen. Den följer mjukt i sidled.
    if (k.kz === undefined || dt > .3) k.kz = g.z;
    k.kz += (g.z - k.kz) * (1 - Math.exp(-dt * 7));
    var sida = g.fil === 1 || g.fil === 3 ? -1 : 1; k.sida = k.sida === undefined ? sida : k.sida + (sida - k.sida) * (1 - Math.exp(-dt * 2));
    // Nedräkningen börjar framför bilen och sveper bakom den. Efter mål går kameran runt och visar hur den ser ut. En smäll ger ett kast åt sidan.
    if (g.slut) k.slutTid += dt; k.vidd += ((lugnt ? .03 : Math.min(.1, g.v * .0021) + Math.max(-.02, Math.min(.05, k.acc * .009))) - k.vidd) * (1 - Math.exp(-dt * 3));
    var runt = lugnt ? 0 : g.start > 0 ? 2.5 * (1 - mjuk(.15, 2.3, 3 - g.start)) : k.slutTid ? 2.35 * mjuk(.3, 3.2, k.slutTid) : 0, kast = lugnt ? 0 : k.kast * k.kast * (smal ? .5 : 1), mitten = Math.min(1, runt), vid = lugnt ? 0 : mjuk(.3, 2.5, k.slutTid);   // vid målet flyttas bilen undan för resultatet
    var kam = kamera(-1.5708 + k.sida * .055 * (1 - mitten) + k.sidan * kast * .13 - runt, .215 - .09 * mitten, (smal ? 9.6 : 9.8) - .6 * kast - 1.4 * mitten, [(2.4 - Math.max(-1, Math.min(1, k.acc * .16))) * (1 - mitten) - (smal ? 0 : 1.9 * vid) + slump(-skak, skak), 1.05 - (.15 + (smal ? 1 : 0) * vid) * mitten + slump(-skak, skak), k.kz - k.sida * .25 * (1 - mitten) + k.sidan * kast * .22], (smal ? .4 : .315) + k.vidd, bh);
    var vingel = lugnt ? 0 : (k.niva > 3 ? .009 * Math.sin(k.fram) * Math.min(1, g.v / 12) : 0) + (g.hal > 0 ? .13 * Math.sin(g.hal * 11) * g.hal : 0);
    var gir = Math.max(-.16, Math.min(.16, g.vz / Math.max(14, g.v) * .7)) + g.spinn * .05 * Math.sin(tid * 7) + vingel;
    var bilar = [{ kat: k.val.kat, rgb: k.val.rgb, x: 0, z: g.z, y: lugnt ? 0 : g.skak * slump(0, .05) + (k.niva > 3 ? .012 * Math.abs(Math.sin(k.fram)) : 0), nig: Math.max(-.03, Math.min(.03, k.acc * .005)), rull: lugnt ? 0 : Math.max(-.035, Math.min(.035, -g.vz * .006)), axel: .3, gir: gir, snurr: k.fram, bak: k.bak, fart: g.v, vag: Math.max(1, g.v / 13), broms: k.styr.broms || g.slut ? 1 : 0, plats: k.plats, lyktaAv: k.trasigLykta && k.niva > 1 ? k.trasigLykta : 0, skada: k.skada0 || (k.skada0 = [0, 0, 0, 1]),
      spar: s.spar ? [s.spar.fran - s.gatt, s.spar.till - s.gatt, m0.B * .84, 1] : null, pafart: [g.stracka, svag() ? 1 : 0, 0, 1], skog: Math.max(mjuk(BANA.skog - 60, BANA.skog + 90, g.stracka) * (1 - mjuk(BANA.ihop - 20, BANA.ihop + 150, g.stracka)), mjuk(BANA.skog2 - 60, BANA.skog2 + 90, g.stracka)) }];
    k.skada0[0] = k.niva > 3 ? 1 : 0; k.skada0[1] = k.niva > 1 ? 1 : 0;
    g.trafik.filter(function (t) { return t.x > -24 && t.x < 190; }).sort(function (a, b) { return Math.abs(a.x) - Math.abs(b.x); }).slice(0, 9).forEach(function (t) {
      // Hur mycket fordonet skymmer: det ska nå in mellan kameran och bilens bakkant, och ligga nära kamerans linje
      var B = kropp(t.kat).B, nara = 1 - (Math.abs(t.z - kam.pos[2]) - B - .1) / .9, mellan = Math.min(t.x + t.l / 2 - kam.pos[0] + 1.5, -m0.L / 2 + 1 - (t.x - t.l / 2)) / 2, tona = Math.max(0, Math.min(1, nara, mellan));
      var v = t.trasig, rull = v ? 0 : tid * 60; if (v && !v.skada) v.skada = [0, 0, 0, 1]; if (v) { v.skada[0] = v.oppen && !v.tung ? 1 : 0; v.skada[1] = v.stot === 1 ? 1 : 0; v.skada[2] = v.stot === 2 ? 1 : 0; }
      // Vraket lutar mot hörnet där hjulet lossnade och varningsblinkar
      if (tona < 1) bilar.push({ kat: t.kat, x: t.x, z: t.z, gir: t.gir, tona: tona, snurr: rull, bak: rull, fart: v ? 0 : 16, fartNu: t.v, v: v, plats: v && t.plats, skada: v && v.skada, nig: v && v.hjul ? .045 : 0, y: v && v.hjul ? -.05 : 0, rull: t.rull || 0, axel: v && v.volt ? .75 : 0, lyft: t.lyft || 0, hjul: v && v.hjul, slackt: v && !lugnt && v.tid % .8 > .4 });
    });
    [['algskylt', BANA.skog + 60, 13.6], ['vagvisare', BANA.smal - 45, 14.8], ['skylt', BANA.slut + 60, 0], ['skylt', BANA.slut + 960, 0]].forEach(function (x) { var fram = x[1] - g.stracka; if (fram > -9 && fram < 220) bilar.push({ kat: x[0], x: fram, z: x[2] }); });
    // Solen bländar: ett mjukt sken i punkten där den står, svagare bakom skogsranden
    var ljus = dackglod(m0, g.spinn, g.z); ljus.push({ x: kam.pos[0] + 200, y: kam.pos[1] + 12.4, z: kam.pos[2] - 12, r: 74, a: .17 - .08 * bilar[0].skog, typ: 5, liv: 0, max: 1 });
    laggMarken(k, g, bilar); SOL = MOTSOL; spelljus = [1, g.stracka % 1000]; ritaVag(kam, m[0], m[1], bilar, s.gatt, tid, ljus.concat(s.puffar), 2.1, k); SOL = KVALL; spelljus = [0, 0];
    kopiera(s.c, m[0], m[1]); linsen(s.c, mjuk(16, 42, g.v)); k.visa();
  }

  /** Burnouten medan sökningen pågår. Förloppet kommer från caBurnLage, som även SVG-scenen läser. */
  /**
   * Scenen medan sökningen pågår: burnouten, och spelet för den som hellre kör än väntar (2026-12-30, förut
   * låg det på varje bilkort). Funktionen som returneras avslutar båda, så resultatet tar alltid över.
   */
  var sokning = null;
  // Bilarna som är tecknade var för sig efter foton: [namn, hästkrafter i en vanlig version, elbil, färg om modellen inte har en egen].
  var SPELBILAR = [['Polestar 2', 299, true, '#e8ecf4'], ['MG5', 156, true, '#2f9df2'], ['Volvo V60', 197, false, '#2a5fb8'], ['Volkswagen ID.4', 204, true, '#1fd08a'], ['Tesla Model Y', 299, true, '#e23b4e'], ['Tesla Model 3', 283, true, '#e8ecf4'],
    ['Kia Niro', 204, true, '#5fb0a0'], ['Kia EV3', 204, true, '#f2b01e'], ['Kia EV4', 204, true, '#a894ff'], ['Kia EV4 Fastback', 204, true, '#2f9df2'], ['Kia EV5', 217, true, '#1fd08a'], ['Volvo XC60', 250, false, '#f0647c'], ['Volvo EX30', 272, true, '#f2d04e'],
    ['MG ZS EV', 156, true, '#e23b4e'], ['Toyota Corolla Touring Sports', 140, false, '#e23b4e'], ['Skoda Enyaq', 204, true, '#1fd08a'], ['Skoda Kamiq', 110, false, '#ff8a3c'], ['Polestar 4', 272, true, '#f0b429']];
  var forraBil = -1;
  /** En slumpad bil till spelet, aldrig samma två gånger i rad. Dess program byggs direkt, så att den är klar när man trycker. */
  function slumpbil() {
    var i = Math.floor(Math.random() * (SPELBILAR.length - 1)); if (forraBil >= 0 && i >= forraBil) i++;
    forraBil = i; spelProgram();
    var b = SPELBILAR[i], k = modell(b[0]), m = BILAR[k]; tecknad(m);
    return { kat: k, namn: b[0], hk: b[1], el: b[2], kg: vikt(m, b[2]), rgb: lin(m.egenLack || b[3]) };
  }
  /** Knappen visas även vid minskad rörelse: spelet rör sig bara för den som själv startar det, och mobilens batterisparläge slår ofta på inställningen. */
  function vantespel(s, ram) {
    var bil = slumpbil();
    var b = document.createElement('button'); b.type = 'button'; b.className = 'ca-kor-start';
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.6"/><path d="M3.400 10.500l6-.3M20.600 10.500l-6-.3M12 14.600V21"/></svg>Kör medan du väntar';
    b.addEventListener('click', function () {
      s.puffar = []; s.spar = null;
      s.kor = korRam(s, bil); bil = slumpbil();
      var r = ram.getBoundingClientRect();
      if (r.top < 0 || r.bottom > window.innerHeight) ram.scrollIntoView({ block: 'center', behavior: stilla() ? 'auto' : 'smooth' });
      vack();
    });
    ram.removeAttribute('aria-hidden');
    ram.querySelector('.ca-vag').appendChild(b);
  }
  /** Den som håller i mellanslag eller en pil när bilarna kommer ska inte rulla förbi dem. */
  function slappTangent() {
    function stopp(e) { if (/^( |Arrow)/.test(e.key) && e.repeat) e.preventDefault(); }
    function bort() { document.removeEventListener('keydown', stopp, true); document.removeEventListener('keyup', bort, true); }
    document.addEventListener('keydown', stopp, true); document.addEventListener('keyup', bort, true);
  }

  function sokscen(ram) {
    var c = ny('ca-3d-scen'), s = { c: c, alltid: true, t: 0, gatt: 0, puffar: [], bak: 0, fram: 0, syns: true, spar: null }, kat = valdKat(), m0 = BILAR[kat];
    var andra = Object.keys(KORT_TON).filter(function (k) { return k !== kat; }).map(function (k, i) { return { kat: k, x: 26 + i * 17, z: -3.5, snurr: 0, bak: 0, fart: 12 }; });
    var visare = ram.querySelector('.ca-varv-visare'), tal = ram.querySelector('.ca-varv-tal'), sist = -1;
    ram.querySelector('.ca-vag').insertBefore(c, ram.querySelector('.ca-varv'));
    s.rita = function (dt, tid) {
      if (!c.isConnected) { s.slut = true; return; }
      var m = matt(c); if (!m) return;
      if (s.kor) { if (!s.kor.paus) ritaKor(s, m, dt, tid); return; }
      s.t += dt;
      var l = window.caBurnLage(stilla() ? 2 : s.t), dx = l.fart * 13 * dt;
      s.gatt += dx; s.fram -= 0; s.fram += dx / m0.hjul[2]; s.bak += dx / m0.hjul[2] + l.spinn * 34 * dt;
      var skak = l.spinn * (1 - Math.min(1, l.fart / 2)), t9 = s.t % 9;
      // Efter starten slänger bakvagnen två gånger innan däcken får grepp
      var slapp = mjuk(3.2, 3.8, t9) * (1 - mjuk(4.4, 5.9, t9)), gir = stilla() ? 0 : skak * .035 * Math.sin(s.t * 6.3) + slapp * .1 * Math.sin((t9 - 3.2) * 5.2);
      // Spåren börjar där bilen stod och slutar där däcken fick grepp. De ligger kvar på vägen och rullar bakåt.
      if (l.spinn > .2) { if (!s.spar || s.spar.klar) s.spar = { fran: s.gatt + m0.hjul[0] - .7, till: 0, klar: false }; s.spar.till = s.gatt + m0.hjul[0] + .05; } else if (s.spar) s.spar.klar = true;
      if (!stilla()) {
        rokSteg(s.puffar, m0, { spinn: l.spinn, bromsar: l.lutning > .5 && l.fart > .4 }, 0, dx, dt);
      }
      andra.forEach(function (a) { a.x -= (l.fart * 13 - 11) * dt * .8; a.snurr = a.bak = tid * 30; if (a.x < -24) a.x += 68; if (a.x > 60) a.x -= 68; });
      var syn = andra.filter(function (a) { return a.x > -22 && a.x < 40; }).slice(0, 2);
      // Kameran ligger lågt vid bakhjulet under burnouten, blir efter när bilen drar iväg och glider sedan fram mot fronten
      var kor = stilla() ? 0 : mjuk(3.3, 5.8, t9) * (1 - mjuk(7.3, 9, t9)), bh = m[0] / m[1], smal = Math.max(1, Math.pow(2.15 / bh, .7));
      var ryck = skak * .013 + Math.max(0, l.fart - 2) * .003;
      var kam = kamera(-.6 + .1 * Math.sin(s.t * .7) * (1 - kor) + 1.2 * kor, .042 + .012 * kor, (8.7 + 1.3 * kor) * smal,
        [-.75 * (1 - kor) - 1.25 * slapp + slump(-ryck, ryck), .92 + slump(-ryck, ryck), 0], .172 + .022 * Math.min(1, l.fart / 3.6), bh);
      var spar = s.spar ? [s.spar.fran - s.gatt, s.spar.till - s.gatt, m0.B * .84, 1] : null;
      ritaVag(kam, m[0], m[1], [{ kat: kat, x: 0, y: skak * slump(-.008, .012), nig: -l.lutning * .011 + skak * slump(-.004, .004), snurr: s.fram, bak: s.bak, fart: 12, gir: gir, vag: l.fart, spar: spar, broms: l.spinn > .4 && l.fart < 1 ? 1 : l.lutning > .4 ? 1 : 0 }].concat(syn), s.gatt, tid, dackglod(m0, l.spinn, 0).concat(s.puffar));
      kopiera(c, m[0], m[1]);
      if (visare) { visare.setAttribute('transform', 'rotate(' + (-120 + 240 * l.varv).toFixed(1) + ' 40 40)'); visare.parentNode.style.setProperty('--v', Math.min(1, l.varv).toFixed(3)); }
      var kmh = Math.round(l.fart * 36); if (tal && kmh !== sist) { tal.textContent = kmh; sist = kmh; }
    };
    vantespel(s, ram);
    scener.push(s); vack();
    return sokning = function () { sokning = null; s.slut = true; if (s.kor) { s.kor.sluta(); slappTangent(); } };
  }

  /** Bilarna på kategorikorten. Bara den valda och den man pekar på rör sig. */
  function byggKort() {
    Array.prototype.forEach.call(document.querySelectorAll('.ca-kat-panel .ca-chip'), function (b, i) {
      var kat = b.dataset.varde, plats = b.querySelector('.ca-chip-ikon'); if (kat === 'ekonomibil') kat = 'smaabil';
      if (!BILAR[kat] || !plats) return;
      var k = { b: b, c: ny('ca-3d-kort'), kat: kat, vrid: .6, mal: .6, over: false, ritad: false, n: i };
      plats.textContent = ''; plats.appendChild(k.c);
      if (kat === 'laddhybrid') plats.insertAdjacentHTML('beforeend', '<svg class="ca-3d-marke" viewBox="0 0 54 30" aria-hidden="true"><circle cx="15" cy="15" r="14" fill="#0b7a5a"/><path d="M17 5L9 16h5l-2 9 8-12h-5z" fill="#d8ffe9"/><circle cx="40" cy="15" r="12" fill="#7c2d12"/><path d="M40 7c3.500 4.500 5 7 5 10a5 5 0 0 1-10 0c0-3 1.500-5.500 5-10z" fill="#ffd58a"/></svg>');
      b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { k.over = true; vack(); } });
      b.addEventListener('pointerleave', function () { k.over = false; });
      vakta(b, k); kort.push(k);
    });
  }
  function kortRita(k, dt) {
    var vald = k.b.classList.contains('ca-chip-aktiv'), byte = vald !== k.vald; k.vald = vald;
    if (byte && vald && !stilla() && k.ritad) k.vrid -= Math.PI * 2;
    if (stilla()) { if (k.ritad && !byte && spelar()) return false; k.vrid = .6; }
    else if (k.over || vald) { k.tid = (k.tid || 0) + dt; var mal = .62 + Math.sin(k.tid * .7) * .5; k.vrid += (mal - k.vrid) * (1 - Math.exp(-dt * 3.4)); }
    else if (Math.abs(k.vrid - .6) > .004) k.vrid += (.6 - k.vrid) * (1 - Math.exp(-dt * 4));
    else if (k.ritad && !byte) return false;
    var m = matt(k.c); if (!m) return false;
    ritaKort(k.kat, k.vrid, m[0], m[1], vald || k.over); kopiera(k.c, m[0], m[1]); k.ritad = true;
    return true;
  }

  var bilder = {};
  /** Den valda bilen från sidan, till budgetreglaget och sökknappen. */
  function sidbild(kat) {
    var hero = document.getElementById('ca-hero'), regel = document.getElementById('ca-budget-slider');
    if (!bilder[kat]) { var c = document.createElement('canvas'); ritaSida(kat, 216, 90); kopiera(c, 216, 90); bilder[kat] = 'url("' + c.toDataURL() + '")'; }
    if (hero) hero.style.setProperty('--ca-3d-bil', bilder[kat]);
    if (regel) document.getElementById('ca-hero').style.setProperty('--ca-tumme', bilder[kat]);
  }
  function laddbilder() {
    [['true', 'hus'], ['false', 'laddplats']].forEach(function (v) {
      var p = document.querySelector('.ca-hoger .ca-chip[data-varde="' + v[0] + '"] .ca-chip-ikon'); if (!p) return;
      var c = ny('ca-3d-sak'); ritaSak(v[1], 208, 156); kopiera(c, 208, 156); p.textContent = ''; p.appendChild(c);
    });
  }

  // ── Klockan ───────────────────────────────────────────────────────────────
  // En enda loop för allt. Den står helt när inget syns, och den hoppar över bildrutor på snabba skärmar:
  // över ungefär 70 bilder i sekunden syns ingen skillnad, men batteriet märker det.
  var gang = 0, sista = 0, tid = 0, prov = [], halv = false;
  function vack() { if (!gang && !dod && gl) { sista = 0; gang = requestAnimationFrame(steg); } }
  function steg(nu) {
    gang = 0; if (dod) return;
    if (!sista) sista = nu - 16;
    var dt = nu - sista, golv = halv ? 30 : 13;
    if (dt < golv) { gang = requestAnimationFrame(steg); return; }
    sista = nu;
    var rullar = document.documentElement.classList.contains('ca-scrollar'), kvar = false;
    // Långsam maskin: sänk upplösningen först och takten sedan
    if (!rullar && dt < 400 && (!stilla() || spelar())) { prov.push(dt); if (prov.length >= 50) { prov.sort(function (a, b) { return a - b; }); if (prov[30] > 26 && !halv) { if (skarpa > .55) skarpa *= .72; else halv = true; } prov = []; } }
    dt = Math.min(.05, dt / 1000);
    scener = scener.filter(function (s) { return !s.slut; });
    if (!rullar || stilla()) {
      tid += dt;
      kort.forEach(function (k) { if (k.syns && kortRita(k, dt)) kvar = true; });
      scener.forEach(function (s) { if (s.syns && !s.slut) { s.rita(dt, tid); kvar = true; } });
    } else kvar = true;
    if (kvar && (!stilla() || spelar())) gang = requestAnimationFrame(steg);
  }
  function spelar() { return scener.some(function (s) { return s.kor && !s.slut; }); }
  function enGang() { vack(); }

  function css() {
    var s = document.createElement('style'); s.id = 'ca-3d-css';
    s.textContent = [
      // Rubrikscenen. SVG-scenen under släcks helt, så att dess animationer inte kostar något.
      '.ca-3d .ca-vag{--vs:1;height:250px;}.ca-3d .ca-vag .ca-vag-scen{display:none;}.ca-3d.ca-vagram{transform:none;}',
      '.ca-3d-scen{position:absolute;inset:0;display:block;width:100%;height:100%;cursor:grab;touch-action:pan-y;animation:ca-3d-in .7s ease-out both;}.ca-3d-drar{cursor:grabbing;}@keyframes ca-3d-in{from{opacity:0}}',
      '#ca-sok-scen .ca-3d-scen{cursor:default;pointer-events:none;}#ca-sok-scen.ca-korlage .ca-vag>.ca-varv,#ca-sok-scen.ca-korlage .ca-vag>.ca-kor-start{display:none;}.ca-3d .ca-varv{width:96px;height:96px;filter:none;}',
      '#ca-hero .ca-3d.ca-vagram{border-radius:22px;box-shadow:0 0 0 1px rgba(255,214,170,.35),0 9px 0 #150d33,0 34px 60px -22px rgba(255,122,92,.6);}',
      // Provkörningen
      '#ca-wrap .ca-kor-start{position:absolute;left:14px;bottom:14px;z-index:2;display:flex;align-items:center;gap:9px;min-height:46px;margin:0;padding:0 18px 0 13px;border:0;border-radius:14px;font-size:1rem;font-weight:800;line-height:1;font-family:inherit;color:#3b1a5a;background:linear-gradient(180deg,#fff,#ffd9b0);box-shadow:0 4px 0 #a8573f,0 12px 22px -8px rgba(10,4,30,.8);cursor:pointer;transition:transform .15s;}#ca-wrap .ca-kor-start:hover{transform:translateY(-2px);}#ca-wrap .ca-kor-start:active{transform:translateY(3px);}.ca-kor-start svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;}.ca-korlage .ca-kor-start{display:none!important;}',
      '.ca-3d.ca-korlage .ca-vag{height:410px;}.ca-korlage .ca-3d-scen{cursor:default;}.ca-kor-hud{position:absolute;inset:0;z-index:3;pointer-events:none;color:#fff;user-select:none;-webkit-user-select:none;}.ca-kor-hud button{pointer-events:auto;font-family:inherit;}',
      '.ca-kor-topp{position:absolute;left:14px;top:12px;right:124px;display:flex;flex-wrap:wrap;gap:7px;}.ca-kor-topp>*{padding:7px 12px;border-radius:10px;font-size:.88rem;font-weight:700;line-height:1.2;background:rgba(18,11,42,.78);}.ca-kor-topp i{display:inline-block;min-width:1.1em;font-style:normal;font-weight:800;color:#ffd08a;font-variant-numeric:tabular-nums;text-align:right;}.ca-kor-skick{display:flex;align-items:center;gap:7px;}.ca-kor-skick svg{width:25px;height:14px;fill:var(--fa,#7dffc6);transition:fill .3s;}.ca-kor-skick circle{stroke:#120b2a;stroke-width:1.6;}.ca-kor-skick em{display:block;width:44px;height:7px;border-radius:4px;overflow:hidden;background:rgba(255,255,255,.2);}.ca-kor-skick u{display:block;height:100%;border-radius:4px;background:var(--fa,#7dffc6);transform:scaleX(var(--skick,1));transform-origin:0 50%;transition:transform .3s,background .3s;}',
      '.ca-kor-ord{position:absolute;left:0;right:0;top:27%;text-align:center;font-size:4rem;font-weight:900;line-height:1;letter-spacing:-.03em;text-shadow:0 4px 0 rgba(60,20,90,.8),0 10px 30px rgba(10,4,30,.6);}.ca-kor-lang{font-size:2.7rem;}.ca-kor-pop{animation:ca-kor-pop .45s cubic-bezier(.2,1.5,.4,1);}@keyframes ca-kor-pop{from{transform:scale(1.7);opacity:0}}',
      '.ca-kor-ratt,.ca-kor-pedal{position:absolute;bottom:16px;display:flex;align-items:flex-end;gap:10px;}.ca-kor-ratt{left:14px;}.ca-kor-pedal{right:14px;}#ca-wrap .ca-kor-k{display:grid;place-items:center;width:62px;height:62px;margin:0;padding:0;border:0;border-radius:16px;font-size:.92rem;font-weight:800;color:#fff;touch-action:none;cursor:pointer;background:linear-gradient(180deg,#5a4596,#2c1f63);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 6px 0 #130b33,0 16px 22px -8px rgba(0,0,0,.6);transition:transform .08s,box-shadow .08s;}',
      '#ca-wrap .ca-kor-g{width:84px;height:88px;font-size:1.15rem;color:#06281d;background:linear-gradient(180deg,#7dffc6,#1fb985);box-shadow:inset 0 2px 0 rgba(255,255,255,.6),0 7px 0 #0b5a40,0 18px 24px -8px rgba(0,0,0,.6);}#ca-wrap .ca-kor-b{width:72px;height:68px;background:linear-gradient(180deg,#ff7d8d,#c92f4d);box-shadow:inset 0 2px 0 rgba(255,255,255,.4),0 6px 0 #6b1230,0 16px 22px -8px rgba(0,0,0,.6);}#ca-wrap .ca-kor-k:active,#ca-wrap .ca-kor-ned{transform:translateY(5px);box-shadow:inset 0 2px 6px rgba(0,0,0,.35),0 1px 0 #130b33;}',
      '.ca-kor-k svg{width:30px;height:30px;fill:none;stroke:#fff;stroke-width:3;stroke-linecap:round;stroke-linejoin:round;}.ca-kor-h svg{transform:scaleX(-1);}#ca-wrap .ca-kor-x{position:absolute;right:14px;top:114px;width:96px;min-height:34px;margin:0;padding:0;border:0;border-radius:10px;font-size:.82rem;font-weight:700;color:#fff;background:rgba(18,11,42,.78);cursor:pointer;}#ca-wrap .ca-kor-hud button:focus-visible,#ca-wrap .ca-kor-start:focus-visible{outline:3px solid #fff;outline-offset:3px;}',
      '.ca-kor-over .ca-kor-ratt,.ca-kor-over .ca-kor-pedal,.ca-kor-over .ca-kor-x{display:none;}.ca-kor-mal{position:absolute;left:50%;top:50%;width:min(88%,380px);box-sizing:border-box;padding:20px 22px 24px;border-radius:20px;text-align:center;transform:translate(-50%,-46%);background:linear-gradient(165deg,#3a2c78,#1b1342 75%);box-shadow:inset 0 1px 0 rgba(255,255,255,.3),0 9px 0 #0b0722,0 30px 50px -10px rgba(0,0,0,.8);pointer-events:auto;animation:ca-kor-pop .45s cubic-bezier(.2,1.3,.4,1);animation-name:ca-kor-ruta;}@keyframes ca-kor-ruta{from{opacity:0;transform:translate(-50%,-30%) scale(.9)}}',
      '.ca-kor-mal strong{display:block;font-size:1.6rem;font-weight:900;letter-spacing:-.02em;line-height:1.15;}#ca-wrap .ca-kor-mal p{margin:7px 0 17px;font-size:.98rem;line-height:1.5;color:#ddd6fe;}.ca-kor-mal>div{display:flex;flex-wrap:wrap;gap:12px;}#ca-wrap .ca-kor-mal button{flex:1 1 130px;min-height:50px;margin:0;padding:0 14px;border:0;border-radius:13px;font-size:.98rem;font-weight:800;color:#fff;cursor:pointer;background:linear-gradient(180deg,#5a4596,#33256f);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 5px 0 #130b33;}#ca-wrap .ca-kor-mal .ca-kor-igen{color:#06281d;background:linear-gradient(180deg,#7dffc6,#1fb985);box-shadow:inset 0 2px 0 rgba(255,255,255,.6),0 5px 0 #0b5a40;}',
      '#ca-wrap .ca-kor-mal .ca-kor-gaspedal{flex:1 1 100%;display:flex;align-items:center;justify-content:center;gap:14px;min-height:86px;font-size:1.3rem;font-weight:900;color:#06281d;background:linear-gradient(180deg,#8dffcf,#1fb985);box-shadow:inset 0 2px 0 rgba(255,255,255,.65),0 7px 0 #0b5a40;touch-action:none;}#ca-wrap .ca-kor-gaspedal:active{transform:translateY(5px);box-shadow:inset 0 2px 0 rgba(255,255,255,.65),0 2px 0 #0b5a40;}.ca-kor-gaspedal svg{width:42px;height:58px;fill:#123a2d;stroke:#7dffc6;stroke-width:3;stroke-linecap:round;}.ca-kor-sek{font-variant-numeric:tabular-nums;}#ca-wrap .ca-kor-x-klar{min-height:44px;color:#06281d;background:linear-gradient(180deg,#8dffcf,#1fb985);}',
      '@media(max-width:640px){.ca-3d.ca-korlage .ca-vag{height:min(400px,82vh);}.ca-kor-topp{left:9px;top:9px;right:86px;gap:5px;}.ca-kor-topp>*{padding:6px 9px;font-size:.8rem;}#ca-wrap .ca-kor-x{right:9px;top:84px;width:70px;}.ca-kor-ratt{left:9px;gap:8px;bottom:13px;}.ca-kor-pedal{right:9px;gap:8px;bottom:13px;}#ca-wrap .ca-kor-k{width:54px;height:58px;}#ca-wrap .ca-kor-b{width:62px;}#ca-wrap .ca-kor-g{width:76px;height:80px;}#ca-wrap .ca-kor-start{left:9px;bottom:9px;min-height:44px;padding:0 14px 0 10px;font-size:.92rem;}.ca-kor-ord{font-size:3.2rem;}.ca-kor-lang{font-size:2.1rem;}.ca-kor-skick em{width:32px;}}',
      '@media(min-width:641px){.ca-kor-mal{left:calc(100% - 206px);}}@media(max-width:640px){.ca-kor-mal{top:auto;bottom:0;padding:13px 16px 15px;transform:translate(-50%,-15px);}#ca-wrap .ca-kor-mal button{flex-basis:90px;}}',
      '@media(max-height:480px){.ca-3d.ca-korlage .ca-vag{height:calc(100vh - 24px);min-height:270px;}}',
      // Kategorikorten: bilen står på en podie som sticker upp ur kortet
      '#ca-wrap .ca-3d-pa .ca-kat-panel .ca-chips{gap:14px;padding-top:12px;}',
      '#ca-wrap .ca-3d-pa .ca-kat-panel .ca-chip{overflow:visible;padding:0 0 12px;border-radius:18px;background:linear-gradient(180deg,color-mix(in srgb,var(--b) 74%,#150e38),#19113f 58%,#120c30);box-shadow:inset 0 1px 0 rgba(255,255,255,.22),inset 0 -1px 0 rgba(0,0,0,.3),0 7px 0 #0b0722,0 20px 24px -14px rgba(0,0,0,.7);}',
      '#ca-wrap .ca-3d-pa .ca-kat-panel .ca-chip .ca-chip-ikon{position:relative;padding:0!important;height:92px;margin:0 0 2px;background:none;opacity:1;overflow:visible;}',
      '.ca-3d-kort{position:absolute;left:-3%;top:-34px;width:106%;height:134px;pointer-events:none;transition:transform .35s cubic-bezier(.2,1.3,.4,1);}',
      '#ca-wrap .ca-3d-pa .ca-kat-panel .ca-chip:hover,#ca-wrap .ca-3d-pa .ca-kat-panel .ca-chip-aktiv{background:linear-gradient(180deg,color-mix(in srgb,var(--a) 34%,var(--b)),#33206f 60%,#22164f);}',
      '#ca-wrap .ca-3d-pa .ca-kat-panel .ca-chip-aktiv{box-shadow:inset 0 0 0 2px var(--a),inset 0 1px 0 rgba(255,255,255,.4),0 10px 0 #0b0722,0 26px 34px -12px var(--a);animation:none;}',
      '#ca-wrap .ca-3d-pa .ca-kat-panel .ca-chip-aktiv .ca-3d-kort,#ca-wrap .ca-3d-pa .ca-kat-panel .ca-chip:hover .ca-3d-kort{transform:translateY(-5px) scale(1.07);}',
      '#ca-wrap .ca-3d-pa .ca-kat-panel .ca-chip-txt{font-size:.95rem;font-weight:800;color:#fff;}#ca-wrap .ca-3d-pa .ca-kat-panel .ca-chip-hint{font-size:.78rem;color:#e0d9ff;}',
      '#ca-wrap .ca-3d-pa .ca-kat-panel .ca-chip-ikon svg.ca-3d-marke{position:absolute;right:7px;top:7px;width:38px;height:auto;aspect-ratio:54/30;transform:none;}',
      // Laddfrågan
      '#ca-hero.ca-3d-pa .ca-hoger .ca-chip:has(.ca-3d-sak){min-height:76px;padding:2px 14px 2px 6px;gap:8px;font-size:1.05rem;font-weight:800;border-radius:16px;background:linear-gradient(165deg,#3a2c78,#1b1342 70%);box-shadow:inset 0 1px 0 rgba(255,255,255,.2),0 7px 0 #0b0722;}',
      '#ca-hero.ca-3d-pa .ca-hoger .ca-chip:has(.ca-3d-sak) .ca-chip-ikon{animation:none;filter:none;opacity:1;transform:none;}.ca-3d-sak{display:block;width:92px;height:69px;transition:transform .3s cubic-bezier(.2,1.4,.4,1);}',
      '#ca-hero.ca-3d-pa .ca-hoger .ca-chip-aktiv:has(.ca-3d-sak){animation:none;color:#fff;background:linear-gradient(165deg,#7a3f9d,#3b2387 75%);box-shadow:inset 0 0 0 2px #7dffc6,inset 0 1px 0 rgba(255,255,255,.4),0 7px 0 #0b0722,0 18px 26px -12px rgba(125,255,198,.6);}#ca-hero.ca-3d-pa .ca-hoger .ca-chip:hover .ca-3d-sak,#ca-hero.ca-3d-pa .ca-hoger .ca-chip-aktiv .ca-3d-sak{transform:scale(1.07) translateY(-2px);}#ca-hero.ca-3d-pa .ca-hoger .ca-chip:active{transform:translateY(4px);}',
      // Budgetvägen med kantstenar, och bilen lite större
      '#ca-wrap .ca-3d-pa .ca-slider-track,#ca-wrap.ca-3d-pa .ca-slider-track,#ca-hero.ca-3d-pa .ca-slider-track{height:24px!important;margin:34px 0 16px!important;border-radius:9px!important;background:linear-gradient(180deg,#4a3f6b,#2a2147 30%,#1d1636)!important;box-shadow:inset 0 2px 0 rgba(255,255,255,.2),0 6px 0 #0b0722,0 16px 18px -8px rgba(0,0,0,.65)!important;}',
      '#ca-hero.ca-3d-pa .ca-slider-track::before{top:11px!important;}#ca-hero.ca-3d-pa #ca-slider-fill{height:24px!important;background-position:10px 11px,0 0!important;box-shadow:inset 0 2px 0 rgba(255,255,255,.45),0 6px 0 #6b1f4f!important;}',
      '#ca-hero.ca-3d-pa #ca-budget-slider{top:-20px!important;height:48px!important;}#ca-hero.ca-3d-pa #ca-budget-slider::-webkit-slider-thumb{width:84px!important;height:48px!important;background-size:84px 35px!important;background-position:50% 30%!important;}#ca-hero.ca-3d-pa #ca-budget-slider::-moz-range-thumb{width:84px!important;height:48px!important;background-size:84px 35px!important;background-position:50% 30%!important;}#ca-hero.ca-3d-pa .ca-slider-ticks{margin:0 42px!important;}',
      // Sökknappen: bilen står redo på den
      '#ca-hero.ca-3d-pa #ca-btn{position:relative;overflow:hidden;min-height:66px;border-radius:18px;font-size:1.25rem;letter-spacing:-.01em;text-shadow:0 2px 0 rgba(60,15,110,.55);background:linear-gradient(180deg,#d27bff,#9a4df5 42%,#6a34dd)!important;box-shadow:inset 0 2px 0 rgba(255,255,255,.55),inset 0 -14px 22px -12px rgba(30,5,90,.55),0 10px 0 #3c1580,0 32px 44px -16px rgba(168,85,247,.85)!important;}',
      '#ca-hero.ca-3d-pa #ca-btn::before{content:"";position:absolute;left:3.5%;top:50%;width:132px;height:55px;margin-top:-29px;background:var(--ca-3d-bil) 50%/contain no-repeat;transition:transform .5s cubic-bezier(.3,.9,.3,1);pointer-events:none;}#ca-hero.ca-3d-pa #ca-btn:hover::before,#ca-hero.ca-3d-pa #ca-btn:focus-visible::before{transform:translateX(26px);}#ca-hero.ca-3d-pa #ca-btn:active{transform:translateY(8px);box-shadow:inset 0 2px 0 rgba(255,255,255,.3),0 2px 0 #3c1580!important;}',
      // Panelerna och knapparna får tjocklek
      '#ca-hero.ca-3d-pa .ca-panel{border-radius:22px;background:linear-gradient(168deg,rgba(92,70,176,.62),rgba(30,21,72,.9) 62%);box-shadow:inset 0 1px 0 rgba(255,255,255,.26),inset 0 0 0 1px rgba(196,181,253,.06),0 10px 0 #0d0828,0 30px 40px -20px rgba(0,0,0,.8);}#ca-hero.ca-3d-pa .ca-panel>label,#ca-hero.ca-3d-pa .ca-panel .ca-field>label{font-size:1rem;font-weight:800;}',
      // Knapparna under Fler val
      '#ca-hero.ca-3d-pa #ca-fler .ca-chip{border-radius:15px;background:linear-gradient(165deg,#3a2c78,#1b1342 75%);box-shadow:inset 0 1px 0 rgba(255,255,255,.2),0 6px 0 #0b0722;color:#e9e4ff;margin-bottom:4px;}#ca-hero.ca-3d-pa #ca-fler .ca-chip:active{transform:translateY(4px);}#ca-hero.ca-3d-pa #ca-fler .ca-chip-aktiv{animation:none;color:#fff;background:linear-gradient(165deg,#ff9b73,#b8458f 55%,#6d35c4);box-shadow:inset 0 1px 0 rgba(255,255,255,.5),0 6px 0 #4a1650;}#ca-hero.ca-3d-pa .ca-hopfall-btn,#ca-hero.ca-3d-pa #ca-fler-btn{min-height:60px;border-radius:18px;background:linear-gradient(168deg,rgba(92,70,176,.62),rgba(30,21,72,.9) 70%);box-shadow:inset 0 1px 0 rgba(255,255,255,.26),0 8px 0 #0d0828;margin-bottom:26px;}',
      '@media(max-width:640px){.ca-3d .ca-vag{height:186px;}.ca-3d .ca-varv{width:70px;height:70px;}#ca-wrap .ca-3d-pa .ca-kat-panel .ca-chips{gap:16px 10px;}#ca-wrap .ca-3d-pa .ca-kat-panel .ca-chip .ca-chip-ikon{height:72px;}#ca-wrap .ca-3d-pa .ca-kat-panel .ca-chip:nth-child(n+4) .ca-chip-ikon{height:90px;}.ca-3d-kort{height:102px;top:-20px;}#ca-hero.ca-3d-pa .ca-hoger .ca-chip:has(.ca-3d-sak){min-height:70px;padding:2px 10px 2px 2px;}.ca-3d-sak{width:80px;height:60px;}#ca-hero.ca-3d-pa #ca-btn{padding-left:104px;font-size:1.12rem;}#ca-hero.ca-3d-pa #ca-btn::before{width:92px;height:38px;margin-top:-20px;left:10px;}}',
      '@media(prefers-reduced-motion:reduce){.ca-3d-scen,.ca-3d-kort,.ca-3d-sak,.ca-kor-pop,#ca-hero.ca-3d-pa #ca-btn::before{animation:none!important;transition:none!important;}}'
    ].join('');
    (document.body || document.documentElement).appendChild(s);
  }

  function start() {
    var hero = document.getElementById('ca-hero');
    if (!hero) return;
    css(); hero.classList.add('ca-3d-pa');
    byggKort(); laddbilder(); sidbild(valdKat());
    window.caDrom3d.klar = true;
    if (window.caUpdateSliderFill) window.caUpdateSliderFill();
    if (window.ResizeObserver) new ResizeObserver(function () { kort.forEach(function (k) { k.ritad = false; k.vald = null; }); vack(); }).observe(hero);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) vack(); });
    vack();
    document.dispatchEvent(new Event('ca-3d-klar'));
  }
  /** Grafikkortet tog tillbaka ytan. SVG-scenerna tar över. */
  function ge_upp() {
    dod = true; window.caDrom3d.klar = false;
    var hero = document.getElementById('ca-hero'); if (!hero) return;
    hero.classList.remove('ca-3d-pa');
    if (sokning) sokning();
    Array.prototype.forEach.call(document.querySelectorAll('.ca-kor-start'), function (e) { e.remove(); });
    Array.prototype.forEach.call(document.querySelectorAll('.ca-3d'), function (e) { e.classList.remove('ca-3d'); });
    Array.prototype.forEach.call(document.querySelectorAll('.ca-3d-scen'), function (e) { e.remove(); });
    if (window.caDromSvg) window.caDromSvg();
  }

  window.caDrom3d = {
    klar: false, BILAR: BILAR, byggBil: byggBil, kamera: kamera, korStart: korStart, TUNGA: TUNGA, byggTung: byggTung, BANA: BANA, filZ: filZ, vikt: vikt, korSteg: korSteg,
    modell: modell, MODELLER: MODELLER, SPELBILAR: SPELBILAR, skador: { nyBuckla: nyBuckla, buckla: buckla, bucklaNormaler: bucklaNormaler, skadeniva: skadeniva, delSteg: delSteg, nyDel: nyDel, DELAR: DELAR, SAK: SAK, VAXT: VAXT, utplacering: utplacering, vagkant: vagkant, Nat: Nat, puff: puff, verkstad: verkstad },
    /** Kör klar() när bilens egna program är byggt, eller direkt när den inte har något. */
    forbered: function (namn, klar) { var k = this.klar && modell(namn); if (k) tecknad(BILAR[k], klar); else klar(); },
    /** Bilen som bild, snett framifrån. Till banderollen för Elbilsladdning. */
    bild: function (namn, kat, lack, vinkel, bredd) {
      if (!this.klar || dod) return '';
      var c = document.createElement('canvas'), k = modell(namn) || (BILAR[kat] ? kat : valdKat()); bredd = bredd || 300; var hojd = Math.round(bredd * .44); borja(bredd, hojd);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
      var m = BILAR[k]; ritaBil(anvandBil(kamera(vinkel === undefined ? .72 : vinkel, .13, 24, [0, m.tak * .5, 0], Math.max(.0096 * m.L, .0262 * m.tak), bredd / hojd)), k, { snurr: .3, bak: .8, rgb: lack ? lin(m.egenLack || lack) : null }, false);
      kopiera(c, bredd, hojd); return c.toDataURL();
    },
    byt: function (kat) { if (!this.klar || !BILAR[kat]) return; sidbild(kat); vack(); },
    sok: function (ram) { if (!this.klar) return null; ram.classList.add('ca-3d'); return sokscen(ram); },
    /** Sökningen är klar. Kör någon just nu frågar spelet om man vill köra vidare, och löftet infrias när bilarna ska visas. Annars null. */
    klarMedSok: function () { var s = scener.filter(function (s) { return s.kor && !s.slut; })[0]; return s ? s.kor.fraga() : null; }
  };

  // Ytan skapas när sidan har laddat klart och har en lucka. Mitt i laddningen är grafikprocessen
  // upptagen, och då fick sidan stå still i nästan en sekund och vänta på svaret.
  function starta() {
    gl = duk.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, failIfMajorPerformanceCaveat: true });
    if (!gl) return;
    duk.addEventListener('webglcontextlost', ge_upp);
    program('bil', BIL_VS, bilFs(0)); program('vag', VAG_VS, VAG_FS); program('rok', ROK_VS, ROK_FS); gl.vertexAttrib4f(3, 0, 0, 0, 0);
    nerKlar(Object.keys(P), start);
  }
  function lucka() { setTimeout(function () { if (window.requestIdleCallback) requestIdleCallback(starta, { timeout: 1500 }); else starta(); }, 250); }
  if (document.readyState === 'complete') lucka(); else window.addEventListener('load', lucka);
})();
