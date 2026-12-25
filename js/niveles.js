// Kuerpo: los planes y lo que abre cada uno en la app. Los leen la página de ventas, el panel y la app:
// si cambia un precio o lo que incluye un plan, se cambia aquí (y en los datos JSON-LD de index.html).
(() => {
const PLANES = {
  esencial: { nombre: 'Esencial', precio: 9.90, nivel: 1, items: ['La app con tu plan del mes, en el celular y el computador', 'Recetas de 4 semanas con tus porciones', 'Rutina con animación 3D de cada ejercicio', 'Retos diarios, racha y medallas', 'Check-in mensual y plan nuevo cada mes'] },
  impulso: { nombre: 'Impulso', precio: 17.90, nivel: 2, items: ['Todo lo de Esencial', 'Entreno guiado con cronómetro y descansos', 'Lista de mercado que se arma sola', 'Cambias las recetas que no te gusten', 'Ajuste de tu plan cada 2 semanas'] },
  total: { nombre: 'Total', precio: 32.90, nivel: 3, items: ['Todo lo de Impulso', 'Ajuste de tu plan cada semana', 'Módulo de sueño y estrés con pausas guiadas', 'Informe de tus últimos 90 días, siempre al día'] },
  // En grupo: cada persona tiene su cuenta y su plan. Los cupos de verdad los controla la base de datos (cupos_de en schema.sql).
  duo: { nombre: 'Dúo', precio: 24.90, nivel: 2, grupo: true, items: ['2 cuentas en la app, un plan para cada persona', 'Todo lo de Impulso para los dos', 'Tablero con las dos rachas', 'Reto del mes entre los dos'] },
  familia: { nombre: 'Familia', precio: 44.90, nivel: 2, grupo: true, items: ['Hasta 5 cuentas en la app, un plan para cada persona', 'Todo lo de Impulso para cada integrante', 'Tablero con el ranking de rachas', 'Reto grupal del mes', 'Agregas o cambias personas desde la app'] },
  empresa: { nombre: 'Empresa', precio: 7.90, nivel: 2, grupo: true, items: ['Una cuenta en la app para cada persona', 'Todo lo de Impulso para cada integrante', 'Reto del mes de todo el equipo', 'Avance total del equipo para Recursos Humanos, sin datos de nadie en particular'] }
};
// Función de la app → nivel desde el que se abre
const DESDE = { guiado: 2, mercado: 2, cambiar: 2, ajuste: 2, calma: 3, informe: 3 };
const nivel = plan => PLANES[plan]?.nivel ?? 1;
window.KNIVEL = {
  PLANES, nivel,
  esGrupo: plan => !!PLANES[plan]?.grupo,
  puede: (plan, f) => nivel(plan) >= DESDE[f],
  planPara: f => Object.values(PLANES).find(p => !p.grupo && p.nivel === DESDE[f]).nombre,
  cadaCuanto: plan => nivel(plan) >= 3 ? 7 : 14 // días entre ajustes
};
})();
