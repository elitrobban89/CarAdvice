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
    var n = new Nat(), H = m.L / 2, W = m.B, k = m.kupe;
    function midja(x) { return kurva(m.topp, x / H); }
    // Kroppen
    n.yta(60, 44, function (u, v) {
      var t = (u - .5) * Math.PI, fram = t > 0;
      var s = potens(Math.sin(t), fram ? .5 : .46), bredd = Math.pow(Math.max(0, Math.cos(t)), fram ? .36 : .32);
      var x = s * H, topp = midja(x), bas = m.bas + .05 * mjuk(.8, 1, Math.abs(s));
      var a = v * Math.PI * 2, cy = (topp + bas) / 2, hh = (topp - bas) / 2 * Math.pow(Math.max(.0001, Math.cos(t)), .07);
      var c = Math.cos(a), si = Math.sin(a), y = cy - hh * potens(c, .42), h = (y - cy) / hh;
      var z = W * bredd * potens(si, .4) * (1 - .1 * Math.pow(Math.max(0, -h), 2) - .055 * Math.pow(Math.max(0, h), 2));
      for (var i = 0; i < 2; i++) z *= 1 + .042 * Math.pow(mjuk(m.hjul[2] * 1.9, m.hjul[2] * .8, Math.abs(x - m.hjul[i])), 1) * mjuk(topp, topp - .3, y);
      return [x, y, z];
    }, function (u, v, q) { return [0, midja(q[0]), 0, 0]; });
    // Kupén. a = höjd över midjan, b = avstånd ner från taket, c = hur mycket av sluttningen som är kvar (1 = taket)
    function takk(x) {
      var f = Math.min((k[3] - x) / (k[3] - k[2]), (x - k[0]) / (k[1] - k[0]));
      f = Math.max(0, f);
      return f < .82 ? f / 1.0 : Math.min(1, .82 + .18 * (1 - Math.pow(1 - Math.min(1, (f - .82) / .36), 2)));
    }
    n.yta(56, 36, function (u, v) {
      var x = k[0] + (k[3] - k[0]) * u, f = takk(x), fot = midja(x) - .07;
      var tak = m.tak - .035 * Math.pow((x - (k[1] + k[2]) / 2) / 1.2, 2), h = Math.max(0, tak - fot) * f;
      var a = v * Math.PI, s = Math.pow(Math.max(0, Math.sin(a)), .5), c = potens(Math.cos(a), .42);
      // Kupén följer kroppens rundning i hörnen, annars sticker foten ut som en vinge
      var run = Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(x / H)), 2 / (x > 0 ? .5 : .46))), .16);
      var z = c * (W * .925 - W * .2 * s * f) * run;
      var bojd = .2 * Math.pow(z / W, 2);
      x += x > k[2] ? -bojd * mjuk(k[2], k[3], x) * 1.1 : x < k[1] ? bojd * mjuk(k[1], k[0], x) * .7 : 0;
      return [x, fot + h * s, z];
    }, function (u, v, q) {
      var x = k[0] + (k[3] - k[0]) * u, f = takk(x), fot = midja(x) - .07, h = Math.max(0, m.tak - fot) * f;
      return [1, q[1] - midja(x), fot + h - q[1], x > (k[1] + k[2]) / 2 ? f : -f - .0001];
    });
    n.lada(-H * .9, H * .88, m.bas + .02, .66, -W * .6, W * .6, [4, 0, 0, 0]);
    // Backspeglar, hajfena, reling och takspoiler
    [-1, 1].forEach(function (s) {
      n.klot(k[3] - .42, midja(k[3] - .42) + .1, s * (W + .07), .09, .065, .1, [5, 0, 0, 0]);
      n.lada(k[3] - .45, k[3] - .39, midja(k[3]) + .03, midja(k[3]) + .07, s > 0 ? W * .86 : -W - .03, s > 0 ? W + .03 : -W * .86, [4, 0, 0, 0]);
      if (m.reling) n.lada(k[1] + .12, k[2] - .1, m.tak - .03, m.tak + .035, s * W * .66 - .02, s * W * .66 + .02, [10, 1, 0, 0]);
    });
    if (!m.reling) n.klot(k[1] + .2, m.tak - .01, 0, .13, .055, .025, [5, 0, 0, 0]);
    return n;
  }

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
    'uniform mat4 uVP;uniform vec4 uPlats;uniform vec4 uNav;uniform float uSnurr,uSpegel;out vec3 vO,vP,vN;out vec4 vE;\n' +
    'void main(){vec3 p=aP,n=aN;vO=aP;vE=aE;\n' +
    // Hjulet: skala, sida och snurr. Kroppen: nigning och höjd.
    'if(uNav.w>0.){p*=uNav.w;if(uSnurr>0.)p.z*=1.;p.z*=sign(uNav.z);n.z*=sign(uNav.z);p+=uNav.xyz;}\n' +
    'else{float c=cos(uPlats.w),s=sin(uPlats.w);p.xy=mat2(c,s,-s,c)*(p.xy-vec2(0,.4))+vec2(0,.4);n.xy=mat2(c,s,-s,c)*n.xy;}\n' +
    'p+=uPlats.xyz;p.y*=uSpegel;n.y*=uSpegel;vP=p;vN=n;gl_Position=uVP*vec4(p,1);}';

  var BIL_FS = GEMENSAMT + 'in vec3 vO,vP,vN;in vec4 vE;out vec4 ut;\n' +
    'uniform vec3 uLack,uTon;uniform vec4 uHjul,uMatt,uDorr;uniform float uSnurr,uFart,uSpegel,uPod,uBroms,uGlod;\n' +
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
    'void main(){\n' +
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
    ' float hd=max(ruta(vec2(o.x-uDorr.y+.17-.29,o.y-yl-.055),vec2(.085,.013),.012),ruta(vec2(o.x-uDorr.x-.15,o.y-yl-.055),vec2(.085,.013),.012));float hk=kant(hd)*sida;farg=mix(farg,uLack*.55+.12,hk);\n' +
    // Svart plast nertill och runt hjulhusen
    ' float pl=kant(uMatt.z+(uMatt.w>1.5?.16:.075)-o.y);if(uMatt.w>1.5)pl=max(pl,kant(rh+.075-dh)*sida);else pl=max(pl,kant(rh+.018-dh)*sida*.9);\n' +
    // Fronten
    ' float yf=hojd-.12;vec2 q=vec2(abs(o.z),o.y);float ly=0.;\n' +
    ' if(o.x>uMatt.x*.62){\n' +
    '  float el=step(.5,uMatt.w)*step(uMatt.w,1.5);float ylj=uDorr.w;\n' +
    '  float gr=ruta(vec2(o.z,o.y-ylj+.21),vec2(uMatt.y*.6,mix(.105,.035,el)),.05);gr=max(gr,ruta(vec2(o.z,o.y-ylj+.35),vec2(uMatt.y*.78,.045),.04));\n' +
    '  float g=kant(gr)*fram;farg=mix(farg,vec3(.012)+.05*step(.5,fract(o.y*42.)),g);metall*=1.-g;glans*=1.-.5*g;\n' +
    '  float li=ruta(vec2(q.x-uMatt.y*.74,o.y-ylj-.06*(q.x/uMatt.y-.74)),vec2(uMatt.y*.27,.052),.04);float lk=kant(li)*smoothstep(.02,.2,N.x);\n' +
    '  farg=mix(farg,vec3(.03,.03,.05),lk);float led=kant(ruta(vec2(q.x-uMatt.y*.74,o.y-ylj-.022-.06*(q.x/uMatt.y-.74)),vec2(uMatt.y*.25,.013),.01));\n' +
    '  float pr=kant(.03-length(vec2(q.x-uMatt.y*.68,o.y-ylj+.018)))+kant(.03-length(vec2(q.x-uMatt.y*.82,o.y-ylj+.012)));\n' +
    '  glod+=lk*(led*vec3(3.4,3.5,4.2)+pr*vec3(3.,2.7,2.2));\n' +
    '  glod+=el*fram*linje(o.y-ylj-.02,.008)*vec3(1.8,2.2,2.8)*step(q.x,uMatt.y*.5);\n' +
    '  float sk=kant(ruta(vec2(o.z,o.y-ylj+.235),vec2(.25,.052),.012))*fram;farg=mix(farg,vec3(.8),sk);farg=mix(farg,vec3(.03,.1,.6),sk*step(o.z*-1.,-.215));farg*=1.-.8*sk*step(abs(o.z+.02),.18)*step(abs(o.y-ylj+.235),.024)*step(.35,fract(o.z*17.));metall*=1.-sk;\n' +
    ' }\n' +
    ' if(o.x<-uMatt.x*.8){\n' +
    '  float yb=hojd-.17;float bl=kant(ruta(vec2(q.x-uMatt.y*.55,o.y-yb),vec2(uMatt.y*.62,.042),.03))*smoothstep(0.05,.25,-N.x);\n' +
    '  farg=mix(farg,vec3(.22,.004,.012),bl);float bd=kant(ruta(vec2(o.z,o.y-yb),vec2(uMatt.y*1.1,.013),.01))*bl;glod+=bd*vec3(3.6,.16,.22)*(1.+uBroms*1.6)+bl*vec3(.5,.01,.03)*(1.+uBroms*3.);\n' +
    '  float sk=kant(ruta(vec2(o.z,o.y-yb+.19),vec2(.25,.052),.012))*bak;farg=mix(farg,vec3(.8),sk);farg*=1.-.8*sk*step(abs(o.z),.18)*step(abs(o.y-yb+.19),.024)*step(.35,fract(o.z*17.));\n' +
    '  float df=kant(ruta(vec2(o.z,o.y-uMatt.z-.17),vec2(uMatt.y*.7,.06),.04))*bak;farg=mix(farg,vec3(.015),df);metall*=1.-max(max(sk,df),bl);f=max(f,0.);\n' +
    ' }\n' +
    ' farg=mix(farg,vec3(.014,.012,.02),pl);metall*=1.-pl;glans*=1.-.75*pl;skrov=max(skrov,pl*.7);\n' +
    '}else if(id==1){\n' +
    ' if(gl_FrontFacing==(uSpegel>0.)){ut=vec4(.01,.01,.02,1);return;}\n' +
    ' float k=abs(vE.w),sida=smoothstep(.5,.72,abs(N.z)),lut=1.-smoothstep(.9,.985,k);\n' +
    ' float g1=kant(vE.y-.028)*kant(vE.z-.05-.045*lut)*sida;\n' +
    ' float g2=kant(vE.y-.03)*kant(.955-k)*(1.-sida)*kant(uMatt.y*.8-abs(o.z))*kant(k-.03);\n' +
    ' float gl=max(g1,g2);float st=max(max(linje(o.x-uDorr.y-.03,.04),linje(o.x-uDorr.x+.02,.028)),0.)*g1;\n' +
    ' float list=linje(vE.y-.02,.006)*sida;\n' +
    ' if(gl>.001){vec3 in_=mix(vec3(.055,.035,.09),vec3(.012,.01,.03),smoothstep(0.,.3,vE.y));in_+=vec3(.16,.07,.05)*exp(-vE.y*14.)*(1.-st);farg=mix(farg,in_*(1.-.75*st),gl);metall*=1.-gl;skrov*=1.-gl;glans=mix(glans,1.7-.5*st,gl);}\n' +
    ' else farg*=1.-.7*0.;farg=mix(farg,vec3(.6),list*.9);\n' +
    '}else if(id==2){farg=vec3(.012,.011,.018);metall=0.;glans=.08;skrov=.9;if(vE.y>5.5){float r=length(o.xy);farg*=1.+.9*linje(r-.86,.008);}\n' +
    '}else if(id==3){\n' +
    ' float r=length(o.xy),v=atan(o.y,o.x)-uSnurr,blur=clamp(uFart/16.,0.,.55);\n' +
    ' float e=abs(fract(v/6.2832*5.+.5)-.5)/5.*6.2832*r;float delad=abs(e-.075-.02*r);\n' +
    ' float ek=max(kant(.044-delad),kant(.17-r));ek=max(ek,kant(r-.615));float ske=.42;ek=mix(ek,max(ske,kant(.17-r)),blur*step(.17,r)*step(r,.615));\n' +
    ' farg=mix(vec3(.02,.018,.03),vec3(.5,.52,.62),ek);metall=ek*.9;glans=ek;skrov=.25;\n' +
    ' float sb=kant(.47-r)*kant(r-.2)*(1.-ek);farg=mix(farg,vec3(.16),sb*.8);float a=atan(o.y,o.x);float ok=sb*step(.5,sin(a+.5))*kant(r-.27);farg=mix(farg,vec3(.8,.05,.06),ok);\n' +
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

  var VAG_VS = '#version 300 es\nout vec2 vU;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vU=p;gl_Position=vec4(p,.9999,1);}';
  var VAG_FS = GEMENSAMT + 'in vec2 vU;out vec4 ut;uniform vec3 uHoger,uUpp,uFram;uniform vec2 uTan;uniform float uGatt,uTid,uLjus;uniform vec4 uSkugga[2];\n' +
    'float aa(float d,float w){return smoothstep(w,-w,d);}\n' +
    'vec3 himmel(vec3 d,float full){float e=d.y,az=atan(d.x,-d.z);\n' +
    'vec3 c=mix(vec3(2.3,.78,.3),vec3(1.25,.27,.36),smoothstep(0.,.06,e));c=mix(c,vec3(.42,.1,.5),smoothstep(.035,.14,e));c=mix(c,vec3(.1,.055,.3),smoothstep(.1,.24,e));c=mix(c,vec3(.03,.022,.13),smoothstep(.2,.5,e));\n' +
    'float s=max(dot(d,uSol),0.);float v=acos(min(s,1.));c+=vec3(1.5,.42,.12)*exp(-v*8.)*.9+vec3(1.6,.75,.25)*exp(-v*30.);\n' +
    'if(full<.5)return c;\n' +
    'c=mix(c,mix(vec3(4.2,1.15,.5),vec3(5.,2.9,.95),smoothstep(-.03,.04,e-uSol.y)),aa(v-.047,.0012));\n' +
    'float st=step(.9965,tal(floor(vec2(az*230.,e*230.))));c+=st*vec3(.8,.8,1.)*smoothstep(.09,.2,e)*(.55+.45*sin(uTid*2.+az*900.));\n' +
    'float mo=brus(vec2(d.x*8.+uTid*.006,e*62.+d.z*1.6))*.62+brus(vec2(d.x*21.+uTid*.01,e*130.-d.z*2.))*.38;mo=smoothstep(.53,.8,mo)*smoothstep(.028,.06,e)*smoothstep(.27,.12,e);c=mix(c,mix(vec3(2.4,.72,.42),vec3(.8,.18,.55),smoothstep(.05,.15,e)),mo*.75);\n' +
    'float w=fwidth(e)*.8;float m1=.03+.017*sin(az*6.+2.)+.011*sin(az*14.)+.005*sin(az*37.)+.003*sin(az*83.);c=mix(c,mix(vec3(.75,.24,.4),vec3(.42,.13,.36),clamp(e/m1,0.,1.)),aa(e-m1,w));\n' +
    // Staden vid viken
    'float cx=az*62.,ci=floor(cx),bh=(.012+.05*pow(tal(vec2(ci,3.)),1.6))*smoothstep(-1.5,-1.12,az)*smoothstep(-.62,-.8,az);float hb=aa(e-bh,w)*step(.05+.1*tal(vec2(ci,8.)),fract(cx))*step(.001,bh);vec2 fv=vec2(fract(cx)*6.,e*430.);\n' +
    'float ly=step(.52,tal(floor(fv)+ci*7.))*step(.3,fract(fv.x))*step(.35,fract(fv.y))*step(e,bh-.003);c=mix(c,mix(vec3(.2,.075,.27),vec3(.105,.045,.2),e/.05)+ly*vec3(1.8,1.05,.4),hb);\n' +
    'float m2=.013+.009*sin(az*4.+.6)+.006*sin(az*11.)+.002*sin(az*47.);c=mix(c,vec3(.17,.06,.24),aa(e-m2,w)*(1.-hb*.9));\n' +
    'return c;}\n' +
    'void main(){vec3 d=normalize(uFram+uHoger*vU.x*uTan.x+uUpp*vU.y*uTan.y);vec3 c;float al=1.;\n' +
    'if(d.y>0.)c=himmel(d,1.);else{\n' +
    ' float t=-uKam.y/d.y;vec2 p=uKam.xz+d.xz*t;float gx=p.x+uGatt,fz=t*t/uKam.y*.0016*uTan.y*1.6+.004,fx=fwidth(p.x)+.002;vec3 dis=himmel(vec3(d.x,.001,d.z),0.);\n' +
    ' float vag=aa(p.y-2.5,fz)*aa(-5.5-p.y,fz);\n' +
    // Asfalten: korn, hjulspår och kvällssolens strimma
    ' float ko=brus(vec2(gx,p.y)*24.)*exp(-t*.09)+brus(vec2(gx*.7,p.y*3.))*.6;vec3 as=vec3(.05,.042,.078)*(.72+.42*ko);as*=1.-.2*(exp(-pow((abs(p.y)-.78)/.24,2.))+exp(-pow((abs(p.y+3.5)-.78)/.24,2.)));\n' +
    ' vec3 r=vec3(d.x,-d.y,d.z);float sp=max(dot(normalize(r+vec3(0,.02,0)),uSol),0.);float fr=pow(1.-abs(d.y),6.);as+=himmel(normalize(vec3(d.x,max(.02,-d.y),d.z)),0.)*(.01+.065*fr)*(.6+.4*ko)+vec3(1.8,.6,.2)*pow(sp,70.)*.6*(.6+.4*ko);\n' +
    ' float li=aa(abs(p.y-2.15)-.065,fz)+aa(abs(p.y+5.15)-.065,fz);float dm=abs(mod(gx,9.)-1.7)-1.7;li+=aa(abs(p.y+1.75)-.07,fz)*aa(dm,fx);as=mix(as,vec3(.86,.74,.66),min(li,1.)*.85);\n' +
    // Marken bredvid
    ' float gn=brus(vec2(gx,p.y)*2.6)*.6+brus(vec2(gx,p.y)*13.)*.4*exp(-t*.05);vec3 gr=mix(vec3(.03,.024,.075),vec3(.11,.05,.13),gn);gr+=dis*.02;\n' +
    // Havet med solgatan
    ' float vg=brus(vec2(p.x*.55+uTid*.5,p.y*2.2-uTid*.3))+.5*brus(vec2(p.x*1.6-uTid*.7,p.y*6.));vec3 sj=mix(vec3(.26,.07,.36),dis*.6,pow(1.-abs(d.y),16.)*.95)*(.72+.3*vg);\n' +
    ' float az=atan(d.x,-d.z),as2=atan(uSol.x,-uSol.z);float sg=exp(-pow((az-as2)/(.035+abs(d.y)*.75),2.));sj+=vec3(3.2,1.75,.75)*sg*smoothstep(.72,1.12,vg)*1.1+vec3(1.,.42,.2)*sg*.35;\n' +
    ' float hav=aa(p.y+11.,fz*2.);vec3 mk=mix(gr,sj,hav);c=mix(mk,as,vag);al=mix(1.,mix(.86,.62,fr),vag*smoothstep(14.,8.,t));\n' +
    // Bilarnas skuggor och strålkastarnas ljus på vägen
    ' float sk=1.;for(int i=0;i<2;i++){vec4 b=uSkugga[i];vec2 a=abs(p-b.xy)-b.zw+.32;float q=length(max(a,0.))+min(max(a.x,a.y),0.);sk*=mix(.12,1.,smoothstep(-.12,.75,q));}c*=sk;al=mix(1.,al,smoothstep(0.,.5,sk+.35));\n' +
    ' vec2 h=p-uSkugga[0].xy-vec2(uSkugga[0].z,0.);float st=smoothstep(.0,1.3,h.x)*exp(-h.x*.16)*(exp(-pow((h.y-.55)/(.28+h.x*.2),2.))+exp(-pow((h.y+.55)/(.28+h.x*.2),2.)));c+=vec3(1.,.66,.36)*st*.17*uLjus*step(0.,h.x);\n' +
    ' c=mix(c,mix(dis*.5,vec3(.17,.06,.24),step(0.,d.z)*.85),(1.-exp(-t*.008))*(1.-hav*.85));\n' +
    '}\n' +
    // Räcket, lyktorna och granarna står i plan bortom vägen
    'if(abs(d.z)>.02){\n' +
    ' float t=((d.z<0.?-9.:8.)-uKam.z)/d.z;vec3 q=uKam+d*t;float gx=q.x+uGatt*1.,ci=floor(gx/5.5),h1=tal(vec2(ci,1.));float hh=2.1+2.7*h1,lx=(fract(gx/5.5)-.3-.4*tal(vec2(ci,5.)))*5.5;float w=fwidth(q.y)+.004;\n' +
    ' if(h1>.3&&q.y>-.4&&q.y<hh&&t<120.){float yy=(hh-q.y)/hh;float br=(yy*.62+.38*fract(yy*4.6)*yy)*.27*hh;float gm=aa(abs(lx)-br,w*1.2);gm*=exp(-max(0.,t-30.)*.02);vec3 gc=mix(vec3(.05,.026,.1),vec3(.62,.2,.22),smoothstep(br*.35,br,sign(uSol.x-d.x)*lx)*.55);c=mix(c,gc,gm);al=mix(al,1.,gm);}\n' +
    ' if(d.z<0.){t=(-6.7-uKam.z)/d.z;q=uKam+d*t;gx=q.x+uGatt;w=fwidth(q.y)+.003;float mx=mod(gx,19.)-9.5;float wx=fwidth(q.x)+.003;if(t<90.){float lp=aa(abs(mx)-.045,wx)*aa(q.y-2.65,w)*step(0.,q.y);c=mix(c,vec3(.035,.02,.07),lp);float kl=length(vec2(mx,q.y-2.75));c=mix(c,vec3(3.4,2.3,1.2),aa(kl-.15,w));c+=vec3(1.5,.75,.32)*exp(-kl*3.2)*.8;al=max(al,lp);}\n' +
    ' t=(-6.-uKam.z)/d.z;q=uKam+d*t;gx=q.x+uGatt;w=fwidth(q.y)+.003;if(t<160.){float ps=aa(abs(mod(gx,3.)-1.5)-.05,wx)*aa(q.y-.6,w)*step(0.,q.y);c=mix(c,vec3(.07,.045,.12),ps);float rk=aa(abs(q.y-.62)-.13,w);vec3 rf=mix(vec3(.16,.1,.24),vec3(1.05,.52,.42),smoothstep(.5,.72,q.y)-.75*exp(-pow((q.y-.62)/.03,2.)));c=mix(c,rf,rk);al=max(al,max(ps,rk));}}\n' +
    '}\n' +
    'c=ton(c);c*=1.-.16*dot(vU*vec2(.75,.8),vU*vec2(.75,.8));ut=vec4(c*al,al);}';

  var ROK_VS = '#version 300 es\nlayout(location=0) in vec4 aP;layout(location=1) in vec2 aQ;uniform mat4 uVP;uniform float uHojd;out vec2 vQ;void main(){vQ=aQ;gl_Position=uVP*vec4(aP.xyz,1);gl_PointSize=min(480.,aP.w*uHojd/gl_Position.w);}';
  var ROK_FS = '#version 300 es\nprecision mediump float;in vec2 vQ;out vec4 ut;void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);float a=smoothstep(1.,.1,r)*vQ.x;' +
    'vec3 c=vQ.y>1.5?vec3(1.,.72,.35):mix(mix(vec3(.5,.36,.62),vec3(1.,.8,.76),.5-.5*p.y),vec3(.95,.9,.95),vQ.y);if(vQ.y>1.5)a=smoothstep(1.,.3,r)*vQ.x;ut=vec4(c*a,vQ.y>1.5?0.:a);}';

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
  var SOL = normera([-.50, .052, -.86]);

  function program(namn, vs, fs) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) {
      var o = gl.createShader(s[0]); gl.shaderSource(o, s[1]); gl.compileShader(o); gl.attachShader(p, o); (p.delar = p.delar || []).push(o);
    });
    gl.linkProgram(p); P[namn] = p;
  }
  /** Läser av programmen först när de är klara, så att sidan aldrig står och väntar på dem. */
  function nerKlar(klar) {
    var ext = gl.getExtension('KHR_parallel_shader_compile'), alla = Object.keys(P);
    (function kolla() {
      if (dod) return;
      if (ext && alla.some(function (n) { return !gl.getProgramParameter(P[n], ext.COMPLETION_STATUS_KHR); })) { setTimeout(kolla, 30); return; }
      for (var i = 0; i < alla.length; i++) {
        var p = P[alla[i]];
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
          try { console.warn('CarAdvice: 3D-scenen kunde inte byggas', p.delar.map(function (d) { return gl.getShaderInfoLog(d); }).join(' ')); } catch (e) {}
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
      namn === 'stolpe' ? stolpe(new Nat(), 0, 0) : namn === 'laddplats' ? laddplats() : byggBil(BILAR[namn]));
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
  function anvandBil(kam, pod, ton) {
    var p = P.bil, u = p.u; gl.useProgram(p);
    gl.uniformMatrix4fv(u.uVP, false, kam.vp); gl.uniform3fv(u.uKam, kam.pos); gl.uniform3fv(u.uSol, SOL); gl.uniform3fv(u.uNyckel, kam.nyckel);
    gl.uniform1f(u.uPod, pod || 0); gl.uniform3fv(u.uTon, ton || [1, 1, 1]); gl.uniform1f(u.uGlod, 1); gl.uniform1f(u.uSpegel, 1);
    gl.uniform4f(u.uNav, 0, 0, 0, 0); gl.uniform4f(u.uPlats, 0, 0, 0, 0); gl.uniform1f(u.uSnurr, 0);
    return u;
  }
  /** En bil. lage: x, z, y (fjädring), nig (radianer), snurr och bak (hjulens vinklar), fart och broms. */
  function ritaBil(u, kat, l, spegel) {
    var m = BILAR[kat], h = m.hjul;
    gl.uniform1f(u.uSpegel, spegel ? -1 : 1);
    gl.uniform3fv(u.uLack, m.rgb || (m.rgb = lin(m.lack)));
    gl.uniform4f(u.uHjul, h[0], h[1], h[2], 0); gl.uniform4f(u.uMatt, m.L / 2, m.B, m.bas, m.suv ? 2 : m.el ? 1 : 0);
    gl.uniform4f(u.uDorr, m.dorr[0], m.dorr[1], m.dorr[2], kurva(m.topp, .97) - .1);
    gl.uniform1f(u.uFart, l.fart || 0); gl.uniform1f(u.uBroms, l.broms || 0);
    gl.uniform4f(u.uNav, 0, 0, 0, 0); gl.uniform4f(u.uPlats, l.x || 0, l.y || 0, l.z || 0, l.nig || 0);
    rita(hamta(kat));
    gl.uniform4f(u.uPlats, l.x || 0, 0, l.z || 0, 0);
    var hj = hamta('hjul');
    for (var i = 0; i < 4; i++) {
      gl.uniform1f(u.uSnurr, -((i < 2 ? l.bak : l.snurr) || 0) + (i % 2 ? 1 : 0));
      gl.uniform4f(u.uNav, h[i < 2 ? 0 : 1], h[2], (i % 2 ? -1 : 1) * (m.B - h[2] * .4), h[2]);
      rita(hj);
    }
    gl.uniform4f(u.uNav, 0, 0, 0, 0);
  }

  // Röken. Varje puff är en punkt som växer och stiger.
  var rokBuf = null, rokVao = null, rokData = new Float32Array(6 * 420);
  function ritaRok(kam, puffar, h) {
    if (!puffar.length) return;
    if (!rokVao) {
      rokVao = gl.createVertexArray(); rokBuf = gl.createBuffer(); gl.bindVertexArray(rokVao); gl.bindBuffer(gl.ARRAY_BUFFER, rokBuf);
      gl.bufferData(gl.ARRAY_BUFFER, rokData.byteLength, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16);
    }
    var n = Math.min(420, puffar.length);
    for (var i = 0; i < n; i++) { var p = puffar[i], k = p.liv / p.max; rokData.set([p.x, p.y, p.z, p.r, p.typ > 1 ? 1 - k : Math.min(1, k * 8) * (1 - k) * .42, p.typ], i * 6); }
    gl.useProgram(P.rok); gl.uniformMatrix4fv(P.rok.u.uVP, false, kam.vp); gl.uniform1f(P.rok.u.uHojd, h / kam.tan[1]);
    gl.bindVertexArray(rokVao); gl.bindBuffer(gl.ARRAY_BUFFER, rokBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, rokData, 0, n * 6);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.drawArrays(gl.POINTS, 0, n); gl.depthMask(true); gl.disable(gl.BLEND);
  }

  /** Kustvägen med bilar. bilar är [{kat, ...läge}], den första är huvudbilen. */
  function ritaVag(kam, b, h, bilar, gatt, tid, puffar) {
    borja(b, h);
    gl.clearColor(.17, .1, .24, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    var u = anvandBil(kam);
    // Först spegelbilden, sedan vägen halvt genomskinlig ovanpå, sedan bilarna. Det ger en blank asfalt utan extra ytor.
    bilar.forEach(function (l) { ritaBil(u, l.kat, l, true); });
    var v = P.vag.u; gl.useProgram(P.vag);
    gl.uniform3fv(v.uKam, kam.pos); gl.uniform3fv(v.uSol, SOL); gl.uniform3fv(v.uHoger, kam.r); gl.uniform3fv(v.uUpp, kam.u); gl.uniform3fv(v.uFram, kam.f);
    gl.uniform2fv(v.uTan, kam.tan); gl.uniform1f(v.uGatt, gatt % 6270); gl.uniform1f(v.uTid, tid % 1000); gl.uniform1f(v.uLjus, 1);
    var sk = [];
    for (var i = 0; i < 2; i++) { var l = bilar[i], m = l && BILAR[l.kat]; sk.push(l ? l.x || 0 : 900, l ? l.z || 0 : 0, m ? m.L / 2 : 1, m ? m.B : 1); }
    gl.uniform4fv(v.uSkugga, sk);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
    u = anvandBil(kam);
    bilar.forEach(function (l) { ritaBil(u, l.kat, l, false); });
    if (puffar) ritaRok(kam, puffar, h);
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

  /** Scenen under rubriken. Man kan dra den runt med pekaren. */
  function rubrikscen(ram) {
    var c = ny('ca-3d-scen'), s = { c: c, kat: valdKat(), ut: null, sen: 0, vrid: 0, fart: 0, x: 0, broms: 0, gatt: 0, sport: -16, vila: 7 };
    ram.appendChild(c);
    var drar = null;
    c.addEventListener('pointerdown', function (e) { drar = e.clientX; s.fart = 0; try { c.setPointerCapture(e.pointerId); } catch (x) {} c.classList.add('ca-3d-drar'); });
    c.addEventListener('pointermove', function (e) { if (drar === null) return; var d = (e.clientX - drar) * -.0085; drar = e.clientX; s.vrid += d; s.fart = d * 60; if (stilla()) enGang(); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { c.addEventListener(n, function () { drar = null; c.classList.remove('ca-3d-drar'); }); });
    s.rita = function (dt, tid) {
      var m = matt(c); if (!m) return;
      if (drar === null) { s.vrid += s.fart * dt; s.fart *= Math.exp(-dt * 2.6); }
      s.gatt += dt * 15; s.sen += dt;
      // Bilbytet: den gamla kör ifrån kameran och den nya kommer ikapp bakifrån
      if (s.ut) {
        s.ut.t += dt; var t = s.ut.t;
        if (t < .55) { s.x = 13 * t * t / .3025; s.broms = 0; }
        else { s.kat = s.ut.till; var r = Math.min(1, (t - .55) / .95), k = 1 - Math.pow(1 - r, 3); s.x = -15 * (1 - k); s.broms = r > .35 && r < .95 ? 1 : 0; if (r >= 1) { s.ut = null; s.x = 0; s.broms = 0; } }
      }
      s.sport += dt * 6.5; if (s.sport > 30) s.sport = -30 - 34;
      var vrid = .66 + Math.sin(s.sen * .19) * .34 + s.vrid, bh = m[0] / m[1], hj = tid * 15;
      var kam = kamera(vrid, .05 + .012 * Math.sin(s.sen * .13), 11.2 * Math.max(1, Math.pow(2.15 / bh, .7)), [bh > 2 ? .35 : .1, .93, 0], .163, bh);
      var bilar = [{ kat: s.kat, x: s.x, y: Math.sin(tid * 6.1) * .006 + Math.sin(tid * 2.3) * .005, nig: s.ut ? (s.ut.t < .55 ? .022 : s.broms * -.016) : Math.sin(tid * 1.7) * .0025, snurr: hj / .34 + s.x / .34, bak: hj / .34 + s.x / .34, fart: 14, broms: s.broms }];
      if (s.sport > -30 && !stilla()) bilar.push({ kat: 'sport', x: s.sport, z: -3.5, snurr: tid * 60, bak: tid * 60, fart: 20 });
      ritaVag(kam, m[0], m[1], bilar, s.gatt, tid); kopiera(c, m[0], m[1]);
    };
    s.byt = function (kat) {
      if (kat === (s.ut ? s.ut.till : s.kat)) return;
      if (stilla()) { s.kat = kat; return; }
      if (s.ut && s.ut.t < .55) s.ut.till = kat; else s.ut = { till: kat, t: s.ut ? .3 : 0 };
    };
    vakta(c, s); scener.push(s);
    return s;
  }

  /** Burnouten medan sökningen pågår. Förloppet kommer från caBurnLage, som även SVG-scenen läser. */
  function sokscen(ram) {
    var c = ny('ca-3d-scen'), s = { c: c, alltid: true, t: 0, gatt: 0, puffar: [], bak: 0, fram: 0, syns: true }, kat = valdKat(), m0 = BILAR[kat];
    var andra = Object.keys(KORT_TON).filter(function (k) { return k !== kat; }).map(function (k, i) { return { kat: k, x: 26 + i * 17, z: -3.5, snurr: 0, bak: 0, fart: 12 }; });
    var visare = ram.querySelector('.ca-varv-visare'), tal = ram.querySelector('.ca-varv-tal'), sist = -1;
    function slump(a, b) { return a + Math.random() * (b - a); }
    ram.querySelector('.ca-vag').insertBefore(c, ram.querySelector('.ca-varv'));
    s.rita = function (dt, tid) {
      if (!c.isConnected) { s.slut = true; return; }
      var m = matt(c); if (!m) return;
      s.t += dt;
      var l = window.caBurnLage(stilla() ? 2 : s.t), dx = l.fart * 13 * dt, i, p;
      s.gatt += dx; s.fram -= 0; s.fram += dx / m0.hjul[2]; s.bak += dx / m0.hjul[2] + l.spinn * 34 * dt;
      var skak = l.spinn * (1 - Math.min(1, l.fart / 2));
      if (!stilla()) {
        for (i = 0; i < 2; i++) {
          var antal = l.spinn * 62 * dt, n = Math.floor(antal) + (Math.random() < antal % 1 ? 1 : 0), sz = (i ? -1 : 1) * m0.B * .84;
          while (n-- > 0 && s.puffar.length < 400) s.puffar.push({ x: m0.hjul[0] - .1 + slump(-.15, .1), y: slump(.04, .2), z: sz + slump(-.12, .12), vx: slump(-3.6, -.5), vy: slump(.15, 1.1), vz: slump(-.5, .7), r: slump(.18, .34), v: slump(.65, 1.35), liv: 0, max: slump(1.3, 2.9), typ: Math.random() });
          if (l.spinn > .5 && Math.random() < dt * 30) s.puffar.push({ x: m0.hjul[0] - .15, y: .04, z: sz, vx: slump(-7, -3), vy: slump(.6, 2.4), vz: slump(-.6, .8), r: .045, v: 0, liv: 0, max: slump(.2, .45), typ: 2 });
        }
        for (i = s.puffar.length - 1; i >= 0; i--) { p = s.puffar[i]; p.liv += dt; if (p.liv > p.max) { s.puffar.splice(i, 1); continue; } p.vx *= 1 - .9 * dt; if (p.typ > 1) p.vy -= 7 * dt; p.x += p.vx * dt - dx; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.v * dt; }
      }
      andra.forEach(function (a) { a.x -= (l.fart * 13 - 11) * dt * .8; a.snurr = a.bak = tid * 30; if (a.x < -24) a.x += 68; if (a.x > 60) a.x -= 68; });
      var syn = andra.filter(function (a) { return a.x > -22 && a.x < 40; }).slice(0, 2);
      // Kameran sveper från bakhjulet till fronten under varje varv
      var v = -.42 + 1.0 * (.5 - .5 * Math.cos(s.t % 9 / 9 * Math.PI * 2)), bh = m[0] / m[1];
      var kam = kamera(v, .06, 10.6 * Math.max(1, Math.pow(2.15 / bh, .7)) + l.fart * .35, [-.45 + skak * slump(-.012, .012), .98 + skak * slump(-.012, .012), 0], .175, bh);
      ritaVag(kam, m[0], m[1], [{ kat: kat, x: 0, y: skak * slump(-.008, .012), nig: -l.lutning * .011 + skak * slump(-.004, .004), snurr: s.fram, bak: s.bak, fart: 12, broms: l.spinn > .4 && l.fart < 1 ? 1 : l.lutning > .4 ? 1 : 0 }].concat(syn), s.gatt, tid, s.puffar);
      kopiera(c, m[0], m[1]);
      if (visare) visare.setAttribute('transform', 'rotate(' + (-120 + 240 * l.varv).toFixed(1) + ' 40 40)');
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
    if (regel) regel.style.setProperty('--ca-tumme', bilder[kat]);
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
      '.ca-3d .ca-vag{--vs:1;height:312px;}.ca-3d .ca-vag .ca-vag-scen{display:none;}.ca-3d.ca-vagram{transform:none;}',
      '.ca-3d-scen{position:absolute;inset:0;display:block;width:100%;height:100%;cursor:grab;touch-action:pan-y;animation:ca-3d-in .7s ease-out both;}.ca-3d-drar{cursor:grabbing;}@keyframes ca-3d-in{from{opacity:0}}',
      '#ca-sok-scen .ca-3d-scen{cursor:default;pointer-events:none;}.ca-3d .ca-varv{width:96px;height:96px;filter:none;}',
      '#ca-hero .ca-3d.ca-vagram{border-radius:22px;box-shadow:0 0 0 1px rgba(255,214,170,.35),0 9px 0 #150d33,0 34px 60px -22px rgba(255,122,92,.6);}',
      // Kategorikorten: bilen står på en podie som sticker upp ur kortet
      '#ca-wrap .ca-3d-pa .ca-kat-panel .ca-chips{gap:14px;padding-top:12px;}',
      '#ca-wrap .ca-3d-pa .ca-kat-panel .ca-chip{overflow:visible;padding:0 0 12px;border-radius:18px;background:linear-gradient(180deg,color-mix(in srgb,var(--b) 74%,#150e38),#19113f 58%,#120c30);box-shadow:inset 0 1px 0 rgba(255,255,255,.22),inset 0 -1px 0 rgba(0,0,0,.3),0 7px 0 #0b0722,0 20px 24px -14px rgba(0,0,0,.7);}',
      '#ca-wrap .ca-3d-pa .ca-kat-panel .ca-chip .ca-chip-ikon{position:relative;padding:0!important;height:112px;margin:0 0 4px;background:none;opacity:1;overflow:visible;}',
      '.ca-3d-kort{position:absolute;left:-3%;top:-24px;width:106%;height:138px;pointer-events:none;transition:transform .35s cubic-bezier(.2,1.3,.4,1);}',
      '#ca-wrap .ca-3d-pa .ca-kat-panel .ca-chip:hover,#ca-wrap .ca-3d-pa .ca-kat-panel .ca-chip-aktiv{background:linear-gradient(180deg,color-mix(in srgb,var(--a) 34%,var(--b)),#33206f 60%,#22164f);}',
      '#ca-wrap .ca-3d-pa .ca-kat-panel .ca-chip-aktiv{box-shadow:inset 0 0 0 2px var(--a),inset 0 1px 0 rgba(255,255,255,.4),0 10px 0 #0b0722,0 26px 34px -12px var(--a);animation:none;}',
      '#ca-wrap .ca-3d-pa .ca-kat-panel .ca-chip-aktiv .ca-3d-kort,#ca-wrap .ca-3d-pa .ca-kat-panel .ca-chip:hover .ca-3d-kort{transform:translateY(-5px) scale(1.07);}',
      '#ca-wrap .ca-3d-pa .ca-kat-panel .ca-chip-txt{font-size:.95rem;font-weight:800;color:#fff;}#ca-wrap .ca-3d-pa .ca-kat-panel .ca-chip-hint{font-size:.78rem;color:#e0d9ff;}',
      '#ca-wrap .ca-3d-pa .ca-kat-panel .ca-chip-ikon svg.ca-3d-marke{position:absolute;right:7px;top:7px;width:38px;height:auto;aspect-ratio:54/30;transform:none;}',
      // Laddfrågan
      '#ca-hero.ca-3d-pa .ca-hoger .ca-chip:has(.ca-3d-sak){min-height:104px;padding:6px 14px 6px 6px;gap:8px;font-size:1.05rem;font-weight:800;border-radius:16px;background:linear-gradient(165deg,#3a2c78,#1b1342 70%);box-shadow:inset 0 1px 0 rgba(255,255,255,.2),0 7px 0 #0b0722;}',
      '#ca-hero.ca-3d-pa .ca-hoger .ca-chip:has(.ca-3d-sak) .ca-chip-ikon{animation:none;filter:none;opacity:1;transform:none;}.ca-3d-sak{display:block;width:116px;height:87px;transition:transform .3s cubic-bezier(.2,1.4,.4,1);}',
      '#ca-hero.ca-3d-pa .ca-hoger .ca-chip-aktiv:has(.ca-3d-sak){animation:none;color:#fff;background:linear-gradient(165deg,#7a3f9d,#3b2387 75%);box-shadow:inset 0 0 0 2px #7dffc6,inset 0 1px 0 rgba(255,255,255,.4),0 7px 0 #0b0722,0 18px 26px -12px rgba(125,255,198,.6);}#ca-hero.ca-3d-pa .ca-hoger .ca-chip:hover .ca-3d-sak,#ca-hero.ca-3d-pa .ca-hoger .ca-chip-aktiv .ca-3d-sak{transform:scale(1.07) translateY(-2px);}#ca-hero.ca-3d-pa .ca-hoger .ca-chip:active{transform:translateY(4px);}',
      // Budgetvägen med kantstenar, och bilen lite större
      '#ca-wrap .ca-3d-pa .ca-slider-track,#ca-wrap.ca-3d-pa .ca-slider-track,#ca-hero.ca-3d-pa .ca-slider-track{height:24px!important;margin:34px 0 16px!important;border-radius:9px!important;background:linear-gradient(180deg,#4a3f6b,#2a2147 30%,#1d1636)!important;box-shadow:inset 0 2px 0 rgba(255,255,255,.2),0 6px 0 #0b0722,0 16px 18px -8px rgba(0,0,0,.65)!important;}',
      '#ca-hero.ca-3d-pa .ca-slider-track::before{top:11px!important;}#ca-hero.ca-3d-pa #ca-slider-fill{height:24px!important;background-position:10px 11px,0 0!important;box-shadow:inset 0 2px 0 rgba(255,255,255,.45),0 6px 0 #6b1f4f!important;}',
      '#ca-hero.ca-3d-pa #ca-budget-slider{top:-20px!important;height:48px!important;}#ca-hero.ca-3d-pa #ca-budget-slider::-webkit-slider-thumb{width:84px!important;height:48px!important;background-size:84px 35px!important;background-position:50% 30%!important;}#ca-hero.ca-3d-pa #ca-budget-slider::-moz-range-thumb{width:84px!important;height:48px!important;background-size:84px 35px!important;background-position:50% 30%!important;}#ca-hero.ca-3d-pa .ca-slider-ticks{margin:0 42px!important;}',
      // Sökknappen: bilen står redo på den
      '#ca-hero.ca-3d-pa #ca-btn{position:relative;overflow:hidden;min-height:78px;border-radius:20px;font-size:1.3rem;letter-spacing:-.01em;text-shadow:0 2px 0 rgba(60,15,110,.55);background:linear-gradient(180deg,#d27bff,#9a4df5 42%,#6a34dd)!important;box-shadow:inset 0 2px 0 rgba(255,255,255,.55),inset 0 -14px 22px -12px rgba(30,5,90,.55),0 10px 0 #3c1580,0 32px 44px -16px rgba(168,85,247,.85)!important;}',
      '#ca-hero.ca-3d-pa #ca-btn::before{content:"";position:absolute;left:3.5%;top:50%;width:132px;height:55px;margin-top:-29px;background:var(--ca-3d-bil) 50%/contain no-repeat;transition:transform .5s cubic-bezier(.3,.9,.3,1);pointer-events:none;}#ca-hero.ca-3d-pa #ca-btn:hover::before,#ca-hero.ca-3d-pa #ca-btn:focus-visible::before{transform:translateX(26px);}#ca-hero.ca-3d-pa #ca-btn:active{transform:translateY(8px);box-shadow:inset 0 2px 0 rgba(255,255,255,.3),0 2px 0 #3c1580!important;}',
      // Panelerna och knapparna får tjocklek
      '#ca-hero.ca-3d-pa .ca-panel{border-radius:22px;background:linear-gradient(168deg,rgba(92,70,176,.62),rgba(30,21,72,.9) 62%);box-shadow:inset 0 1px 0 rgba(255,255,255,.26),inset 0 0 0 1px rgba(196,181,253,.06),0 10px 0 #0d0828,0 30px 40px -20px rgba(0,0,0,.8);}#ca-hero.ca-3d-pa .ca-form-rad{gap:28px 18px;margin-bottom:30px;}#ca-hero.ca-3d-pa .ca-panel>label,#ca-hero.ca-3d-pa .ca-panel .ca-field>label{font-size:1rem;font-weight:800;}',
      // Knapparna under Fler val
      '#ca-hero.ca-3d-pa #ca-fler .ca-chip{border-radius:15px;background:linear-gradient(165deg,#3a2c78,#1b1342 75%);box-shadow:inset 0 1px 0 rgba(255,255,255,.2),0 6px 0 #0b0722;color:#e9e4ff;margin-bottom:4px;}#ca-hero.ca-3d-pa #ca-fler .ca-chip:active{transform:translateY(4px);}#ca-hero.ca-3d-pa #ca-fler .ca-chip-aktiv{animation:none;color:#fff;background:linear-gradient(165deg,#ff9b73,#b8458f 55%,#6d35c4);box-shadow:inset 0 1px 0 rgba(255,255,255,.5),0 6px 0 #4a1650;}#ca-hero.ca-3d-pa .ca-hopfall-btn,#ca-hero.ca-3d-pa #ca-fler-btn{min-height:60px;border-radius:18px;background:linear-gradient(168deg,rgba(92,70,176,.62),rgba(30,21,72,.9) 70%);box-shadow:inset 0 1px 0 rgba(255,255,255,.26),0 8px 0 #0d0828;margin-bottom:26px;}',
      // Milmätaren: siffrorna sitter på trummor
      '#ca-hero.ca-3d-pa .ca-km-falt{height:66px;padding:0 16px 0 8px;border-radius:17px;background:linear-gradient(180deg,#5b4a92,#2b2057);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 7px 0 #0b0722;}#ca-hero.ca-3d-pa .ca-km-falt span{color:#fff;font-size:1.05rem;}',
      '#ca-wrap #ca-hero.ca-3d-pa .ca-km-falt #ca-km{width:150px;height:50px;padding:0 10px;border-radius:10px;color:#fff;font-size:1.9rem;letter-spacing:.06em;background:linear-gradient(180deg,rgba(0,0,0,.72),rgba(255,255,255,.14) 46%,rgba(255,255,255,.14) 54%,rgba(0,0,0,.72)),#17102f;box-shadow:inset 0 0 0 1px rgba(0,0,0,.6),0 1px 0 rgba(255,255,255,.2);}',
      '#ca-hero.ca-3d-pa .ca-km-val button{min-height:60px;border-radius:16px;font-size:1.02rem;background:linear-gradient(165deg,#3a2c78,#1b1342 75%);box-shadow:inset 0 1px 0 rgba(255,255,255,.2),0 7px 0 #0b0722;}#ca-hero.ca-3d-pa .ca-km-val button:active{transform:translateY(5px);}#ca-hero.ca-3d-pa .ca-km-val button[aria-pressed=true]{background:linear-gradient(165deg,#ff9b73,#b8458f 55%,#6d35c4);box-shadow:inset 0 1px 0 rgba(255,255,255,.5),0 7px 0 #4a1650,0 18px 24px -10px rgba(255,130,110,.6);}',
      '@media(max-width:640px){.ca-3d .ca-vag{height:224px;}.ca-3d .ca-varv{width:70px;height:70px;}#ca-wrap .ca-3d-pa .ca-kat-panel .ca-chips{gap:16px 10px;}#ca-wrap .ca-3d-pa .ca-kat-panel .ca-chip .ca-chip-ikon{height:84px;}.ca-3d-kort{height:108px;top:-20px;}#ca-hero.ca-3d-pa .ca-hoger .ca-chip:has(.ca-3d-sak){flex-direction:column;gap:2px;padding:8px 4px 10px;}.ca-3d-sak{width:104px;height:78px;}#ca-hero.ca-3d-pa #ca-btn{padding-left:104px;font-size:1.12rem;}#ca-hero.ca-3d-pa #ca-btn::before{width:92px;height:38px;margin-top:-20px;left:10px;}#ca-hero.ca-3d-pa .ca-km-val button{font-size:.92rem;}}',
      '@media(prefers-reduced-motion:reduce){.ca-3d-scen,.ca-3d-kort,.ca-3d-sak,#ca-hero.ca-3d-pa #ca-btn::before{animation:none!important;transition:none!important;}}'
    ].join('');
    (document.body || document.documentElement).appendChild(s);
  }

  var rubrik = null;
  function start() {
    var hero = document.getElementById('ca-hero'), ram = hero && hero.querySelector('.ca-rubrikrad .ca-vagram');
    if (!hero || !ram) return;
    css(); hero.classList.add('ca-3d-pa');
    ram.classList.add('ca-3d'); rubrik = rubrikscen(ram.querySelector('.ca-vag'));
    byggKort(); laddbilder(); sidbild(valdKat());
    window.caDrom3d.klar = true;
    if (window.caUpdateSliderFill) window.caUpdateSliderFill();
    if (window.ResizeObserver) new ResizeObserver(function () { kort.forEach(function (k) { k.ritad = false; k.vald = null; }); vack(); }).observe(hero);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) vack(); });
    vack();
  }
  /** Grafikkortet tog tillbaka ytan. SVG-scenerna tar över. */
  function ge_upp() {
    dod = true; window.caDrom3d.klar = false;
    var hero = document.getElementById('ca-hero'); if (!hero) return;
    hero.classList.remove('ca-3d-pa');
    Array.prototype.forEach.call(document.querySelectorAll('.ca-3d'), function (e) { e.classList.remove('ca-3d'); });
    Array.prototype.forEach.call(document.querySelectorAll('.ca-3d-scen'), function (e) { e.remove(); });
    if (window.caDromSvg) window.caDromSvg();
  }

  window.caDrom3d = {
    klar: false, BILAR: BILAR, byggBil: byggBil, kamera: kamera,
    byt: function (kat) { if (!this.klar || !BILAR[kat]) return; if (rubrik) rubrik.byt(kat); sidbild(kat); vack(); },
    sok: function (ram) { if (!this.klar) return null; ram.classList.add('ca-3d'); return sokscen(ram); }
  };

  // Ytan skapas när sidan har laddat klart och har en lucka. Mitt i laddningen är grafikprocessen
  // upptagen, och då fick sidan stå still i nästan en sekund och vänta på svaret.
  function starta() {
    gl = duk.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, failIfMajorPerformanceCaveat: true });
    if (!gl) return;
    duk.addEventListener('webglcontextlost', ge_upp);
    program('bil', BIL_VS, BIL_FS); program('vag', VAG_VS, VAG_FS); program('rok', ROK_VS, ROK_FS);
    nerKlar(start);
  }
  function lucka() { setTimeout(function () { if (window.requestIdleCallback) requestIdleCallback(starta, { timeout: 1500 }); else starta(); }, 250); }
  if (document.readyState === 'complete') lucka(); else window.addEventListener('load', lucka);
})();
