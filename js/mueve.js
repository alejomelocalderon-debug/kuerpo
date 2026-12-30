// Kuerpo: cómo se mueve la figura en cada ejercicio. El nombre debe ser igual al de js/plan.js.
// Medidas en metros: x adelante, y arriba, z hacia la derecha de la persona. k va de 0 (inicio) a 1 (punto de más esfuerzo).
// pose(k) devuelve: p cadera, inc inclinación del cuerpo (0 de pie, 90 boca abajo, -90 boca arriba), cur curva de la espalda,
// cab cabeza, m muñecas, codo y rod hacia dónde doblan, md dirección de las manos, pie { a: tobillo, d: dirección de la punta }.
// Todo va en pares [izquierda, derecha]. Con ciclo, k es el avance de la vuelta. T son los segundos de cada repetición.
(() => {
const G = Math.PI / 180, sen = a => Math.sin(a * G), cos = a => Math.cos(a * G);
const va = (a, b, k) => typeof a === 'number' ? a + (b - a) * k : Array.isArray(a) ? a.map((v, i) => va(v, b[i], k)) : a && typeof a === 'object' ? Object.fromEntries(Object.keys(a).map(c => [c, va(a[c], b[c], k)])) : a;
const paso = (x, a = 0, b = 1) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const par = (x, y, z) => [[x, y, -z], [x, y, z]];
const hom = (p, inc, l = .43) => [p[0] + l * sen(inc), p[1] + l * cos(inc)];
const cuelga = (p, inc, ang = 0, z = .22, l = .54) => { const h = hom(p, inc); return par(h[0] + l * sen(ang), h[1] - l * cos(ang), z); };
const plano = (x, z, y = 0) => ({ a: [x, y + .08, z], d: [1, 0, 0] });
const planos = (x, z = .11, y = 0) => [plano(x, -z, y), plano(x, z, y)];
// Pie apoyado en la punta: x es donde pisa y al, cuánto sube el talón
const punta = (x, z, al, y = 0) => ({ a: [x - .13 * cos(al) + .08 * sen(al), y + .13 * sen(al) + .08 * cos(al), z], d: [cos(al), -sen(al), 0] });
const ATRAS = par(-1, -.1, .35), ABAJO = par(-.15, -1, .3), FUERA = par(-.75, .1, .7);
// Pasos de varias posiciones: [[momento, pose], ...]
const pasos = l => k => { let i = 0; while (i < l.length - 2 && k >= l[i + 1][0]) i++; return va(l[i][1], l[i + 1][1], paso(k, l[i][0], l[i + 1][0])); };

// ---------- implementos ----------
const cubo = (o, s, c, r = 0, x) => ({ t: 'cubo', o, s, c, r, x });
const tubo = (a, b, r, c, x) => ({ t: 'tubo', a, b, r, c, x });
const bola = (o, r, c) => ({ t: 'bola', a: [o[0], o[1] - r, o[2]], b: o, r, c });
const mas = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const pesa = (o, e = [0, 0, 1], g = .055) => [tubo(mas(o, e, -.09), mas(o, e, .09), .014, 'metal'), tubo(mas(o, e, -.15), mas(o, e, -.075), g, 'goma'), tubo(mas(o, e, .075), mas(o, e, .15), g, 'goma')];
const pesas = e => J => J.agarre.flatMap(g => pesa(g, e));
const patas = (x, y, z, w, c = 'metal') => [-1, 1].flatMap(a => [-1, 1].map(b => tubo([x + a * w / 2, 0, z[0] + b * z[1]], [x + a * w / 2, y, z[0] + b * z[1]], .018, c)));
const banca = (x0, x1, y = .44, c = 'acolchado', w = .3) => [cubo([(x0 + x1) / 2, y - .035, 0], [x1 - x0, .07, w], c), ...patas((x0 + x1) / 2, y - .06, [0, w * .36], (x1 - x0) * .76)];
const silla = (x, lado = 1) => [cubo([x, .44, 0], [.42, .04, .42], 'madera'), ...patas(x, .43, [0, .18], .36, 'madera'), ...[-1, 1].map(z => tubo([x - .19 * lado, .44, .18 * z], [x - .21 * lado, .92, .18 * z], .018, 'madera')), cubo([x - .21 * lado, .8, 0], [.03, .2, .4], 'madera')];
const barraFija = (x, y, z = .62) => [tubo([x, y, -z], [x, y, z], .02, 'metal'), ...[-1, 1].map(s => tubo([x, 0, z * s], [x, y + .05, z * s], .03, 'tela'))];
// Marcas del piso que pasan hacia atrás para que se note el avance
const marcas = av => Array.from({ length: 7 }, (_, i) => { const x = ((i * .4 - av) % 2.8 + 2.8) % 2.8 - 1.4, l = Math.max(.02, 1 - Math.abs(x) / 1.4); return cubo([x, .004, 0], [.09, .006, .7 * l], 'goma', 0, 1); });
const juntas = J => mas(va(J.agarre[0], J.agarre[1], .5), [0, 0, 0]);

// ---------- familias de movimiento ----------
// Cuerpo recto del tobillo a la cabeza: be es el ángulo con el piso
const recto = (x, y, be, l = .845) => ({ p: [x + l * cos(be), y + l * sen(be), 0], inc: 90 - be });
const enPunta = (x, al = 78, z = .09) => [punta(x, -z, al), punta(x, z, al)];
const flexion = ({ y = 0, arriba = 19.5, abajo = 3, mx = 1.17, z = .27 }) => k => {
  const pie = enPunta(-.07), c = recto(pie[0].a[0], pie[0].a[1], va(arriba, abajo, k));
  return { ...c, cab: -8, m: par(mx, y + .055, z), md: par(1, -.05, .1), codo: par(-.8, .45, .6), rod: par(0, -1, 0), pie };
};
const fondo = k => { const y = va(.6, .36, k); return { p: [.2, y, 0], inc: va(-8, -2, k), m: par(0, .515, .2), md: par(1, -.5, 0), codo: par(-1, .15, .1), pie: planos(.76, .1), cab: 4 }; };
const sentadilla = (brazos, inc = 40) => k => { const p = [va(0, -.28, k), va(.922, .47, k), 0], i = va(3, inc, k); return { p, inc: i, cur: va(0, -8, k), cab: va(0, -14, k), rod: par(1, 0, .28), pie: [{ a: [0, .08, -.16], d: [1, 0, -.25] }, { a: [0, .08, .16], d: [1, 0, .25] }], ...brazos(p, i, k) }; };
const cintura = p => ({ m: par(p[0] + .06, p[1] + .13, .19), codo: par(-.45, 0, 1), md: par(.8, -.4, 0).map((v, i) => [v[0], v[1], i ? -.6 : .6]) });
const colgado = (y, extra = {}) => ({ p: [-.02, y, 0], inc: 0, m: par(0, 2.09, .24), md: par(0, 1, 0), codo: par(.1, -1, .8), ...extra });
const PARADO = { p: [0, .92, 0], inc: 2 };
const puente = ({ x = .43, y = 0, sube = 34, una, base = .11, cabeza = 1 }) => k => {
  const al = va(0, sube, k), s = [-.43, base], p = [s[0] + .43 * cos(al), s[1] + .43 * sen(al), 0], pie = planos(x, .1, y);
  if (y) pie.forEach(q => { q.d = [.35, 1, 0]; q.a[1] = y + .06; });
  if (una) { const a = va(24, sube, k); pie[1] = { a: [p[0] + .84 * cos(a), p[1] + .84 * sen(a), .1], d: [-.3, 1, 0] }; }
  return { p, inc: -90 - al, cab: al * cabeza, m: par(s[0] + .5, .05, .3), md: par(1, 0, 0), codo: par(-.3, -.2, .5), rod: par(.2, 1, 0), pie };
};
// Marcha: pisa adelante, el piso lo lleva atrás y vuelve por el aire
const zancada = (f, { l, alto, apoyo, talon = 40, y0 = 0, pend = 0 }) => {
  f = ((f % 1) + 1) % 1;
  if (f < apoyo) { const u = f / apoyo, x = va(l, -l, u); return punta(x + .13, 0, talon * paso(u, .55, 1) - 14 * (1 - paso(u, 0, .22)), y0 + (x + .13) * pend); }
  const u = (f - apoyo) / (1 - apoyo), x = va(-l, l, paso(u)) - (alto > .2 ? .42 * Math.sin(Math.PI * u) * (1 - u) : 0), al = va(talon + 45 * Math.sin(Math.PI * Math.min(1, u * 1.25)) * (alto > .2 ? 1 : .3), -14, paso(u, .2, 1));
  return punta(x + .13, 0, al, y0 + (x + .13) * pend + alto * Math.sin(Math.PI * Math.pow(u, .8)));
};
const marcha = o => k => {
  const pie = [zancada(k + .5, o), zancada(k, o)]; pie[0].a[2] = -.08; pie[1].a[2] = .08;
  const p = [o.cx ?? 0, o.cy + (o.bota ?? .015) * Math.cos(4 * Math.PI * (k - (o.fase ?? .02))), 0], h = hom(p, o.inc), s = Math.cos(2 * Math.PI * (k - .02));
  const m = [1, -1].map((q, i) => { const a = o.brazo * s * q, c = o.codo; return [h[0] + .29 * sen(a) + .26 * sen(a + c), h[1] - .29 * cos(a) - .26 * cos(a + c), (i ? 1 : -1) * .2]; });
  return { p, inc: o.inc, gir: -6 * s, cab: -o.inc * .6, m, pie, codo: par(-.7, -.7, .25) };
};
const trote = { l: .24, alto: .3, apoyo: .36, talon: 48, cy: .87, bota: -.03, fase: .18, inc: 8, brazo: 30, codo: 104 };
const pasoLargo = (k, brazos) => { // un paso completo hacia adelante con la pierna derecha
  const L = .8, s1 = paso(k, 0, .34), baja = paso(k, .12, .48), sube = paso(k, .56, .84), s2 = paso(k, .66, 1), av = L * k;
  const p = [va(0, .4, paso(k, -.1, .5)) + va(0, .4, paso(k, .5, 1)) - av, .925 - .41 * (baja - sube), 0];
  const iz = k < .66 ? punta(.13 - av, -.1, 62 * paso(k, .06, .36)) : punta(.13 + L * s2 - av, -.1, va(62, 0, s2), .12 * Math.sin(Math.PI * s2));
  return { p, inc: 4, rod: par(1, 0, 0), pie: [iz, plano(L * s1 - av, .1, .12 * Math.sin(Math.PI * s1))], ...brazos(p, 4) };
};
const pesoMuerto1 = k => {
  const inc = va(2, 80, k), p = [va(0, -.09, k), va(.925, .875, k), 0], a = va(6, 84, k), z = .1;
  return { p, inc, cab: -18 * k, m: cuelga(p, inc, 0, .2), codo: ATRAS, rod: par(1, 0, 0), pie: [plano(0, -.07), { a: [p[0] - .82 * sen(a), Math.max(.1, p[1] - .82 * cos(a)), z], d: [cos(a * 1.05), -sen(a * 1.05), 0] }] };
};
const escalador = k => { // las rodillas van al pecho por turnos
  const c = recto(-.02, .19, 19), s = paso(.5 + 1.1 * Math.sin(2 * Math.PI * k)), pie = [1 - s, s].map((u, i) => { const z = i ? .09 : -.09, q = punta(-.07, z, 78), al = 78 - 28 * u; return { a: [va(q.a[0], .64, u), va(q.a[1], .22, u) + .06 * Math.sin(Math.PI * u), z], d: [cos(al), -sen(al), 0] }; });
  return { ...c, p: [c.p[0], c.p[1] + .02, 0], cab: -10, m: par(1.2, .055, .22), md: par(1, -.05, 0), codo: ATRAS, rod: par(1, -.12, 0), pie };
};
const plancha = k => { const c = recto(-.015, .155, 8.2 + .5 * k), h = hom(c.p, c.inc); return { ...c, cab: -6, m: par(h[0] + .245, .05, .16), md: par(1, 0, -.1).map((v, i) => [1, 0, i ? -.25 : .25]), codo: par(0, -1, 0), rod: par(0, -1, 0), pie: enPunta(-.07) }; };
const press = (inc, p, ancho) => k => { const h = hom(p, inc), arr = 1 - k; return { p, inc, cab: 0, m: par(h[0] + va(.02, .1, k), h[1] + va(.53, .13, k), va(.13, .43, paso(k))), md: par(0, 1, 0), codo: par(.25, -1, .7), rod: par(.5, 1, .2), pie: planos(ancho, .2) }; };

// Sentado en una máquina con espaldar
const SENTADO = { p: [0, .56, 0], inc: -8, cab: 6, rod: par(.4, 1, .1), pie: planos(.4, .15) };
const asiento = () => [cubo([.04, .445, 0], [.42, .07, .38], 'acolchado'), cubo([-.2, .9, 0], [.08, .72, .34], 'acolchado', -8), tubo([.04, 0, 0], [.04, .42, 0], .04, 'metal'), tubo([-.45, .03, 0], [.3, .03, 0], .03, 'metal'), cubo([-.5, .8, 0], [.16, 1.6, .34], 'goma')];

// ---------- los ejercicios ----------
const FLEX = { mus: ['pecho', 'tríceps', 'hombros'], T: 3.4, vista: 28 };
const PIERNA = ['cuádriceps', 'glúteos'], ATRASP = ['glúteos', 'isquiotibiales'];
const PLANCHA = { mus: ['abdomen', 'lumbares', 'hombros'], T: 4, ritmo: [.5, 0, .5], vista: 24, pose: plancha };
const P_LATERAL = { mus: ['oblicuos', 'hombros', 'glúteos'], T: 4, ritmo: [.5, 0, .5], vista: 24, alto: 13, pose: k => {
  const be = 17.5 + 2 * k, c = recto(0, .13, be), h = hom(c.p, c.inc);
  return { ...c, tor: -90, m: [[h[0] + .03, .05, .25], [h[0] - .02, h[1] + .73, .01]], md: [[0, 0, 1], [0, 1, 0]], codo: [[0, -1, 0], [-1, 0, 0]], rod: par(0, 0, 0).map(() => [0, 0, 1]), pie: [{ a: [0, .055, .02], d: [0, 0, 1] }, { a: [.01, .15, -.02], d: [0, 0, 1] }] };
} };
const SENT = { mus: PIERNA, T: 3.6, vista: 38, pose: sentadilla((p, i, k) => ({ m: cuelga(p, i, va(8, 88, k), .17), codo: par(-.3, -1, .3) })) };
const ESCAL = { mus: ['abdomen', 'cuádriceps', 'hombros'], T: 1.1, ciclo: 1, vista: 26, pose: escalador };
const PM1 = { mus: ATRASP, T: 4, vista: 26, pose: pesoMuerto1 };

const X = {
  // En casa
  'Flexiones (inclinadas si eres principiante)': { ...FLEX, pose: flexion({}) },
  'Flexiones con pausa': { ...FLEX, T: 4.6, ritmo: [.32, .3, .26], pose: flexion({}) },
  'Fondos en silla': { mus: ['tríceps', 'hombros', 'pecho'], T: 3.2, vista: 34, pose: fondo, util: () => silla(-.22) },
  'Remo con mochila': { mus: ['espalda', 'bíceps'], T: 3, vista: 34, ritmo: [.34, .14, .4], puno: 1, pose: k => { const p = [-.2, .81, 0], h = hom(p, 52); return { p, inc: 52, cur: -4, cab: -14, m: par(va(h[0] + .04, .06, k), va(.55, .86, k), .12), md: par(0, -1, 0), codo: par(-1, .5, .45), pie: planos(0, .13) }; },
    util: J => { const g = juntas(J); return [cubo(mas(g, [0, -.2, 0]), [.2, .32, .3], 'tela'), cubo(mas(g, [.115, -.24, 0]), [.05, .18, .22], 'goma'), ...J.agarre.map(a => tubo(a, mas(a, [0, -.08, 0]), .02, 'goma')), tubo(J.agarre[0], J.agarre[1], .016, 'goma')]; } },
  'Superman en el piso': { mus: ['lumbares', 'glúteos', 'espalda'], T: 4, ritmo: [.26, .4, .24], vista: 24, pose: k => { const p = [0, .12, 0]; return { p, inc: 90, cur: va(0, -24, k), cab: va(-4, -10, k), m: par(va(.97, .9, k), va(.07, .46, k), .2), md: par(1, 0, 0), codo: par(0, -1, .3), rod: par(0, -1, 0), pie: [-1, 1].map(z => ({ a: [va(-.84, -.8, k), va(.08, .33, k), .1 * z], d: [-1, va(-.15, .2, k), 0] })) }; } },
  'Remo con toalla en la puerta': { mus: ['espalda', 'bíceps'], T: 3.2, ritmo: [.36, .12, .4], vista: -22, puno: 1, pose: k => { const c = recto(0, .08, va(119, 99, k)), h = hom(c.p, c.inc); return { ...c, cab: 8, m: par(va(h[0] + .5, h[0] + .2, k), 1.12, .1), md: par(1, 0, 0), codo: par(-1, -.35, .35), pie: planos(0, .1) }; },
    util: J => [cubo([.42, 1, 0], [.05, 2, .85], 'puerta'), bola([.37, 1.1, 0], .04, 'metal'), ...J.agarre.map(a => tubo(a, [.37, 1.1, 0], .022, 'tela'))] },
  'Sentadilla': SENT,
  'Zancada atrás': { mus: PIERNA, T: 3.4, alterna: 1, vista: 30, ritmo: [.42, .08, .4], pose: k => { const p = [va(0, -.3, k), va(.925, .5, k), 0]; return { p, inc: 4, ...cintura(p), rod: par(1, 0, 0), pie: [plano(0, -.1), punta(va(.13, -.6, paso(k, 0, .75)), .1, 58 * paso(k, 0, .7), .1 * Math.sin(Math.PI * paso(k, 0, .75)))] }; } },
  'Sentadilla búlgara en silla': { mus: PIERNA, T: 3.6, vista: 30, pose: k => { const p = [va(-.12, -.22, k), va(.84, .53, k), 0]; return { p, inc: va(6, 16, k), ...cintura(p), rod: [[1, 0, 0], [.5, -1, 0]], pie: [plano(.08, -.1), { a: [-.72, .54, .09], d: [-1, -.12, 0] }] }; }, util: () => silla(-.86) },
  'Puente de glúteo': { mus: ATRASP, T: 3.2, ritmo: [.34, .2, .36], vista: 28, pose: puente({}) },
  'Peso muerto a una pierna sin peso': PM1,
  'Puente a una pierna': { mus: ATRASP, T: 3.4, ritmo: [.34, .2, .36], vista: 28, pose: puente({ una: 1 }) },
  'Plancha': PLANCHA,
  'Plancha lateral': P_LATERAL,
  'Dead bug': { mus: ['abdomen'], T: 3.6, alterna: 1, vista: 30, alto: 16, ritmo: [.38, .12, .38], pose: k => { const s = [-.43, .11], a = 78 * k; return { p: [0, .11, 0], inc: -90, m: [[s[0], s[1] + .53, -.19], [s[0] - .53 * sen(a), s[1] + .53 * cos(a), .19]], md: [[0, 1, 0], [-sen(a), cos(a), 0]], codo: par(1, 0, .2), rod: par(-.2, 1, 0), pie: [{ a: [va(.41, .82, k), va(.54, .22, k), -.1], d: [.3, 1, 0] }, { a: [.41, .54, .1], d: [.3, 1, 0] }] }; } },
  'Jumping jacks': { mus: ['hombros', 'pantorrillas', 'cuádriceps'], T: 1.25, ciclo: 1, vista: 68, pose: f => { const k = .5 - .5 * Math.cos(2 * Math.PI * f), y = .07 * Math.pow(Math.sin(2 * Math.PI * f), 2), a = va(12, 168, k), p = [0, .9 - .05 * k + y, 0]; return { p, inc: 2, m: [-1, 1].map(z => [.05, p[1] + .43 - .53 * cos(a), z * (.185 + .53 * sen(a))]), md: [-1, 1].map(z => [0, -cos(a), z * sen(a)]), codo: par(-1, 0, 0), rod: par(1, 0, .2), pie: [-1, 1].map(z => ({ ...punta(.13, z * va(.08, .4, k), 12 + y * 420, y), d: [cos(12 + y * 420), -sen(12 + y * 420), .2 * z] })) }; } },
  'Mountain climbers': ESCAL,
  'Burpee sin salto': { mus: ['cuádriceps', 'pecho', 'abdomen'], T: 6, ciclo: 1, vista: 32, pose: (() => {
    const de = { cab: 0, codo: ATRAS, rod: par(1, -.05, .1) }, p0 = [0, .925, 0];
    const pie = { ...de, p: p0, inc: 2, m: cuelga(p0, 2, 4, .22), md: par(.05, -1, 0), pie: planos(0, .13) };
    const cuc = { ...de, p: [-.13, .44, 0], inc: 62, cab: -20, m: par(.36, .055, .22), md: par(1, -.05, 0), pie: [punta(.13, -.13, 38), punta(.13, .13, 38)] };
    const b = recto(-.865, .19, 19), ap = [punta(-.93, -.1, 78), punta(-.93, .1, 78)], pl = { ...cuc, ...b, cab: -8 };
    const medio = i => ({ ...cuc, p: [-.1, .5, 0], inc: 73, cab: -12, pie: i ? [cuc.pie[0], ap[1]] : [ap[0], cuc.pie[1]] });
    return pasos([[0, pie], [.18, cuc], [.24, cuc], [.36, medio(1)], [.46, { ...pl, pie: ap }], [.56, { ...pl, pie: ap }], [.67, medio(0)], [.78, cuc], [.93, pie], [1, pie]]);
  })() },
  // En el gimnasio
  'Press de pecho con mancuernas': { mus: ['pecho', 'tríceps', 'hombros'], T: 3.6, vista: 48, alto: 16, puno: 1, pose: press(-90, [0, .55, 0], .46), util: J => [...banca(-.78, .16), ...pesas([0, 0, 1])(J)] },
  'Press militar con mancuernas': { mus: ['hombros', 'tríceps'], T: 3.4, vista: 56, puno: 1, ritmo: [.36, .1, .42], pose: k => { const y = PARADO.p[1] + .43; return { ...PARADO, m: par(va(.08, .02, k), y + va(.1, .53, k), va(.36, .2, k)), md: par(0, 1, 0), codo: par(.3, -1, .6), rod: par(1, 0, 0), pie: planos(0, .14) }; }, util: pesas([0, 0, 1]) },
  'Press inclinado': { mus: ['pecho', 'hombros', 'tríceps'], T: 3.6, vista: 48, alto: 14, puno: 1, pose: press(-60, [0, .56, 0], .46), util: J => [cubo([-.35, .59, 0], [.78, .07, .3], 'acolchado', -30 + 60), cubo([.06, .41, 0], [.34, .07, .3], 'acolchado'), ...patas(.06, .4, [0, .11], .24), ...[-1, 1].map(z => tubo([-.62, 0, .13 * z], [-.5, .66, .08 * z], .018, 'metal')), tubo([-.62, .02, -.2], [-.62, .02, .2], .02, 'metal'), ...pesas([0, 0, 1])(J)] },
  'Jalón al pecho': { mus: ['espalda', 'bíceps'], T: 3.4, vista: 34, puno: 1, ritmo: [.36, .12, .42], pose: k => { const p = [0, .62, 0], i = va(-4, -14, k); return { p, inc: i, cab: -4, m: par(va(.08, .13, k), va(1.52, 1.06, k), .36), md: par(0, 1, 0), codo: par(-.2, -1, .3), pie: planos(.42, .12) }; },
    util: J => { const g = juntas(J); return [cubo([-.02, .48, 0], [.36, .07, .34], 'acolchado'), tubo([0, 0, 0], [0, .46, 0], .035, 'metal'), tubo([.27, .77, -.24], [.27, .77, .24], .045, 'acolchado'), tubo([.27, .77, 0], [.8, .77, 0], .02, 'metal'), cubo([.8, 1.03, 0], [.09, 2.06, .12], 'metal'), cubo([.8, .5, 0], [.16, .8, .26], 'goma'), cubo([.45, 2.06, 0], [.8, .07, .08], 'metal'), tubo([g[0], g[1], -.5], [g[0], g[1], .5], .015, 'blanco'), tubo(g, [.1, 2.04, 0], .007, 'blanco')]; } },
  'Remo en polea baja': { mus: ['espalda', 'bíceps'], T: 3.2, vista: 30, puno: 1, ritmo: [.36, .14, .4], pose: k => { const p = [0, .52, 0], i = va(12, -4, k), h = hom(p, i); return { p, inc: i, cab: -i * .6, m: par(va(h[0] + .48, .19, k), va(.78, .7, k), .06), md: par(1, -.05, 0), codo: par(-1, -.35, .3), rod: par(.2, 1, .1), pie: [-1, 1].map(z => ({ a: [.72, .3, .13 * z], d: [.35, 1, 0] })) }; },
    util: J => { const g = juntas(J); return [cubo([-.05, .4, 0], [.6, .07, .32], 'acolchado'), ...patas(-.05, .38, [0, .11], .44), cubo([.84, .31, 0], [.04, .34, .5], 'goma', 20), tubo([.2, .06, 0], [1.2, .06, 0], .03, 'metal'), cubo([1.25, .5, 0], [.12, 1, .3], 'goma'), tubo(J.agarre[0], J.agarre[1], .016, 'blanco'), tubo(g, [1.2, .72, 0], .007, 'blanco')]; } },
  'Remo con mancuerna': { mus: ['espalda', 'bíceps'], T: 3, vista: 26, puno: 0, ritmo: [.36, .12, .4], pose: k => { const p = [-.25, .885, 0]; return { p, inc: 80, cab: -14, gir: 0, m: [[.2, .5, -.17], [va(.2, -.02, k), va(.45, .83, k), .21]], md: [[1, -.1, 0], [0, -1, 0]], codo: [[-1, 0, -.2], [-.8, 1, .25]], rod: [[1, -.6, 0], [1, 0, 0]], pie: [{ a: [-.66, .5, -.09], d: [-1, -.12, 0] }, plano(-.32, .2)] }; },
    util: J => [cubo([-.2, .405, -.13], [1.15, .07, .3], 'acolchado'), ...patas(-.2, .38, [-.13, .11], .9), ...pesa(J.agarre[1], [1, 0, 0])] },
  'Sentadilla goblet': { mus: PIERNA, T: 3.6, vista: 38, puno: 1, pose: sentadilla((p, i) => { const h = hom(p, i, .33); return { m: par(h[0] + .24 * cos(i) + .02, h[1] - .24 * sen(i) + .02, .06), md: par(0, 1, 0), codo: par(0, -1, .25) }; }, 26), util: J => pesa(mas(juntas(J), [.02, 0, 0]), [0, 1, 0], .07) },
  'Prensa de piernas': { mus: PIERNA, T: 3.6, vista: 26, pose: k => { const l = va(.82, .5, k), p = [0, .42, 0]; return { p, inc: -48, cab: 14, m: par(.02, .4, .27), md: par(.6, -.6, 0), codo: par(-1, -.3, .5), rod: par(-1, 1, .25), pie: [-1, 1].map(z => ({ a: [l * .72, .42 + l * .69, .13 * z], d: [-.69, .72, 0] })) }; },
    util: (J, k) => { const l = va(.82, .5, k), c = [l * .72 + .062, .42 + l * .69 + .13, 0]; return [cubo([-.27, .52, 0], [.72, .08, .42], 'acolchado', 42), cubo([.02, .29, 0], [.34, .08, .42], 'acolchado', -8), cubo(c, [.52, .05, .56], 'goma', 46), ...[-1, 1].map(z => tubo([.15, .1, .34 * z], [1.05, .97, .34 * z], .025, 'metal')), ...[-1, 1].map(z => tubo([1.05, 0, .34 * z], [1.05, .97, .34 * z], .025, 'metal')), tubo([-.3, .03, 0], [1.05, .03, 0], .03, 'metal'), tubo([-.3, .03, 0], [-.3, .45, 0], .03, 'metal')]; } },
  'Zancadas con mancuernas': { mus: PIERNA, T: 3.6, alterna: 1, vista: 30, puno: 1, ritmo: [.42, .08, .4], pose: k => { const p = [va(0, .36, k), va(.925, .5, k), 0]; return { p, inc: 3, m: cuelga(p, 3, 0, .25), md: par(0, -1, 0), codo: ATRAS, pie: [punta(.13, -.1, 56 * k), plano(.74 * paso(k, 0, .75), .1, .1 * Math.sin(Math.PI * paso(k, 0, .75)))] }; }, util: pesas([1, 0, 0]) },
  'Peso muerto rumano': { mus: ATRASP, T: 3.8, vista: 34, puno: 1, pose: k => { const p = [va(0, -.27, k), va(.925, .81, k), 0], i = va(2, 68, k), h = hom(p, i); return { p, inc: i, cur: -3 * k, cab: -16 * k, m: par(h[0] + va(.12, .02, k), h[1] - .53, .2), md: par(0, -1, 0), codo: ATRAS, pie: planos(0, .11) }; }, util: pesas([0, 0, 1]) },
  'Hip thrust': { mus: ATRASP, T: 3.2, ritmo: [.34, .2, .36], vista: 30, puno: 1, pose: k => { const al = va(-34, 0, k), s = [-.5, .55], p = [s[0] + .43 * cos(al), s[1] + .43 * sen(al), 0]; return { p, inc: -90 - al, cab: va(10, 26, k), m: par(p[0] + .02, p[1] + .19, .19), md: par(.5, .1, 0).map((v, i) => [.3, .1, i ? -1 : 1]), codo: par(-.4, 0, .8), rod: par(.3, 1, .1), pie: planos(.34, .12) }; },
    util: J => { const c = J.cad.slice(12, 15), f = J.cad.slice(0, 3), o = mas(c, f, .17); return [cubo([-.68, .405, 0], [.34, .07, 1], 'acolchado'), ...patas(-.68, .38, [0, .4], .24), ...pesa(o, [0, 0, 1], .085)]; } },
  'Curl femoral en máquina': { mus: ['isquiotibiales', 'pantorrillas'], T: 3.2, ritmo: [.36, .1, .44], vista: 28, puno: 1, pose: k => { const a = va(4, 112, k), p = [0, .67, 0]; return { p, inc: 90, cab: -6, m: par(.56, .36, .2), md: par(.2, -1, 0), codo: par(-.4, -.3, 1), rod: par(-.05, -1, 0), pie: [-1, 1].map(z => ({ a: [-.43 - .415 * cos(a), .67 + .415 * sen(a), .09 * z], d: [-sen(a), -cos(a), 0] })) }; },
    util: (J, k) => { const a = va(4, 112, k), r = [-.43 - .36 * cos(a), .67 + .36 * sen(a), 0], e = [sen(a), cos(a), 0], o = mas(r, e, .085); return [cubo([.12, .515, 0], [1.02, .08, .42], 'acolchado'), ...patas(.12, .48, [0, .16], .8), tubo([o[0], o[1], -.2], [o[0], o[1], .2], .05, 'acolchado'), tubo([-.43, .56, -.24], [o[0], o[1], -.24], .02, 'metal'), tubo([o[0], o[1], -.25], [o[0], o[1], -.19], .02, 'metal'), tubo([.6, .3, -.26], [.6, .3, .26], .017, 'metal')]; } },
  'Pallof press': { mus: ['abdomen', 'oblicuos'], T: 3.8, ritmo: [.32, .22, .34], vista: 52, puno: 1, pose: k => ({ p: [-.03, .89, 0], inc: 2, m: par(va(.2, .53, k), 1.17, .035), md: par(1, 0, 0), codo: par(-.4, -.5, .9), pie: planos(0, .17) }),
    util: J => { const g = juntas(J); return [cubo([.1, .95, -.95], [.12, 1.9, .1], 'metal'), cubo([.1, .45, -1], [.3, .8, .16], 'goma'), bola([.1, 1.17, -.88], .045, 'blanco'), tubo(mas(g, [0, -.05, 0]), mas(g, [0, .05, 0]), .02, 'blanco'), tubo(g, [.1, 1.17, -.88], .008, 'blanco')]; } },
  'Elevación de rodillas': { mus: ['abdomen', 'antebrazos'], T: 3.2, ritmo: [.36, .12, .42], vista: 32, puno: 1, pose: k => colgado(1.14, { inc: va(0, -12, k), cur: va(0, 16, k), p: [va(-.02, .05, k), 1.14, 0], rod: par(1, .3, 0), pie: [-1, 1].map(z => ({ a: [va(-.02, .42, k), va(.31, .84, k), .08 * z], d: [.6, -.8, 0] })) }), util: () => barraFija(0, 2.15) },
  'Bicicleta estática': { mus: ['cuádriceps', 'glúteos', 'pantorrillas'], T: 1.1, ciclo: 1, vista: 24, puno: 1, pose: f => ({ p: [-.05, 1.0, 0], inc: 30, cur: 6, cab: -20, m: par(.56, 1.13, .2), md: par(.9, -.3, 0), codo: par(-.4, -1, .3), pie: [f + .5, f].map((q, i) => { const a = -360 * q; return { a: [.2 + .17 * cos(a) - .1, .32 + .17 * sen(a) + .1, i ? .11 : -.11], d: [1, -.22 + .2 * sen(a), 0] }; }) }),
    util: (J, f) => { const c = [.2, .32, 0], pe = [f + .5, f].map((q, i) => [c[0] + .17 * cos(-360 * q), c[1] + .17 * sen(-360 * q), i ? .07 : -.07]); return [cubo([-.07, .875, 0], [.27, .06, .17], 'goma'), tubo([-.06, .85, 0], [.06, .1, 0], .03, 'metal'), tubo([0, .5, 0], [.62, .42, 0], .035, 'tela'), tubo([.68, .1, 0], [.56, 1.1, 0], .03, 'metal'), tubo([.6, 1.12, -.24], [.6, 1.12, .24], .018, 'goma'), tubo([.66, .34, -.045], [.66, .34, .045], .25, 'goma'), tubo([.66, .34, -.05], [.66, .34, .05], .17, 'tela'), tubo([-.3, .03, 0], [.95, .03, 0], .03, 'metal'), tubo([-.3, .03, -.2], [-.3, .03, .2], .03, 'metal'), tubo([.95, .03, -.2], [.95, .03, .2], .03, 'metal'), tubo([c[0], c[1], -.03], [c[0], c[1], .03], .08, 'metal'), ...pe.flatMap((p, i) => [tubo([c[0], c[1], p[2] * .6], [p[0], p[1], p[2] * .6], .015, 'blanco'), cubo([p[0], p[1], p[2] * 1.55], [.1, .025, .08], 'metal')])]; } },
  'Caminadora inclinada': { mus: ['glúteos', 'pantorrillas', 'cuádriceps'], T: 1.25, ciclo: 1, vista: 26, pose: marcha({ l: .27, alto: .06, apoyo: .6, talon: 34, cy: 1.05, inc: 8, brazo: 24, codo: 34, y0: .17, pend: Math.tan(7 * G), bota: -.012, fase: .3 }),
    util: () => [cubo([.05, .135, 0], [1.65, .055, .56], 'goma', -7), ...[-1, 1].map(z => cubo([.05, .14, .31 * z], [1.68, .08, .06], 'metal', -7)), ...[-1, 1].map(z => tubo([.82, .2, .31 * z], [.72, 1.32, .31 * z], .028, 'metal')), cubo([.72, 1.34, 0], [.06, .28, .66], 'goma', -20), ...[-1, 1].map(z => tubo([.73, 1.18, .31 * z], [.36, 1.14, .31 * z], .02, 'metal')), cubo([.75, .1, 0], [.12, .2, .5], 'metal')] },
  'Remo ergómetro': { mus: ['espalda', 'cuádriceps', 'glúteos'], T: 2.8, ciclo: 1, vista: 26, puno: 1, pose: f => {
      // Al halar: piernas, torso, brazos. Al volver: brazos, torso, piernas.
      const e = (a, b, c, d) => f < .45 ? paso(f, a, b) : 1 - paso(f, c, d), pi = e(0, .3, .68, .97), to = e(.14, .38, .58, .82), br = e(.26, .44, .47, .64);
      const p = [va(.36, -.06, pi), .47, 0], i = va(26, -16, to), h = hom(p, i);
      return { p, inc: i, cur: va(6, 0, to), cab: -i * .6, m: par(h[0] + va(.52, .2, br), va(.77, .68, br), .13), md: par(1, 0, 0), codo: par(-1, -.35, .4), rod: par(-.1, 1, .1), pie: [-1, 1].map(z => ({ a: [.74, .27, .1 * z], d: [.6, .8, 0] })) };
    }, util: J => { const g = juntas(J), x = J.cad[12]; return [cubo([x, .345, 0], [.27, .05, .28], 'goma'), cubo([.1, .27, 0], [1.6, .06, .09], 'metal'), tubo([-.62, 0, -.15], [-.62, .27, 0], .022, 'metal'), tubo([-.62, 0, .15], [-.62, .27, 0], .022, 'metal'), cubo([.856, .25, 0], [.04, .32, .36], 'goma', 37), tubo([1.2, .36, -.07], [1.2, .36, .07], .3, 'goma'), tubo([1.2, .36, -.08], [1.2, .36, .08], .2, 'tela'), tubo([1.2, 0, -.22], [1.2, 0, .22], .03, 'metal'), tubo([g[0], g[1], -.22], [g[0], g[1], .22], .016, 'madera'), tubo(g, [1.08, .62, 0], .007, 'blanco')]; } },
  // En el parque
  'Flexiones en banca': { ...FLEX, pose: flexion({ y: .44, arriba: 42.5, abajo: 25, mx: 1.0, z: .25 }), util: () => [cubo([1.1, .405, 0], [.4, .07, 1.2], 'madera'), ...patas(1.1, .38, [0, .48], .26, 'cemento')] },
  'Fondos en banca': { mus: ['tríceps', 'hombros', 'pecho'], T: 3.2, vista: 34, pose: fondo, util: () => [cubo([-.17, .425, 0], [.4, .07, 1.3], 'madera'), ...patas(-.17, .4, [0, .52], .26, 'cemento')] },
  'Flexiones en el piso': { ...FLEX, pose: flexion({}) },
  'Remo invertido en barra baja': { mus: ['espalda', 'bíceps'], T: 3.2, ritmo: [.36, .12, .42], vista: 30, puno: 1, pose: k => { const be = va(11.5, 27, k), x = 1.2, y = .1, p = [x - .845 * cos(be), y + .845 * sen(be), 0]; return { p, inc: be - 90, cab: 6, m: par(.02, .89, .26), md: par(0, 1, 0), codo: par(.35, -1, .5), rod: par(0, 1, 0), pie: [-1, 1].map(z => ({ a: [x, y, .08 * z], d: [.25, 1, 0] })) }; }, util: () => barraFija(.02, .95, .6) },
  'Dominada asistida con banda': { mus: ['espalda', 'bíceps'], T: 3.8, ritmo: [.36, .1, .46], vista: 32, puno: 1, pose: k => { const y = va(1.14, 1.55, k), p = [va(-.13, -.2, k), y, 0]; return colgado(y, { p, inc: va(0, -8, k), cab: va(-4, -10, k), codo: par(.05, -1, .35), rod: par(1, 0, 0), pie: [{ a: [p[0] - .3, y - .6, -.09], d: [-.4, -1, 0] }, { a: [p[0] + .2, y - .76, .04], d: [1, -.1, 0] }] }); },
    util: J => { const t = J.pierna[1].m.slice(12, 15), b = mas(t, [.03, -.09, 0]); return [...barraFija(0, 2.15), ...[-1, 1].map(z => tubo(mas(b, [0, 0, .05 * z]), [0, 2.15, .03 * z], .014, 'tela')), tubo(mas(b, [0, 0, -.06]), mas(b, [0, 0, .06]), .016, 'tela')]; } },
  'Colgarse de la barra': { mus: ['antebrazos', 'espalda', 'hombros'], T: 4, ritmo: [.5, 0, .5], vista: 34, puno: 1, pose: k => colgado(1.13 + .035 * k, { rod: par(1, 0, 0), pie: [-1, 1].map(z => ({ a: [-.1 + .03 * k, .32 + .035 * k, .07 * z], d: [.7, -.7, 0] })) }), util: () => barraFija(0, 2.15) },
  'Step-up en banca': { mus: PIERNA, T: 3.6, vista: 32, ritmo: [.42, .1, .4], pose: k => { const p = [va(-.02, .36, paso(k, 0, .7)), va(.85, 1.335, paso(k, .1, 1)), 0], a = paso(k, .3, 1); return { p, inc: 14 * Math.sin(Math.PI * Math.min(1, k * 1.1 + .1)), m: cuelga(p, 6, 10, .22), codo: ATRAS, pie: [plano(.36, -.1, .42), k < .3 ? punta(-.05, .1, 50 * paso(k, 0, .3)) : punta(va(-.05, .49, paso(a, .35, 1)), .1, va(50, 0, paso(a, .5, 1)), va(0, .42, paso(a, 0, .7)) + .05 * Math.sin(Math.PI * a))] }; }, util: () => [cubo([.42, .385, 0], [.46, .07, 1.1], 'madera'), ...patas(.42, .36, [0, .44], .3, 'cemento')] },
  'Zancadas caminando': { mus: PIERNA, T: 2.8, ciclo: 1, alterna: 1, vista: 32, pose: k => pasoLargo(k, p => cintura(p)), util: (J, k) => marcas(.8 * k) },
  'Puente de glúteo en banca': { mus: ATRASP, T: 3.2, ritmo: [.34, .2, .36], vista: 28, pose: puente({ x: .52, y: .42, sube: 36 }), util: () => [cubo([.66, .385, 0], [.4, .07, 1], 'madera'), ...patas(.66, .36, [0, .4], .26, 'cemento')] },
  'Peso muerto a una pierna': PM1,
  'Saltos al banco bajos': { mus: ['cuádriceps', 'glúteos', 'pantorrillas'], T: 4.4, ciclo: 1, vista: 34, pose: (() => {
    const H = .3, X1 = .62, q = (p, inc, ang, pie, ab = .2) => ({ p, inc, cab: -inc * .4, m: cuelga(p, inc, ang, ab), codo: ATRAS, rod: par(1, 0, .15), pie });
    const abajo = q([0, .925, 0], 2, 4, planos(0, .13)), listo = q([-.24, .6, 0], 42, -48, planos(0, .13));
    const sale = q([.12, 1.0, 0], 14, 95, [punta(.13, -.13, 55, .02), punta(.13, .13, 55, .02)]), aire = q([.4, 1.12, 0], 24, 100, planos(.46, .13, .44));
    const cae = q([.4, .88, 0], 38, 70, planos(X1, .13, H)), arriba = q([X1, .925 + H, 0], 2, 4, planos(X1, .13, H));
    const baja1 = q([.3, .95, 0], 12, 14, [plano(X1, -.13, H), punta(.13, .13, 30)]), baja2 = q([.1, .9, 0], 8, 8, [plano(.34, -.13, .36), plano(0, .13)]);
    return pasos([[0, abajo], [.15, listo], [.19, listo], [.25, sale], [.32, aire], [.39, cae], [.44, cae], [.57, arriba], [.65, arriba], [.8, baja1], [.89, baja2], [.96, abajo], [1, abajo]]);
  })(), util: () => [cubo([.72, .15, 0], [.52, .3, .8], 'madera')] },
  'Escaladores': ESCAL,
  'Trote suave': { mus: ['cuádriceps', 'pantorrillas', 'glúteos'], T: .82, ciclo: 1, puno: 1, vista: 32, pose: marcha(trote), util: (J, k) => marcas(k * 1.2) },
  'Intervalos: 1 min rápido, 2 min suave': { mus: ['cuádriceps', 'isquiotibiales', 'pantorrillas'], T: .58, ciclo: 1, puno: 1, vista: 32, pose: marcha({ ...trote, l: .33, alto: .42, apoyo: .3, talon: 55, cy: .845, inc: 13, brazo: 42 }), util: (J, k) => marcas(k * 2) },
  'Subir escaleras': { mus: PIERNA.concat('pantorrillas'), T: 1, ciclo: 1, alterna: 1, vista: 26, pose: k => { // un escalón por repetición; la escalera baja mientras la persona sube
      const D = .29, A = .17, y0 = .34, s = paso(k, .02, .62), p = [va(-.02, D - .02, paso(k)) - D * k, y0 + .8 + va(0, A, paso(k, .1, .9)) - A * k, 0];
      const der = punta(va(-D, D, s) + .13 - D * k, .09, 46 * (1 - paso(s, 0, .8)), y0 + va(-A, A, paso(s, 0, .7)) + .07 * Math.sin(Math.PI * s) - A * k), h = hom(p, 10), c = Math.cos(Math.PI * k);
      return { p, inc: 10, cab: -4, m: [-1, 1].map(z => { const a = -24 * c * z; return [h[0] + .29 * sen(a) + .26 * sen(a + 50), h[1] - .29 * cos(a) - .26 * cos(a + 50), .22 * z]; }), codo: ATRAS, pie: [punta(.13 - D * k, -.09, 46 * paso(k, .5, 1), y0 - A * k), der] };
    }, util: (J, k) => Array.from({ length: 6 }, (_, i) => { const n = i - 2, y = Math.max(.01, .34 + .17 * (n - k)), a = Math.max(.01, i === 5 ? k : i === 0 ? 1 - k : 1), x = .29 * (n - k) + .1 + .145 * (i === 5 ? a - 1 : i === 0 ? 1 - a : 0); return cubo([x, y / 2, 0], [.29 * a, y, .85], 'cemento', 0, i === 5 || i === 0); }) },
  // Máquinas y mancuernas para los entrenos según el lugar. Van al final para no cambiar qué figura hace cada ejercicio de arriba.
  'Press de pecho en máquina': { mus: ['pecho', 'tríceps', 'hombros'], T: 3.4, vista: 44, alto: 12, puno: 1, ritmo: [.36, .1, .42], pose: k => { const h = hom(SENTADO.p, SENTADO.inc); return { ...SENTADO, m: par(h[0] + va(.16, .5, k), h[1] - .08, va(.36, .2, k)), md: par(1, 0, 0), codo: par(-.6, -.35, .8) }; },
    util: J => [...asiento(), ...J.agarre.flatMap((a, i) => { const z = i ? 1 : -1; return [tubo(mas(a, [0, -.08, 0]), mas(a, [0, .08, 0]), .02, 'goma'), tubo(mas(a, [0, .08, 0]), [-.3, 1.5, .4 * z], .022, 'metal')]; }), tubo([-.3, 1.5, -.42], [-.3, 1.5, .42], .03, 'metal')] },
  'Press de hombros en máquina': { mus: ['hombros', 'tríceps'], T: 3.4, vista: 44, alto: 12, puno: 1, ritmo: [.36, .1, .42], pose: k => { const h = hom(SENTADO.p, SENTADO.inc); return { ...SENTADO, m: par(h[0] + .1, h[1] + va(.08, .47, k), va(.36, .27, k)), md: par(0, 1, 0), codo: par(.2, -1, .6) }; },
    util: J => [...asiento(), ...J.agarre.flatMap((a, i) => { const z = i ? 1 : -1; return [tubo(mas(a, [-.09, 0, 0]), mas(a, [.08, 0, 0]), .02, 'goma'), tubo(mas(a, [-.09, 0, 0]), [-.36, 1.0, .4 * z], .022, 'metal')]; }), tubo([-.36, 1, -.42], [-.36, 1, .42], .03, 'metal')] },
  'Extensión de cuádriceps en máquina': { mus: ['cuádriceps'], T: 3.2, ritmo: [.36, .14, .42], vista: 30, puno: 1, pose: k => { const a = va(-6, 82, k); return { p: [0, .58, 0], inc: -14, cab: 8, m: par(.02, .57, .25), md: par(.3, -1, 0), codo: par(-1, -.1, .4), rod: par(.4, 1, 0), pie: [-1, 1].map(z => ({ a: [.43 + .415 * sen(a), .58 - .415 * cos(a), .09 * z], d: [cos(a), sen(a), 0] })) }; },
    util: (J, k) => { const a = va(-6, 82, k), o = [.43 + .34 * sen(a) + .085 * cos(a), .58 - .34 * cos(a) + .085 * sen(a), 0]; return [cubo([.1, .465, 0], [.52, .07, .4], 'acolchado'), cubo([-.24, .86, 0], [.08, .66, .36], 'acolchado', -14), ...patas(.08, .44, [0, .15], .4), tubo([o[0], o[1], -.2], [o[0], o[1], .2], .045, 'acolchado'), tubo([.43, .5, -.25], [o[0], o[1], -.25], .02, 'metal'), tubo([o[0], o[1], -.26], [o[0], o[1], -.19], .02, 'metal'), ...[-1, 1].map(z => tubo([-.1, .5, .25 * z], [.12, .5, .25 * z], .018, 'metal')), cubo([-.52, .5, 0], [.16, 1, .28], 'goma')]; } },
  'Press en el piso con mancuernas': { mus: ['pecho', 'tríceps', 'hombros'], T: 3.4, vista: 44, alto: 18, puno: 1, pose: k => { const p = [0, .11, 0], h = hom(p, -90); return { p, inc: -90, cab: 0, m: par(h[0] + va(.02, .1, k), h[1] + va(.53, .2, k), va(.13, .41, paso(k))), md: par(0, 1, 0), codo: par(.3, -1, .8), rod: par(.2, 1, .1), pie: planos(.43, .13) }; }, util: pesas([0, 0, 1]) },
  'Remo inclinado con mancuernas': { mus: ['espalda', 'bíceps'], T: 3, vista: 34, ritmo: [.34, .14, .4], puno: 1, pose: k => { const p = [-.2, .81, 0], h = hom(p, 52); return { p, inc: 52, cur: -4, cab: -14, m: par(va(h[0] + .04, .04, k), va(.55, .86, k), .22), md: par(0, -1, 0), codo: par(-1, .5, .3), pie: planos(0, .13) }; }, util: pesas([1, 0, 0]) },
  'Puente de glúteo con mancuerna': { mus: ATRASP, T: 3.2, ritmo: [.34, .2, .36], vista: 28, puno: 1, pose: k => { const q = puente({})(k), al = va(0, 34, k); return { ...q, m: par(q.p[0] - .2 * sen(al), q.p[1] + .2 * cos(al), .19), md: [-1, 1].map(z => [.2, .1, -z]), codo: par(-.4, 0, .8) }; },
    util: J => pesa(mas(J.cad.slice(12, 15), J.cad.slice(0, 3), .17), [0, 0, 1], .075) }
};
// Alterna una figura de mujer y una de hombre
Object.keys(X).forEach((n, i) => { X[n] = { ...X[n], ella: i % 2 === 0 }; });
window.KMUEVE = X;
})();
