// Kuerpo: datos de ejemplo para app.html?demo. Se rehacen cada día para que la racha siempre termine ayer.
window.KMUESTRA = async () => {
  const api = window.KAPI, hoy = api.hoyISO(), dia = n => api.hoyISO(new Date(Date.now() - n * 864e5));
  try {
    if (localStorage.getItem('kuerpo-muestra-dia') === hoy && await api.session()) return;
    localStorage.setItem('kuerpo-muestra-dia', hoy);
  } catch (e) {}
  const email = 'laura@ejemplo.com';
  await api.signUp(email, '', 'Laura');
  const r = { sexo: 'mujer', edad: 31, estatura: 164, peso: 68, objetivo: 'grasa', actividad: 'ligera', nivel: 'principiante', lugar: 'casa', dias: 4, minutos: 30, alimentacion: 'todo', excluir: [], sueno: 7, estres: 4 };
  await api.saveIntake('inicial', r, false);
  await api.saveIntake('mensual', {}, false);
  const plan = window.KPLAN.generar(r, { email, mes: api.mesISO() });
  await api.savePlan(plan.mes, plan);
  const fallas = [13, 19, 26, 27];
  for (let n = 1; n <= 38; n++) {
    const falla = fallas.includes(n);
    const d = { cups: falla ? 3 : plan.agua - n % 3, meals: [true, !falla, n % 4 > 0 && !falla, n % 3 > 0], ex: !falla && n % 7 !== 3, hb: !falla, mn: n % 5 > 0 && !falla };
    await api.saveLog(dia(n), d, window.KDIA.puntaje(d, plan));
  }
  await api.saveLog(hoy, { cups: 3, meals: [true, false, false, false], ex: false, hb: false, mn: false }, 16);
  for (const [n, p] of [[38, 68], [31, 67.6], [24, 67.1], [17, 67.2], [10, 66.5], [3, 66.1]]) await api.saveMeasure(dia(n), p, null);
};
