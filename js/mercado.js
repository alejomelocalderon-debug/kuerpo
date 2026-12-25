// Kuerpo: lista de mercado de la semana a partir de las recetas del plan.
(() => {
// [grupo, nombre en la lista, cómo aparece en los ingredientes]
const CAT = [
  ['Frutas y verduras', 'Tomate', /tomate/], ['Frutas y verduras', 'Cebolla', /cebolla|hogao/], ['Frutas y verduras', 'Aguacate', /aguacate/],
  ['Frutas y verduras', 'Banano', /banano/], ['Frutas y verduras', 'Fresas o mango', /fresas/], ['Frutas y verduras', 'Mango', /½ mango/],
  ['Frutas y verduras', 'Papaya', /papaya/], ['Frutas y verduras', 'Fruta de temporada', /1 fruta|de fruta/], ['Frutas y verduras', 'Mandarina o manzana', /mandarina/],
  ['Frutas y verduras', 'Limón', /limón/], ['Frutas y verduras', 'Espinaca', /espinaca/], ['Frutas y verduras', 'Lechuga', /lechuga/],
  ['Frutas y verduras', 'Verduras para ensalada', /^ensalada$|ensalada verde/], ['Frutas y verduras', 'Pepino', /pepino/], ['Frutas y verduras', 'Brócoli', /brócoli/],
  ['Frutas y verduras', 'Zanahoria', /zanahoria/], ['Frutas y verduras', 'Repollo', /repollo/], ['Frutas y verduras', 'Pimentón', /pimentón/],
  ['Frutas y verduras', 'Calabacín', /calabacín/], ['Frutas y verduras', 'Habichuela', /habichuela/], ['Frutas y verduras', 'Coliflor', /coliflor/],
  ['Frutas y verduras', 'Ahuyama', /ahuyama/], ['Frutas y verduras', 'Apio', /apio/], ['Frutas y verduras', 'Maíz tierno o mazorca', /maíz tierno|mazorca/],
  ['Frutas y verduras', 'Papa', /papa(?!ya)/], ['Frutas y verduras', 'Yuca', /yuca/], ['Frutas y verduras', 'Plátano maduro', /plátano/],
  ['Frutas y verduras', 'Ajo', /ajo/], ['Frutas y verduras', 'Cilantro, albahaca o guascas', /cilantro|albahaca|guascas/],
  ['Proteínas', 'Huevos', /huevo/], ['Proteínas', 'Pollo', /pechuga|\bpollo/], ['Proteínas', 'Carne magra de res', /bistec/],
  ['Proteínas', 'Pescado (tilapia, trucha o salmón)', /filete de/], ['Proteínas', 'Atún en agua', /atún/], ['Proteínas', 'Camarones', /camarones/],
  ['Proteínas', 'Lentejas', /lentejas/], ['Proteínas', 'Frijoles', /frijol/], ['Proteínas', 'Garbanzos', /garbanzo/], ['Proteínas', 'Hummus', /hummus/],
  ['Lácteos', 'Yogur natural o griego', /yogur/], ['Lácteos', 'Queso campesino', /queso/], ['Lácteos', 'Leche o bebida vegetal', /(?:de|vegetal|taza de) leche|^leche(?! de coco)|bebida vegetal/],
  ['Granos y harinas', 'Arepas de maíz', /arepa/], ['Granos y harinas', 'Avena en hojuelas', /avena/], ['Granos y harinas', 'Arroz', /arroz/],
  ['Granos y harinas', 'Quinua', /quinua/], ['Granos y harinas', 'Pan integral', /pan integral/], ['Granos y harinas', 'Pasta integral', /pasta/],
  ['Granos y harinas', 'Tortillas integrales', /tortilla/], ['Granos y harinas', 'Granola', /granola/], ['Granos y harinas', 'Maíz para crispetas', /crispetas/],
  ['Despensa', 'Maní sin sal', /puñado pequeño de maní/], ['Despensa', 'Mantequilla de maní', /mantequilla de maní/], ['Despensa', 'Almendras', /almendras/],
  ['Despensa', 'Chía o linaza', /chía/], ['Despensa', 'Canela y comino', /canela|comino/], ['Despensa', 'Salsa soya baja en sodio', /soya/],
  ['Despensa', 'Leche de coco ligera', /leche de coco/], ['Despensa', 'Chocolate sin azúcar', /chocolate/]
];
const trozos = i => i.toLowerCase().split(',').map(x => x.trim());
const comprar = trozo => CAT.filter(([, , re]) => re.test(trozo));

// dias: los días del plan que se van a cocinar. Devuelve [{grupo, items: [{n, veces}]}]
const lista = (dias, R) => {
  const veces = new Map();
  for (const d of dias) for (const k of ['desayuno', 'almuerzo', 'cena', 'snack']) {
    const de = new Set(trozos(R[d[k]].i).flatMap(t => comprar(t)));
    for (const c of de) veces.set(c, (veces.get(c) ?? 0) + 1);
  }
  return [...new Set(CAT.map(c => c[0]))].map(grupo => ({
    grupo, items: CAT.filter(c => c[0] === grupo && veces.has(c)).map(c => ({ n: c[1], veces: veces.get(c) }))
  })).filter(g => g.items.length);
};
window.KMERCADO = { lista, trozos, comprar };
})();
