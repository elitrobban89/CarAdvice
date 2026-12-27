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

  var BIL_VS = '#version 300 es\nprecision highp float;\nlayout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aE;\n' +
    'uniform mat4 uVP;uniform vec4 uPlats;uniform vec4 uNav;uniform float uSnurr,uSpegel,uGir,uKross;out vec3 vO,vP,vN;out vec4 vE;\n' +
    'void main(){vec3 p=aP,n=aN;vO=aP;vE=aE;\n' +
    // Hjulet: skala, sida och snurr. Kroppen: nigning och höjd.
    'if(uNav.w>0.){p*=uNav.w;if(uSnurr>0.)p.z*=1.;p.z*=sign(uNav.z);n.z*=sign(uNav.z);p+=uNav.xyz;}\n' +
    // Krocken: bakvagnen trycks ihop och plåten bucklas
    'else{if(uKross>0.){float d=clamp(-.7-p.x,0.,1.6)*uKross;vec3 b=sin(p.yzx*vec3(9.,6.,5.)+p.zxy*vec3(5.,7.,8.));p.x+=d*(.34+.1*b.x);p.y+=d*(.09*b.y-.04);p.z*=1.-.09*d*(1.+b.z);n=normalize(n+b*.55*min(d,1.));}\n' +
    'float c=cos(uPlats.w),s=sin(uPlats.w);p.xy=mat2(c,s,-s,c)*(p.xy-vec2(0,.4))+vec2(0,.4);n.xy=mat2(c,s,-s,c)*n.xy;}\n' +
    // Giren: bakvagnen slänger runt framaxeln
    'float gc=cos(uGir),gs=sin(uGir);mat2 G=mat2(gc,gs,-gs,gc);p.xz=G*(p.xz-vec2(1.4,0.))+vec2(1.4,0.);n.xz=G*n.xz;\n' +
    'p+=uPlats.xyz;p.y*=uSpegel;n.y*=uSpegel;vP=p;vN=n;gl_Position=uVP*vec4(p,1);}';

  var BIL_FS = GEMENSAMT + 'in vec3 vO,vP,vN;in vec4 vE;out vec4 ut;\n' +
    'uniform vec3 uLack,uTon;uniform vec4 uHjul,uMatt,uDorr,uStil,uRuta;uniform float uSnurr,uFart,uSpegel,uPod,uBroms,uGlod,uTona;\n' +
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
    '  metall*=1.-max(sk,bl);float lu=max(linje(q.x-B*.84,.004)*kant(o.y-yb+.29),linje(o.y-yb+.29,.004)*kant(B*.84-q.x))*(1.-bl)*(1.-sk)*smoothstep(.1,.3,-N.x);farg*=1.-.85*lu;glans*=1.-.7*lu;\n' +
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
    'if(dot(N,V)<0.)N=normalize(N-V*dot(N,V)*1.02);\n' +
    'float nv=max(dot(N,V),0.),F=.045+.955*pow(1.-nv,5.);vec3 R=reflect(-V,N);\n' +
    'vec3 him=mix(vec3(.14,.08,.17),vec3(.5,.36,.78),N.y*.5+.5)+vec3(.75,.33,.2)*max(dot(N,normalize(vec3(uSol.x,.12,uSol.z))),0.);\n' +
    'float ny=max(dot(N,uNyckel),0.);vec3 lj=him+vec3(1.25,1.12,1.25)*ny;\n' +
    'vec3 c=farg*lj*(1.-metall*.45);c+=farg*miljo(R,.55)*metall*1.25;c+=miljo(R,skrov)*F*glans*(skrov>.5?.5:1.15);\n' +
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
    // Banans meter i en punkt. Scenen under rubriken ligger alltid på motorvägen vid vattnet.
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
    ' float fb=clamp((uFart-1.2)*.5,0.,1.);float ko=mix(brus(vec2(gx,p.y)*24.),brus(vec2(gx*.45,p.y*30.)),fb)*exp(-t*.09)+brus(vec2(gx*.7,p.y*3.))*.6;vec3 as=vec3(.05,.042,.078)*(.72+.42*ko);float yy=mix(y,p.y-pz,step(.5,pa));as*=1.-.2*(exp(-pow((abs(yy)-.78)/.24,2.))+exp(-pow((abs(yy+3.5)-.78)/.24,2.)));\n' +
    // Gummispåren efter burnouten
    ' float gs=(aa(abs(abs(p.y-9.5*uPa.w)-uSpar.z)-.115,fz+.012)*(.72+.28*brus(vec2(gx*1.6,p.y*46.))))*smoothstep(uSpar.x-.25,uSpar.x+.15,p.x)*smoothstep(uSpar.y+.15,uSpar.y-.1,p.x)*uSpar.w;as*=1.-.86*gs;\n' +
    ' vec3 r=vec3(d.x,-d.y,d.z);float sp=max(dot(normalize(r+vec3(0,.02,0)),uSol),0.);float fr=pow(1.-abs(d.y),6.);as+=himmel(normalize(vec3(d.x,max(.02,-d.y),d.z)),0.)*(.01+.065*fr)*(.6+.4*ko)+vec3(1.8,.6,.2)*pow(sp,70.)*.6*(.6+.4*ko);\n' +
    ' float oppen=uPa.w*ihop*step(px,'+glsl(BANA.slut-25)+');float li=mw*(aa(abs(y-2.15)-.065,fz)*(1.-oppen*step(.4,fract(gx/5.)))+aa(abs(y+5.15)-.065,fz))+uPa.w*step(px,'+glsl(BANA.slut-8)+')*(aa(abs(p.y-ph+.35)-.065,fz)+aa(abs(p.y-pv-.35)-.065,fz)*(1.-ihop));float dm=abs(mod(gx,9.)-1.7)-1.7;li+=(mw*aa(abs(y+1.75)-.07,fz)+uPa.w*step(px,'+glsl(BANA.smal)+')*aa(abs(p.y-7.75)-.07,fz))*aa(dm,fx+fb*1.1);as=mix(as,vec3(.86,.74,.66),min(li,1.)*(.85-.5*gs));\n' +
    // Marken bredvid
    ' float gn=brus(vec2(gx,p.y)*2.6)*.6+brus(vec2(gx,p.y)*13.)*.4*exp(-t*.05);vec3 gr=mix(vec3(.03,.024,.075),vec3(.11,.05,.13),gn);gr+=dis*.02;\n' +
    // Havet med solgatan
    ' float vg=brus(vec2(p.x*.55+uTid*.5,p.y*2.2-uTid*.3))+.5*brus(vec2(p.x*1.6-uTid*.7,p.y*6.));vec3 sj=mix(vec3(.26,.07,.36),dis*.6,pow(1.-abs(d.y),16.)*.95)*(.72+.3*vg);\n' +
    ' float az=atan(d.x,-d.z),as2=atan(uSol.x,-uSol.z);float sg=exp(-pow((az-as2)/(.035+abs(d.y)*.75),2.));sj+=vec3(3.2,1.75,.75)*sg*smoothstep(.72,1.12,vg)*1.1+vec3(1.,.42,.2)*sg*.35;\n' +
    // Stadens ljus i vattnet
    ' az-=uVand;float sc=floor(az*124.);sj+=vec3(1.7,.8,.3)*step(.45,tal(vec2(sc,4.)))*smoothstep(.5,.1,abs(fract(az*124.)-.5))*smoothstep(-1.5,-1.12,az)*smoothstep(-.62,-.8,az)*exp(-abs(d.y)*26.)*smoothstep(.55,1.05,vg)*.9;\n' +
    ' float strand=uPa.w<.5?-11.:px<500.?mix(-1.5,-400.,smoothstep('+glsl(BANA.skog)+','+glsl(BANA.skog+120)+',px)):mix(mix(-400.,-11.,smoothstep('+glsl(BANA.ihop-20)+','+glsl(BANA.ihop+180)+',px)),-400.,smoothstep('+glsl(BANA.skog2)+','+glsl(BANA.skog2+140)+',px));float hav=aa(p.y-strand,fz*2.);vec3 mk=mix(gr,sj,hav);c=mix(mk,as,vag);al=mix(1.,mix(.86,.62,fr),vag*smoothstep(14.,8.,t));\n' +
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
  // vQ: styrka, typ (under 1 rök, 2 gnista, 3 strålkastare, 4 bakljus, 5 glöd), frö och ålder.
  var ROK_FS = '#version 300 es\nprecision highp float;in vec4 vQ;out vec4 ut;uniform sampler2D uBrus;uniform vec2 uLj;void main(){vec2 p=gl_PointCoord*2.-1.;p.y=-p.y;float r=length(p);if(r>1.)discard;\n' +
    'if(vQ.y>1.5){float s=(1.-r)*(1.-r);vec3 c=vQ.y<2.5?vec3(1.,.72,.35)*smoothstep(1.,.3,r):vQ.y<3.5?vec3(1.,.9,.78)*(s*s*1.1+exp(-abs(p.y)*46.)*(1.-abs(p.x))*.55*(1.-r)):vQ.y<4.5?vec3(1.,.1,.12)*s:vec3(1.,.42,.14)*s;ut=vec4(c*vQ.x,0.);return;}\n' +
    // Molnigheten äter av kanten, och solen lyser på ena sidan
    'float v=vQ.z*6.2832+vQ.w*(vQ.z-.5)*3.;vec2 q=mat2(cos(v),sin(v),-sin(v),cos(v))*p;float f=texture(uBrus,q*.2+vQ.z*vec2(3.7,1.9)).r*.6+texture(uBrus,q*.52+vQ.z*5.1).r*.4;\n' +
    'float a=smoothstep(.95,.1,r+(f-.5)*1.25)*smoothstep(1.,.78,r)*vQ.x;float l=clamp(.46+.42*dot(p,uLj)+(f-.5)*1.15,0.,1.);\n' +
    'vec3 c=mix(vec3(.34,.23,.52),vec3(1.12,.9,.8),smoothstep(.12,.82,l));c=mix(c,vec3(.93,.87,.95),vQ.y*.3);c+=vec3(1.,.36,.14)*smoothstep(.3,0.,vQ.w)*.4*(1.-f);ut=vec4(min(c,vec3(1.))*a,a);}';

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
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(n.v), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(n.i), gl.STATIC_DRAW);
    [[3, 0], [3, 12], [4, 24]].forEach(function (a, i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, a[0], gl.FLOAT, false, 40, a[1]); });
    gl.bindVertexArray(null);
    return { vao: vao, antal: n.i.length };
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
  var senast = null;
  function anvandBil(kam, pod, ton, p) {
    if (!p) { p = P.bil; senast = [kam, pod, ton]; }
    var u = p.u; gl.useProgram(p);
    gl.uniformMatrix4fv(u.uVP, false, kam.vp); gl.uniform3fv(u.uKam, kam.pos); gl.uniform3fv(u.uSol, SOL); gl.uniform3fv(u.uNyckel, kam.nyckel);
    gl.uniform1f(u.uPod, pod || 0); gl.uniform3fv(u.uTon, ton || [1, 1, 1]); gl.uniform1f(u.uGlod, 1); gl.uniform1f(u.uSpegel, 1);
    gl.uniform4f(u.uNav, 0, 0, 0, 0); gl.uniform4f(u.uPlats, 0, 0, 0, 0); gl.uniform1f(u.uSnurr, 0); gl.uniform1f(u.uGir, 0); gl.uniform1f(u.uKross, 0);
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
    gl.uniform4f(u.uNav, 0, 0, 0, 0); gl.uniform4f(u.uPlats, l.x || 0, l.y || 0, l.z || 0, l.nig || 0);
    gl.uniform1f(u.uKross, l.kross || 0); rita(hamta(kat)); gl.uniform1f(u.uKross, 0);
    gl.uniform4f(u.uPlats, l.x || 0, 0, l.z || 0, 0);
    var hj = hamta('hjul');
    for (var i = 0; i < 4; i++) {
      if (l.hjul && i === l.hjul.nr) {   // hjulet som lossnat rullar vidare för sig självt
        gl.uniform1f(u.uGir, 0); gl.uniform1f(u.uSnurr, -l.hjul.snurr); gl.uniform4f(u.uNav, l.hjul.x - (l.x || 0), h[2] + l.hjul.y, (l.hjul.s || 1) * .001 + l.hjul.z - (l.z || 0), h[2]); rita(hj); gl.uniform1f(u.uGir, l.gir || 0);
        continue;
      }
      gl.uniform1f(u.uSnurr, -((i < 2 ? l.bak : l.snurr) || 0) + (i % 2 ? 1 : 0));
      gl.uniform4f(u.uNav, h[i < 2 ? 0 : 1], h[2], (i % 2 ? -1 : 1) * (m.B - h[2] * .4), h[2]);
      rita(hj);
    }
    gl.uniform4f(u.uNav, 0, 0, 0, 0); gl.uniform1f(u.uTona, 0);
    if (eget) gl.useProgram(P.bil);
  }

  function ritaTung(u, kat, l, spegel) {
    var m = TUNGA[kat];
    gl.uniform1f(u.uSpegel, spegel ? -1 : 1); gl.uniform1f(u.uFart, l.fart || 0); gl.uniform1f(u.uBroms, 0); gl.uniform1f(u.uGir, l.gir || 0); gl.uniform1f(u.uGlod, 1); gl.uniform1f(u.uTona, l.tona || 0);
    gl.uniform4f(u.uNav, 0, 0, 0, 0); gl.uniform4f(u.uPlats, l.x, 0, l.z || 0, 0);
    rita(hamta(kat));
    var hj = hamta('hjul'); gl.uniform1f(u.uSnurr, -(l.snurr || 0));
    m.axlar.forEach(function (x) { [-1, 1].forEach(function (s) { gl.uniform4f(u.uNav, x, m.r, s * (m.B - m.r * .3), m.r); rita(hj); }); });
    gl.uniform4f(u.uNav, 0, 0, 0, 0); gl.uniform1f(u.uTona, 0); gl.uniform1f(u.uGir, 0);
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
        if (bak > .05) ut.push({ x: (l.x || 0) + xb, y: kurva(m.topp, -.97) - .17, z: (l.z || 0) + z + gir * (xb - 1.4), r: .62 + .5 * (l.broms || 0), a: bak * (.2 + .4 * (l.broms || 0)), typ: 4 });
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
    for (var i = 0; i < n; i++) { var p = puffar[i], k = p.liv / p.max; rokData.set([p.x, p.y, p.z, p.r, p.typ > 2 ? p.a : p.typ > 1 ? 1 - k : Math.min(1, k * 9) * Math.pow(1 - k, 1.3) * .62, p.typ, p.fro || 0, p.typ > 2 ? 0 : k], i * 8); }
    gl.useProgram(P.rok); gl.uniformMatrix4fv(P.rok.u.uVP, false, kam.vp); gl.uniform1f(P.rok.u.uHojd, h / kam.tan[1]);
    var sx = prick(SOL, kam.r), sy = .45, sl = Math.hypot(sx, sy); gl.uniform2f(P.rok.u.uLj, sx / sl, sy / sl); gl.bindTexture(gl.TEXTURE_2D, brusTex);
    gl.bindVertexArray(rokVao); gl.bindBuffer(gl.ARRAY_BUFFER, rokBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, rokData, 0, n * 8);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.drawArrays(gl.POINTS, 0, n); gl.depthMask(true); gl.disable(gl.BLEND);
  }

  /** Kustvägen med bilar. bilar är [{kat, ...läge}], den första är huvudbilen. */
  function ritaVag(kam, b, h, bilar, gatt, tid, puffar, vand) {
    borja(b, h);
    gl.clearColor(.17, .1, .24, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    var u = anvandBil(kam);
    // Först spegelbilden, sedan vägen halvt genomskinlig ovanpå, sedan bilarna. Det ger en blank asfalt utan extra ytor.
    bilar.forEach(function (l) { if ((l.x || 0) < 45) ritaBil(u, l.kat, l, true); });
    var v = P.vag.u; gl.useProgram(P.vag);
    gl.uniform3fv(v.uKam, kam.pos); gl.uniform3fv(v.uSol, SOL); gl.uniform3fv(v.uHoger, kam.r); gl.uniform3fv(v.uUpp, kam.u); gl.uniform3fv(v.uFram, kam.f);
    gl.uniform2fv(v.uTan, kam.tan); gl.uniform1f(v.uGatt, gatt % 6270); gl.uniform1f(v.uTid, tid % 1000); gl.uniform1f(v.uLjus, 1); gl.uniform1f(v.uFart, bilar[0].vag || 1); gl.uniform1f(v.uVand, vand || 0); gl.uniform1f(v.uSkog, bilar[0].skog || 0); gl.uniform4fv(v.uSpar, bilar[0].spar || [0, 0, 0, 0]); gl.uniform4fv(v.uPa, bilar[0].pafart || [0, 0, 0, 0]);
    var sk = [];
    for (var i = 0; i < 4; i++) { var l = bilar[i], m = l && kropp(l.kat); sk.push(l ? l.x || 0 : 900, l ? l.z || 0 : 0, m ? m.L / 2 : 1, m ? m.B : 1); }
    gl.uniform4fv(v.uSkugga, sk);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
    u = anvandBil(kam);
    bilar.forEach(function (l) { ritaBil(u, l.kat, l, false); });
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
  /** Rök och gnistor från hjulen. l: spinn (0-1) och bromsar. dx är hur långt vägen rullade. */
  function rokSteg(puffar, m0, l, bilZ, dx, dt) {
    var i, p;
    for (i = 0; i < 2; i++) {
      var sz = bilZ + (i ? -1 : 1) * m0.B * .84, antal = l.spinn * (l.tunn ? 26 : 58) * dt, n = Math.floor(antal) + (Math.random() < antal % 1 ? 1 : 0);
      if (l.bromsar && puffar.length < 380 && Math.random() < dt * 26) puffar.push({ x: m0.hjul[1] - .1, y: .06, z: sz, vx: slump(-1, 1), vy: slump(.1, .5), vz: slump(-.3, .3), r: .16, v: slump(.5, .9), liv: 0, max: slump(.6, 1.1), typ: Math.random(), fro: Math.random() });
      while (n-- > 0 && puffar.length < 400) puffar.push({ x: m0.hjul[0] - .1 + slump(-.15, .1), y: slump(.04, .2), z: sz + slump(-.12, .12), vx: slump(-3.4, -.4), vy: slump(.1, .95), vz: slump(-.9, .35), r: slump(.2, .38), v: slump(.75, 1.6) * (l.tunn ? .7 : 1), liv: 0, max: slump(1.4, 3.1) * (l.tunn ? .5 : 1), typ: Math.random(), fro: Math.random() });
      if (l.spinn > .5 && Math.random() < dt * 30) puffar.push({ x: m0.hjul[0] - .15, y: .04, z: sz, vx: slump(-7, -3), vy: slump(.6, 2.4), vz: slump(-.6, .8), r: slump(.016, .036), v: 0, liv: 0, max: slump(.2, .5), typ: 2 });
    }
    for (i = puffar.length - 1; i >= 0; i--) { p = puffar[i]; p.liv += dt; if (p.liv > p.max) { puffar.splice(i, 1); continue; } p.vx *= 1 - .9 * dt; if (p.typ > 1) p.vy -= 7 * dt; p.x += p.vx * dt - dx; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.v * dt; }
  }
  /** Glöden under däcken lyser upp röken nerifrån. */
  function dackglod(m0, spinn, z) {
    return spinn > .1 ? [1, -1].map(function (s) { return { x: m0.hjul[0] - .1, y: .1, z: z + s * m0.B * .86, r: 1.1, a: spinn * slump(.4, .55), typ: 5, liv: 0, max: 1 }; }) : [];
  }

  // ── Provkörningen ─────────────────────────────────────────────────────────
  // Ett litet spel i scenen under rubriken: kustväg, skog, påfart och motorväg, byt fil och kör om så många som möjligt på en minut.
  // Reglerna är rena funktioner av läget (korStart, korSteg), så att de går att prova utan grafikkort.
  // Fil 0 är motorvägens högerfil med lastbilarna och 1 omkörningsfilen. Fil 2 är landsvägens högerfil, som blir påfart och
  // accelerationsfält, och 3 dess vänsterfil.
  var TRAFIK = [22, 27, 18, 20], KORTID = 60, HK = { smaabil: 95, familjebil: 200, suv: 190, elbil: 220, laddhybrid: 180 };
  /** Filens mitt i sidled på banan. Motorvägen svänger in från vänster och landsvägen går ihop med den. */
  function filZ(fil, x) {
    if (fil < 2) return -30 * (1 - mjuk(BANA.smal + 10, BANA.ihop, x)) - 3.5 * fil;
    return 3.5 + 6 * (1 - mjuk(BANA.ramp, BANA.ihop, x)) - (fil === 3 ? 3.5 * (1 - mjuk(BANA.smal - 20, BANA.smal + 60, x)) : 0);
  }

  /** Ungefärlig tjänstevikt ur karossens mått. Batteriet gör elbilar och laddhybrider tyngre. */
  function vikt(m, el) { return m && m.kg ? m.kg : m ? Math.round(m.L * m.B * 2 * m.tak * (el ? 140 : 120)) : 1750; }

  /** kg och el är frivilliga: utan dem körs en medeltung bil med förbränningsmotor. */
  function korStart(hk, kg, el) {
    var g = { kg: kg || 1750, el: !!el, hk: Math.max(60, Math.min(1000, hk || 150)), v: 0, z: filZ(2, 0), fil: 2, fran: 2, forra: 2, vz: 0, stracka: 0, omkorda: 0, krockar: 0, krossade: 0, kvar: KORTID, start: 3, spinn: 0, skak: 0, slut: false, trafik: [] };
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
  /** Bilen man rammar går sönder: den får en knuff framåt, snurrar ut på vägrenen och stannar där. Filen blir fri att köra om i. */
  function krossa(g, t) {
    var tung = t.l > 5, dz = t.z - g.z, ut = Math.abs(dz) > .8 ? (dz > 0 ? 1 : -1) : t.fil === 0 || t.fil === 2 ? 1 : -1, mitt = filZ(t.fil, g.stracka + t.x);
    // Från accelerationsfältet knuffas den förbi båda filerna, annars bara ut åt sitt eget håll
    t.trasig = { tid: 0, ut: ut, av: t.z - mitt, mal: ut * (t.fil === 0 && ut < 0 ? 7 : tung ? 3.4 : 2.9), gir0: t.gir || 0, gir: tung ? -ut * .1 : -ut * slump(1.1, 2.2), tung: tung };
    if (!tung) t.trasig.hjul = { nr: ut > 0 ? 0 : 1, s: ut, x: t.x - 1.3, y: 0, z: t.z + ut * .8, vx: g.v + 3, vy: 3.6, vz: ut * 2.6, snurr: 0 };
    var fore = g.v; g.krossade++;
    g.v = tung ? Math.min(g.v, t.v * .8) : Math.max(Math.min(g.v, t.v * .85), g.v * .8);
    t.v = tung ? t.v + 1 : Math.max(t.v, fore) + 2;
  }
  function vrakSteg(g, t, dt) {
    var k = t.trasig, h = k.hjul; k.tid += dt;
    t.v = Math.max(0, t.v - (k.tung ? 5 : 8) * dt); t.x += (t.v - g.v) * dt;
    k.av += (k.mal - k.av) * (1 - Math.exp(-dt * (k.tung ? 2.4 : 3.4)));
    t.z = filZ(t.fil, g.stracka + t.x) + k.av; t.gir = k.gir0 + (k.gir - k.gir0) * (1 - Math.exp(-k.tid * 2.2));
    if (h) { h.vx = Math.max(0, h.vx - 2.5 * dt); h.vy -= 9.8 * dt; h.y += h.vy * dt; if (h.y < 0) { h.y = 0; h.vy = Math.abs(h.vy) > 1 ? -h.vy * .45 : 0; } h.x += (h.vx - g.v) * dt; h.z += h.vz * dt; h.vz *= 1 - .8 * dt; h.snurr += h.vx / .33 * dt; }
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
      var gas = styr.gas && !g.slut, kraft = gas ? Math.min(tak, g.hk * 735 * (g.el ? .76 : .69) / g.kg / Math.max(g.v, 4)) : 0;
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
    var fz = filZ(g.fil, g.stracka), z0 = g.z; g.z += (fz - g.z) * (1 - Math.exp(-dt * Math.min(6.5, 1 + g.v * .5))); g.vz = (g.z - z0) / dt;
    g.stracka += g.v * dt;
    trafikSteg(g, dt);
    g.trafik.forEach(function (t, i) {
      var lang = ((langd || 4.6) + t.l) / 2;
      if (!g.slut && !t.trasig && Math.abs(t.x) < lang && Math.abs(t.z - g.z) < 1.75) {
        small = true; g.krockar++; g.skak = 1;
        var ifil = Math.abs(filZ(g.fil, g.stracka) - g.z) < 1.2; g.kross = false;
        // Sidan av en lastbil eller buss: tillbaka till sin fil. Blir man själv påkörd bakifrån håller båda. Annars går den man rammar sönder.
        if (t.l > 5 && g.fil === t.fil && Math.abs(filZ(g.fil, g.stracka) - g.z) > 1.2 && Math.abs(t.x) < lang - .8 && (g.fran < 2 || g.stracka < (g.fran === 3 ? BANA.smal : BANA.slut - 80))) { g.fil = g.fran; g.z += (filZ(g.fil, g.stracka) - g.z) * .35; g.v *= .82; }
        else if (t.x < 0 && (ifil || t.l > 5)) t.x = -lang - .8;
        else { g.kross = true; if (t.x > lang - 1) t.x = lang + .3; krossa(g, t); }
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
    hud.innerHTML = '<div class="ca-kor-topp"><b class="ca-kor-namn"></b><span><i class="ca-kor-om">0</i> omkörda</span><span><i class="ca-kor-tid">60</i> s</span></div>' +
      (window.caVarvraknare ? window.caVarvraknare() : '') + '<div class="ca-kor-ord" aria-live="polite"></div>' +
      '<div class="ca-kor-ratt">' + knapp('ca-kor-v', 'Byt fil till vänster', pil) + knapp('ca-kor-h', 'Byt fil till höger', pil) + '</div>' +
      '<div class="ca-kor-pedal">' + knapp('ca-kor-b', 'Bromsa', 'Broms') + knapp('ca-kor-g', 'Gasa', 'Gas') + '</div>' +
      '<button type="button" class="ca-kor-x" aria-label="Avsluta provkörningen">Avsluta</button>';
    ram.appendChild(hud);
    function q(k) { return hud.querySelector(k); }
    q('.ca-kor-namn').textContent = namn + (val.visaHk ? ' · ' + val.hk + ' hk' : '');
    var ord = q('.ca-kor-ord'), sagt = null, visare = q('.ca-varv-visare'), tal = q('.ca-varv-tal'), om = q('.ca-kor-om'), tidf = q('.ca-kor-tid');
    function sag(t) { if (t !== sagt) { sagt = t; ord.textContent = t; ord.classList.remove('ca-kor-pop'); void ord.offsetWidth; ord.classList.add('ca-kor-pop'); } }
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
      if (g.slut) return;
      if (vad) { styr[vad] = ned; q(vad === 'gas' ? '.ca-kor-g' : '.ca-kor-b').classList.toggle('ca-kor-ned', ned); h.preventDefault(); }
      else if (/^(ArrowLeft|a|A)$/.test(h.key)) { if (ned) byt(1); h.preventDefault(); }
      else if (/^(ArrowRight|d|D)$/.test(h.key)) { if (ned) byt(0); h.preventDefault(); }
    }
    pa(document, 'keydown', tangent); pa(document, 'keyup', tangent); pa(window, 'blur', function () { styr.gas = styr.broms = false; });
    var klar = false, sluten = false;
    function mal() {
      klar = true; styr.gas = styr.broms = false;
      var nytt = g.omkorda > rekord; if (nytt) { rekord = g.omkorda; try { localStorage.setItem('ca-kor-rekord', rekord); } catch (e) {} }
      var ruta = document.createElement('div'); ruta.className = 'ca-kor-mal'; ruta.setAttribute('role', 'status');
      ruta.innerHTML = '<strong></strong><p></p><div><button type="button" class="ca-kor-igen">Kör igen</button><button type="button" class="ca-kor-klar"></button></div>';
      ruta.querySelector('strong').textContent = g.omkorda + (g.omkorda === 1 ? ' omkörd bil' : ' omkörda bilar');
      ruta.querySelector('p').textContent = (g.stracka / 1000).toFixed(1).replace('.', ',') + ' km på en minut. ' + (nytt ? 'Nytt rekord!' : 'Ditt rekord är ' + rekord + '.') + (g.krossade ? ' Du krossade ' + g.krossade + (g.krossade === 1 ? ' bil.' : ' bilar.') : g.krockar ? '' : ' Inte en enda smäll.');
      ruta.querySelector('.ca-kor-klar').textContent = val.tillbaka && val.tillbaka.isConnected ? 'Tillbaka till bilen' : 'Klar';
      ruta.querySelector('.ca-kor-igen').addEventListener('click', function () { ruta.remove(); hud.classList.remove('ca-kor-over'); g = korStart(val.hk, val.kg, val.el); spel.g = g; klar = false; s.puffar = []; s.spar = null; sagt = null; vack(); });
      ruta.querySelector('.ca-kor-klar').addEventListener('click', function () { var t = val.tillbaka; sluta(); if (t && t.isConnected) t.scrollIntoView({ block: 'start', behavior: 'smooth' }); });
      hud.classList.add('ca-kor-over'); hud.appendChild(ruta); ord.textContent = '';
    }
    function sluta() {
      if (sluten) return; sluten = true;
      nodslapp.forEach(function (f) { f(); }); hud.remove(); ram.parentNode.classList.remove('ca-korlage');
      s.kor = null; s.puffar = []; s.spar = null; s.kat = val.kat; s.rgb = val.rgb; s.ut = null; skylt(); s.x = 0; s.sport = -40; vack();
    }
    var spel = { g: g, styr: styr, sluta: sluta, val: val, bak: 0, fram: 0,
      visa: function () {
        var kmh = Math.round(g.v * 3.6), vaxel = g.v / 13, varv = g.spinn > .3 ? .8 + .12 * g.spinn : g.v < 1 ? .14 : .4 + .5 * (vaxel % 1);
        if (visare) { visare.setAttribute('transform', 'rotate(' + (-120 + 240 * varv).toFixed(1) + ' 40 40)'); visare.parentNode.style.setProperty('--v', varv.toFixed(3)); }
        if (tal && tal.textContent !== String(kmh)) tal.textContent = kmh;
        if (om.textContent !== String(g.omkorda)) om.textContent = g.omkorda;
        var sek = String(Math.ceil(g.kvar)); if (tidf.textContent !== sek) tidf.textContent = sek;
        if (g.start > 0) sag(String(Math.ceil(g.start))); else if (g.kvar > KORTID - 1.2) sag('Kör!'); else if (g.skak > .55) sag(g.kross ? 'Krasch!' : 'Oj!'); else if (g.stracka > BANA.ramp - 60 && g.stracka < BANA.ramp + 30) sag('Påfart!'); else if (g.fil === 2 && (g.stracka > BANA.slut - 190 || g.stracka > BANA.ihop - 10 && g.stracka < BANA.ihop + 60)) sag('Byt fil!'); else if (sagt && g.skak < .1) sag('');
        if (g.slut && !klar) mal();
      } };
    ram.parentNode.classList.add('ca-korlage');
    return spel;
  }

  function ritaKor(s, m, dt, tid) {
    var k = s.kor, g = k.g, m0 = BILAR[k.val.kat], bh = m[0] / m[1], fore = g.v;
    var small = korSteg(g, k.styr, dt, m0.L), dx = g.v * dt;
    s.gatt += dx; k.fram += dx / m0.hjul[2]; k.bak += dx / m0.hjul[2] + g.spinn * 34 * dt;
    if (g.spinn > .2 && g.stracka < 60 && g.fil === 2) { if (!s.spar || s.spar.klar) s.spar = { fran: s.gatt + m0.hjul[0] - .7, till: 0, klar: false }; s.spar.till = s.gatt + m0.hjul[0] + .05; } else if (s.spar) s.spar.klar = true;
    rokSteg(s.puffar, m0, { spinn: g.spinn, tunn: true, bromsar: k.styr.broms && g.v > 6 }, g.z, dx, dt);
    if (small) for (var i = 0; i < 26; i++) s.puffar.push({ x: m0.L / 2, y: slump(.3, .7), z: g.z + slump(-.8, .8), vx: slump(-6, 5), vy: slump(1, 4), vz: slump(-3, 3), r: slump(.02, .05), v: 0, liv: 0, max: slump(.3, .8), typ: 2 });
    // Vraken ryker, mest i början
    g.trafik.forEach(function (t) {
      if (!t.trasig || t.x > 60 || t.x < -14 || s.puffar.length > 330 || Math.random() > dt * (t.trasig.tid < 1.2 ? 34 : 13)) return;
      s.puffar.push({ x: t.x + (t.trasig.tung ? t.l / 2 - 1 : slump(0, 1.6)), y: slump(.7, 1.1), z: t.z + slump(-.5, .5), vx: t.v, vy: slump(.9, 1.9), vz: slump(-.3, .3), r: slump(.25, .45), v: slump(.6, 1.1), liv: 0, max: slump(1, 2), typ: Math.random(), fro: Math.random() });
    });
    k.acc = (k.acc || 0) + (((g.v - fore) / dt) - (k.acc || 0)) * Math.min(1, dt * 8);
    var skak = g.spinn * .012 + g.skak * .07 + Math.max(0, g.v - 25) * .0006, smal = bh < 1.5;
    // Rakt bakom bilen, i den egna filen, så att lastbilarna bredvid aldrig hamnar mellan kameran och bilen. Den följer mjukt i sidled.
    if (k.kz === undefined || dt > .3) k.kz = g.z;
    k.kz += (g.z - k.kz) * (1 - Math.exp(-dt * 7));
    var sida = g.fil === 1 || g.fil === 3 ? -1 : 1; k.sida = k.sida === undefined ? sida : k.sida + (sida - k.sida) * (1 - Math.exp(-dt * 2));
    var kam = kamera(-1.5708 + k.sida * .055, .215, smal ? 9.6 : 9.8, [2.4 - Math.max(-1, Math.min(1, k.acc * .16)) + slump(-skak, skak), 1.05 + slump(-skak, skak), k.kz - k.sida * .25], (smal ? .4 : .315) + Math.min(.09, g.v * .0019), bh);
    var gir = Math.max(-.16, Math.min(.16, g.vz / Math.max(14, g.v) * .7)) + g.spinn * .05 * Math.sin(tid * 7);
    var bilar = [{ kat: k.val.kat, rgb: k.val.rgb, x: 0, z: g.z, y: g.skak * slump(0, .05), nig: Math.max(-.03, Math.min(.03, k.acc * .005)), gir: gir, snurr: k.fram, bak: k.bak, fart: g.v, vag: Math.max(1, g.v / 13), broms: k.styr.broms || g.slut ? 1 : 0,
      spar: s.spar ? [s.spar.fran - s.gatt, s.spar.till - s.gatt, m0.B * .84, 1] : null, pafart: [g.stracka, 0, 0, 1], skog: Math.max(mjuk(BANA.skog - 60, BANA.skog + 90, g.stracka) * (1 - mjuk(BANA.ihop - 20, BANA.ihop + 150, g.stracka)), mjuk(BANA.skog2 - 60, BANA.skog2 + 90, g.stracka)) }];
    g.trafik.filter(function (t) { return t.x > -24 && t.x < 190; }).sort(function (a, b) { return Math.abs(a.x) - Math.abs(b.x); }).slice(0, 9).forEach(function (t) {
      // Hur mycket fordonet skymmer: det ska nå in mellan kameran och bilens bakkant, och ligga nära kamerans linje
      var B = kropp(t.kat).B, nara = 1 - (Math.abs(t.z - kam.pos[2]) - B - .1) / .9, mellan = Math.min(t.x + t.l / 2 - kam.pos[0] + 1.5, -m0.L / 2 + 1 - (t.x - t.l / 2)) / 2, tona = Math.max(0, Math.min(1, nara, mellan));
      var v = t.trasig, rull = v ? 0 : tid * 60;
      // Vraket lutar mot hörnet där hjulet lossnade och varningsblinkar
      if (tona < 1) bilar.push({ kat: t.kat, x: t.x, z: t.z, gir: t.gir, tona: tona, snurr: rull, bak: rull, fart: v ? 0 : 16, kross: v ? 1 : 0, nig: v ? .045 : 0, y: v ? Math.max(0, .5 * Math.sin(Math.min(1, v.tid * 2.4) * Math.PI)) - .05 : 0, hjul: v && v.hjul, slackt: v && v.tid % .8 > .4 });
    });
    [['algskylt', BANA.skog + 60, 13.6], ['vagvisare', BANA.smal - 45, 14.8], ['skylt', BANA.slut + 60, 0], ['skylt', BANA.slut + 960, 0]].forEach(function (x) { var fram = x[1] - g.stracka; if (fram > -9 && fram < 220) bilar.push({ kat: x[0], x: fram, z: x[2] }); });
    SOL = MOTSOL; ritaVag(kam, m[0], m[1], bilar, s.gatt, tid, dackglod(m0, g.spinn, g.z).concat(s.puffar), 2.1); SOL = KVALL;
    kopiera(s.c, m[0], m[1]); k.visa();
  }

  var ZOOM = [.85, 2.6], LYFT = [-.03, .95];
  function inom(v, g) { return Math.max(g[0], Math.min(g[1], v)); }
  /**
   * Scenen under rubriken. Man kan dra den runt med pekaren. I tittläget (s.titta) står bilen still, och då går det även
   * att luta och zooma. s.grund är biltypen i formuläret, s.kat är bilen som visas: ett valt förslag ligger kvar tills biltypen byts.
   */
  function rubrikscen(ram) {
    var c = ny('ca-3d-scen'), s = { c: c, grund: valdKat(), kat: valdKat(), rgb: null, titta: false, still: 0, lyft: 0, zoom: 1, rull: 0, ut: null, sen: 0, vrid: 0, fart: 0, x: 0, broms: 0, gatt: 0, sport: -16, vila: 7, puffar: [], spar: null, kor: null };
    ram.appendChild(c);
    var pek = {}, rorde = 0;
    function fingrar() { return Object.keys(pek).map(function (k) { return pek[k]; }); }
    function mellan() { var f = fingrar(); return f.length > 1 ? Math.hypot(f[0][0] - f[1][0], f[0][1] - f[1][1]) : 0; }
    c.addEventListener('pointerdown', function (e) { if (s.kor) return; pek[e.pointerId] = [e.clientX, e.clientY]; s.fart = 0; try { c.setPointerCapture(e.pointerId); } catch (x) {} c.classList.add('ca-3d-drar'); });
    c.addEventListener('pointermove', function (e) {
      var p = pek[e.pointerId]; if (!p) return;
      rorde = e.timeStamp; var fore = mellan(), dx = e.clientX - p[0], dy = e.clientY - p[1]; pek[e.pointerId] = [e.clientX, e.clientY];
      if (fore) { if (s.titta) s.zoom = inom(s.zoom * mellan() / fore, ZOOM); s.fart = 0; }
      else { s.vrid += dx * -.0085; s.fart = dx * -.0085 * 60; if (s.titta) s.lyft = inom(s.lyft + dy * .006, LYFT); }
      if (stilla()) enGang();
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { c.addEventListener(n, function (e) { if (pek[e.pointerId] && e.timeStamp - rorde > 90) s.fart = 0; delete pek[e.pointerId]; if (!fingrar().length) c.classList.remove('ca-3d-drar'); }); });
    c.addEventListener('wheel', function (e) { if (!s.titta || e.ctrlKey) return; e.preventDefault(); s.zoom = inom(s.zoom * Math.exp(-e.deltaY * .0012), ZOOM); if (stilla()) enGang(); }, { passive: false });
    s.rita = function (dt, tid) {
      var m = matt(c); if (!m) return;
      if (s.kor) { ritaKor(s, m, dt, tid); return; }
      if (!fingrar().length) { s.vrid += s.fart * dt; s.fart *= Math.exp(-dt * (s.titta ? 7 : 2.6)); }
      // still går mjukt från 0 (bilen rullar) till 1 (tittläget)
      s.still = stilla() ? +s.titta : inom(s.still + (s.titta ? dt : -dt) * 1.7, [0, 1]);
      var st = mjuk(0, 1, s.still), dx = dt * 15 * (1 - st);
      if (!s.titta) { var ater = stilla() ? 0 : Math.exp(-dt * 4); s.lyft *= ater; s.zoom = 1 + (s.zoom - 1) * ater; }
      s.gatt += dx; s.rull += dx; s.sen += dt * (1 - st);
      // Bilbytet: den gamla kör ifrån kameran och den nya kommer ikapp bakifrån
      if (s.ut) {
        s.ut.t += dt; var t = s.ut.t;
        if (t < .55) { s.x = 13 * t * t / .3025; s.broms = 0; }
        else { s.kat = s.ut.till; s.rgb = s.ut.rgb || null; var r = Math.min(1, (t - .55) / .95), k = 1 - Math.pow(1 - r, 3); s.x = -15 * (1 - k); s.broms = r > .35 && r < .95 ? 1 : 0; if (r >= 1) { s.ut = null; s.x = 0; s.broms = 0; } }
      }
      if (s.sport < 31 || !s.titta) s.sport += dt * 6.5; if (s.sport > 30 && !s.titta) s.sport = -30 - 34;
      var vrid = .66 + Math.sin(s.sen * .19) * .34 + s.vrid, bh = m[0] / m[1], hj = s.rull, gung = 1 - st;
      var kam = kamera(vrid, .05 + .012 * Math.sin(s.sen * .13) + s.lyft, 11.2 * Math.max(1, Math.pow(2.15 / bh, .7)), [(bh > 2 ? .35 : .1) * gung, .93 - .2 * st, 0], .163 / s.zoom, bh);
      var bilar = [{ kat: s.kat, rgb: s.rgb, x: s.x, y: (Math.sin(tid * 6.1) * .006 + Math.sin(tid * 2.3) * .005) * gung, nig: s.ut ? (s.ut.t < .55 ? .022 : s.broms * -.016) : Math.sin(tid * 1.7) * .0025 * gung, snurr: hj / .34 + s.x / .34, bak: hj / .34 + s.x / .34, fart: 14 * gung, vag: Math.max(.01, gung), broms: s.broms }];
      if (s.sport > -30 && s.sport < 30 && !stilla()) bilar.push({ kat: 'sport', x: s.sport, z: -3.5, snurr: tid * 60, bak: tid * 60, fart: 20 });
      ritaVag(kam, m[0], m[1], bilar, s.gatt, tid); kopiera(c, m[0], m[1]);
    };
    s.byt = function (kat) {
      if (kat === s.grund) return;
      s.grund = kat; valdBil = null;
      if (s.kor) s.kor.sluta();
      s.visa(kat, null); skylt();
    };
    /** Kör fram en annan bil. Utan rgb får den sin egen färg. */
    s.visa = function (kat, rgb) {
      if (kat === (s.ut ? s.ut.till : s.kat)) { if (s.ut) s.ut.rgb = rgb; else s.rgb = rgb; return; }
      if (stilla()) { s.kat = kat; s.rgb = rgb; return; }
      if (s.ut && s.ut.t < .55) { s.ut.till = kat; s.ut.rgb = rgb; } else s.ut = { till: kat, rgb: rgb, t: s.ut ? .3 : 0 };
    };
    vakta(c, s); scener.push(s);
    return s;
  }

  /** Burnouten medan sökningen pågår. Förloppet kommer från caBurnLage, som även SVG-scenen läser. */
  function sokscen(ram) {
    var c = ny('ca-3d-scen'), s = { c: c, alltid: true, t: 0, gatt: 0, puffar: [], bak: 0, fram: 0, syns: true, spar: null }, kat = valdKat(), m0 = BILAR[kat];
    var andra = Object.keys(KORT_TON).filter(function (k) { return k !== kat; }).map(function (k, i) { return { kat: k, x: 26 + i * 17, z: -3.5, snurr: 0, bak: 0, fart: 12 }; });
    var visare = ram.querySelector('.ca-varv-visare'), tal = ram.querySelector('.ca-varv-tal'), sist = -1;
    ram.querySelector('.ca-vag').insertBefore(c, ram.querySelector('.ca-varv'));
    s.rita = function (dt, tid) {
      if (!c.isConnected) { s.slut = true; return; }
      var m = matt(c); if (!m) return;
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
    scener.push(s); vack();
    return function () { s.slut = true; };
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
    if (stilla()) k.vrid = .6;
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
    if (!rullar && dt < 400 && !stilla()) { prov.push(dt); if (prov.length >= 50) { prov.sort(function (a, b) { return a - b; }); if (prov[30] > 26 && !halv) { if (skarpa > .55) skarpa *= .72; else halv = true; } prov = []; } }
    dt = Math.min(.05, dt / 1000);
    scener = scener.filter(function (s) { return !s.slut; });
    if (!rullar || stilla()) {
      tid += dt;
      kort.forEach(function (k) { if (k.syns && kortRita(k, dt)) kvar = true; });
      scener.forEach(function (s) { if (s.syns && !s.slut) { s.rita(dt, tid); kvar = true; } });
    } else kvar = true;
    if (kvar && !stilla()) gang = requestAnimationFrame(steg);
  }
  function enGang() { vack(); }

  function css() {
    var s = document.createElement('style'); s.id = 'ca-3d-css';
    s.textContent = [
      // Rubrikscenen. SVG-scenen under släcks helt, så att dess animationer inte kostar något.
      '.ca-3d .ca-vag{--vs:1;height:250px;}.ca-3d .ca-vag .ca-vag-scen{display:none;}.ca-3d.ca-vagram{transform:none;}',
      '.ca-3d-scen{position:absolute;inset:0;display:block;width:100%;height:100%;cursor:grab;touch-action:pan-y;animation:ca-3d-in .7s ease-out both;}.ca-3d-drar{cursor:grabbing;}@keyframes ca-3d-in{from{opacity:0}}',
      '#ca-sok-scen .ca-3d-scen{cursor:default;pointer-events:none;}.ca-3d .ca-varv{width:96px;height:96px;filter:none;}',
      '#ca-hero .ca-3d.ca-vagram{border-radius:22px;box-shadow:0 0 0 1px rgba(255,214,170,.35),0 9px 0 #150d33,0 34px 60px -22px rgba(255,122,92,.6);}',
      // Provkörningen
      '#ca-wrap .ca-kor-start{position:absolute;left:14px;bottom:14px;z-index:2;display:flex;align-items:center;gap:9px;min-height:46px;margin:0;padding:0 18px 0 13px;border:0;border-radius:14px;font-size:1rem;font-weight:800;line-height:1;font-family:inherit;color:#3b1a5a;background:linear-gradient(180deg,#fff,#ffd9b0);box-shadow:0 4px 0 #a8573f,0 12px 22px -8px rgba(10,4,30,.8);cursor:pointer;transition:transform .15s;}#ca-wrap .ca-kor-start:hover{transform:translateY(-2px);}#ca-wrap .ca-kor-start:active{transform:translateY(3px);}.ca-kor-start svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;}.ca-korlage .ca-kor-start{display:none!important;}',
      // Tittläget. touch-action släpps bara där, annars går det inte att rulla sidan med fingret på scenen.
      '#ca-wrap .ca-kor-start.ca-titta{left:auto;right:14px;}.ca-tittlage .ca-3d-scen{touch-action:none;}.ca-vald-namn{position:absolute;left:14px;top:12px;z-index:2;max-width:calc(100% - 100px);padding:7px 12px;border-radius:10px;font-size:.88rem;font-weight:700;line-height:1.2;color:#fff;background:rgba(18,11,42,.78);pointer-events:none;}.ca-vald-namn[hidden],.ca-korlage .ca-vald-namn{display:none;}',
      '.ca-titta-zoom{display:none;position:absolute;right:14px;top:12px;z-index:2;gap:8px;}.ca-tittlage .ca-titta-zoom{display:flex;}#ca-wrap .ca-titta-zoom button{width:44px;height:44px;margin:0;padding:0;border:0;border-radius:12px;font-size:1.5rem;font-weight:700;line-height:1;font-family:inherit;color:#fff;background:rgba(18,11,42,.82);cursor:pointer;}#ca-wrap .ca-titta-zoom button:focus-visible{outline:3px solid #fff;outline-offset:3px;}',
      '.ca-3d.ca-korlage .ca-vag,.ca-3d.ca-tittlage .ca-vag{height:410px;}.ca-korlage .ca-3d-scen{cursor:default;}.ca-kor-hud{position:absolute;inset:0;z-index:3;pointer-events:none;color:#fff;user-select:none;-webkit-user-select:none;}.ca-kor-hud button{pointer-events:auto;font-family:inherit;}',
      '.ca-kor-topp{position:absolute;left:14px;top:12px;right:124px;display:flex;flex-wrap:wrap;gap:7px;}.ca-kor-topp>*{padding:7px 12px;border-radius:10px;font-size:.88rem;font-weight:700;line-height:1.2;background:rgba(18,11,42,.78);}.ca-kor-topp i{display:inline-block;min-width:1.1em;font-style:normal;font-weight:800;color:#ffd08a;font-variant-numeric:tabular-nums;text-align:right;}',
      '.ca-kor-ord{position:absolute;left:0;right:0;top:27%;text-align:center;font-size:4rem;font-weight:900;line-height:1;letter-spacing:-.03em;text-shadow:0 4px 0 rgba(60,20,90,.8),0 10px 30px rgba(10,4,30,.6);}.ca-kor-pop{animation:ca-kor-pop .45s cubic-bezier(.2,1.5,.4,1);}@keyframes ca-kor-pop{from{transform:scale(1.7);opacity:0}}',
      '.ca-kor-ratt,.ca-kor-pedal{position:absolute;bottom:16px;display:flex;align-items:flex-end;gap:10px;}.ca-kor-ratt{left:14px;}.ca-kor-pedal{right:14px;}#ca-wrap .ca-kor-k{display:grid;place-items:center;width:62px;height:62px;margin:0;padding:0;border:0;border-radius:16px;font-size:.92rem;font-weight:800;color:#fff;touch-action:none;cursor:pointer;background:linear-gradient(180deg,#5a4596,#2c1f63);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 6px 0 #130b33,0 16px 22px -8px rgba(0,0,0,.6);transition:transform .08s,box-shadow .08s;}',
      '#ca-wrap .ca-kor-g{width:84px;height:88px;font-size:1.15rem;color:#06281d;background:linear-gradient(180deg,#7dffc6,#1fb985);box-shadow:inset 0 2px 0 rgba(255,255,255,.6),0 7px 0 #0b5a40,0 18px 24px -8px rgba(0,0,0,.6);}#ca-wrap .ca-kor-b{width:72px;height:68px;background:linear-gradient(180deg,#ff7d8d,#c92f4d);box-shadow:inset 0 2px 0 rgba(255,255,255,.4),0 6px 0 #6b1230,0 16px 22px -8px rgba(0,0,0,.6);}#ca-wrap .ca-kor-k:active,#ca-wrap .ca-kor-ned{transform:translateY(5px);box-shadow:inset 0 2px 6px rgba(0,0,0,.35),0 1px 0 #130b33;}',
      '.ca-kor-k svg{width:30px;height:30px;fill:none;stroke:#fff;stroke-width:3;stroke-linecap:round;stroke-linejoin:round;}.ca-kor-h svg{transform:scaleX(-1);}#ca-wrap .ca-kor-x{position:absolute;right:14px;top:114px;width:96px;min-height:34px;margin:0;padding:0;border:0;border-radius:10px;font-size:.82rem;font-weight:700;color:#fff;background:rgba(18,11,42,.78);cursor:pointer;}#ca-wrap .ca-kor-hud button:focus-visible,#ca-wrap .ca-kor-start:focus-visible,#ca-cards .ca-kor-bil:focus-visible{outline:3px solid #fff;outline-offset:3px;}',
      '.ca-kor-over .ca-kor-ratt,.ca-kor-over .ca-kor-pedal,.ca-kor-over .ca-kor-x{display:none;}.ca-kor-mal{position:absolute;left:50%;top:50%;width:min(88%,380px);box-sizing:border-box;padding:20px 22px 24px;border-radius:20px;text-align:center;transform:translate(-50%,-46%);background:linear-gradient(165deg,#3a2c78,#1b1342 75%);box-shadow:inset 0 1px 0 rgba(255,255,255,.3),0 9px 0 #0b0722,0 30px 50px -10px rgba(0,0,0,.8);pointer-events:auto;animation:ca-kor-pop .45s cubic-bezier(.2,1.3,.4,1);animation-name:ca-kor-ruta;}@keyframes ca-kor-ruta{from{opacity:0;transform:translate(-50%,-30%) scale(.9)}}',
      '.ca-kor-mal strong{display:block;font-size:1.6rem;font-weight:900;letter-spacing:-.02em;line-height:1.15;}#ca-wrap .ca-kor-mal p{margin:7px 0 17px;font-size:.98rem;line-height:1.5;color:#ddd6fe;}.ca-kor-mal>div{display:flex;flex-wrap:wrap;gap:12px;}#ca-wrap .ca-kor-mal button{flex:1 1 130px;min-height:50px;margin:0;padding:0 14px;border:0;border-radius:13px;font-size:.98rem;font-weight:800;color:#fff;cursor:pointer;background:linear-gradient(180deg,#5a4596,#33256f);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 5px 0 #130b33;}#ca-wrap .ca-kor-mal .ca-kor-igen{color:#06281d;background:linear-gradient(180deg,#7dffc6,#1fb985);box-shadow:inset 0 2px 0 rgba(255,255,255,.6),0 5px 0 #0b5a40;}',
      '@media(max-width:640px){.ca-3d.ca-korlage .ca-vag,.ca-3d.ca-tittlage .ca-vag{height:min(400px,82vh);}#ca-wrap .ca-kor-start.ca-titta{right:9px;}.ca-vald-namn{left:9px;top:9px;}.ca-titta-zoom{right:9px;top:9px;}.ca-kor-topp{left:9px;top:9px;right:86px;gap:5px;}.ca-kor-topp>*{padding:6px 9px;font-size:.8rem;}#ca-wrap .ca-kor-x{right:9px;top:84px;width:70px;}.ca-kor-ratt{left:9px;gap:8px;bottom:13px;}.ca-kor-pedal{right:9px;gap:8px;bottom:13px;}#ca-wrap .ca-kor-k{width:54px;height:58px;}#ca-wrap .ca-kor-b{width:62px;}#ca-wrap .ca-kor-g{width:76px;height:80px;}#ca-wrap .ca-kor-start{left:9px;bottom:9px;min-height:44px;padding:0 14px 0 10px;font-size:.92rem;}.ca-kor-ord{font-size:3.2rem;}}',
      '@media(max-height:480px){.ca-3d.ca-korlage .ca-vag,.ca-3d.ca-tittlage .ca-vag{height:calc(100vh - 24px);min-height:270px;}}',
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
      '@media(prefers-reduced-motion:reduce){.ca-3d-scen,.ca-3d-kort,.ca-3d-sak,#ca-hero.ca-3d-pa #ca-btn::before{animation:none!important;transition:none!important;}}'
    ].join('');
    (document.body || document.documentElement).appendChild(s);
  }

  var rubrik = null, valdBil = null;
  function fargAv(val, kat) { return val && val.lack ? lin(BILAR[kat].egenLack || val.lack) : null; }
  /** Namnet på det valda förslaget, uppe till vänster i scenen. */
  function skylt() {
    var e = rubrik && rubrik.c.parentNode.querySelector('.ca-vald-namn'); if (!e) return;
    e.textContent = valdBil ? valdBil.namn : ''; e.hidden = !valdBil;
  }
  /** Tittläget: bilen stannar, scenen blir högre och det går att vrida, luta och zooma. */
  function titta(pa, tillbaka) {
    var s = rubrik, vag = s && s.c.parentNode; if (!s || dod || (pa && s.kor)) return;
    var hem = s.hem; s.hem = pa ? tillbaka || null : null;
    if (s.titta === pa) return;
    s.titta = pa; if (pa) s.lyft = .09;
    vag.parentNode.classList.toggle('ca-tittlage', pa);
    var k = vag.querySelector('.ca-titta'); k.querySelector('span').textContent = pa ? 'Klar' : 'Titta runt'; k.setAttribute('aria-pressed', pa);
    vack();
    if (!pa && hem && hem.isConnected) hem.scrollIntoView({ block: 'start', behavior: stilla() ? 'auto' : 'smooth' });
  }
  function rullaTill() {
    var r = rubrik.c.parentNode.getBoundingClientRect(), h = window.innerHeight;
    if (r.top < 0 || r.bottom > h) window.scrollTo({ top: Math.max(0, r.top + window.scrollY - Math.max(12, (h - r.height) / 2)), behavior: stilla() ? 'auto' : 'smooth' });
  }
  /** Ett förslag ställs i scenen utan att köras. */
  function visaBil(val) {
    if (!rubrik || dod) return false;
    if (rubrik.kor) rubrik.kor.sluta();
    var kat = modell(val.namn) || (BILAR[val.kat] ? val.kat : valdKat());
    valdBil = val; rubrik.visa(kat, fargAv(val, kat)); skylt();
    titta(true, val.tillbaka); rullaTill(); return true;
  }
  function tittknapp(ram) {
    var vag = ram.querySelector('.ca-vag'), b = document.createElement('button'), z = document.createElement('div'), n = document.createElement('b');
    n.className = 'ca-vald-namn'; n.hidden = true; vag.appendChild(n);
    b.type = 'button'; b.className = 'ca-kor-start ca-titta'; b.setAttribute('aria-pressed', 'false');
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/></svg><span>Titta runt</span>';
    b.addEventListener('click', function () { titta(!rubrik.titta); });
    z.className = 'ca-titta-zoom';
    z.innerHTML = '<button type="button" aria-label="Zooma in">+</button><button type="button" aria-label="Zooma ut">−</button>';
    function zooma(f) { rubrik.zoom = inom(rubrik.zoom * f, ZOOM); vack(); }
    z.firstChild.addEventListener('click', function () { zooma(1.25); }); z.lastChild.addEventListener('click', function () { zooma(.8); });
    vag.appendChild(z); vag.appendChild(b);
    // Pilarna vrider och lutar när någon av knapparna i scenen har fokus
    vag.addEventListener('keydown', function (e) {
      if (!rubrik.titta || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'ArrowLeft') rubrik.vrid -= .16; else if (e.key === 'ArrowRight') rubrik.vrid += .16;
      else if (e.key === 'ArrowUp') rubrik.lyft = inom(rubrik.lyft + .08, LYFT); else if (e.key === 'ArrowDown') rubrik.lyft = inom(rubrik.lyft - .08, LYFT);
      else if (e.key === '+') zooma(1.25); else if (e.key === '-') zooma(.8); else if (e.key === 'Escape') titta(false); else return;
      e.preventDefault(); vack();
    });
  }
  /** Knappen i scenen. Den kör det förslag man senast valde, annars bilen i kategorin. */
  function korknapp(ram) {
    if (stilla()) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'ca-kor-start';
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.6"/><path d="M3.400 10.500l6-.3M20.600 10.500l-6-.3M12 14.600V21"/></svg>Provkör';
    b.addEventListener('click', function () { kor(valdBil); });
    ram.querySelector('.ca-vag').appendChild(b);
  }
  function kor(val) {
    if (!rubrik || dod || stilla()) return false;
    if (rubrik.kor) rubrik.kor.sluta();
    rubrik.hem = null; titta(false);
    valdBil = val || null; skylt();
    var grund = val && BILAR[val.kat] ? val.kat : valdKat(), kat = (val && modell(val.namn)) || grund, txt = document.querySelector('.ca-kat-panel .ca-chip-aktiv .ca-chip-txt');
    var el = val ? !!val.el : /^(elbil|laddhybrid)$/.test(grund);
    rubrik.ut = null; rubrik.puffar = []; rubrik.spar = null;
    rubrik.kor = korRam(rubrik, { kat: kat, el: el, kg: vikt(BILAR[kat], el), namn: val ? val.namn : txt ? txt.textContent : 'Provkörning', hk: Math.round((val && val.hk) || HK[grund] || 150), visaHk: !!(val && val.hk), rgb: fargAv(val, kat), tillbaka: val && val.tillbaka });
    rullaTill(); vack(); return true;
  }
  function start() {
    var hero = document.getElementById('ca-hero'), ram = hero && hero.querySelector('.ca-rubrikrad .ca-vagram');
    if (!hero || !ram) return;
    css(); hero.classList.add('ca-3d-pa');
    ram.classList.add('ca-3d'); rubrik = rubrikscen(ram.querySelector('.ca-vag'));
    ram.removeAttribute('aria-hidden'); korknapp(ram); tittknapp(ram);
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
    if (rubrik && rubrik.kor) rubrik.kor.sluta();
    Array.prototype.forEach.call(document.querySelectorAll('.ca-tittlage'), function (e) { e.classList.remove('ca-tittlage'); });
    Array.prototype.forEach.call(document.querySelectorAll('.ca-kor-start,.ca-kor-bil,.ca-titta-zoom,.ca-vald-namn'), function (e) { e.remove(); });
    Array.prototype.forEach.call(document.querySelectorAll('.ca-3d'), function (e) { e.classList.remove('ca-3d'); });
    Array.prototype.forEach.call(document.querySelectorAll('.ca-3d-scen'), function (e) { e.remove(); });
    if (window.caDromSvg) window.caDromSvg();
  }

  window.caDrom3d = {
    klar: false, BILAR: BILAR, byggBil: byggBil, kamera: kamera, korStart: korStart, TUNGA: TUNGA, byggTung: byggTung, BANA: BANA, filZ: filZ, vikt: vikt, korSteg: korSteg,
    modell: modell, MODELLER: MODELLER,
    /** Kör klar() när bilens egna program är byggt, eller direkt när den inte har något. */
    forbered: function (namn, klar) { var k = this.klar && modell(namn); if (k) tecknad(BILAR[k], klar); else klar(); },
    /** Bilen som bild, snett framifrån. Till provkörknappen på bilkortet. */
    bild: function (namn, kat, lack, vinkel, bredd) {
      if (!this.klar || dod) return '';
      var c = document.createElement('canvas'), k = modell(namn) || (BILAR[kat] ? kat : valdKat()); bredd = bredd || 300; var hojd = Math.round(bredd * .44); borja(bredd, hojd);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
      var m = BILAR[k]; ritaBil(anvandBil(kamera(vinkel === undefined ? .72 : vinkel, .13, 24, [0, m.tak * .5, 0], Math.max(.0096 * m.L, .0262 * m.tak), bredd / hojd)), k, { snurr: .3, bak: .8, rgb: lack ? lin(m.egenLack || lack) : null }, false);
      kopiera(c, bredd, hojd); return c.toDataURL();
    },
    kor: function (val) { return !!this.klar && kor(val); },
    /** Ställer förslaget i scenen högst upp, så att man kan titta runt på det utan att köra. */
    visa: function (val) { return !!this.klar && visaBil(val); },
    byt: function (kat) { if (!this.klar || !BILAR[kat]) return; if (rubrik) rubrik.byt(kat); sidbild(kat); vack(); },
    sok: function (ram) { if (!this.klar) return null; if (rubrik && rubrik.kor) rubrik.kor.sluta(); if (rubrik) { rubrik.hem = null; titta(false); } ram.classList.add('ca-3d'); return sokscen(ram); }
  };

  // Ytan skapas när sidan har laddat klart och har en lucka. Mitt i laddningen är grafikprocessen
  // upptagen, och då fick sidan stå still i nästan en sekund och vänta på svaret.
  function starta() {
    gl = duk.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, failIfMajorPerformanceCaveat: true });
    if (!gl) return;
    duk.addEventListener('webglcontextlost', ge_upp);
    program('bil', BIL_VS, bilFs(0)); program('vag', VAG_VS, VAG_FS); program('rok', ROK_VS, ROK_FS);
    nerKlar(Object.keys(P), start);
  }
  function lucka() { setTimeout(function () { if (window.requestIdleCallback) requestIdleCallback(starta, { timeout: 1500 }); else starta(); }, 250); }
  if (document.readyState === 'complete') lucka(); else window.addEventListener('load', lucka);
})();
