# Kuerpo

Sitio de Kuerpo: landing, registro solo con pago, entrevista inicial, plan mensual automático y panel de cada cliente.

- Estático (GitHub Pages) + Supabase (cuentas y base de datos) + Hotmart (cobro mensual) + Resend (correos).
- Configuración en `js/config.js`. Sin datos de Supabase funciona en modo demostración.
- Pasos para conectarlo: [GUIA.md](GUIA.md).

## La app

`app.html` es la app del miembro: se instala desde el navegador (`manifest.webmanifest` + `sw.js`) y abre sin internet con la última copia guardada en el celular. `app.html?demo` la muestra con datos de ejemplo, sin cuenta. En computador el miembro sigue entrando a `miembros.html`.

- Los planes, sus precios y lo que abre cada uno en la app están en `js/niveles.js`. `app.html?demo&plan=esencial` (o `impulso`, `total`) muestra cada uno. El bloqueo es solo de la interfaz: no protege datos.
- Las reglas de puntaje y racha están en `js/dia.js` y las usan la app y el panel.
- Receta nueva en `js/plan.js`: revisa que sus ingredientes estén en `js/mercado.js`. Ejercicio nuevo: agrega su técnica en `js/tecnica.js` y su movimiento en `js/mueve.js`.
- Las figuras de los ejercicios se dibujan en 3D en el celular (`js/anima.js`), sin videos. Si a un ejercicio le falta el movimiento o el equipo no tiene WebGL, se ve solo el texto.
- Si cambias una foto, fuente o ícono sin cambiarle el nombre, sube la versión `V` en `sw.js`.
