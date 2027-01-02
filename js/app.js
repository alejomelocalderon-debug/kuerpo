// Kuerpo: la app del miembro (app.html).
{
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const api = window.KAPI, CFG = window.KUERPO, D = window.KDIA, P = window.KPLAN, R = P.R, N = window.KNIVEL;
const hoy = api.hoyISO();
const lunes0 = (new Date().getDay() + 6) % 7; // 0 = lunes
const ic = n => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const num = (v, d = 1) => Number(v).toLocaleString('es-CO', { maximumFractionDigits: d });
const fecha = (s, o) => new Date(s + 'T12:00').toLocaleDateString('es-CO', o);
const mayus = s => s.replace(/^./, c => c.toUpperCase());
const dias = n => n === 1 ? '1 día' : n + ' días';
const DL = ['L', 'M', 'X', 'J', 'V', 'S', 'D'], DN = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const COM = [['desayuno', 'Desayuno'], ['almuerzo', 'Almuerzo'], ['cena', 'Cena'], ['snack', 'Snack']];
const toast = t => { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => $('toast').classList.remove('on'), 2600); };
const leer = (k, v) => { try { return JSON.parse(localStorage.getItem(k)) ?? v; } catch (e) { return v; } };
const poner = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

let S = {};                       // sesión, perfil, plan, registros y medidas
let pend = { logs: {}, meas: {} }; // lo marcado que aún no sube a la base de datos
const puede = f => N.puede(S.sub?.plan, f);
const porSubir = () => Object.keys(pend.logs).length + Object.keys(pend.meas).length + (pend.plan ? 1 : 0);
let dia = { cups: 0, meals: [false, false, false, false], ex: false, hb: false, mn: false };

// ---------- guardar (primero en el celular, luego en la base de datos) ----------
const copiar = () => CFG.MUESTRA || poner(api.COPIA, { S, pend, cuando: Date.now() });
let subiendo = false, otra = false, subirT;
const subir = async () => {
  if (api.enConsulta(S.sub)) return; // la base de datos no recibe nada hasta que se reactive
  if (subiendo) { otra = true; return; }
  subiendo = true; otra = false;
  let ok = true;
  try {
    for (const [d, v] of Object.entries(pend.logs)) { await api.saveLog(d, v.datos, v.puntaje); if (pend.logs[d] === v) delete pend.logs[d]; }
    for (const [d, v] of Object.entries(pend.meas)) { await api.saveMeasure(d, v.peso, v.cintura); if (pend.meas[d] === v) delete pend.meas[d]; }
    const pl = pend.plan;
    if (pl) { await api.savePlan(pl.mes, pl); if (pend.plan === pl) delete pend.plan; }
  } catch (e) { ok = false; }
  subiendo = false;
  copiar();
  $('sinRed').hidden = ok;
  if (otra && ok) subir();
};
const guardarDia = () => {
  const antes = D.racha(S.logs), v = { datos: { ...dia, meals: [...dia.meals] }, puntaje: D.puntaje(dia, S.plan) };
  S.logs = S.logs.filter(l => l.dia !== hoy).concat({ dia: hoy, ...v });
  pend.logs[hoy] = v;
  copiar();
  clearTimeout(subirT); subirT = setTimeout(subir, 500);
  pintarHoy(); pintarProgreso();
  if (D.racha(S.logs) > antes) {
    const c = document.querySelector('.racha'); c.classList.remove('sube'); void c.offsetWidth; c.classList.add('sube');
    navigator.vibrate?.(60);
    toast(`Día cumplido. Tu racha va en ${dias(D.racha(S.logs))}`);
  }
};
const guardarPlan = p => { S.plan = pend.plan = p; copiar(); subir(); };
addEventListener('online', subir);

// ---------- modo consulta: se ve todo, no se registra nada nuevo ----------
const CONSULTA = {
  pago: ['Tu cuenta está en modo consulta', 'No hemos recibido el pago de la renovación. Puedes ver tu plan y tu progreso, pero no registrar nada nuevo. Cambia tu tarjeta en Hotmart y la cuenta se abre sola cuando se confirme el pago.', 'miembros.html#cuenta', 'Ver mi estado de cuenta'],
  contrato: ['Falta firmar tu contrato', 'Puedes ver tu plan y tu progreso. Para volver a registrar, firma el contrato. Toma dos minutos.', 'contrato.html', 'Leer y firmar']
};
const avisoConsulta = () => {
  const [t, p, a, b] = CONSULTA[S.sub.estado];
  hoja(t, S.sub.invitado ? '<p>Hay algo pendiente con el plan de tu grupo. Puedes ver tu plan y tu progreso, pero no registrar nada nuevo. Avísale a quien lo contrató.</p>' : `<p>${p}</p><a class="btn ancho" href="${a}">${b}</a>`);
};
const REGISTRAN = '#heroEj,#aMas,#aMenos,.marca,.check,#mente,[data-calma],[data-ya],#ajuste,#checkin,#fPeso button,#gMas';
document.addEventListener('click', e => { if (api.enConsulta(S.sub) && e.target.closest(REGISTRAN)) { e.preventDefault(); e.stopPropagation(); avisoConsulta(); } }, true);
$('consulta').addEventListener('click', avisoConsulta);

// ---------- lo que abre cada plan ----------
const CANDADO = {
  guiado: ['Entreno guiado', 'Serie por serie, con cronómetro y descansos. La pantalla te dice qué sigue.'],
  mercado: ['Lista de mercado', 'Todo lo que usan tus recetas de la semana, agrupado y listo para ir marcando.'],
  cambiar: ['Cambiar esta receta', '¿No te gusta un plato? Lo cambias por otro de tu plan con un toque.'],
  calma: ['Módulo de sueño y estrés', 'Cinco pausas guiadas para dormir mejor y bajar el ritmo, cuando las necesites.'],
  informe: ['Informe de tus últimos 90 días', 'Qué estás cumpliendo, qué se te dificulta y cuál es tu mejor día de la semana.']
};
const candado = f => `<div class="candado"><div><h3>${CANDADO[f][0]}</h3><p>${CANDADO[f][1]}</p></div>${CFG.MUESTRA ? `<button class="btn sm" data-demo="${N.planPara(f).toLowerCase()}">Probarlo en ${N.planPara(f)}</button>` : `<a class="btn sm" href="miembros.html#cuenta">Disponible en ${N.planPara(f)}</a>`}</div>`;

// ---------- navegación ----------
const ir = t => {
  if (!document.querySelector(`section[data-p="${t}"]`)) t = 'hoy';
  document.querySelectorAll('section[data-p]').forEach(s => s.hidden = s.dataset.p !== t);
  for (const b of $('nav').children) b.dataset.t === t ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  history.replaceState(null, '', '#' + t);
  scrollTo(0, 0);
  if (t === 'progreso') pintarPeso();
};
$('nav').addEventListener('click', e => { const b = e.target.closest('button'); if (b) ir(b.dataset.t); });
addEventListener('hashchange', () => S.plan && ir(location.hash.slice(1)));

const hoja = (titulo, html) => { $('hojaT').textContent = titulo; $('hojaC').innerHTML = html; if (!$('hoja').open) $('hoja').showModal(); $('hoja').scrollTop = 0; };
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { if (e.target === d && d.id === 'hoja' || e.target.closest('[data-cierra]')) d.close(); });

// ---------- Hoy ----------
const baseMenu = () => Math.min(21, D.semana() * 7);
const receta = (d, k) => R[S.plan.comidas[baseMenu() + d][k]];
const FOTO_S = { A: 'flexiones', B: 'abdominales', T: 'flexiones', P: 'esterilla', C: 'correr' };
const fotoSes = s => `img/${(s?.lugar ?? S.plan.entreno.lugar) === 'gym' ? 'mancuernas' : FOTO_S[s?.tipo ?? s?.clave] ?? 'correr'}.jpg`;
// Lo que respondió antes de entrenar (dia.en) manda sobre la sesión del plan
const sesHoy = () => dia.en ? P.paraHoy(S.plan, dia.en, D.semana()) : D.sesionDeHoy(S.plan);

function pintarHoy() {
  const pl = S.plan, p = D.puntaje(dia, pl), n = D.racha(S.logs), mejor = Math.max(D.mejorRacha(S.logs), n), listo = p >= D.META;
  $('nRacha').textContent = n;
  $('tRacha').textContent = n === 1 ? 'día de racha' : 'días de racha';
  $('mRacha').textContent = !n ? 'Hoy es un buen día para empezar' : !listo ? 'Cumple hoy y súmale uno' : n >= mejor ? 'Es tu mejor racha' : `Tu récord es ${dias(mejor)}`;
  const pt = Object.fromEntries(S.logs.map(l => [l.dia, l.puntaje]));
  $('semana').innerHTML = DL.map((l, k) => {
    const d = new Date(); d.setDate(d.getDate() - lunes0 + k);
    const si = (pt[api.hoyISO(d)] ?? 0) >= D.META;
    return `<div class="${si ? 'si' : ''}${k === lunes0 ? ' hoy' : ''}" aria-label="${DN[k]}${si ? ', cumplido' : ''}">${l}<i>${si ? ic('ok') : d.getDate()}</i></div>`;
  }).join('');
  $('barra').style.width = p + '%';
  $('metaT').textContent = p >= 100 ? 'Día perfecto: cumpliste todo.' : listo ? `Llevas ${p} %. Tu racha está a salvo por hoy.` : `Llevas ${p} %. Con ${D.META} % cuidas tu racha.`;

  const ses = sesHoy();
  $('heroEj').className = 'foto' + (dia.ex ? ' hecho' : '');
  $('heroEj').innerHTML = ses
    ? `<img src="${fotoSes(ses)}" alt=""><strong>${esc(ses.nombre)}</strong><span>${dia.en ? donde(dia.en) + ', ' : ''}${pl.entreno.minutos} min, ${ses.ejercicios.length} ejercicios</span><em>${dia.ex ? ic('ok') + 'Entreno hecho' : ic('play') + (puede('guiado') ? 'Entrenar ahora' : 'Ver mi rutina')}</em>`
    : `<img src="img/correr.jpg" alt=""><strong>Hoy descansas en movimiento</strong><span>Una caminata de 20 minutos cuenta</span><em>${ic('ok')}${dia.ex ? 'Caminata hecha' : 'Marcar caminata'}</em>`;
  $('heroEj').setAttribute('aria-pressed', dia.ex);

  $('aguaT').textContent = `${dia.cups} de ${pl.agua} vasos`;
  if ($('vasos').children.length !== pl.agua) $('vasos').innerHTML = '<i></i>'.repeat(pl.agua);
  [...$('vasos').children].forEach((v, k) => v.classList.toggle('si', k < dia.cups));

  $('comT').textContent = `${dia.meals.filter(Boolean).length} de 4`;
  if (!$('comidas').children.length) $('comidas').innerHTML = COM.map(([k, t], j) => { const r = receta(lunes0, k); return `<div class="comida"><button class="ver" data-r="${k}"><img src="img/${r.img}.jpg" alt=""><span>${t}</span><h3>${esc(r.n)}</h3></button><button class="marca" data-m="${j}">${ic('ok')}<span></span></button></div>`; }).join('');
  $('comidas').querySelectorAll('.marca').forEach((b, j) => { b.setAttribute('aria-pressed', !!dia.meals[j]); b.lastChild.textContent = dia.meals[j] ? 'Hecho' : 'Marcar'; b.setAttribute('aria-label', `${COM[j][1]} con plato modelo`); });

  const w = D.semana(), h = pl.habitos[w], m = pl.mente[w];
  $('retos').innerHTML = `<div class="reto"><div><h3>${esc(h.n)}</h3><p>${esc(h.f)}</p><p>¿Día difícil? ${esc(h.m)}</p></div><button class="check" data-k="hb" aria-pressed="${!!dia.hb}" aria-label="Marcar hábito: ${esc(h.n)}">${ic('ok')}</button></div>
    <div class="reto"><div><h3>${esc(m.n)}</h3><p>${esc(m.d)}</p><button class="mini" id="mente">Hacerlo ahora, ${m.min} min</button></div><button class="check" data-k="mn" aria-pressed="${!!dia.mn}" aria-label="Marcar pausa mental: ${esc(m.n)}">${ic('ok')}</button></div>`;
}
$('heroEj').addEventListener('click', () => { const s = sesHoy(); if (s && !dia.ex && !dia.en) return preguntar(); if (s && !dia.ex && puede('guiado')) return entrenar(s); if (s) return ir('entrenar'); dia.ex = !dia.ex; guardarDia(); });
$('aMas').addEventListener('click', () => { if (dia.cups >= S.plan.agua) return toast('Ya completaste tu agua de hoy.'); dia.cups++; guardarDia(); });
$('aMenos').addEventListener('click', () => { if (dia.cups) { dia.cups--; guardarDia(); } });
$('comidas').addEventListener('click', e => {
  const m = e.target.closest('.marca'), v = e.target.closest('.ver');
  if (m) { dia.meals[+m.dataset.m] = !dia.meals[+m.dataset.m]; guardarDia(); }
  if (v) verReceta(lunes0, v.dataset.r);
});
$('retos').addEventListener('click', e => {
  const c = e.target.closest('.check');
  if (c) { const k = c.dataset.k; dia[k] = !dia[k]; guardarDia(); $('retos').querySelector(`[data-k="${k}"]`).focus({ preventScroll: true }); }
  if (e.target.closest('#mente')) mente();
});

// ---------- pausa mental con guía ----------
let menteT;
function mente(m = S.plan.mente[D.semana()]) {
  const resp = /4-7-8/.test(m.n);
  hoja(m.n, `<p>${esc(m.d)}</p><div class="circ" id="circ"><b></b><span></span></div><button class="btn ancho" id="menteOk">Terminé</button>`);
  const c = $('circ'), t0 = Date.now(), total = resp ? 19 * 4 : m.min * 60;
  const FASES = [['Inhala', 4], ['Sostén', 7], ['Exhala', 8]];
  const fin = () => { clearInterval(menteT); $('hoja').close(); if (!dia.mn) { dia.mn = true; guardarDia(); } toast('Pausa hecha. Bien por ti.'); };
  const tic = () => {
    const s = Math.floor((Date.now() - t0) / 1000);
    if (s >= total) return fin();
    if (!resp) { c.children[0].textContent = reloj(total - s); c.children[1].textContent = 'sin afán'; return; }
    let r = s % 19, f = 0;
    while (r >= FASES[f][1]) r -= FASES[f++][1];
    c.children[0].textContent = FASES[f][1] - r;
    c.children[1].textContent = FASES[f][0];
    c.style.transition = `transform ${FASES[f][1]}s linear`;
    c.style.transform = `scale(${f === 2 ? .72 : 1.06})`;
  };
  clearInterval(menteT); menteT = setInterval(tic, 250); tic();
  $('menteOk').addEventListener('click', fin);
}
$('hoja').addEventListener('close', () => clearInterval(menteT));

// ---------- sueño y estrés (Total) ----------
const CALMA = [
  { n: 'Respiración 4-7-8', c: 'Para bajar el ritmo antes de dormir', d: 'Inhala 4 segundos, sostén 7, exhala 8. Si te mareas, vuelve a respirar normal.', min: 2 },
  { n: 'Vaciar la cabeza', c: 'Cuando no paras de pensar en pendientes', d: 'Escribe en papel todo lo que te da vueltas. Al lado de cada cosa, el siguiente paso más pequeño. Lo demás es de mañana.', min: 5 },
  { n: 'Escaneo del cuerpo', c: 'Cuando sientes el cuerpo tenso', d: 'Boca arriba, recorre tu cuerpo de los pies a la cabeza. Aprieta cada parte unos segundos y suéltala.', min: 5 },
  { n: 'Cierre del día', c: 'Para empezar tu rutina de sueño', d: 'Baja las luces, deja el celular cargando lejos de la cama y alista lo de mañana. Acuéstate a la misma hora de ayer.', min: 10 },
  { n: 'Pausa entre tareas', c: 'En medio de un día pesado', d: 'Ponte de pie, suelta los hombros y mira algo lejano. Respira lento por la nariz hasta que termine el tiempo.', min: 1 }
];
const pintarCalma = () => { $('calma').innerHTML = puede('calma') ? CALMA.map((m, k) => `<div class="reto"><div><h3>${m.n}</h3><p>${m.c}</p></div><button class="btn sm linea" data-calma="${k}" aria-label="Empezar ${m.n}">${m.min} min</button></div>`).join('') : candado('calma'); };
$('calma').addEventListener('click', e => { const b = e.target.closest('[data-calma]'); if (b) mente(CALMA[b.dataset.calma]); });

// ---------- ajuste rápido (Impulso y Total) ----------
const verAjuste = () => { $('ajuste').hidden = !puede('ajuste') || !(CFG.MUESTRA ? S.plan.ajuste?.dia !== hoy : D.tocaAjuste(S.ultimo, S.plan, hoy, N.cadaCuanto(S.sub.plan))); };
const PREG = [
  ['esfuerzo', '¿Cómo sientes tus entrenos?', [['facil', 'Muy fáciles'], ['bien', 'Bien'], ['duro', 'Muy duros'], ['dolor', 'Me duele algo']]],
  ['tiempo', '¿Te alcanza el tiempo para entrenar?', [['si', 'Sí'], ['no', 'No'], ['sobra', 'Me sobra']]],
  ['hambre', '¿Quedas con hambre después de comer?', [['no', 'No'], ['si', 'Sí']]]
];
$('ajuste').addEventListener('click', () => {
  hoja('Ajusta tu plan', `<form id="fAj">${PREG.map(([k, t, o]) => `<fieldset><legend>${t}</legend><div class="ops">${o.map(([v, x]) => `<label><input type="radio" name="${k}" value="${v}" required>${x}</label>`).join('')}</div></fieldset>`).join('')}<button class="btn ancho">Ajustar mi plan</button></form>`);
  $('fAj').addEventListener('submit', e => {
    e.preventDefault();
    const r = Object.fromEntries(new FormData(e.target));
    if (r.esfuerzo === 'dolor') return hoja('Primero cuida ese dolor', '<p>Deja de hacer el ejercicio que te molesta y consulta a un profesional de la salud antes de seguir entrenando. Tu racha puede continuar con tu agua, tus comidas y tus hábitos.</p><button class="btn ancho" data-cierra>Entendido</button>');
    const { plan, dice } = P.ajustar(S.plan, r, hoy);
    guardarPlan(plan); W = null;
    pintarHoy(); pintarEntrenar(); pintarComer(); verAjuste();
    hoja('Tu plan quedó ajustado', `${dice.length ? `<ul>${dice.map(x => `<li>${x}</li>`).join('')}</ul>` : '<p>Vas bien así. Dejamos tu plan como está.</p>'}<button class="btn ancho" data-cierra>Seguir</button>`);
  });
});

// ---------- antes de entrenar: dónde, con qué y qué tipo ----------
const LUGAR = { casa: ['En casa', 'En la sala, el patio o tu cuarto', 'esterilla'], parque: ['En la calle o el parque', 'Al aire libre', 'correr'], gym: ['En el gimnasio', 'Con sus máquinas y pesas', 'mancuernas'] };
const EQUIPO = {
  casa: { propio: ['Con mi propio peso', 'El piso, una silla y una mochila'], mancuernas: ['Con mancuernas', 'Un par es suficiente'] },
  parque: { barras: ['Con barras y bancas', 'Las del parque'], propio: ['Con mi propio peso', 'Solo necesitas el piso'] },
  gym: { maquinas: ['Con máquinas', 'Guían el movimiento'], pesas: ['Con pesas', 'Mancuernas y banca'], propio: ['Con mi propio peso', 'Barra y piso'], todo: ['De todo un poco', 'Máquinas, pesas y tu propio peso'] }
};
const TIPO = { A: ['Cuerpo completo', 'Un poco de todo'], T: ['Torso', 'Pecho, espalda, hombros y brazos'], P: ['Pierna y glúteo', 'Fuerza de la cintura para abajo'], C: ['Cardio y core', 'Corazón y abdomen'] };
const donde = e => `${LUGAR[e.lugar][0]}, ${EQUIPO[e.lugar][e.equipo][0].toLowerCase()}`;
function preguntar(tipo) {
  const ult = dia.en ?? [...S.logs].sort((a, b) => a.dia < b.dia ? 1 : -1).find(l => l.datos?.en)?.datos.en;
  const toca = tipo ?? D.sesionDeHoy(S.plan)?.clave, r = {};
  const PASOS = [
    ['lugar', '¿Dónde vas a entrenar?', () => LUGAR, () => ult?.lugar ?? S.plan.entreno.lugar, ult ? 'La última vez' : 'El de tu plan'],
    ['equipo', '¿Con qué vas a entrenar?', () => EQUIPO[r.lugar], () => ult?.lugar === r.lugar ? ult.equipo : null, 'La última vez'],
    ['tipo', '¿Qué tipo de entrenamiento?', () => TIPO, () => toca === 'B' ? 'A' : toca, tipo ? 'La que elegiste' : 'Te toca hoy']
  ];
  const ver = i => {
    const [k, t, ops, marca, nota] = PASOS[i];
    hoja(t, `<div class="elige">${Object.entries(ops()).map(([v, [a, b, f]]) => `<button data-v="${v}">${f ? `<img src="img/${f}.jpg" alt="">` : ''}<span><b>${a}</b>${b}</span>${marca() === v ? `<i>${nota}</i>` : ''}</button>`).join('')}</div><div class="linea pie"><span>Pregunta ${i + 1} de 3</span>${i ? '<button class="btn sm linea" id="qAtras">Atrás</button>' : ''}</div>`);
    const l = document.querySelector('.elige');
    if (i) l.firstChild.focus({ preventScroll: true });
    $('qAtras')?.addEventListener('click', () => ver(i - 1));
    l.addEventListener('click', e => {
      const v = e.target.closest('button')?.dataset.v; if (!v) return;
      r[k] = k === 'tipo' && v === 'A' && toca === 'B' ? 'B' : v;
      if (PASOS[i + 1]) return ver(i + 1);
      dia.en = { lugar: r.lugar, equipo: r.equipo, tipo: r.tipo }; selSes = 'hoy';
      $('hoja').close(); guardarDia(); pintarEntrenar(); ir('entrenar');
    });
  };
  ver(0);
}

// ---------- Entrenar ----------
const sesiones = () => S.plan.entreno.sesiones.filter((s, k, a) => a.findIndex(x => x.clave === s.clave) === k);
let selSes;
function pintarEntrenar() {
  const en = S.plan.entreno, deHoy = D.sesionDeHoy(S.plan), lista = sesiones(), mia = dia.en && sesHoy();
  selSes ??= mia ? 'hoy' : deHoy?.clave ?? lista[0].clave;
  const s = selSes === 'hoy' ? mia : lista.find(x => x.clave === selSes), cuando = !mia && deHoy?.clave === s.clave ? ', te toca hoy' : '';
  $('eDias').textContent = mayus(en.diasSemana.map(d => DN[(d + 6) % 7]).join(', ').replace(/, ([^,]*)$/, ' y $1'));
  $('eTabs').innerHTML = (mia ? `<button data-s="hoy" aria-pressed="${s === mia}">Hoy</button>` : '') + lista.map(x => `<button data-s="${x.clave}" aria-pressed="${x === s}">${esc(x.nombre)}</button>`).join('');
  const sigue = W && W.ses.clave === s.clave && !W.fin;
  $('eSes').innerHTML = `${s === mia ? `<button class="tira" data-pregunta><b>${donde(dia.en)}</b><span>Cambiar lugar, equipo o tipo de entreno</span></button>` : mia ? '' : '<button class="tira" data-pregunta><b>¿Dónde entrenas hoy?</b><span>Responde 3 preguntas y te mostramos los ejercicios para ese lugar</span></button>'}${puede('guiado') ? `<button class="foto" data-inicia><img src="${fotoSes(s)}" alt=""><strong>${esc(s.nombre)}</strong><span>${en.minutos} min, ${s.ejercicios.length} ejercicios${cuando}</span><em>${ic('play')}${sigue ? 'Continuar' : 'Empezar'}</em></button>` : `<div class="foto baja"><img src="${fotoSes(s)}" alt=""><strong>${esc(s.nombre)}</strong><span>${en.minutos} min, ${s.ejercicios.length} ejercicios${cuando}</span></div>`}
    <ol class="ejs">${s.ejercicios.map(e => `<li>${figura(e.n)}<div class="linea"><h3>${esc(e.n)}</h3><span>${e.series > 1 ? e.series + ' × ' : ''}${esc(e.reps)}</span></div>${trabaja(e.n)}<p>${esc(window.KTEC[e.n] ?? '')}</p><a href="${video(e.n)}" target="_blank" rel="noopener">Ver técnica en video</a></li>`).join('')}</ol>
    <div class="bloque" style="padding-top:18px"><p>${esc(en.extra)}</p></div>
    <div class="accion"><button class="btn linea ancho" data-ya>${dia.ex ? 'Quitar el entreno de hoy' : puede('guiado') ? 'Ya entrené hoy por mi cuenta' : 'Marcar entreno de hoy'}</button></div>${puede('guiado') ? '' : `<div class="bloque">${candado('guiado')}</div>`}`;
  window.KANIMA.monta($('eSes'));
  $('eMes').innerHTML = en.semanas.map((x, k) => `<li class="${k === D.semana() ? 'va' : ''}">${esc(x)}</li>`).join('');
}
// Figura animada (js/anima.js) y músculos que trabajan
const figura = n => `<div class="ani" data-ej="${esc(n)}"></div>`;
const trabaja = n => { const m = window.KANIMA.musculos(n); return m ? `<p class="mus">Trabaja ${esc(m)}</p>` : ''; };
const video = n => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(n + ' técnica correcta');
$('eTabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { selSes = b.dataset.s; pintarEntrenar(); } });
$('eSes').addEventListener('click', e => {
  if (e.target.closest('[data-pregunta]')) return preguntar();
  if (e.target.closest('[data-inicia]')) { if (!dia.en) return preguntar(selSes); entrenar(selSes === 'hoy' ? sesHoy() : sesiones().find(s => s.clave === selSes)); }
  if (e.target.closest('[data-ya]')) { dia.ex = !dia.ex; guardarDia(); pintarEntrenar(); }
});

// ---------- entreno guiado ----------
let W = null, relojT, bloqueo, audio;
const reloj = s => s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : String(s);
// «30 a 45 s» → 45, «8 min» → 480, «12 a 15» → 0 (se cuenta por repeticiones)
const segundos = t => { const m = /(\d+)\s*min/.exec(t); if (m) return m[1] * 60; const s = /(\d+)\s*s\b/.exec(t); return s ? +s[1] : 0; };
const pitar = (f = 880, d = .18) => {
  navigator.vibrate?.(200);
  if (!audio) return;
  const o = audio.createOscillator(), g = audio.createGain();
  o.frequency.value = f; g.gain.setValueAtTime(.25, audio.currentTime); g.gain.exponentialRampToValueAtTime(.001, audio.currentTime + d);
  o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + d);
};
const despierto = async () => { try { bloqueo = await navigator.wakeLock?.request('screen'); } catch (e) {} };

function entrenar(ses) {
  try { audio ??= new AudioContext(); audio.resume(); } catch (e) {}
  if (!W || W.fin || W.ses.clave !== ses.clave) {
    const pasos = [];
    ses.ejercicios.forEach((e, j) => { for (let k = 1; k <= e.series; k++) pasos.push({ t: 'serie', e, j, k }, { t: 'pausa', s: segundos(e.desc) || 60 }); });
    pasos.pop();
    W = { ses, pasos, i: 0, t0: Date.now(), hasta: 0, fin: false };
  }
  $('player').showModal(); despierto(); pintarPaso();
  clearInterval(relojT); relojT = setInterval(ticW, 200);
}
$('player').addEventListener('close', () => { clearInterval(relojT); bloqueo?.release(); bloqueo = null; pintarEntrenar(); });

function pintarPaso() {
  const p = W.pasos[W.i], pl = $('player');
  pl.className = 'player' + (W.fin ? ' fin' : p.t === 'pausa' ? ' pausa' : '');
  $('wBar').style.width = (W.fin ? 100 : W.i / W.pasos.length * 100) + '%';
  if (W.fin) {
    $('wPaso').textContent = W.ses.nombre;
    $('wCen').innerHTML = `<h2>Entreno hecho</h2><div class="num">${W.min}<small>min</small></div><p>${W.pasos.filter(x => x.t === 'serie').length} series completas. ${D.racha(S.logs) ? `Tu racha va en ${dias(D.racha(S.logs))}.` : 'Sigue con tu agua y tus comidas para cumplir el día.'}</p>`;
    $('wPie').innerHTML = '<button class="btn" data-w="cerrar">Volver a mi día</button>';
    return;
  }
  if (p.t === 'pausa') {
    const sig = W.pasos[W.i + 1];
    if (!W.hasta) W.hasta = Date.now() + p.s * 1000;
    $('wPaso').textContent = 'Descansa';
    $('wCen').innerHTML = `<h2>Descansa</h2><div class="num" id="wNum"></div>${figura(sig.e.n)}<p>Sigue: ${esc(sig.e.n)}${sig.e.series > 1 ? `, serie ${sig.k} de ${sig.e.series}` : ''}</p>`;
    $('wPie').innerHTML = '<button class="btn sec" data-w="mas">+15 s</button><button class="btn" data-w="sigue">Seguir ya</button>';
  } else {
    const s = segundos(p.e.reps);
    $('wPaso').textContent = `Ejercicio ${p.j + 1} de ${W.ses.ejercicios.length}`;
    $('wCen').innerHTML = `${figura(p.e.n)}<h2>${esc(p.e.n)}</h2>${p.e.series > 1 ? `<div class="serie" role="img" aria-label="Serie ${p.k} de ${p.e.series}">${Array.from({ length: p.e.series }, (_, k) => `<i class="${k + 1 < p.k ? 'si' : k + 1 === p.k ? 'va' : ''}"></i>`).join('')}</div>` : ''}
      <div class="num${s ? '' : ' rep'}" id="wNum">${s ? reloj(s) : esc(p.e.reps.replace(' a ', '-'))}${s ? '' : '<small>veces</small>'}</div><p>${esc(window.KTEC[p.e.n] ?? '')}</p><a href="${video(p.e.n)}" target="_blank" rel="noopener">Ver técnica en video</a>`;
    $('wPie').innerHTML = (W.i ? '<button class="btn sec" data-w="atras">Atrás</button>' : '') + (s && !W.hasta ? '<button class="btn" data-w="crono">Iniciar tiempo</button>' : `<button class="btn" data-w="sigue">${s ? 'Terminé' : 'Serie lista'}</button>`);
  }
  window.KANIMA.monta($('wCen'));
  ticW();
}
function ticW() {
  if (!W || W.fin || !W.hasta) return;
  const s = Math.ceil((W.hasta - Date.now()) / 1000);
  if (s <= 0) { pitar(W.pasos[W.i].t === 'pausa' ? 1100 : 700, .5); return avanzar(1); }
  if (s <= 3 && W.ult !== s) { W.ult = s; pitar(600, .1); }
  $('wNum').textContent = reloj(s);
}
function avanzar(n) {
  W.i += n; W.hasta = 0; W.ult = 0;
  if (W.i < W.pasos.length) return pintarPaso();
  W.fin = true; W.min = Math.max(1, Math.round((Date.now() - W.t0) / 6e4));
  dia.ex = true; guardarDia(); pintarPaso();
}
$('wPie').addEventListener('click', e => {
  const a = e.target.closest('button')?.dataset.w;
  if (a === 'sigue') avanzar(1);
  if (a === 'atras') avanzar(-2); // salta también la pausa
  if (a === 'mas') { W.hasta += 15000; W.ult = 0; ticW(); }
  if (a === 'crono') { W.hasta = Date.now() + segundos(W.pasos[W.i].e.reps) * 1000; pintarPaso(); }
  if (a === 'cerrar') { $('player').close(); ir('hoy'); }
});

// ---------- Comer ----------
let selDia = lunes0;
function verReceta(d, k) {
  const r = receta(d, k);
  hoja(r.n, `<img src="img/${r.img}.jpg" alt=""><h3>Ingredientes</h3><ul>${r.i.split(/,\s*/).map(x => `<li>${esc(mayus(x))}</li>`).join('')}</ul>${r.p ? `<h3>Preparación</h3><p>${esc(r.p)}</p>` : ''}<p class="fino izq">La foto es de referencia.</p>${puede('cambiar') ? '<button class="btn linea ancho" id="otra">Cambiar por otra receta</button>' : candado('cambiar')}`);
  $('otra')?.addEventListener('click', () => {
    const p = P.otraReceta(S.plan, baseMenu() + d, k);
    if (!p) return toast('No hay otra receta para este momento con lo que comes.');
    guardarPlan(p);
    $('comidas').innerHTML = ''; pintarHoy(); pintarComer(); pintarMercado();
    verReceta(d, k); toast('Receta cambiada');
  });
}
function pintarComer() {
  $('cSub').textContent = `Semana ${D.semana() + 1} de 4 de tu plan`;
  $('cDias').innerHTML = DL.map((l, k) => `<button data-d="${k}" class="${k === lunes0 ? 'es' : ''}" aria-pressed="${k === selDia}" aria-label="${DN[k]}${k === lunes0 ? ', hoy' : ''}">${l}</button>`).join('');
  $('cPlatos').innerHTML = COM.map(([k, t]) => { const r = receta(selDia, k); return `<button class="plato" data-r="${k}"><img src="img/${r.img}.jpg" alt=""><div><span>${t}</span><h3>${esc(r.n)}</h3></div></button>`; }).join('');
  const po = S.plan.porciones;
  $('porc').innerHTML = [['proteina', 'palma', 'palmas', 'proteína'], ['carbohidrato', 'puño', 'puños', 'carbo­hidrato'], ['verdura', 'puño', 'puños', 'verdura'], ['grasa', 'pulgar', 'pulgares', 'grasa']].map(([k, uno, mas, t]) => `<div><b>${num(po[k])}</b><span>${po[k] === 1 ? uno : mas} de ${t}</span></div>`).join('');
}
$('cDias').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { selDia = +b.dataset.d; pintarComer(); } });
$('cPlatos').addEventListener('click', e => { const b = e.target.closest('.plato'); if (b) verReceta(selDia, b.dataset.r); });
document.querySelector('.fichas.dos').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b);
  $('vMenu').hidden = b.dataset.c !== 'menu'; $('vMercado').hidden = b.dataset.c !== 'mercado';
});
const claveM = () => `${S.id}|${S.plan.mes}|${D.semana()}`;
let comprado = new Set();
function pintarMercado() {
  $('mCab').hidden = !puede('mercado');
  if (!puede('mercado')) { $('mLista').innerHTML = `<div class="bloque">${candado('mercado')}</div>`; return; }
  const b = baseMenu(), g = window.KMERCADO.lista(S.plan.comidas.slice(b, b + 7), R), total = g.flatMap(x => x.items);
  const van = total.filter(x => comprado.has(x.n)).length;
  $('mT').textContent = `Mercado de la semana: ${van} de ${total.length}`;
  $('mBar').style.width = van / total.length * 100 + '%';
  $('mLista').innerHTML = g.map(x => `<div class="grupo"><h3>${x.grupo}</h3>${x.items.map(i => `<button class="item" data-n="${esc(i.n)}" aria-pressed="${comprado.has(i.n)}"><i>${ic('ok')}</i>${esc(i.n)}<span>${i.veces === 1 ? '1 receta' : i.veces + ' recetas'}</span></button>`).join('')}</div>`).join('');
}
$('mLista').addEventListener('click', e => {
  const b = e.target.closest('.item'); if (!b) return;
  const n = b.dataset.n; comprado.has(n) ? comprado.delete(n) : comprado.add(n);
  if (!CFG.MUESTRA) poner('kuerpo-mercado', { clave: claveM(), items: [...comprado] });
  pintarMercado();
  [...$('mLista').querySelectorAll('.item')].find(x => x.dataset.n === n).focus({ preventScroll: true });
});

// ---------- Progreso ----------
function medallas() {
  const mejor = D.mejorRacha(S.logs), ent = S.logs.filter(l => l.datos?.ex).length, agua = S.logs.filter(l => (l.datos?.cups ?? 0) >= S.plan.agua).length;
  return [[3, 'Arranque'], [7, 'Una semana'], [14, 'Dos semanas'], [30, 'Un mes'], [60, 'Dos meses'], [100, 'Cien días']].map(([n, t]) => ({ n, t, v: mejor, u: 'días seguidos', c: '#ff5226' }))
    .concat([1, 10, 25].map(n => ({ n, t: n === 1 ? 'Primer entreno' : `${n} entrenos`, v: ent, u: n === 1 ? 'entreno' : 'entrenos', c: '#e4ff3a' })), [5, 20, 50].map(n => ({ n, t: `${n} días de agua`, v: agua, u: 'días completos', c: '#3fa9ff' })));
}
function pintarProgreso() {
  const mes = hoy.slice(0, 7), LM = S.logs.filter(l => l.dia.startsWith(mes)), n = D.racha(S.logs);
  $('pSub').textContent = `Has cumplido ${dias(S.logs.filter(l => l.puntaje >= D.META).length)} con Kuerpo`;
  $('cifras').innerHTML = [[n, n === 1 ? 'día de racha' : 'días de racha'], [Math.max(n, D.mejorRacha(S.logs)), 'tu récord'], [LM.filter(l => l.datos?.ex).length, 'entrenos este mes']].map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('');
  const d0 = new Date(mes + '-01T12:00'), off = (d0.getDay() + 6) % 7, total = new Date(d0.getFullYear(), d0.getMonth() + 1, 0).getDate();
  const pt = Object.fromEntries(LM.map(l => [+l.dia.slice(8), l.puntaje]));
  $('calT').textContent = `Tu ${fecha(mes + '-15', { month: 'long' })}`;
  $('cal').innerHTML = DL.map(l => `<div style="aspect-ratio:auto">${l}</div>`).join('') + '<div></div>'.repeat(off) + Array.from({ length: total }, (_, k) => { const p = pt[k + 1] ?? 0; return `<div class="n ${p >= D.META ? 'si' : p > 0 ? 'algo' : ''} ${k + 1 === +hoy.slice(8) ? 'hoy' : ''}" title="${p} %">${k + 1}</div>`; }).join('');
  $('medallas').innerHTML = medallas().map(m => { const si = m.v >= m.n; return `<div class="${si ? '' : 'no'}"><svg viewBox="0 0 80 80" aria-hidden="true"><path d="M40 3l9 7 11-2 4 11 11 4-2 11 7 9-7 9 2 11-11 4-4 11-11-2-9 7-9-7-11 2-4-11-11-4 2-11-7-9 7-9-2-11 11-4 4-11 11 2z" transform="translate(0 -3)" fill="${m.c}"/><circle cx="40" cy="40" r="24" fill="#0e1a14"/><text x="40" y="50" text-anchor="middle" font-family="Anton" font-size="26" fill="#fff">${m.n}</text></svg><b>${m.t}</b><span>${si ? 'Ganada' : `Vas en ${m.v}`}</span></div>`; }).join('');
  pintarInforme(); pintarPeso();
}

// ---------- grupo (Dúo, Familia y Empresa) ----------
const META_G = 20; // días cumplidos por persona para completar el reto del mes
function pintarGrupo() {
  const g = S.grupo;
  $('grupoB').hidden = !g;
  if (!g) return;
  const meta = g.con_cuenta * META_G, emp = g.plan === 'empresa';
  const fila = p => `<li><div><h3>${p.nombre ? esc(p.nombre) : esc(p.email ?? 'Persona invitada')}${p.yo ? ' (tú)' : ''}</h3><p>${!p.cuenta ? 'Aún no crea su cuenta' : p.mes == null ? 'Con cuenta activa' : `${dias(p.mes)} cumplidos este mes`}</p></div>${p.racha != null && p.cuenta ? `<b class="llama"><svg aria-hidden="true"><use href="#fire"/></svg>${p.racha}<span class="oculto"> días de racha</span></b>` : ''}${g.titular && !p.yo ? `<button class="cerrar" data-quita="${esc(p.email)}" aria-label="Quitar a ${esc(p.nombre || p.email)}">${ic('x')}</button>` : ''}</li>`;
  $('grupo').innerHTML = (g.dias_mes == null ? '<p>El avance del equipo aparece cuando haya 5 personas con cuenta.</p>'
    : `<p>Reto del mes: ${meta} días cumplidos entre ${emp ? 'todo el equipo' : 'todos'}. Van ${g.dias_mes}.</p><div class="barra"><i style="width:${Math.min(100, g.dias_mes / Math.max(1, meta) * 100)}%"></i></div>`)
    + `<ol class="gente">${[...g.gente].sort((a, b) => (b.racha ?? -1) - (a.racha ?? -1)).map(fila).join('')}</ol>`
    + (g.titular ? `<p>${g.personas} de ${g.cupos} cupos usados.</p>${g.personas < g.cupos ? '<button class="btn linea ancho" id="gMas">Agregar persona</button>' : ''}` : '')
    + `<p class="fino izq">${emp ? 'Nadie de tu empresa ve tus retos, tu racha ni tus datos. Solo se muestra el total del equipo.' : 'Tu grupo ve tu nombre, tu racha y tus días cumplidos. Tu peso, tus comidas y tu entrevista son solo tuyos.'}</p>`;
}
const traerGrupo = async () => { if (!CFG.MUESTRA) { S.grupo = await api.grupo(); copiar(); } pintarGrupo(); };
const ERR_G = { KUERPO_LLENO: 'Ya usaste todos los cupos de tu plan.', KUERPO_YA_TIENE: 'Ese correo ya tiene acceso a Kuerpo.', KUERPO_CORREO: 'Revisa el correo.', KUERPO_NO_TITULAR: 'Solo quien contrató el plan puede agregar personas.' };
const errG = x => ERR_G[/KUERPO_[A-Z_]+/.exec(x?.message)?.[0]] ?? 'No se pudo guardar. Revisa tu conexión e intenta de nuevo.';
$('grupo').addEventListener('click', e => {
  const q = e.target.closest('[data-quita]')?.dataset.quita;
  if (q) {
    hoja('Quitar de tu grupo', `<p>${esc(q)} deja de tener acceso a la app. Su progreso queda guardado por si vuelve.</p><button class="btn ancho" id="gNo">Quitar del grupo</button>`);
    $('gNo').addEventListener('click', async () => {
      if (CFG.MUESTRA) { $('hoja').close(); return toast('En la demo el grupo no cambia.'); }
      $('gNo').disabled = true;
      try { await api.grupoQuitar(q); await traerGrupo(); $('hoja').close(); } catch (x) { $('gNo').disabled = false; toast(errG(x)); }
    });
  }
  if (e.target.closest('#gMas')) {
    hoja('Agregar persona', '<p>Escribe su correo. Con ese mismo correo crea su cuenta y responde su propia entrevista.</p><form id="gF" novalidate><label for="gC">Correo de la persona</label><input id="gC" type="email" autocomplete="off" style="width:100%"><p class="fino izq" id="gE" role="alert"></p><button class="btn ancho">Agregar</button></form>');
    $('gF').addEventListener('submit', async ev => {
      ev.preventDefault();
      const c = $('gC').value.trim().toLowerCase(), b = $('gF').querySelector('button');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c)) return $('gE').textContent = ERR_G.KUERPO_CORREO;
      if (CFG.MUESTRA) { $('hoja').close(); return toast('En la demo el grupo no cambia.'); }
      b.disabled = true;
      try { await api.grupoAgregar(c); } catch (x) { b.disabled = false; return $('gE').textContent = errG(x); }
      traerGrupo().catch(() => {});
      const url = api.base() + 'registro.html', text = `Te agregué a mi plan de Kuerpo. Crea tu cuenta con este correo: ${c}`;
      hoja('Falta avisarle', `<p>${esc(c)} ya puede crear su cuenta. Mándale el enlace.</p><button class="btn ancho" id="gEnv">Enviar enlace</button>`);
      $('gEnv').addEventListener('click', async () => {
        try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); toast('Mensaje copiado'); } $('hoja').close(); } catch (x) { if (x.name !== 'AbortError') toast('No se pudo compartir. Intenta de nuevo.'); }
      });
    });
  }
});

function pintarInforme() {
  if (!puede('informe')) { $('informe').innerHTML = candado('informe'); return; }
  const L = S.logs.filter(l => l.dia < hoy && l.dia >= api.hoyISO(new Date(Date.now() - 90 * 864e5)));
  if (L.length < 7) { $('informe').innerHTML = `<p>Con 7 días marcados aparece tu primer informe. Llevas ${L.length}.</p>`; return; }
  const med = f => Math.round(L.reduce((t, l) => t + f(l.datos ?? {}), 0) / L.length * 100);
  // el entreno se mide contra los días que pide el plan
  const semanas = Math.max(1, ((Date.now() - new Date(L.map(l => l.dia).sort()[0] + 'T12:00')) / 864e5) / 7);
  const pil = [
    ['Agua', med(d => Math.min(1, (d.cups ?? 0) / S.plan.agua))], ['Comidas', med(d => (d.meals ?? []).filter(Boolean).length / 4)],
    ['Entreno', Math.min(100, Math.round(L.filter(l => l.datos?.ex).length / (semanas * S.plan.entreno.dias) * 100))], ['Hábitos', med(d => +!!d.hb)], ['Mente', med(d => +!!d.mn)]
  ];
  const orden = [...pil].sort((a, b) => b[1] - a[1]), w = DN.map((_, k) => { const x = L.filter(l => (new Date(l.dia + 'T12:00').getDay() + 6) % 7 === k); return x.length ? x.reduce((t, l) => t + l.puntaje, 0) / x.length : 0; });
  const M = S.meas.filter(m => m.peso && m.dia >= L.map(l => l.dia).sort()[0]), dif = M.length > 1 ? M.at(-1).peso - M[0].peso : null;
  $('informe').innerHTML = `<p>${dias(L.length)} marcados, ${L.filter(l => l.puntaje >= D.META).length} cumplidos.</p>
    <dl class="pil">${pil.map(([t, v]) => `<div><dt>${t}</dt><dd><div class="barra"><i style="width:${v}%"></i></div><b>${v} %</b></dd></div>`).join('')}</dl>
    <p>Lo más firme es ${orden[0][0].toLowerCase()}. Lo que más puede crecer es ${orden.at(-1)[0].toLowerCase()}. Tu mejor día es el ${DN[w.indexOf(Math.max(...w))]}${dif === null ? '.' : ` y tu peso ${Math.abs(dif) < .05 ? 'sigue igual' : `cambió ${dif > 0 ? '+' : '−'}${num(Math.abs(dif))} kg`}.`}</p>`;
}
function pintarPeso() {
  const M = S.meas.filter(m => m.peso), g = $('graf');
  if (M.length < 2) { g.innerHTML = `<p>${M.length ? `Tu primer registro: ${num(M[0].peso)} kg. Con el segundo verás tu gráfica.` : 'Registra tu peso para empezar tu gráfica.'}</p>`; return; }
  const w = g.clientWidth, h = 190; if (!w) return;
  const ys = M.map(m => +m.peso), t = M.map(m => +new Date(m.dia + 'T12:00')), mn = Math.min(...ys), mx = Math.max(...ys), r = Math.max(1, mx - mn);
  const X = k => 10 + (t[k] - t[0]) / (t.at(-1) - t[0]) * (w - 20), Y = v => 40 + (mx - v) / r * (h - 80);
  const pts = M.map((m, k) => [X(k), Y(+m.peso)]), cam = pts.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L');
  const tx = (k, a) => `<text x="${pts[k][0]}" y="${Math.min(pts[k][1], pts[k ? k - 1 : 0][1]) - 14}" text-anchor="${a}" font-weight="700" font-size="16" fill="var(--ink)">${num(ys[k])} kg</text><text x="${pts[k][0]}" y="${h - 4}" text-anchor="${a}" font-size="13" fill="var(--soft)">${fecha(M[k].dia, { day: 'numeric', month: 'short' })}</text>`;
  g.innerHTML = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Peso de ${num(ys[0])} a ${num(ys.at(-1))} kilos"><path d="M${cam}L${X(M.length - 1)} ${h - 24}L${X(0)} ${h - 24}Z" fill="var(--flame)" opacity=".14"/><path d="M${cam}" fill="none" stroke="var(--flame)" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${pts.at(-1)[0]}" cy="${pts.at(-1)[1]}" r="7" fill="var(--flame)"/>${tx(0, 'start')}${tx(M.length - 1, 'end')}</svg>`;
}
addEventListener('resize', () => S.plan && pintarPeso());
$('fPeso').addEventListener('submit', e => {
  e.preventDefault();
  const v = +$('peso').value.trim().replace(',', '.');
  if (!(v >= 30 && v <= 250)) return toast('Escribe tu peso en kilos, por ejemplo 64,5.');
  const m = { peso: v, cintura: S.meas.find(x => x.dia === hoy)?.cintura ?? null };
  S.meas = S.meas.filter(x => x.dia !== hoy).concat({ dia: hoy, ...m });
  pend.meas[hoy] = m; copiar(); subir();
  $('peso').value = ''; $('peso').blur(); pintarPeso(); toast('Peso guardado');
});

// ---------- compartir la racha ----------
async function imagenRacha() {
  const n = D.racha(S.logs), c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
  const x = c.getContext('2d');
  await Promise.all([document.fonts.load('400 100px Anton'), document.fonts.load('700 50px Inter')]);
  const foto = new Image(); foto.src = 'img/correr.jpg'; await foto.decode();
  const logo = new Image(); logo.src = 'icons/kuerpo-logo-tinta.svg'; await logo.decode();
  x.fillStyle = '#e4ff3a'; x.fillRect(0, 0, 1080, 1920);
  const alto = 760, e = Math.max(1080 / foto.width, alto / foto.height);
  x.save(); x.beginPath(); x.rect(0, 0, 1080, alto); x.clip(); x.drawImage(foto, (1080 - foto.width * e) / 2, (alto - foto.height * e) / 2, foto.width * e, foto.height * e); x.restore();
  x.save(); x.translate(110, 560); x.scale(6.4, 6.4);
  x.fillStyle = '#ff5226'; x.fill(new Path2D('M20 2c3 9 14 15 14 29a14 14 0 0 1-28 0c0-7 4-11 7-14 0 5 2 8 5 9-2-9 0-17 2-24z'));
  x.fillStyle = '#e4ff3a'; x.fill(new Path2D('M20 22c2 5 7 8 7 14a7 7 0 0 1-14 0c0-4 3-6 4-8 1 3 2 4 3 4-1-4-1-7 0-10z')); x.restore();
  x.fillStyle = '#0e1a14'; x.font = '400 560px Anton'; x.fillText(n, 100, 1400);
  x.font = '400 120px Anton'; x.fillText(n === 1 ? 'DÍA DE RACHA' : 'DÍAS DE RACHA', 106, 1560);
  x.font = '600 46px Inter'; x.fillText('Un día a la vez.', 110, 1650);
  x.drawImage(logo, 110, 1730, 100 * logo.width / logo.height, 100);
  return new Promise(r => c.toBlob(r, 'image/png'));
}
$('compartir').addEventListener('click', async () => {
  if (!D.racha(S.logs)) return toast('Cumple tu primer día y compártelo.');
  $('compartir').disabled = true;
  try {
    const url = api.base(), blob = await imagenRacha(), f = new File([blob], 'mi-racha-kuerpo.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f], text: `Llevo ${dias(D.racha(S.logs))} de racha con Kuerpo. ${url}` });
    else {
      const u = URL.createObjectURL(blob);
      hoja('Tu racha lista para compartir', `<img src="${u}" alt="Imagen de tu racha" style="height:auto;max-height:56dvh;object-fit:contain"><a class="btn ancho" download="mi-racha-kuerpo.png" href="${u}">Guardar imagen</a>`);
      $('hoja').addEventListener('close', () => URL.revokeObjectURL(u), { once: true });
    }
  } catch (e) { if (e.name !== 'AbortError') toast('No se pudo crear la imagen. Intenta de nuevo.'); }
  $('compartir').disabled = false;
});

// ---------- perfil e instalación ----------
let instalador = null;
const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const verInstala = () => { $('instala').hidden = api.instalada() || CFG.MUESTRA || !!leer('kuerpo-no-instala', false) || !(instalador || ios); };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); instalador = e; verInstala(); });
addEventListener('appinstalled', () => { instalador = null; $('instala').hidden = true; toast('Kuerpo quedó en tu celular.'); });
const instalar = async () => {
  if (instalador) { $('hoja').close(); instalador.prompt(); await instalador.userChoice; instalador = null; return verInstala(); }
  hoja('Instala Kuerpo', ios
    ? '<ol><li>Abre esta página en Safari.</li><li>Toca el botón Compartir, el cuadrado con una flecha hacia arriba.</li><li>Elige «Agregar a inicio» y confirma.</li></ol><p>La primera vez que la abras te pedirá iniciar sesión.</p>'
    : '<ol><li>Abre esta página en Chrome.</li><li>Toca el menú de los tres puntos.</li><li>Elige «Instalar app» o «Agregar a la pantalla principal».</li></ol>');
};
$('bInstala').addEventListener('click', instalar);
$('noInstala').addEventListener('click', () => { poner('kuerpo-no-instala', true); $('instala').hidden = true; });
document.addEventListener('click', e => {
  if (!e.target.closest('[data-abre="perfil"]')) return;
  hoja(S.nombre, CFG.MUESTRA
    ? '<p>Estás viendo la app con datos de ejemplo. Con tu plan, todo se arma con tus respuestas: tu meta, tus gustos, tu horario y el lugar donde entrenas.</p><a class="btn ancho" href="index.html#planes">Quiero mi plan</a>'
    : `<p>${S.sub?.plan_nombre ? 'Plan ' + esc(S.sub.plan_nombre) + '. ' : ''}${esc(S.plan.identidad)}</p><div class="enl">${S.grupo ? '<a href="#progreso" data-cierra>Mi grupo</a>' : ''}<a href="miembros.html#datos">Mis datos</a><a href="encuesta.html">Rehacer mi entrevista</a><a href="miembros.html#cuenta">Estado de cuenta y contrato</a><a href="miembros.html#fact">Facturación</a>${api.instalada() ? '' : '<button id="pInstala">Instalar en mi celular</button>'}<button id="salir">Cerrar sesión</button></div>`);
  $('pInstala')?.addEventListener('click', instalar);
  $('salir')?.addEventListener('click', async () => {
    await subir();
    if (porSubir() && !$('salir').dataset.si) { $('salir').dataset.si = 1; $('salir').textContent = 'Tienes retos sin subir. Toca otra vez para salir sin guardarlos'; return; }
    try { await api.signOut(); } catch (x) {}
    location.href = 'registro.html#entrar';
  });
});

// ---------- inicio ----------
const conLimite = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('SIN_RED')), ms))]);
const traer = async () => {
  const ses = await api.session();
  if (!ses) return { fuera: 'registro.html#entrar' };
  const desde = api.hoyISO(new Date(Date.now() - 400 * 864e5));
  const [perfil, sub, plan, intake, ultimo, logs, meas] = await Promise.all([api.profile(), api.subscription(), api.plan(), api.intake('inicial'), api.lastIntake(), api.logs(desde), api.measures()]);
  if (!sub || sub.estado === 'cerrada') return { fuera: 'miembros.html#cuenta' };
  if (!intake || ultimo?.riesgo || !plan) return { fuera: 'encuesta.html' };
  if (!CFG.MUESTRA && api.porAceptar(sub).length) return { fuera: 'contrato.html' };
  const grupo = N.esGrupo(sub.plan) ? await api.grupo().catch(() => null) : null;
  return { id: ses.id, grupo, nombre: (perfil?.nombre || ses.email.split('@')[0]).split(' ')[0], sub: { plan: sub.plan, plan_nombre: sub.plan_nombre, estado: sub.estado, invitado: sub.invitado, bloqueo_desde: sub.bloqueo_desde, firma: api.porFirmar(sub) }, plan: plan.datos, ultimo: { tipo: ultimo.tipo, creada: ultimo.creada }, logs: logs ?? [], meas: (meas ?? []).map(({ dia, peso, cintura }) => ({ dia, peso, cintura })) };
};
const mezclar = (lista, cambios) => lista.filter(l => !cambios[l.dia]).concat(Object.entries(cambios).map(([d, v]) => ({ dia: d, ...v }))).sort((a, b) => a.dia < b.dia ? -1 : 1);

// Franja de arriba: modo consulta, o el aviso de que un cobro falló y hasta cuándo hay plazo.
const pintarEstado = () => {
  const s = S.sub, c = api.enConsulta(s), aviso = !c && !s.invitado && s.bloqueo_desde;
  $('consulta').hidden = !c; if (c) $('consultaT').textContent = CONSULTA[s.estado][0];
  $('porPagar').hidden = !aviso; if (aviso) $('porPagarT').textContent = `Tienes hasta el ${fecha(s.bloqueo_desde, { day: 'numeric', month: 'long' })} para cambiar tu tarjeta`;
  $('porFirmar').hidden = c || !s.firma || !!CFG.MUESTRA;
};

async function iniciar() {
  if (CFG.MUESTRA) { $('demoBar').hidden = false; await window.KMUESTRA(); }
  const copia = CFG.MUESTRA ? null : leer(api.COPIA, null);
  let sinRed = false;
  try {
    const r = await conLimite(traer(), 9000);
    if (r.fuera) { location.replace(r.fuera); return; }
    S = r;
    if (copia?.S?.id === S.id) {
      pend = copia.pend;
      if (pend.plan?.mes === S.plan.mes) S.plan = pend.plan; else delete pend.plan;
    }
  } catch (e) {
    // Sin internet se abre la última copia, hasta 14 días.
    if (!copia || Date.now() - copia.cuando > 14 * 864e5) throw e;
    ({ S, pend } = copia); sinRed = true;
  }
  if (CFG.MUESTRA) {
    const q = new URLSearchParams(location.search).get('plan');
    S.sub.plan = N.PLANES[q] ? q : 'impulso';
    const mes = S.logs.filter(l => l.dia.startsWith(hoy.slice(0, 7)) && l.puntaje >= D.META).length;
    if (N.esGrupo(q)) S.grupo = window.KMUESTRA.grupo(q, D.racha(S.logs), mes);
    pintarDemo();
  }
  S.logs = mezclar(S.logs, pend.logs); S.meas = mezclar(S.meas, pend.meas);
  Object.assign(dia, S.logs.find(l => l.dia === hoy)?.datos);
  const m = leer('kuerpo-mercado', null); if (m?.clave === claveM()) comprado = new Set(m.items);

  $('hola').textContent = `Hola, ${S.nombre}`;
  $('fecha').textContent = mayus(fecha(hoy, { weekday: 'long', day: 'numeric', month: 'long' }));
  document.querySelectorAll('.av').forEach(a => a.textContent = S.nombre[0].toUpperCase());
  $('checkin').hidden = CFG.MUESTRA || !D.tocaCheckin(S.ultimo, S.plan, hoy);
  pintarHoy(); pintarEntrenar(); pintarComer(); pintarMercado(); pintarProgreso(); pintarGrupo(); pintarCalma(); verAjuste(); verInstala();
  $('carga').hidden = true; $('app').hidden = false; $('sinRed').hidden = !sinRed; pintarEstado();
  ir(location.hash.slice(1) || 'hoy');
  if (!sinRed) { copiar(); if (porSubir()) subir(); }
}
// ---------- demo: cambiar de plan y recorrer lo que abre cada uno ----------
const pintarDemo = () => {
  const id = S.sub.plan, p = N.PLANES[id], M = window.KMUESTRA;
  $('demoPlan').innerHTML = Object.entries(N.PLANES).map(([k, x]) => `<button data-demo="${k}" aria-pressed="${k === id}">${x.nombre}</button>`).join('');
  $('demoT').textContent = M.resumen[id];
  $('demoVer').textContent = 'Ver funciones';
  $('demoQ').textContent = id === 'empresa' ? 'Escríbenos' : `Quiero ${p.nombre}`;
  $('demoQ').href = id === 'empresa' ? `mailto:${CFG.CONTACTO}` : CFG.PAY[id];
};
$('demoVer').addEventListener('click', () => {
  const p = N.PLANES[S.sub.plan], precio = p.precio.toLocaleString('es-CO', { minimumFractionDigits: 2 });
  hoja(p.nombre, `<p>${S.sub.plan === 'empresa' ? `Desde USD ${precio} al mes por persona` : `USD ${precio} al mes`}. Toca una función para verla en la app.</p>${window.KMUESTRA.paseo(S.sub.plan).map((x, k) => `<button class="paseo" data-paseo="${k}"><b>${x[0]}</b><span>${x[1]}</span></button>`).join('')}`);
});
document.addEventListener('click', e => {
  const d = e.target.closest('[data-demo]'), k = e.target.closest('[data-paseo]');
  if (d && CFG.MUESTRA) location.replace(`app.html?demo&plan=${d.dataset.demo}${location.hash}`);
  if (!k) return;
  const [, , t, donde] = window.KMUESTRA.paseo(S.sub.plan)[k.dataset.paseo], el = document.querySelector(donde);
  $('hoja').close(); ir(t);
  if (el.dataset.c) el.click();
  (el.closest('.bloque') || el).scrollIntoView({ block: el.dataset.c || donde === '#eSes' ? 'start' : 'center' });
});
const arrancar = () => iniciar().catch(e => { console.error(e); $('cargaT').textContent = 'No pudimos cargar tu plan. Revisa tu conexión.'; $('reintentar').hidden = false; });
$('reintentar').addEventListener('click', () => location.reload());

// Una app instalada puede quedar abierta varios días: al volver, si cambió la fecha, empieza el día nuevo.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (api.hoyISO() !== hoy && !$('player').open) return location.reload();
  if ($('player').open) despierto();
  if (porSubir()) subir();
});
if ('serviceWorker' in navigator && !CFG.WEB && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
arrancar();
}
