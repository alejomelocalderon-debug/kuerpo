// Kuerpo: permite instalar la app y abrirla sin internet.
// Páginas, estilos y scripts: primero la red (así cada cambio del sitio se ve enseguida) y la copia si no hay conexión.
// Fotos, fuentes e íconos: primero la copia. Al cambiar uno de esos archivos sin cambiarle el nombre, sube el número de versión.
const V = 'kuerpo-3';
const BASE = ['app.html', 'manifest.webmanifest', 'css/kuerpo-app.css', 'js/vendor/supabase-2.121.0.js', 'js/config.js', 'js/api.js', 'js/niveles.js', 'js/plan.js', 'js/dia.js', 'js/mercado.js', 'js/tecnica.js', 'js/mueve.js', 'js/anima.js', 'js/muestra.js', 'js/app.js',
  'fonts/anton.woff2', 'fonts/inter.woff2', 'icons/kuerpo-192.png', 'icons/favicon.svg', 'icons/kuerpo-simbolo-tinta.svg', 'icons/kuerpo-logo-tinta.svg', 'icons/kuna-simbolo-color.png', 'icons/kuna-simbolo-negativo.png',
  ...['abdominales', 'agua', 'batidos', 'bowl', 'correr', 'desayuno', 'esterilla', 'flexiones', 'mancuernas', 'mesa', 'salmon'].map(n => `img/${n}.jpg`)];

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(V).then(c => c.addAll(BASE))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('kuerpo-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // la base de datos y Hotmart nunca pasan por aquí
  const ruta = u.pathname.slice(new URL(self.registration.scope).pathname.length);
  if (!BASE.includes(ruta)) return;
  const copia = () => caches.match(ruta === 'app.html' ? 'app.html' : e.request, { ignoreSearch: true });
  if (/^(img|fonts|icons)\//.test(ruta)) return e.respondWith(copia().then(r => r || fetch(e.request)));
  e.respondWith((async () => {
    try {
      const r = await fetch(e.request);
      if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(V).then(x => x.put(ruta, c))); }
      return r;
    } catch (x) { return (await copia()) ?? Response.error(); }
  })());
});
