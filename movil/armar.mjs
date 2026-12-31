// Copia a www/ las páginas del sitio que van dentro de la app. Las demás (ventas, blog, descarga) se abren en el navegador.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const PAGINAS = ['app.html', 'registro.html', 'encuesta.html', 'miembros.html', 'contrato.html', 'terminos.html', 'privacidad.html'];
rmSync('www', { recursive: true, force: true }); mkdirSync('www');
for (const d of ['css', 'js', 'fonts', 'icons', 'img']) cpSync(`../${d}`, `www/${d}`, { recursive: true });
const { build } = JSON.parse(readFileSync('version.json', 'utf8'));
writeFileSync('www/js/movil.js', readFileSync('movil.js', 'utf8').replace('__BUILD__', String(build)));
for (const p of PAGINAS) {
  const h = readFileSync(`../${p}`, 'utf8'), marca = '<script src="js/config.js"></script>';
  if (!h.includes(marca)) throw new Error(`${p} no carga js/config.js`);
  writeFileSync(`www/${p}`, h.replace(marca, marca + '\n<script src="js/movil.js"></script>'));
}
writeFileSync('www/index.html', '<!DOCTYPE html><meta charset="utf-8"><title>Kuerpo</title><style>body{background:#e4ff3a}</style><script>location.replace("app.html")</script>');
