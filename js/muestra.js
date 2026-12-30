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

// Grupo de ejemplo para la demo de Dúo, Familia y Empresa. racha y mes son los de Laura.
window.KMUESTRA.grupo = (plan, racha, mes) => {
  const yo = { yo: true, titular: true, cuenta: true, nombre: 'Laura', email: 'laura@ejemplo.com', racha, mes };
  const otros = [['Andrés', 9, .8], ['Sofía', 15, .95], ['Julián', 2, .5]].map(([nombre, r, k]) => ({ yo: false, titular: false, cuenta: true, nombre, email: `${nombre.normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase()}@ejemplo.com`, racha: r, mes: Math.round(new Date().getDate() * k) }));
  if (plan === 'empresa') return { plan, titular: true, cupos: 20, personas: 18, con_cuenta: 16, dias_mes: new Date().getDate() * 11, gente: [yo, ...otros.map(({ email }) => ({ yo: false, titular: false, cuenta: true, email }))] };
  const gente = [yo, ...otros.slice(0, plan === 'duo' ? 1 : 3)];
  return { plan, titular: true, cupos: plan === 'duo' ? 2 : 5, personas: gente.length, con_cuenta: gente.length, dias_mes: gente.reduce((t, g) => t + g.mes, 0), gente };
};

// Recorrido de la demo: qué abre cada plan y en qué parte de la app se ve. [título, qué hace, pestaña, elemento]
window.KMUESTRA.paseo = plan => {
  const N = window.KNIVEL, nivel = N.nivel(plan), p = [];
  if (N.esGrupo(plan)) p.push(plan === 'empresa' ? ['Avance del equipo', 'El total de todos, sin mostrar los datos de nadie en particular', 'progreso', '#grupoB'] : ['Tablero de tu grupo', 'La racha de cada persona y el reto del mes', 'progreso', '#grupoB']);
  if (nivel >= 3) p.push(['Sueño y estrés', 'Pausas guiadas para dormir mejor y bajar el ritmo', 'hoy', '#calma'], ['Informe de 90 días', 'Qué cumples, qué se te dificulta y tu mejor día', 'progreso', '#informe']);
  if (nivel >= 2) p.push(['Entreno guiado', 'Serie por serie, con cronómetro y descansos', 'entrenar', '#eSes'], ['Lista de mercado', 'Se arma sola con las recetas de la semana', 'comer', '[data-c=mercado]'],
    ['Cambiar recetas', 'Toca un plato y cámbialo por otro', 'comer', '[data-c=menu]'], ['Ajustar el plan', nivel >= 3 ? 'Cada semana, con 3 preguntas' : 'Cada 2 semanas, con 3 preguntas', 'hoy', '#ajuste']);
  if (nivel < 2) p.push(['Rutina con animación 3D', 'Mira cómo se hace cada ejercicio', 'entrenar', '#eSes'], ['Recetas con tus porciones', 'Qué comer cada día, durante 4 semanas', 'comer', '[data-c=menu]'], ['Retos diarios', 'Agua, comidas, entreno y hábitos', 'hoy', '#heroEj'], ['Racha y medallas', 'Cómo va tu mes, listo para compartir', 'progreso', '#cifras']);
  return p;
};
window.KMUESTRA.resumen = {
  esencial: 'Tu plan completo, los retos diarios y la racha.',
  impulso: 'Suma entreno guiado, lista de mercado, cambio de recetas y ajustes cada 2 semanas.',
  total: 'Suma sueño y estrés, el informe de 90 días y ajustes cada semana.',
  duo: 'Todo lo de Impulso para dos personas, con tablero de rachas.',
  familia: 'Todo lo de Impulso para hasta 5 personas, con tablero de rachas.',
  empresa: 'Todo lo de Impulso para cada persona y el avance total del equipo.'
};
