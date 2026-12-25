// Kuerpo: dibuja en 3D la figura que muestra cada ejercicio. Los movimientos están en js/mueve.js.
// Todo se calcula en el celular (WebGL): no hay videos que descargar y funciona sin internet.
// Uso: <div class="ani" data-ej="Sentadilla"></div> y luego KANIMA.monta(contenedor). Sin WebGL, el recuadro se quita y queda el texto.
(() => {
// ---------- vectores ----------
const sum = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const res = (a, b) => sum(a, b, -1);
const pun = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const largo = a => Math.hypot(...a);
const uni = a => { const l = largo(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const G = Math.PI / 180;
// Matriz 4×4 por columnas a partir de tres ejes y un origen
const mat = (x, y, z, o) => [...x, 0, ...y, 0, ...z, 0, ...o, 1];
const por = (a, b) => { const r = Array(16).fill(0); for (let c = 0; c < 4; c++) for (let f = 0; f < 4; f++) for (let k = 0; k < 4; k++) r[c * 4 + f] += a[k * 4 + f] * b[c * 4 + k]; return r; };
const pto = (m, p) => [0, 1, 2].map(f => m[f] * p[0] + m[4 + f] * p[1] + m[8 + f] * p[2] + m[12 + f]);
const eje = (m, c) => m.slice(c * 4, c * 4 + 3);
// Giro del cuerpo: inclinación (0 de pie, 90 boca abajo, -90 boca arriba) y giro sobre su propio eje
const giro = (inc, tor = 0, o = [0, 0, 0]) => {
  const c = Math.cos(inc * G), s = Math.sin(inc * G), d = Math.cos(tor * G), e = Math.sin(tor * G);
  const X = [c, -s, 0], Y = [s, c, 0], Z = [0, 0, 1];
  return mat(sum(X.map(v => v * d), Z, -e), Y, sum(X.map(v => v * e), Z, d), o);
};

// ---------- esqueleto ----------
const MUSLO = .43, PIERNA = .42, BRAZO = .29, ANTE = .26;
// Codo o rodilla: dónde queda la articulación entre la raíz y el objetivo, doblando hacia «polo»
function dobla(raiz, meta, a, b, polo) {
  const v = res(meta, raiz), d0 = largo(v), dir = uni(v), d = Math.min(Math.max(d0, Math.abs(a - b) + .02), (a + b) * .9995);
  const q = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - q * q));
  const lado = uni(sum(polo, dir, -pun(polo, dir)));
  return { medio: sum(sum(raiz, dir, q), lado, h), fin: sum(raiz, dir, d), lado, falta: d0 - d };
}
// Hueso: matriz con Y a lo largo y X hacia «frente»
const hueso = (a, b, frente) => { const y = uni(res(b, a)), x = uni(sum(frente, y, -pun(frente, y))); return mat(x, y, cruz(x, y), a); };

function esqueleto(P, ella) {
  const hz = ella ? .165 : .185;
  const cad = giro(P.inc, P.tor, P.p);
  const pec = por(por(cad, giro(P.cur ?? 0, P.gir ?? 0, [0, .15, 0])), mat([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, -.15, 0]));
  const cab = por(pec, giro(P.cab ?? 0, 0, [.005, .52, 0]));
  const J = { cad, pec, cab, brazo: [], pierna: [], agarre: [], falta: 0 };
  for (const i of [0, 1]) {
    const z = i ? 1 : -1;
    const hom = pto(pec, [0, .43, hz * z]), b = dobla(hom, P.m[i], BRAZO, ANTE, P.codo?.[i] ?? [-1, 0, .3 * z]);
    const frente = b.lado.map(v => -v), fd = P.md?.[i] ? uni(P.md[i]) : uni(res(b.fin, b.medio));
    J.brazo.push({ a: hueso(hom, b.medio, frente), b: hueso(b.medio, b.fin, frente), m: hueso(b.fin, sum(b.fin, fd), Math.abs(fd[1]) > .7 ? frente : [0, 1, 0]) });
    J.agarre.push(sum(b.fin, fd, .06));
    const cadera = pto(cad, [0, 0, .09 * z]), pi = P.pie[i], k = dobla(cadera, pi.a, MUSLO, PIERNA, P.rod?.[i] ?? [1, 0, 0]);
    J.pierna.push({ a: hueso(cadera, k.medio, k.lado), b: hueso(k.medio, k.fin, k.lado), m: hueso(k.fin, sum(k.fin, pi.d), res(k.medio, k.fin)) });
    J.falta = Math.max(J.falta, k.falta);
  }
  return J;
}
// Cambia derecha por izquierda, para los ejercicios que alternan lado
const espejo = v => Array.isArray(v) && v.length === 3 && typeof v[0] === 'number' ? [v[0], v[1], -v[2]] : v;
function alReves(P) {
  const par = l => l && [l[1], l[0]].map(v => v && (v.a ? { a: espejo(v.a), d: espejo(v.d) } : espejo(v)));
  return { ...P, p: espejo(P.p), tor: -(P.tor ?? 0), gir: -(P.gir ?? 0), m: par(P.m), pie: par(P.pie), codo: par(P.codo), rod: par(P.rod), md: par(P.md) };
}

// ---------- músculos: en qué pieza están y en qué punto (x adelante, y a lo largo, z al lado) ----------
const MUS = {
  cuádriceps: ['muslo', [.09, .2, 0, .13]], isquiotibiales: ['muslo', [-.09, .22, 0, .12]], pantorrillas: ['pierna', [-.08, .12, 0, .1]],
  glúteos: ['torso', [-.13, -.03, .085, .1]], pecho: ['torso', [.13, .355, .085, .105]], espalda: ['torso', [-.12, .33, .1, .15]],
  abdomen: ['torso', [.12, .16, 0, .13]], oblicuos: ['torso', [.03, .16, .15, .1]], lumbares: ['torso', [-.11, .12, 0, .1]],
  hombros: ['brazo', [0, .02, 0, .1]], tríceps: ['brazo', [-.055, .16, 0, .09]], bíceps: ['brazo', [.055, .16, 0, .085]], antebrazos: ['ante', [0, .08, 0, .1]]
};

// ---------- formas: anillos [altura, fondo, ancho, desplazamiento] ----------
const FORMA = {
  torso: [[-.12, 0, 0, -.01], [-.105, .06, .085, -.01], [-.05, .105, .148, -.012], [.02, .106, .153, -.01], [.1, .09, .136, 0], [.16, .086, .13, .003], [.25, .1, .148, .005], [.34, .116, .17, .006], [.41, .104, .176, 0], [.455, .08, .15, -.004], [.485, .058, .09, -.006], [.51, .05, .056, 0], [.58, .047, .05, .006], [.62, 0, 0, .01]],
  brazo: [[-.062, 0, 0], [-.045, .036, .036], [0, .06, .06], [.06, .06, .058], [.12, .054, .052], [.2, .045, .042], [.29, .037, .036], [.32, .022, .022], [.33, 0, 0]],
  ante: [[-.038, 0, 0], [-.025, .026, .026], [.01, .038, .038], [.07, .042, .04], [.17, .032, .031], [.25, .026, .028], [.275, .015, .018], [.28, 0, 0]],
  mano: [[-.02, 0, 0], [-.005, .02, .025], [.035, .018, .04], [.08, .018, .043], [.125, .014, .036], [.15, 0, 0]],
  punio: [[-.02, 0, 0], [-.005, .022, .026], [.025, .036, .042], [.06, .042, .046], [.09, .034, .04], [.105, 0, 0]],
  muslo: [[-.08, 0, 0], [-.055, .06, .055], [0, .09, .085], [.08, .097, .09], [.19, .09, .083], [.21, .08, .075], [.32, .066, .062], [.42, .055, .053], [.46, .04, .04], [.48, 0, 0]],
  pierna: [[-.05, 0, 0], [-.03, .038, .038], [.01, .053, .05], [.07, .057, .053, -.01], [.14, .06, .054, -.017], [.24, .048, .044, -.01], [.34, .036, .034], [.42, .035, .034], [.44, 0, 0]],
  pie: [[-.075, 0, 0, -.04], [-.062, .028, .026, -.045], [-.02, .046, .038, -.033], [.03, .043, .042, -.037], [.09, .031, .047, -.049], [.14, .024, .044, -.056], [.175, .015, .03, -.062], [.188, 0, 0, -.064]],
  cabeza: [[-.005, 0, 0, .035], [.008, .04, .034, .032], [.045, .072, .058, .016], [.1, .092, .073, .006], [.155, .093, .075, 0], [.205, .068, .057, -.004], [.225, .03, .026, -.005], [.23, 0, 0, -.005]],
  bola: [[-1, 0, 0], ...[-.92, -.7, -.38, 0, .38, .7, .92].map(y => [y, Math.sqrt(1 - y * y), Math.sqrt(1 - y * y)]), [1, 0, 0]]
};
const LADOS = 22;
function malla(an) { // curva suave entre anillos y normales por diferencias
  const n = an.length, S = 3, filas = (n - 1) * S + 1;
  const en = t => {
    const i = Math.min(n - 2, Math.floor(t)), f = t - i, g = k => an[Math.max(0, Math.min(n - 1, k))];
    return [0, 1, 2, 3].map(c => {
      const [a, b, d, e] = [g(i - 1), g(i), g(i + 1), g(i + 2)].map(r => r[c] ?? 0);
      const v = b + .5 * f * (d - a + f * (2 * a - 5 * b + 4 * d - e + f * (3 * (b - d) + e - a)));
      return c === 1 || c === 2 ? Math.max(0, v) : v;
    });
  };
  const P = (u, v) => { const r = en(u), a = v / LADOS * 2 * Math.PI; return [r[3] + r[1] * Math.cos(a), r[0], r[2] * Math.sin(a)]; };
  const v = [], ix = [];
  for (let i = 0; i < filas; i++) for (let j = 0; j <= LADOS; j++) {
    const u = i / S, p = P(u, j), e = 1e-3, dentro = Math.min(Math.max(u, .06), n - 1.06);
    const N = uni(cruz(res(P(dentro + e, j), P(dentro - e, j)), res(P(dentro, j + .01), P(dentro, j - .01))));
    v.push(...p, ...N);
    if (i && j) { const a = i * (LADOS + 1) + j, b = a - LADOS - 1; ix.push(b - 1, b, a, b - 1, a, a - 1); }
  }
  return { v, ix };
}
function cubo() {
  const v = [], ix = [];
  for (const c of [0, 1, 2]) for (const s of [-1, 1]) {
    const N = [0, 0, 0]; N[c] = s; const b = v.length / 6;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0]; p[c] = s / 2; p[(c + 1) % 3] = i / 2; p[(c + 2) % 3] = j / 2; v.push(...p, ...N); }
    ix.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  return { v, ix };
}
function tubo() {
  const v = [], ix = [], n = 20;
  for (let j = 0; j <= n; j++) { const a = j / n * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); v.push(c, 0, s, c, 0, s, c, 1, s, c, 0, s); if (j) { const b = j * 2; ix.push(b - 2, b, b + 1, b - 2, b + 1, b - 1); } }
  for (const y of [0, 1]) { const b = v.length / 6; v.push(0, y, 0, 0, y * 2 - 1, 0); for (let j = 0; j <= n; j++) { const a = j / n * 2 * Math.PI; v.push(Math.cos(a), y, Math.sin(a), 0, y * 2 - 1, 0); if (j) ix.push(b, b + j, b + j + 1); } }
  return { v, ix };
}

// ---------- dibujo ----------
const VS = `attribute vec3 p;attribute vec3 n;uniform mat4 A,B,V;uniform float som;varying vec3 l,N,w;
void main(){float k=smoothstep(.04,.27,p.y);mat4 M=A*(1.-k)+B*k;vec4 q=M*vec4(p,1.);l=p;N=mat3(M)*n;
if(som>0.)q=vec4(q.x-q.y*.22,.006,q.z-q.y*.16,1.);w=q.xyz;gl_Position=V*q;}`;
const FS = `precision highp float;uniform vec3 c0,c1,c2,ojo;uniform vec2 corte;uniform vec4 mu[4];uniform float fza,som;uniform vec4 suelo;varying vec3 l,N,w;
void main(){
if(som>0.){float f=1.-smoothstep(.55,1.,length((w.xz-suelo.xy)/suelo.zw));gl_FragColor=som>1.5?vec4(vec3(.10*f),.10*f):vec4(0.,0.,0.,.42*f);return;}
vec3 b=l.y<corte.x?c0:l.y<corte.y?c1:c2;float m=0.;
for(int i=0;i<4;i++)if(mu[i].w>0.){vec3 d=vec3(l.xy,mu[i].z>0.?abs(l.z):l.z)-mu[i].xyz;d.y*=.62;m=max(m,1.-smoothstep(.55,1.,length(d)/mu[i].w));}
b=mix(b,vec3(1.,.2,.06),m*fza);
vec3 n=normalize(N),v=normalize(ojo-w);float k=max(0.,dot(n,normalize(vec3(.45,.8,.62)))),h=.5+.5*n.y,r=pow(1.-max(0.,dot(n,v)),3.);
vec3 c=b*(.36+.24*h+.62*k)+b*m*fza*.22+vec3(.75,.95,.85)*r*.34*(.35+.65*h);
c+=pow(max(0.,dot(n,normalize(normalize(vec3(.45,.8,.62))+v))),28.)*.10;gl_FragColor=vec4(c,1.);}`;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const COL = Object.fromEntries(Object.entries({ lima: '#dff52e', short: '#2f6a52', tenis: '#f4f7f2', media: '#e9efe9', metal: '#a9b8b0', goma: '#3a4a43', madera: '#c98d54', tela: '#3fa9ff', acolchado: '#46705f', puerta: '#d9c3a0', blanco: '#eef3ee', cemento: '#8fa39a' }).map(([k, v]) => [k, hex(v)]));
const GENTE = [{ piel: hex('#c98a62'), pelo: hex('#4a2c1c') }, { piel: hex('#9c623f'), pelo: hex('#2b1c16') }]; // ella y él

let gl, lz, U, M, listo = false;
const LADO_MAX = 1100;
function prepara() {
  lz ??= Object.assign(document.createElement('canvas'), { width: 16, height: 16 });
  gl = lz.getContext('webgl', { antialias: true, alpha: true, stencil: true, powerPreference: 'low-power' });
  if (!gl) return false;
  const pr = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(pr, x); }
  gl.bindAttribLocation(pr, 0, 'p'); gl.bindAttribLocation(pr, 1, 'n');
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false;
  gl.useProgram(pr);
  U = Object.fromEntries(['A', 'B', 'V', 'som', 'c0', 'c1', 'c2', 'ojo', 'corte', 'mu', 'fza', 'suelo'].map(n => [n, gl.getUniformLocation(pr, n)]));
  M = {};
  const formas = { cubo: cubo(), tubo: tubo() };
  for (const k in FORMA) formas[k] = malla(FORMA[k]);
  for (const k in formas) {
    const v = gl.createBuffer(), i = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, v); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(formas[k].v), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(formas[k].ix), gl.STATIC_DRAW);
    M[k] = { v, i, n: formas[k].ix.length };
  }
  gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1);
  gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return true;
}

// Piezas de un cuadro: [forma, matriz, colores, cortes, músculos, matriz 2]
const LEJOS = [9, 9];
function piezas(J, util, mus, ella) {
  const g = GENTE[ella ? 0 : 1], s = g.piel, L = [], de = k => mus.filter(m => MUS[m][0] === k).map(m => MUS[m][1]);
  const an = ella ? .93 : 1, ancho = m => [...m.slice(0, 8), ...m.slice(8, 11).map(v => v * an), ...m.slice(11)];
  L.push(['torso', ancho(J.cad), [COL.short, COL.lima, s], [.035, .478], de('torso'), ancho(J.pec)]);
  for (const b of J.brazo) L.push(['brazo', b.a, [COL.lima, s, s], [.14, 9], de('brazo')], ['ante', b.b, [s, s, s], LEJOS, de('ante')], [J.puno ? 'punio' : 'mano', b.m, [s, s, s], LEJOS, []]);
  for (const p of J.pierna) L.push(['muslo', p.a, [COL.short, s, s], [.2, 9], de('muslo')], ['pierna', p.b, [s, COL.media, s], [.32, 9], de('pierna')], ['pie', p.m, [COL.tenis, COL.tenis, COL.tenis], LEJOS, []]);
  const bola = (o, r, c) => L.push(['bola', por(J.cab, mat([r[0], 0, 0], [0, r[1], 0], [0, 0, r[2]], o)), [c, c, c], LEJOS, []]);
  L.push(['cabeza', J.cab, [s, s, s], LEJOS, []]);
  bola([-.02, .142, 0], [.088, .1, .084], g.pelo);
  bola([.098, .09, 0], [.014, .018, .012], s);
  for (const z of [-1, 1]) { bola([.088, .115, .03 * z], [.007, .011, .008], g.pelo); bola([.004, .1, .076 * z], [.018, .026, .01], s); }
  if (ella) { bola([-.115, .2, 0], [.045, .045, .042], g.pelo); }
  for (const u of util) {
    const c = COL[u.c]; let m;
    if (u.t === 'cubo') { const r = giro(u.r ?? 0); m = mat(eje(r, 0).map(v => v * u.s[0]), eje(r, 1).map(v => v * u.s[1]), eje(r, 2).map(v => v * u.s[2]), u.o); }
    else { const d = res(u.b, u.a), h = hueso(u.a, u.b, Math.abs(uni(d)[0]) > .9 ? [0, 1, 0] : [1, 0, 0]), l = largo(d); m = mat(eje(h, 0).map(v => v * u.r), d, eje(h, 2).map(v => v * u.r), u.a); if (!l) continue; }
    L.push([u.t, m, [c, c, c], LEJOS, []]);
  }
  return L;
}

// ---------- un instante del ejercicio ----------
const suave = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
function instante(E, t, alterna = true) {
  const rep = Math.floor(t / E.T), f = t / E.T - rep;
  let k = f;
  if (!E.ciclo) { const [a, b, c] = E.ritmo ?? [.4, .1, .36]; k = f < a ? suave(f / a) : f < a + b ? 1 : 1 - suave((f - a - b) / c); }
  let P = E.pose(k);
  if (E.alterna && alterna && rep % 2) P = alReves(P);
  const J = esqueleto(P, E.ella);
  J.puno = E.puno;
  return { P, J, k, util: E.util ? E.util(J, k, P) : [] };
}

// ---------- cámara: encuadra todo el recorrido del ejercicio ----------
const FOV = Math.tan(13 * G);
function camara(E, giroX, asp) {
  if (!E.puntos) {
    E.puntos = [];
    for (let i = 0; i < 14; i++) {
      const { J, util } = instante(E, (i / 14) * E.T, false), pon = (p, r) => E.puntos.push([p, r]);
      pon(pto(J.cab, [0, .12, 0]), .14); pon(eje(J.cad, 3), .16);
      for (const b of [...J.brazo, ...J.pierna]) { pon(eje(b.b, 3), .07); pon(eje(b.m, 3), .08); pon(pto(b.m, [0, .15, 0]), .05); }
      for (const u of util) if (!u.x) u.t === 'cubo' ? [-1, 1].forEach(a => [-1, 1].forEach(b => [-1, 1].forEach(c => pon(sum(u.o, pto(giro(u.r ?? 0), [a * u.s[0] / 2, b * u.s[1] / 2, c * u.s[2] / 2])), 0)))) : (pon(u.a, u.r), pon(u.b, u.r));
    }
  }
  const y = (E.vista + giroX) * G, i = (E.alto ?? 9) * G;
  const atras = [Math.sin(y) * Math.cos(i), Math.sin(i), Math.cos(y) * Math.cos(i)], der = [Math.cos(y), 0, -Math.sin(y)], arr = cruz(atras, der);
  let q = [9, -9, 9, -9, -9];
  for (const [p, r] of E.puntos) { const a = pun(p, der), b = pun(p, arr); q = [Math.min(q[0], a - r), Math.max(q[1], a + r), Math.min(q[2], b - r), Math.max(q[3], b + r), Math.max(q[4], pun(p, atras))]; }
  const cx = (q[0] + q[1]) / 2, cy = (q[2] + q[3]) / 2, d = Math.max((q[3] - q[2]) / 2, (q[1] - q[0]) / 2 / asp) * 1.07 / FOV + q[4] * .8;
  const ojo = sum(sum(der.map(v => v * cx), arr, cy), atras, d);
  const n = .3, f = 30, pr = [1 / FOV / asp, 0, 0, 0, 0, 1 / FOV, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0];
  const ver = [der[0], arr[0], atras[0], 0, der[1], arr[1], atras[1], 0, der[2], arr[2], atras[2], 0, -pun(der, ojo), -pun(arr, ojo), -pun(atras, ojo), 1];
  const xs = E.puntos.map(p => p[0][0]), zs = E.puntos.map(p => p[0][2]), m = l => [Math.min(...l), Math.max(...l)], [x0, x1] = m(xs), [z0, z1] = m(zs);
  return { V: por(pr, ver), ojo, suelo: [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2 + .55, (z1 - z0) / 2 + .55] };
}

function pinta(ctx, E, t, giroX) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  if (lz.width < W || lz.height < H) { lz.width = Math.max(lz.width, W); lz.height = Math.max(lz.height, H); }
  const { J, util, k } = instante(E, t), L = piezas(J, util, E.mus, E.ella), C = camara(E, giroX, W / H);
  gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
  gl.uniformMatrix4fv(U.V, false, C.V); gl.uniform3fv(U.ojo, C.ojo); gl.uniform4fv(U.suelo, C.suelo);
  gl.uniform1f(U.fza, E.ciclo ? .85 : .5 + .42 * k);
  const una = ([forma, a, col, corte, mu, b]) => {
    const m = M[forma]; gl.bindBuffer(gl.ARRAY_BUFFER, m.v); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.uniformMatrix4fv(U.A, false, a); gl.uniformMatrix4fv(U.B, false, b ?? a);
    gl.uniform3fv(U.c0, col[0]); gl.uniform3fv(U.c1, col[1]); gl.uniform3fv(U.c2, col[2]); gl.uniform2fv(U.corte, corte);
    const v = new Float32Array(16); mu.slice(0, 4).forEach((x, i) => v.set(x, i * 4)); gl.uniform4fv(U.mu, v);
    gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
  };
  // piso, sombra (el esténcil evita que se sume donde se cruzan dos piezas) y figura
  gl.enable(gl.BLEND); gl.depthMask(false);
  gl.uniform1f(U.som, 2); una(['cubo', mat([C.suelo[2] * 2, 0, 0], [0, .001, 0], [0, 0, C.suelo[3] * 2], [C.suelo[0], 0, C.suelo[1]]), [COL.goma, COL.goma, COL.goma], LEJOS, []]);
  gl.disable(gl.DEPTH_TEST); gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
  gl.uniform1f(U.som, 1); L.forEach(una);
  gl.disable(gl.STENCIL_TEST); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
  gl.uniform1f(U.som, 0); L.forEach(una);
  ctx.clearRect(0, 0, W, H); ctx.drawImage(lz, 0, lz.height - H, W, H, 0, 0, W, H);
}

// ---------- recuadros en la página ----------
const vistas = new Set();
const calma = matchMedia('(prefers-reduced-motion: reduce)');
let rueda = 0, ojo;
const mueve = () => { if (!rueda && listo) rueda = requestAnimationFrame(cuadro); };
function cuadro(ahora) {
  rueda = 0;
  const dlg = document.querySelector('dialog[open]');
  let sigue = false;
  for (const v of vistas) {
    if (!v.el.isConnected) { ojo.unobserve(v.el); vistas.delete(v); continue; }
    if (!v.cerca || document.hidden || (dlg && !dlg.contains(v.el))) { v.antes = 0; continue; }
    const r = Math.min(2, devicePixelRatio || 1), W = Math.min(LADO_MAX, Math.round(v.el.clientWidth * r)), H = Math.min(LADO_MAX, Math.round(v.el.clientHeight * r));
    if (!W || !H) continue;
    if (v.cv.width !== W || v.cv.height !== H) { v.cv.width = W; v.cv.height = H; v.sucio = true; }
    if (v.anda) { if (v.antes) v.t += Math.min(.1, (ahora - v.antes) / 1000); v.antes = ahora; sigue = true; } else v.antes = 0;
    if (v.anda || v.sucio) { pinta(v.ctx, v.E, v.t, v.giro + (v.anda ? Math.sin(v.t * .5) * 5 : 0)); v.sucio = false; }
  }
  if (sigue) mueve();
}
const RELOJ = {}; // cada ejercicio sigue donde iba cuando la pantalla se vuelve a pintar
function arma(el) {
  const n = el.dataset.ej, E = window.KMUEVE?.[n];
  if (!E || !listo) return el.remove();
  const cv = document.createElement('canvas'), b = document.createElement('button');
  cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', `Animación de ${n}`);
  b.type = 'button'; b.className = 'aniB';
  el.replaceChildren(cv, b);
  // Con «reducir movimiento» empieza quieta, en el punto de más esfuerzo
  const { t, giro, anda } = RELOJ[n] ?? { t: calma.matches ? E.T * (E.ritmo?.[0] ?? .4) : 0, giro: 0, anda: !calma.matches };
  const v = RELOJ[n] = { t, giro, anda };
  Object.assign(v, { el, cv, E, ctx: cv.getContext('2d'), cerca: false, sucio: true, antes: 0 });
  const boton = () => { b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${v.anda ? 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' : 'M8 5l11 7-11 7z'}" fill="currentColor"/></svg>`; b.setAttribute('aria-label', v.anda ? 'Pausar animación' : 'Ver animación'); };
  b.addEventListener('click', () => { v.anda = !v.anda; boton(); v.sucio = true; mueve(); }); boton();
  let x0 = null;
  cv.addEventListener('pointerdown', e => { x0 = e.clientX; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (x0 === null) return; v.giro -= (e.clientX - x0) * .6; x0 = e.clientX; v.sucio = true; mueve(); });
  for (const f of ['pointerup', 'pointercancel']) cv.addEventListener(f, () => { x0 = null; });
  vistas.add(v); ojo.observe(el);
}
function monta(raiz = document) {
  raiz.querySelectorAll('.ani[data-ej]').forEach(el => { if (!el.firstChild) arma(el); });
  mueve();
}
try { listo = prepara(); } catch (e) { listo = false; }
if (listo) {
  ojo = new IntersectionObserver(es => { for (const e of es) for (const v of vistas) if (v.el === e.target) { v.cerca = e.isIntersecting; v.sucio = true; } mueve(); }, { rootMargin: '40px' });
  document.addEventListener('visibilitychange', mueve);
  document.addEventListener('close', () => { for (const v of vistas) v.sucio = true; mueve(); }, true);
  addEventListener('resize', mueve);
  // El celular puede quitarle la memoria gráfica a la página: se vuelve a preparar cuando la devuelve
  lz.addEventListener('webglcontextlost', e => { e.preventDefault(); listo = false; });
  lz.addEventListener('webglcontextrestored', () => { listo = prepara(); for (const v of vistas) v.sucio = true; mueve(); });
}
const lista = l => l.join(', ').replace(/, ([^,]*)$/, (_, u) => (/^h?i/.test(u) ? ' e ' : ' y ') + u);
window.KANIMA = { monta, musculos: n => { const E = window.KMUEVE?.[n]; return E ? lista(E.mus) : ''; }, instante, pinta, get listo() { return listo; } };
})();
