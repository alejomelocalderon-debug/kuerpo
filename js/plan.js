// Kuerpo: motor que arma el plan del mes a partir de la encuesta.
// Es educativo: porciones con el método de la mano, no dietas ni calorías prescritas.
(() => {
// ---------- Recetas ----------
// t: d desayuno · a almuerzo · c cena · s snack. x: lo que contiene (para filtrar).
const R = [
  // Desayunos
  {t:'d', n:'Arepa con huevos pericos y aguacate', x:['huevo'], i:'1 arepa mediana, 2 huevos, tomate y cebolla larga, ¼ de aguacate', p:'Sofríe tomate y cebolla sin aceite extra, agrega los huevos y revuelve. Sirve con la arepa asada y el aguacate.', img:'desayuno'},
  {t:'d', n:'Avena cocida con banano y canela', x:['lacteo'], i:'½ taza de avena en hojuelas, 1 taza de leche o bebida vegetal, ½ banano, canela', p:'Cocina la avena con la leche 5 minutos, sirve con el banano en rodajas y canela.', img:'batidos'},
  {t:'d', n:'Calentado ligero de frijol con huevo', x:['huevo'], i:'½ taza de frijoles cocidos, ⅓ de taza de arroz, 1 huevo, hogao', p:'Calienta frijol y arroz con una cucharada de hogao. Sirve con huevo en cacerola.', img:'mesa'},
  {t:'d', n:'Yogur griego con fruta y granola', x:['lacteo','gluten'], i:'1 taza de yogur griego natural, 1 taza de fresas o mango, 2 cucharadas de granola', p:'Arma el tazón en capas. Endulza solo con la fruta.', img:'batidos'},
  {t:'d', n:'Omelette de espinaca y queso campesino', x:['huevo','lacteo'], i:'2 huevos, 1 puñado de espinaca, 30 g de queso campesino, 1 tajada de pan integral', p:'Bate los huevos, cuaja en sartén antiadherente, agrega espinaca y queso y dobla.', img:'desayuno'},
  {t:'d', n:'Tostada integral con aguacate y huevo', x:['huevo','gluten'], i:'2 tajadas de pan integral, ¼ de aguacate, 1 o 2 huevos, limón y sal', p:'Tuesta el pan, unta el aguacate con limón y pon encima el huevo cocido o pochado.', img:'desayuno'},
  {t:'d', n:'Batido de banano, avena y maní', x:['lacteo','mani'], i:'1 banano, 3 cucharadas de avena, 1 cucharada de mantequilla de maní, 1 taza de leche', p:'Licúa todo con hielo. Ideal en días de entrenamiento temprano.', img:'batidos'},
  {t:'d', n:'Pancakes de avena y banano', x:['huevo'], i:'1 banano maduro, 2 huevos, 4 cucharadas de avena, canela', p:'Licúa, cocina pancakes pequeños en sartén caliente. Sirve con fruta picada.', img:'desayuno'},
  {t:'d', n:'Tazón de papaya, yogur y semillas', x:['lacteo'], i:'1 taza de papaya, ¾ de taza de yogur natural, 1 cucharada de chía o linaza', p:'Pica la papaya, agrega el yogur y las semillas.', img:'batidos'},
  {t:'d', n:'Arepa de maíz con queso y chocolate sin azúcar', x:['lacteo'], i:'1 arepa, 40 g de queso campesino, 1 pocillo de chocolate en agua o leche sin azúcar, 1 fruta', p:'Asa la arepa con el queso. Acompaña con el chocolate y la fruta.', img:'mesa'},
  // Almuerzos
  {t:'a', n:'Pollo a la plancha, arroz integral y ensalada', x:['pollo'], i:'Pechuga del tamaño de tu palma, arroz integral según tus porciones, ensalada de lechuga, tomate y pepino', p:'Adoba el pollo con ajo, limón y comino, ásalo 5 minutos por lado. Arma el plato modelo.', img:'mesa'},
  {t:'a', n:'Bowl de pollo, quinua y aguacate', x:['pollo'], i:'Pollo desmechado, quinua cocida, maíz tierno, tomate, aguacate, limón', p:'Cocina la quinua (1 parte por 2 de agua, 15 min). Arma el bowl y aliña con limón.', img:'bowl'},
  {t:'a', n:'Salmón al horno con papa criolla y brócoli', x:['pescado'], i:'Filete de salmón o trucha, papas criollas, brócoli', p:'Hornea papa criolla 25 min a 200 °C; agrega el pescado y el brócoli los últimos 12 min.', img:'salmon'},
  {t:'a', n:'Tilapia en salsa criolla con arroz', x:['pescado'], i:'Filete de tilapia, hogao, arroz, ensalada verde', p:'Cocina la tilapia tapada sobre el hogao 8 minutos. Sirve con arroz y ensalada.', img:'salmon'},
  {t:'a', n:'Lentejas con arroz y plátano al horno', x:[], i:'Lentejas guisadas, arroz, ½ plátano maduro al horno, ensalada', p:'Guisa las lentejas con hogao y comino. El plátano va al horno 20 min sin aceite.', img:'mesa'},
  {t:'a', n:'Carne magra a la plancha con yuca y ensalada', x:['carne'], i:'Bistec magro del tamaño de tu palma, yuca cocida, ensalada de repollo y zanahoria', p:'Asa la carne a fuego alto. Cocina la yuca en agua con sal.', img:'mesa'},
  {t:'a', n:'Ajiaco ligero con pollo', x:['pollo'], i:'Pechuga, papa criolla y pastusa, mazorca, guascas, ¼ de aguacate', p:'Cocina todo en agua con guascas 40 min. Usa crema solo si te cabe en tus porciones de grasa.', img:'mesa'},
  {t:'a', n:'Frijoles, arroz, huevo y aguacate', x:['huevo'], i:'Frijoles cocidos, arroz, 1 huevo, ¼ de aguacate, ensalada', p:'Versión liviana de la bandeja: sin chicharrón y con ensalada.', img:'mesa'},
  {t:'a', n:'Pasta integral con atún y tomate', x:['pescado','gluten'], i:'Pasta integral, 1 lata de atún en agua, tomate, ajo, albahaca, espinaca', p:'Sofríe ajo y tomate, agrega atún y espinaca, mezcla con la pasta.', img:'bowl'},
  {t:'a', n:'Bowl de garbanzos y vegetales asados', x:[], i:'Garbanzos cocidos, ahuyama, cebolla, pimentón, arroz o quinua, limón', p:'Asa los vegetales y los garbanzos con paprika 25 min. Sirve sobre el arroz.', img:'bowl'},
  {t:'a', n:'Cazuela ligera de camarones con arroz', x:['mariscos'], i:'Camarones, hogao, leche de coco ligera (2 cucharadas), arroz, ensalada', p:'Cocina los camarones 3 min en el hogao con la leche de coco.', img:'salmon'},
  {t:'a', n:'Wrap integral de pollo y vegetales', x:['pollo','gluten','lacteo'], i:'Tortilla integral, pollo, lechuga, tomate, zanahoria rallada, yogur con limón', p:'Rellena, enrolla y calienta 1 min en sartén.', img:'bowl'},
  {t:'a', n:'Tortilla de papa y espinaca con ensalada', x:['huevo'], i:'3 huevos, 1 papa cocida, espinaca, cebolla, ensalada verde', p:'Cuaja la tortilla a fuego bajo tapada. Corta en porciones.', img:'mesa'},
  // Cenas
  {t:'c', n:'Crema de ahuyama con pollo desmechado', x:['pollo'], i:'Ahuyama, cebolla, ajo, pollo desmechado', p:'Cocina y licúa la ahuyama. Sirve con el pollo encima.', img:'bowl'},
  {t:'c', n:'Ensalada tibia de atún, huevo y papa', x:['pescado','huevo'], i:'Atún en agua, 1 huevo duro, papa pequeña, habichuela, tomate', p:'Mezcla todo tibio con limón y una cucharadita de aceite de oliva.', img:'bowl'},
  {t:'c', n:'Tortilla de verduras con ensalada', x:['huevo'], i:'2 huevos, calabacín, cebolla, pimentón, ensalada', p:'Saltea las verduras, agrega los huevos batidos y tapa 4 minutos.', img:'desayuno'},
  {t:'c', n:'Pescado con vegetales salteados', x:['pescado'], i:'Filete de pescado, brócoli, zanahoria, habichuela, salsa soya baja en sodio', p:'Saltea los vegetales 4 min. Asa el pescado 3 min por lado.', img:'salmon'},
  {t:'c', n:'Pechuga al horno con puré de coliflor', x:['pollo','lacteo'], i:'Pechuga, coliflor, 1 cucharada de leche, ajo', p:'Hornea la pechuga 20 min. Cocina y tritura la coliflor con ajo y leche.', img:'mesa'},
  {t:'c', n:'Bowl de lentejas y vegetales', x:[], i:'Lentejas cocidas, pepino, tomate, cebolla morada, cilantro, limón', p:'Mezcla todo frío como ensalada. Rinde para dos días.', img:'bowl'},
  {t:'c', n:'Arepa integral con queso y ensalada', x:['lacteo'], i:'1 arepa, 40 g de queso, ensalada de tomate y pepino', p:'Asa la arepa con el queso. Acompaña con bastante ensalada.', img:'mesa'},
  {t:'c', n:'Wok de vegetales con huevo', x:['huevo'], i:'Repollo, zanahoria, cebolla larga, pimentón, 2 huevos, soya baja en sodio', p:'Saltea a fuego alto 4 min y agrega los huevos revueltos.', img:'bowl'},
  {t:'c', n:'Sopa de verduras con garbanzo', x:[], i:'Zanahoria, apio, cebolla, ahuyama, garbanzos cocidos', p:'Cocina todo 25 min. Congela porciones para la semana.', img:'bowl'},
  {t:'c', n:'Hamburguesa de frijol en hoja de lechuga', x:[], i:'Frijoles cocidos, avena, cebolla, comino, hojas de lechuga, tomate', p:'Tritura, forma tortas y dóralas. Sirve en hojas de lechuga.', img:'mesa'},
  // Snacks
  {t:'s', n:'Fruta con un puñado de maní', x:['mani'], i:'1 fruta, 1 puñado pequeño de maní sin sal', p:'', img:'agua'},
  {t:'s', n:'Yogur natural con fruta', x:['lacteo'], i:'1 vaso de yogur natural, ½ taza de fruta', p:'', img:'batidos'},
  {t:'s', n:'Huevo duro y una fruta', x:['huevo'], i:'1 huevo duro, 1 mandarina o manzana', p:'', img:'agua'},
  {t:'s', n:'Zanahoria y pepino con hummus', x:[], i:'Bastones de zanahoria y pepino, 2 cucharadas de hummus', p:'', img:'agua'},
  {t:'s', n:'Queso campesino con mango', x:['lacteo'], i:'40 g de queso campesino, ½ mango', p:'', img:'agua'},
  {t:'s', n:'Mandarina y almendras', x:['nueces'], i:'2 mandarinas, 10 almendras', p:'', img:'agua'},
  {t:'s', n:'Crispetas caseras', x:[], i:'3 tazas de crispetas hechas en casa con poca sal', p:'', img:'agua'},
  // Desayunos sin huevo ni lácteos. Van al final porque los planes guardados apuntan a cada receta por su posición.
  {t:'d', n:'Arepa con frijoles y aguacate', x:[], i:'1 arepa mediana, ½ taza de frijoles cocidos, hogao, ¼ de aguacate', p:'Asa la arepa. Calienta los frijoles con una cucharada de hogao y sírvelos encima con el aguacate.', img:'mesa'},
  {t:'d', n:'Tazón de papaya, banano y chía', x:[], i:'1 taza de papaya, ½ banano, 1 cucharada de chía o linaza, limón', p:'Pica la fruta, agrega la chía y unas gotas de limón. Deja reposar 5 minutos.', img:'batidos'}
];
const CARNICO = ['carne', 'pollo', 'pescado', 'mariscos'];

// ---------- Ejercicios por lugar y patrón ----------
const EX = {
  casa:   {empuje:['Flexiones (inclinadas si eres principiante)','Fondos en silla','Flexiones con pausa'], tiron:['Remo con mochila','Superman en el piso','Remo con toalla en la puerta'], pierna:['Sentadilla','Zancada atrás','Sentadilla búlgara en silla'], cadera:['Puente de glúteo','Peso muerto a una pierna sin peso','Puente a una pierna'], core:['Plancha','Plancha lateral','Dead bug'], cardio:['Jumping jacks','Mountain climbers','Burpee sin salto']},
  gym:    {empuje:['Press de pecho con mancuernas','Press militar con mancuernas','Press inclinado'], tiron:['Jalón al pecho','Remo en polea baja','Remo con mancuerna'], pierna:['Sentadilla goblet','Prensa de piernas','Zancadas con mancuernas'], cadera:['Peso muerto rumano','Hip thrust','Curl femoral en máquina'], core:['Plancha','Pallof press','Elevación de rodillas'], cardio:['Bicicleta estática','Caminadora inclinada','Remo ergómetro']},
  parque: {empuje:['Flexiones en banca','Fondos en banca','Flexiones en el piso'], tiron:['Remo invertido en barra baja','Dominada asistida con banda','Colgarse de la barra'], pierna:['Sentadilla','Step-up en banca','Zancadas caminando'], cadera:['Puente de glúteo en banca','Peso muerto a una pierna','Saltos al banco bajos'], core:['Plancha','Plancha lateral','Escaladores'], cardio:['Trote suave','Intervalos: 1 min rápido, 2 min suave','Subir escaleras']}
};
// Con qué se entrena en cada lugar. La primera opción es la que usa el plan del mes; las demás cambian solo los patrones que nombran.
const EQUIPO = {
  casa:   {propio:{}, mancuernas:{empuje:['Press en el piso con mancuernas','Press militar con mancuernas'], tiron:['Remo inclinado con mancuernas'], pierna:['Sentadilla goblet','Zancadas con mancuernas'], cadera:['Puente de glúteo con mancuerna','Peso muerto rumano']}},
  parque: {barras:{}, propio:{empuje:['Flexiones en el piso','Flexiones con pausa'], tiron:['Superman en el piso'], pierna:['Sentadilla','Zancadas caminando','Zancada atrás'], cadera:['Puente de glúteo','Peso muerto a una pierna','Puente a una pierna']}},
  gym:    {todo:{},
    maquinas:{empuje:['Press de pecho en máquina','Press de hombros en máquina'], tiron:['Jalón al pecho','Remo en polea baja'], pierna:['Prensa de piernas','Extensión de cuádriceps en máquina'], cadera:['Curl femoral en máquina'], core:['Pallof press']},
    pesas:{empuje:['Press de pecho con mancuernas','Press militar con mancuernas','Press inclinado'], tiron:['Remo con mancuerna','Remo inclinado con mancuernas'], pierna:['Sentadilla goblet','Zancadas con mancuernas'], cadera:['Peso muerto rumano','Hip thrust'], core:['Plancha','Plancha lateral','Dead bug']},
    propio:{empuje:['Flexiones en el piso','Flexiones con pausa'], tiron:['Remo invertido en barra baja','Dominada asistida con banda'], pierna:['Sentadilla','Zancada atrás'], cadera:['Puente de glúteo','Peso muerto a una pierna','Puente a una pierna'], core:['Plancha','Plancha lateral','Elevación de rodillas'], cardio:['Jumping jacks','Mountain climbers','Burpee sin salto']}}
};
const SESION = {
  A:['pierna','empuje','tiron','core'], B:['cadera','empuje','tiron','cardio'],
  T:['empuje','tiron','empuje','core'], P:['pierna','cadera','pierna','core'], C:['cardio','core','cardio','cadera']
};
const NOMBRE_S = {A:'Cuerpo completo A', B:'Cuerpo completo B', T:'Torso', P:'Pierna y glúteo', C:'Cardio y core'};
const SPLIT = {2:['A','B'], 3:['A','B','A'], 4:['T','P','T','P'], 5:['T','P','C','T','P'], 6:['T','P','C','T','P','C']};
const DIAS_SEM = {2:[1,4], 3:[1,3,5], 4:[1,2,4,5], 5:[1,2,3,4,5], 6:[1,2,3,4,5,6]}; // 0 = domingo
const DOSIS = {
  grasa:   {series:3, reps:'12 a 15', desc:'45 s', extra:'Cierra con 8 minutos de cardio a ritmo que te deje hablar con esfuerzo.'},
  musculo: {series:4, reps:'8 a 12', desc:'90 s', extra:'Anota tus cargas: cuando completes todas las repeticiones, sube un poco el peso.'},
  energia: {series:3, reps:'10 a 12', desc:'60 s', extra:'Termina con 5 minutos de estiramiento suave.'},
  ansiedad:{series:3, reps:'10 a 12', desc:'60 s', extra:'Termina con 10 minutos de caminata sin celular.'}
};
const SEMANAS = ['Semana 1: aprende la técnica, deja 3 repeticiones en reserva.', 'Semana 2: mismas series, suma 1 o 2 repeticiones.', 'Semana 3: agrega 1 serie al primer ejercicio.', 'Semana 4: semana más suave, baja una serie y evalúa cómo vas.'];

// ---------- Hábitos (ideas de Hábitos atómicos, en palabras propias) ----------
const H = {
  agua:   {n:'Agua después del café', f:'Después de servirme el café de la mañana, voy a tomarme un vaso de agua.', m:'Medio vaso.'},
  plato:  {n:'Plato modelo en el almuerzo', f:'Cuando me sirva el almuerzo, primero lleno la mitad del plato con verduras.', m:'Una porción de verdura, aunque sea pequeña.'},
  camina: {n:'Caminar después de almorzar', f:'Después de almorzar, camino 10 minutos antes de volver a la silla.', m:'Salir y dar una vuelta a la cuadra.'},
  prep:   {n:'Cocinar el domingo', f:'El domingo después del desayuno, cocino proteína y granos para tres días.', m:'Dejar listos solo los huevos duros.'},
  prot:   {n:'Proteína en el desayuno', f:'Cuando prepare el desayuno, incluyo primero la proteína: huevo, yogur o queso.', m:'Un huevo duro.'},
  sueno:  {n:'Celular fuera del cuarto', f:'Cuando conecte el celular a cargar, lo dejo fuera del cuarto y apago luces en 20 minutos.', m:'Dejarlo boca abajo y lejos de la cama.'},
  cargas: {n:'Anotar mis cargas', f:'Después de cada serie, anoto el peso y las repeticiones en mi celular.', m:'Anotar solo el primer ejercicio.'},
  luz:    {n:'Luz de mañana', f:'Después de cepillarme los dientes, salgo 10 minutos a la luz del día.', m:'Abrir la ventana y respirar un minuto.'},
  hora:   {n:'Misma hora de dormir', f:'Cuando suene la alarma de las 10 p. m., empiezo a prepararme para dormir.', m:'Ponerme la pijama a esa hora.'},
  pausa:  {n:'Pausa activa', f:'Cada vez que termine una reunión o tarea larga, me paro y me estiro 2 minutos.', m:'Pararme y respirar profundo tres veces.'},
  sentado:{n:'Comer sentado y sin pantalla', f:'Cuando me siente a comer, dejo el celular en otra habitación.', m:'Los primeros 5 bocados sin pantalla.'},
  tresr:  {n:'Tres respiraciones antes de picar', f:'Cuando tenga ganas de picar algo, primero hago tres respiraciones lentas y tomo agua.', m:'Una respiración.'},
  diario: {n:'Escribir el antojo', f:'Cuando aparezca un antojo fuerte, escribo en una línea qué estoy sintiendo.', m:'Escribir una sola palabra.'}
};
const RUTA_H = {grasa:['agua','plato','camina','prep'], musculo:['agua','prot','sueno','cargas'], energia:['agua','luz','hora','pausa'], ansiedad:['agua','sentado','tresr','diario']};
const MENTE = [
  {n:'Respiración 4-7-8', d:'Inhala 4 segundos, sostén 7, exhala 8. Cuatro rondas antes de dormir.', min:3},
  {n:'Tres cosas buenas', d:'Antes de dormir escribe tres cosas que salieron bien hoy, aunque sean pequeñas.', min:3},
  {n:'Caminata sin celular', d:'10 minutos caminando y fijándote en lo que ves, oyes y hueles.', min:10},
  {n:'Escaneo del cuerpo', d:'Acostado, recorre tu cuerpo de pies a cabeza y suelta la tensión de cada parte.', min:5}
];
const IDENT = {grasa:'Soy una persona que cuida lo que come sin castigarse.', musculo:'Soy una persona que entrena con constancia y se recupera bien.', energia:'Soy una persona que cuida su energía y su descanso.', ansiedad:'Soy una persona que escucha su cuerpo antes de comer.'};
const META = {grasa:'bajar grasa sin pasar hambre', musculo:'ganar músculo y fuerza', energia:'tener más energía en el día', ansiedad:'comer con calma y controlar la ansiedad'};

// ---------- Riesgo ----------
// Devuelve {bloquea, aval, motivos}. bloquea: no se genera plan. aval: necesita autorización médica.
function riesgo(r) {
  const parq = ['parq1','parq2','parq3','parq4','parq5','parq6','parq7'].filter(k => r[k] === 'si').length;
  const scoff = ['scoff1','scoff2','scoff3','scoff4','scoff5'].filter(k => r[k] === 'si').length;
  const motivos = [];
  if (+r.edad < 18) motivos.push('menor de edad');
  if (r.embarazo === 'si') motivos.push('embarazo o lactancia');
  if (scoff >= 2) motivos.push('señales de una relación difícil con la comida');
  const aval = parq > 0;
  return { bloquea: motivos.length > 0 || (aval && r.aval !== 'si'), aval, motivos, parq, scoff };
}

// ---------- Utilidades ----------
const hash = s => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const pick = (arr, i) => arr[((i % arr.length) + arr.length) % arr.length];

function porciones(r) {
  const h = r.sexo === 'hombre';
  const P = {grasa:[1, 1, 2, 1], musculo:[1.5, 2, 2, 1], energia:[1, 1.5, 2, 1], ansiedad:[1, 1.5, 2, 1]}[r.objetivo] ?? [1, 1.5, 2, 1];
  const act = r.actividad === 'activa' ? 0.5 : 0;
  return {
    proteina: P[0] + (h ? 0.5 : 0),
    carbohidrato: P[1] + (h ? 0.5 : 0) + act,
    verdura: P[2],
    grasa: P[3] + (h ? 1 : 0)
  };
}

function aguaVasos(peso) { return Math.max(6, Math.min(12, Math.round((+peso || 65) * 0.035 / 0.25))); }

// ---------- Generar plan ----------
function generar(r, opts = {}) {
  const mes = opts.mes ?? new Date().toISOString().slice(0, 7);
  const semilla = hash((opts.email ?? '') + mes);
  const no = new Set();
  if (r.alimentacion === 'vegetariana') CARNICO.forEach(x => no.add(x));
  if (r.alimentacion === 'pescetariana') ['carne', 'pollo'].forEach(x => no.add(x));
  for (const x of (r.excluir ?? [])) no.add(x);
  const ok = rec => !rec.x.some(x => no.has(x));
  const lista = t => { const l = R.filter(x => x.t === t && ok(x)); return l.length ? l : R.filter(x => x.t === t && !x.x.some(y => CARNICO.includes(y))); };
  const D = lista('d'), A = lista('a'), C = lista('c'), S = lista('s');

  // Calendario de 28 días: cada semana repite 2 almuerzos para cocinar por tandas
  const dias = [];
  for (let d = 0; d < 28; d++) {
    const s = semilla + Math.floor(d / 7) * 3;
    dias.push({
      desayuno: R.indexOf(pick(D, s + d)),
      almuerzo: R.indexOf(pick(A, s + Math.floor(d / 2))),
      cena: R.indexOf(pick(C, s + d * 2)),
      snack: R.indexOf(pick(S, s + d))
    });
  }

  const nDias = Math.max(2, Math.min(6, +r.dias || 3));
  const lugar = EX[r.lugar] ? r.lugar : 'casa';
  const dosis = { ...DOSIS[r.objetivo] ?? DOSIS.energia };
  if (r.nivel === 'principiante') dosis.series = Math.max(2, dosis.series - 1);
  const prog = opts.progreso ?? 0; // 0 primer mes, sube con la constancia
  const sesiones = SPLIT[nDias].map((k, j) => ({
    clave: k, nombre: NOMBRE_S[k],
    ejercicios: SESION[k].map((pat, q) => ({
      n: pick(EX[lugar][pat], (r.nivel === 'principiante' ? 0 : 1) + prog + (k === 'B' ? 1 : 0) + (j >= 3 ? 1 : 0) + (q === 2 && pat === SESION[k][0] ? 1 : 0)),
      series: pat === 'cardio' ? 1 : dosis.series,
      reps: pat === 'core' ? '30 a 45 s' : pat === 'cardio' ? (r.minutos >= 45 ? '15 min' : '8 min') : dosis.reps,
      desc: dosis.desc
    }))
  }));

  let ruta = [...RUTA_H[r.objetivo] ?? RUTA_H.energia];
  if (+r.sueno && +r.sueno < 6 && !ruta.includes('sueno')) ruta[2] = 'sueno';
  if (r.habito_propio) ruta[3] = null;
  const habitos = ruta.map((k, w) => k ? { semana: w + 1, ...H[k] } : { semana: 4, n: 'Tu hábito propuesto', f: `Después de ${r.ancla || 'mi rutina de la mañana'}, voy a ${r.habito_propio}.`, m: 'Hacer la versión de 2 minutos.' });

  const estres = +r.estres || 3;
  const mente = (estres >= 4 ? [0, 3, 2, 1] : [1, 0, 2, 3]).map((k, w) => ({ semana: w + 1, ...MENTE[k] }));

  return {
    version: 1, mes, objetivo: r.objetivo, meta: META[r.objetivo] ?? META.energia,
    identidad: IDENT[r.objetivo] ?? IDENT.energia,
    porciones: porciones(r), agua: aguaVasos(r.peso),
    comidas: dias, entreno: { lugar, dias: nDias, diasSemana: DIAS_SEM[nDias], minutos: +r.minutos || 30, sesiones, extra: dosis.extra, semanas: SEMANAS },
    habitos, mente,
    aval: riesgo(r).aval
  };
}

// Ajuste dentro del mes. d = { series, verdura } suma o quita; corto = sesiones con un ejercicio menos.
// plan.ajuste guarda el total para que el plan del mes siguiente lo conserve.
const entre = (v, a, b) => Math.max(a, Math.min(b, v));
function mover(plan, d) {
  const a = { series: 0, verdura: 0, corto: false, ...plan.ajuste };
  const p = structuredClone(plan);
  const series = entre(a.series + (d.series ?? 0), -1, 1), verdura = entre(a.verdura + (d.verdura ?? 0), 0, 1), corto = d.corto ?? a.corto;
  for (const s of p.entreno.sesiones) {
    if (s.fuera) { s.ejercicios.push(s.fuera); delete s.fuera; }
    for (const e of s.ejercicios) if (e.series > 1) { e.base ??= e.series; e.series = Math.max(2, e.base + series); }
    if (corto && s.ejercicios.length > 3) s.fuera = s.ejercicios.pop();
  }
  p.porciones.verdura += verdura - a.verdura;
  p.ajuste = { ...a, series, verdura, corto };
  return p;
}

// Respuestas del ajuste rápido → cambios y lo que se le cuenta a la persona
function ajustar(plan, r, dia) {
  const d = {}, dice = [];
  const antes = { series: 0, verdura: 0, corto: false, ...plan.ajuste };
  if (r.esfuerzo === 'facil') d.series = 1;
  if (r.esfuerzo === 'duro') d.series = -1;
  if (r.tiempo === 'no') d.corto = true;
  if (r.tiempo === 'sobra') d.corto = false;
  if (r.hambre === 'si') d.verdura = 1;
  const p = mover(plan, d), q = p.ajuste;
  const series = x => x.entreno.sesiones.reduce((t, s) => t + (s.ejercicios[0]?.series ?? 0), 0), va = series(p) - series(plan);
  if (va > 0) dice.push('Sumamos una serie a tus ejercicios.');
  if (va < 0) dice.push('Quitamos una serie para que termines con buena técnica.');
  if (r.esfuerzo === 'duro' && va === 0) dice.push('Ya tienes el mínimo de series. Haz menos repeticiones y descansa 30 segundos más entre series.');
  if (q.corto && !antes.corto) dice.push('Tus sesiones quedan con un ejercicio menos.');
  if (!q.corto && antes.corto) dice.push('Tus sesiones vuelven a estar completas.');
  if (q.verdura > antes.verdura) dice.push('Sumamos un puño de verdura en tus comidas principales, que llena más.');
  q.dia = dia;
  return { plan: p, dice };
}

// La sesión de hoy según dónde se entrena, con qué y qué tipo. Conserva series, repeticiones y descansos del plan.
// hoy = { lugar, equipo, tipo }. giro cambia los ejercicios (la semana del mes); quien empieza se queda con los básicos.
function paraHoy(plan, hoy, giro = 0) {
  const en = plan.entreno, lugar = EX[hoy.lugar] ? hoy.lugar : 'casa', tipo = SESION[hoy.tipo] ? hoy.tipo : 'A';
  const equipo = EQUIPO[lugar][hoy.equipo] ? hoy.equipo : Object.keys(EQUIPO[lugar])[0];
  const datos = { clave: `${lugar}-${equipo}-${tipo}`, tipo, lugar, equipo, nombre: tipo === 'A' || tipo === 'B' ? 'Cuerpo completo' : NOMBRE_S[tipo] };
  const suya = en.sesiones.find(s => s.clave === tipo);
  if (suya && lugar === en.lugar && equipo === Object.keys(EQUIPO[lugar])[0]) return { ...suya, ...datos };
  const fuerza = en.sesiones.flatMap(s => s.ejercicios).find(e => e.series > 1 && !/ s$/.test(e.reps));
  const d = { ...DOSIS[plan.objetivo] ?? DOSIS.energia, ...fuerza };
  const empieza = (d.base ?? d.series) < (DOSIS[plan.objetivo] ?? DOSIS.energia).series, van = new Set();
  const ejercicios = SESION[tipo].map(pat => {
    const l = EQUIPO[lugar][equipo][pat] ?? EX[lugar][pat], i = empieza ? 0 : 1 + giro + (tipo === 'B' ? 1 : 0);
    const n = l.map((_, k) => pick(l, i + k)).find(x => !van.has(x)) ?? pick(l, i);
    van.add(n);
    return { n, series: pat === 'cardio' ? 1 : d.series, reps: pat === 'core' ? '30 a 45 s' : pat === 'cardio' ? (en.minutos >= 45 ? '15 min' : '8 min') : d.reps, desc: d.desc };
  });
  if (plan.ajuste?.corto) ejercicios.pop();
  return { ...datos, ejercicios };
}

// Otra receta para ese momento del día. Solo usa las que ya están en el plan, así respeta lo que la persona no come.
function otraReceta(plan, d, k) {
  const hay = [...new Set(plan.comidas.map(c => c[k]))].sort((a, b) => a - b), va = plan.comidas[d][k];
  if (hay.length < 2) return null;
  const p = structuredClone(plan);
  p.comidas[d][k] = hay[(hay.indexOf(va) + 1) % hay.length];
  return p;
}

// Ajuste del mes siguiente a partir del check-in mensual
function siguiente(inicial, chequeo, opts = {}) {
  const r = { ...inicial, ...chequeo.cambios };
  if (chequeo.peso) r.peso = chequeo.peso;
  const cons = +chequeo.constancia || 0; // 0-100
  const progreso = (opts.progreso ?? 0) + (cons >= 70 ? 1 : 0);
  if (cons < 40 && +r.dias > 2) r.dias = +r.dias - 1;  // nunca fallar dos veces: plan más fácil
  if (chequeo.dificil === 'tiempo') r.minutos = Math.min(+r.minutos || 30, 30);
  const { series = 0, verdura = 0, corto = false } = opts.ajuste ?? {};
  return { respuestas: r, plan: mover(generar(r, { ...opts, progreso }), { series, verdura, corto }) };
}

window.KPLAN = { R, generar, siguiente, ajustar, paraHoy, otraReceta, riesgo, aguaVasos };
})();
