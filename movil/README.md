# App de Android de Kuerpo

Las mismas páginas del sitio, empaquetadas con Capacitor. Se descarga desde `descargar.html`; no está en Google Play.

**Publicar una versión nueva**
1. Sube `name` y `build` en `version.json` y haz push. GitHub Actions (`App Android`) arma `app-release-unsigned.apk` y lo prueba en un celular simulado.
2. Descarga el artefacto `instalador` y fírmalo fuera de GitHub con la llave de Kuerpo: `java -jar apksigner.jar sign --ks kuerpo.jks --out kuerpo.apk alineado.apk`.
3. Pon el resultado en `descargas/kuerpo.apk` y copia `version.json` a `descargas/version.json`. La app avisa sola.

Las páginas van copiadas dentro del instalador: si un cambio del sitio importa en la app, publica también una versión nueva.

La llave **nunca** entra al repositorio. Si se pierde, nadie puede actualizar: tendrían que desinstalar y volver a instalar.
No cambies el identificador `com.kunamedios.kuerpo`.
