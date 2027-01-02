# Kuerpo: cómo dejar la página funcionando

Tiempo total aproximado: 1 hora. Todo tiene plan gratuito para empezar.

## Cómo funciona
1. La persona hace el test de la landing y puede dejar sus datos. Quedan guardados en la base de leads.
2. Compra un plan en Hotmart. Hotmart avisa a la base de datos (webhook) y ese correo queda habilitado.
3. Hotmart la manda a `registro.html`. Ahí crea su cuenta con el mismo correo y acepta los términos y la política de datos. Si el correo no ha pagado, el sistema no la deja registrarse.
   Quien paga firma el contrato en `contrato.html`: queda en PDF en su cuenta. Las personas invitadas a un grupo no firman.
4. Autoriza aparte el uso de sus datos de salud y responde la entrevista (salud, meta, comida, hábitos). Si hay riesgo, no se genera el plan y se le indica que busque atención profesional.
5. Su plan del mes aparece al instante en la app y en el panel web: Mi día, Mi plan, Mi crecimiento, Mis datos, Estado de cuenta y Facturación.
6. Lo que ve en la app depende de su plan (`js/niveles.js`). En Dúo, Familia y Empresa, quien paga agrega desde la app los correos de su grupo y cada persona crea su propia cuenta.
   Empresa no tiene enlace de pago: la fila se crea a mano en `subscriptions` con `plan = 'empresa'` y `cupos` = personas pagadas. En `precio` va el total del mes, porque ese valor sale en el contrato.
7. Si un cobro falla hay 5 días para pagar y 10 de gracia. Después, y solo si el aviso salió por correo mínimo 3 días antes, la cuenta pasa a modo consulta: ve todo, pero no registra. Se abre sola al pagar. Si cancela, conserva el acceso hasta el último día pagado.
8. Todos los días a las 7:00 a. m. (hora de Bogotá) llega a info@kunamedios.com un correo con leads y clientes en CSV, y la lista de pagos por facturar.
9. **Facturas:** Hotmart no factura en Colombia. Por cada pago de esa lista, haz la factura en el portal gratuito de la DIAN con el correo del cliente, para que le llegue. Si hubo devolución, la lista pide la nota crédito.
10. **Textos legales:** están en `js/legal.js`. La función `firmar-contrato` lleva una copia exacta; el mismo archivo explica cómo cambiarlos.
11. **App de Android:** se descarga en `descargar.html`. Cómo publicar una versión nueva: `movil/README.md`.

## Paso 1. GitHub (donde vive la página)
1. En github.com, crea un repositorio **público** llamado `kuerpo`, vacío y sin README.
2. Avísale a Claude para que suba los archivos.
3. En el repositorio, entra a **Settings → Pages**, elige **Deploy from a branch**, rama `main`, carpeta `/ (root)` y guarda.
4. En unos minutos la página queda en `https://alejomelocalderon-debug.github.io/kuerpo/`.
5. Más adelante puedes poner un dominio propio, como kuerpo.fit, en la misma pantalla.

## Paso 2. Supabase (cuentas, contraseñas y base de datos)
1. Crea una cuenta en supabase.com y un proyecto nuevo llamado `kuerpo`, en la región São Paulo. Guarda la contraseña de la base de datos en un lugar seguro.
2. Entra a **SQL Editor → New query**, pega todo el archivo `supabase/schema.sql` y dale **Run**.
3. En **Authentication → URL Configuration**:
   - Site URL: `https://alejomelocalderon-debug.github.io/kuerpo/`
   - Redirect URLs: agrega `https://alejomelocalderon-debug.github.io/kuerpo/**`
4. En **Authentication → Providers → Email**, deja activo "Confirm email".
5. En **Project Settings → API**, copia el **Project URL** y la clave **anon public**, y envíaselos a Claude. Esa clave es pública por diseño, así que no hay problema.
6. **Nunca** compartas la clave `service_role`.

## Paso 3. Resend (los correos)
Supabase solo envía correos a su propio equipo, así que para que les lleguen a tus clientes se necesita un servicio de correo.
1. Crea una cuenta en resend.com con **info@kunamedios.com**.
2. En **Domains**, agrega `kunamedios.com`, o el dominio de Kuerpo si ya lo compraste, y copia los registros DNS donde tienes el dominio. Se verifica en minutos u horas.
3. En **API Keys**, crea una clave. No se la pases a nadie. Se pega directamente en Supabase en el Paso 4.
4. En Supabase, entra a **Authentication → Emails → SMTP Settings** y activa Custom SMTP:
   - Host: `smtp.resend.com`
   - Puerto: `465`
   - Usuario: `resend`
   - Contraseña: tu clave de Resend
   - Remitente: `kuerpo@kunamedios.com`, con nombre "Kuerpo"
5. Opcional: en **Authentication → Emails → Templates**, traduce los correos de confirmación y de recuperación al español.

## Paso 4. Las tres funciones automáticas
En Supabase, entra a **Edge Functions → Deploy a new function → Via Editor**:
1. Crea una función llamada `hotmart-webhook` y pega `supabase/functions/hotmart-webhook/index.ts`. En sus ajustes, **apaga "Verify JWT"**.
2. Crea otra función llamada `reporte-diario` y pega `supabase/functions/reporte-diario/index.ts`. También **apaga "Verify JWT"**. Lleva además el archivo `avisos.ts`.
   Crea `firmar-contrato` con sus cuatro archivos (`index.ts`, `pdf.ts`, `config.js`, `legal.js`), también con "Verify JWT" apagado.
3. En **Edge Functions → Secrets**, agrega estas variables:

| Nombre | Valor |
|---|---|
| `HOTMART_HOTTOK` | el hottok de Hotmart (Paso 5) |
| `RESEND_API_KEY` | tu clave de Resend |
| `SITIO_URL` | `https://alejomelocalderon-debug.github.io/kuerpo` |
| `CORREO_REMITENTE` | `Kuerpo <kuerpo@kunamedios.com>` |
| `REPORTE_CLAVE` | una clave larga que inventes, por ejemplo 30 letras al azar |

## Paso 5. Hotmart (cobro mensual)
1. Crea el producto **Kuerpo** como **suscripción mensual**, con un plan para cada paquete. El nombre de cada plan debe contener la palabra **Esencial**, **Impulso**, **Total**, **Dúo** o **Familia**.
2. Cobra en **dólares (USD)**, mensual: Esencial 9,90, Impulso 17,90, Total 32,90, Dúo 24,90 y Familia 44,90.
3. En la configuración del producto, pon como **página de agradecimiento**: `https://alejomelocalderon-debug.github.io/kuerpo/registro.html`
4. En **Herramientas → Webhook (API y notificaciones)**, crea un webhook nuevo:
   - URL: `https://TU-PROYECTO.supabase.co/functions/v1/hotmart-webhook`
   - Versión: 2.0.0
   - Eventos: todos los de compra (aprobada, completa, cancelada, reembolsada, chargeback, atrasada) y la cancelación de suscripción.
   - Copia el **hottok** que muestra Hotmart en el secreto `HOTMART_HOTTOK` de Supabase.
   - Usa el botón de prueba de Hotmart y revisa que en Supabase, en **Table Editor → subscriptions**, aparezca una fila.
5. Envíale a Claude el **enlace de pago de cada plan**. Claude los pone en `js/config.js`.

## Paso 6. Activar el reporte diario
En **SQL Editor**, copia las últimas líneas de `schema.sql` (las que empiezan con `-- create extension` y `-- select cron.schedule`). Quítales los `-- `, reemplaza `TU-PROYECTO` y `TU-CLAVE-REPORTE` por tus datos y dale **Run**.

## Paso 7. Prueba final
1. Compra el plan más barato con tu propio correo, o pide un reembolso después.
2. Crea tu cuenta en `registro.html`, confirma el correo, responde la entrevista y revisa tu panel.
3. Haz el test de la landing con otro correo y deja tus datos. Al día siguiente debe llegar el reporte a info@kunamedios.com.

## Lo que Claude ya no necesita de ti
Una vez conectado, el sistema crea las cuentas, genera los planes, guarda el progreso y envía los reportes solo. Tú solo revisas los cobros en Hotmart y los reportes en tu correo.
