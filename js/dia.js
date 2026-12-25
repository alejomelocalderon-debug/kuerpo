// Kuerpo: reglas del día (puntaje, racha, semana del plan). Las comparten el panel web y la app.
(() => {
const META = 60; // puntaje mínimo para que un día cuente en la racha
const iso = d => window.KAPI.hoyISO(d);
const semana = (d = new Date()) => Math.min(3, Math.floor((d.getDate() - 1) / 7));

const puntaje = (d, plan) => {
  const a = Math.min(1, d.cups / (plan.agua || 8)), m = d.meals.filter(Boolean).length / 4;
  return Math.round(a * 25 + m * 25 + (d.ex ? 20 : 0) + (d.hb ? 15 : 0) + (d.mn ? 15 : 0));
};

// Días seguidos cumplidos. Si hoy aún no está cumplido, cuenta hasta ayer.
const racha = logs => {
  const ok = new Set(logs.filter(l => l.puntaje >= META).map(l => l.dia));
  let n = 0;
  const d = new Date();
  if (!ok.has(iso(d))) d.setDate(d.getDate() - 1);
  while (ok.has(iso(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
};

const mejorRacha = logs => {
  let mejor = 0, cur = 0, prev = null;
  for (const l of [...logs].sort((a, b) => a.dia < b.dia ? -1 : 1)) {
    if (l.puntaje < META) { cur = 0; prev = null; continue; }
    const d = new Date(l.dia + 'T12:00');
    cur = prev && Math.round((d - prev) / 864e5) === 1 ? cur + 1 : 1;
    prev = d;
    mejor = Math.max(mejor, cur);
  }
  return mejor;
};

const sesionDeHoy = (plan, d = new Date()) => {
  const k = plan.entreno.diasSemana.indexOf(d.getDay());
  return k < 0 ? null : plan.entreno.sesiones[k % plan.entreno.sesiones.length];
};

const tocaCheckin = (ultimo, plan, hoy) => {
  const hecho = ultimo?.tipo === 'mensual' && ultimo.creada?.slice(0, 7) === hoy.slice(0, 7);
  return (+hoy.slice(8) >= 25 && !hecho) || plan.mes < hoy.slice(0, 7);
};

// Ajuste rápido (Impulso cada 14 días, Total cada 7), contado desde el último ajuste o la última encuesta.
const tocaAjuste = (ultimo, plan, hoy, cada) => {
  const desde = [plan.ajuste?.dia, ultimo?.creada && iso(new Date(ultimo.creada))].filter(Boolean).sort().at(-1);
  return !tocaCheckin(ultimo, plan, hoy) && !!desde && Math.round((new Date(hoy) - new Date(desde)) / 864e5) >= cada;
};

window.KDIA = { META, semana, puntaje, racha, mejorRacha, sesionDeHoy, tocaCheckin, tocaAjuste };
})();
