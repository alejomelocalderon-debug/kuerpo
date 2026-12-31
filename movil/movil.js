// Kuerpo dentro de la app de Android: lo que el navegador del celular hace solo y aquí hay que pedírselo al sistema.
(() => {
const WEB = 'https://alejomelocalderon-debug.github.io/kuerpo/', BUILD = __BUILD__;
window.KUERPO.WEB = WEB;
const cap = window.Capacitor, pide = (plugin, metodo, o = {}) => cap.nativePromise(plugin, metodo, o);

// Páginas que no viajan dentro de la app: se abren en el navegador.
const DENTRO = ['app.html', 'registro.html', 'encuesta.html', 'miembros.html', 'contrato.html', 'terminos.html', 'privacidad.html'];
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]'), h = a?.getAttribute('href');
  if (!h || /^([a-z]+:|#)/i.test(h) || DENTRO.includes(h.split(/[?#]/)[0])) return;
  a.href = WEB + h; a.target = '_blank';
}, true);

// Compartir texto o imagen
const base64 = f => new Promise((si, no) => { const r = new FileReader(); r.onload = () => si(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(f); });
navigator.canShare = () => true;
navigator.share = async ({ text, url, files }) => {
  const o = { text, url };
  if (files?.length) { const f = files[0]; o.files = [(await pide('Filesystem', 'writeFile', { path: f.name, data: await base64(f), directory: 'CACHE' })).uri]; delete o.url; }
  try { await pide('Share', 'share', o); } catch (x) { if (/cancel/i.test(x.message)) x = new DOMException('cancelado', 'AbortError'); throw x; }
};

// Botón Atrás: cierra la hoja abierta, vuelve o sale.
cap.addListener('App', 'backButton', ({ canGoBack }) => {
  const d = document.querySelector('dialog[open]');
  if (d) return d.close();
  const pagina = location.pathname.split('/').pop();
  if (canGoBack && !(pagina === 'app.html' && !location.search) && pagina !== 'registro.html') history.back(); else pide('App', 'exitApp');
});

// La app no se actualiza sola: avisa cuando hay una versión nueva para descargar.
fetch(WEB + 'descargas/version.json', { cache: 'no-store' }).then(r => r.json()).then(v => {
  if (!(v.build > BUILD)) return;
  const a = document.createElement('a');
  a.href = WEB + 'descargar.html'; a.target = '_blank'; a.textContent = 'Hay una versión nueva de Kuerpo. Toca para descargarla';
  a.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:30;padding:14px;border-radius:14px;background:#0e1a14;color:#e4ff3a;font-weight:700;text-align:center;text-decoration:none';
  document.body.append(a);
}).catch(() => {});
})();
