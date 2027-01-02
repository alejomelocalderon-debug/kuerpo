// Kuerpo: textos legales (términos, política de datos y contrato). Una sola fuente para la web y para la firma.
// OJO: supabase/functions/firmar-contrato/ lleva una copia exacta de este archivo y de config.js. Si cambias algo aquí,
// cópialo allá, sube LEGAL en config.js y vuelve a publicar la función; si las dos copias no dicen lo mismo, nadie puede firmar.
// Cambiar la versión le pide a cada persona aceptar otra vez. Los contratos firmados conservan la suya.
// Formato: { t: título, c: [párrafos; un arreglo es una lista] }, con **negrilla**. Necesita config.js (correo de contacto).
(() => {
const VERSION = globalThis.KUERPO.LEGAL;
const DESDE = '31 de diciembre de 2026';
// Quien presta el servicio. Es obligatorio que sea público (Ley 1480 de 2011, art. 50; Decreto 1377 de 2013, art. 13).
// La empresa es KUNA Medios y Kuerpo es su producto. PENDIENTE: el nombre legal exacto y el NIT. Mientras `nit` esté vacío, nadie puede firmar
// (lo frena firmar-contrato) y este texto no se publica. Si KUNA Medios resulta ser el nombre comercial de una persona natural, hay que
// cambiar también `quien`: sin sociedad no hay representante legal, y quien contrata y factura es la persona.
const P = { nombre: 'KUNA Medios', nit: '', rep: 'Edwin Alejandro Melo Calderón', repDoc: 'C.C. 1.075.669.676', dir: 'Carrera 14A # 27-33, Zipaquirá, Cundinamarca', tel: '322 265 8287', correo: globalThis.KUERPO.CONTACTO };
// Días después de un cobro que falló: 5 para pagar y 10 de gracia. La tarea diaria (reporte-diario/avisos.ts) usa los mismos.
const DIAS = { pagar: 5, gracia: 10, garantia: 7 };
const quien = `${P.nombre}, con NIT ${P.nit || '[PENDIENTE]'}, domicilio en ${P.dir}, teléfono ${P.tel} y correo ${P.correo}, con ${P.rep} (${P.repDoc}) como representante legal`;

const PLANES = {
  esencial: { nombre: 'Esencial', cuentas: 1, incluye: ['La app con tu plan del mes, en el celular y el computador.', 'Recetas de 4 semanas con tus porciones.', 'Rutina con animación 3D de cada ejercicio.', 'Retos diarios, racha y medallas.', 'Check-in mensual y plan nuevo cada mes.'] },
  impulso: { nombre: 'Impulso', cuentas: 1, incluye: ['Todo lo de Esencial.', 'Entreno guiado con cronómetro y descansos.', 'Lista de mercado que se arma sola y cambio de recetas.', 'Ajuste de tu plan cada 2 semanas.'] },
  total: { nombre: 'Total', cuentas: 1, incluye: ['Todo lo de Impulso.', 'Ajuste de tu plan cada semana.', 'Módulo de sueño y estrés con pausas guiadas.', 'Informe de tus últimos 90 días.'] },
  duo: { nombre: 'Dúo', cuentas: 2, incluye: ['2 cuentas, con un plan para cada persona.', 'Todo lo de Impulso para las dos.', 'Tablero con las dos rachas y reto del mes.'] },
  familia: { nombre: 'Familia', cuentas: 5, incluye: ['Hasta 5 cuentas, con un plan para cada persona.', 'Todo lo de Impulso para cada integrante.', 'Tablero de rachas y reto grupal del mes.'] },
  empresa: { nombre: 'Empresa', cuentas: 10, incluye: ['Una cuenta para cada persona del equipo.', 'Todo lo de Impulso para cada integrante.', 'Reto del mes y avance total del equipo, sin datos de nadie en particular.'] }
};

const dinero = (v, m) => {
  const [e, d] = Number(v).toFixed(2).split('.');
  return `${m || 'USD'} ${e.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}${d === '00' ? '' : ',' + d}`;
};

// Lo que cambia de un contrato a otro sale de la suscripción, nunca de lo que escriba la persona.
function contrato({ plan, precio, moneda, cupos }) {
  const p = PLANES[plan] ?? PLANES.impulso, grupo = p.cuentas > 1, n = plan === 'empresa' ? cupos || p.cuentas : p.cuentas;
  return [
    { t: '1. Las partes', c: [
      `**Quien presta el servicio:** ${quien}. Es la empresa que desarrolla Kuerpo.`,
      '**Tú:** la persona identificada en la constancia de firma, mayor de edad. Si firmas por una empresa, declaras que puedes obligarla.'] },
    { t: '2. Qué contratas', c: [
      'El uso de Kuerpo, un producto de KUNA Medios: una aplicación y una página web con planes de alimentación, ejercicio y hábitos. Es una suscripción: la usas mientras el contrato esté vigente, y no compras el programa ni un archivo.',
      `Tu plan es **${p.nombre}**. Hoy incluye:`, p.incluye,
      'Si quitamos una función importante de tu plan, te avisamos 30 días antes y puedes terminar sin costo.'] },
    { t: '3. Precio', c: [
      `**${dinero(precio, moneda)} al mes**${plan === 'empresa' ? `, para ${n} cuentas` : ''}. Hotmart puede mostrarte ese valor en tu moneda con la tasa del día. El total, con los impuestos que apliquen, se ve antes de pagar.`,
      'Si más adelante cambias de plan, aceptas el precio que Hotmart te muestra al hacerlo. Lo demás de este contrato sigue igual.'] },
    { t: '4. Duración', c: ['Empieza el día de la firma y es **mes a mes**: se renueva cada mes mientras ninguna de las partes lo termine. No hay permanencia ni multa.'] },
    { t: '5. Cobro y factura', c: [
      'Hotmart cobra cada mes por adelantado, de forma automática, al medio de pago que registraste al comprar. Hotmart procesa el pago; KUNA Medios no recibe ni guarda los datos de tu tarjeta.',
      `Por cada pago, ${P.nombre} expide una factura electrónica con tu nombre y documento, y la envía al correo de tu cuenta.`] },
    { t: '6. Si un cobro falla', c: [
      `Hotmart te avisa y puede volver a intentar el cobro. Tienes **${DIAS.pagar} días** calendario para pagar o cambiar tu tarjeta, y **${DIAS.gracia} días más** de gracia.`,
      `Si pasan esos ${DIAS.pagar + DIAS.gracia} días y no se ha pagado, tu cuenta pasa a **modo consulta**: puedes ver tu plan, tus recetas y tu progreso, pero no registrar nada nuevo${grupo ? '. Lo mismo pasa con las cuentas de tu grupo' : ''}.`,
      'Antes te enviamos un correo con la fecha exacta, mínimo 3 días antes. Si el aviso no sale, no hay bloqueo.',
      'Cuando Hotmart confirma el pago, la cuenta se abre sola y sin costo de reconexión. No cobramos intereses ni gastos de cobranza. Los avisos se hacen solo a tu correo, en los días y horas que permite la Ley 2300 de 2023.'] },
    { t: '7. Cambios de precio y de impuestos', c: [
      'El precio no sube durante los primeros 12 meses. Después puede ajustarse una vez cada 12 meses, máximo en la variación anual del IPC que certifica el DANE. Te avisamos por correo 30 días antes y puedes terminar el contrato sin costo si no estás de acuerdo.',
      'Si una norma crea, sube, baja o elimina un impuesto sobre este servicio, el cobro se ajusta en ese mismo impuesto, ni más ni menos, desde la fecha de la norma.'] },
    { t: '8. Terminar, retracto y devoluciones', c: [[
      '**Terminar:** cuando quieras, desde tu cuenta de Hotmart o por correo. Tu cuenta sigue abierta hasta el último día que ya pagaste. Los meses siguientes no se cobran.',
      `**Garantía y retracto:** si pides la devolución dentro de los ${DIAS.garantia} días calendario o los 5 días hábiles siguientes a tu primer pago, lo que dure más, te devolvemos todo aunque hayas usado la app.`,
      '**Devoluciones:** máximo en 15 días calendario desde tu solicitud. Con la devolución total se cierra la cuenta.',
      '**Reversión del pago:** aplica en los casos del artículo 51 de la Ley 1480 de 2011, como fraude o una compra que no hiciste.',
      '**Terminación por KUNA Medios:** con 30 días de aviso y devolviendo lo pagado y no usado, o de inmediato si la cuenta se usa para un delito o pone en riesgo a otras personas.']] },
    { t: '9. Tu salud', c: [
      '**Kuerpo es acompañamiento educativo.** No es un servicio médico, nutricional clínico ni psicológico, no diagnostica y no reemplaza a un profesional. Los planes se arman con reglas generales a partir de tus respuestas.',
      ['Debes responder la entrevista con la verdad y contarnos si algo cambia.', 'Si tus respuestas muestran un riesgo, te pedimos el aval de tu médico o no generamos el plan. Si eso pasa en tu primera entrevista y dentro del plazo de garantía, te devolvemos todo.', 'Si sientes dolor, mareo o malestar, detente y consulta.', 'Revisa siempre los ingredientes si tienes alergias.', 'Los resultados dependen de cada persona y no están garantizados.']] },
    { t: '10. Tus datos', c: [
      'Tratamos tus datos según la política publicada en la página. Los de salud son sensibles: los autorizas aparte, no estás en la obligación de hacerlo y puedes retirar ese permiso cuando quieras desde tu cuenta. Sin ellos no podemos armar tu plan.',
      'Lo que registras es tuyo. Cuando el contrato termina se cierra el acceso, y puedes pedir por correo una copia de tu información o que la borremos. Tu entrevista, planes, medidas y registros se borran solos cuando pasan 12 meses sin plan y sin que entres.'] },
    grupo ? { t: '11. Tu grupo', c: [
      `Puedes tener hasta ${n} cuentas, contando la tuya. Agregas el correo de cada persona desde la app y debes tener su permiso. Todas deben ser mayores de edad.`,
      plan === 'empresa' ? 'Cada persona acepta los términos y autoriza sus propios datos. La empresa solo ve el total del equipo, nunca el peso, las comidas, la entrevista ni el avance de alguien en particular.' : 'Cada persona acepta los términos y autoriza sus propios datos. El grupo ve el nombre, la racha y los días cumplidos de los demás, nunca su peso, sus comidas ni su entrevista.',
      'Si quitas a alguien o el contrato termina, su acceso también termina.'] }
      : { t: '11. Una cuenta, una persona', c: ['Este plan es para una sola persona. Tu contraseña es personal y no se comparte.'] },
    { t: '12. Obligaciones de cada parte', c: [[
      `**KUNA Medios:** mantener el servicio disponible y seguro, corregir fallas y atender peticiones y quejas en ${P.correo}.`,
      '**Tú:** dar información verdadera, cuidar tu contraseña y usar el servicio de forma legal.'],
      'Si una falla nuestra te impide usar la app más de 24 horas seguidas, te devolvemos la parte de esos días si nos la pides.'] },
    { t: '13. Propiedad y responsabilidad', c: ['El programa, la marca, los textos y las animaciones son de KUNA Medios o de sus licenciantes. No se pueden copiar ni revender. Cada parte responde por los daños que cause según la ley, y nada de este contrato limita los derechos que tienes como consumidor.'] },
    { t: '14. Cambios y cesión', c: ['Este contrato solo cambia por acuerdo, salvo los ajustes del punto 7. KUNA Medios puede pasarlo a una empresa que continúe el servicio con las mismas condiciones y un aviso de 30 días; si no estás de acuerdo, puedes terminarlo sin costo.'] },
    { t: '15. Firma electrónica y avisos', c: [
      'Firmamos por medios electrónicos, según la Ley 527 de 1999 y el Decreto 2364 de 2012. Firmas dentro de tu cuenta, con el correo que confirmaste: escribes tu nombre y documento, aceptas el contrato y repites tu contraseña. Se guardan la fecha, la hora, la dirección de internet, el dispositivo y una huella digital que permite saber si el texto cambió.',
      'La copia en PDF queda para descargar en tu cuenta y se envía a tu correo. Los avisos de este contrato se hacen a ese correo.'] },
    { t: '16. Ley y reclamos', c: [`Aplican las leyes de Colombia. Escribe tus reclamos a ${P.correo}. Si no llegamos a un acuerdo, puedes acudir a la Superintendencia de Industria y Comercio (www.sic.gov.co) o a los jueces.`] }
  ];
}

const terminos = [
  { t: '1. Quién presta el servicio', c: [`Kuerpo es un producto de ${quien}. En este texto, «nosotros» es KUNA Medios y «tú» eres quien crea la cuenta.`] },
  { t: '2. Qué es Kuerpo', c: ['Una aplicación y una página web con planes de alimentación, ejercicio y hábitos que se arman con tus respuestas, y con herramientas para seguirlos: retos diarios, racha, recetas, rutinas, lista de mercado y progreso. Lo que abre cada plan se ve en la página y en la demo antes de comprar.'] },
  { t: '3. No es un servicio médico', c: ['Kuerpo es acompañamiento educativo. No diagnostica, no prescribe dietas y no reemplaza a un médico, nutricionista o psicólogo. Consulta antes de empezar si tienes una condición de salud, tomas medicamentos o estás en embarazo o lactancia. Si sientes dolor, mareo o malestar, detente. Los resultados dependen de cada persona y no están garantizados.', 'Si tus respuestas muestran un riesgo, podemos pedirte el aval de tu médico o no generar el plan.'] },
  { t: '4. Tu cuenta', c: [['Debes ser mayor de 18 años y dar información verdadera.', 'La creas con el correo de tu compra, o con el que te agregaron a un grupo.', 'Tu contraseña es personal. Si crees que alguien más entró, avísanos.']] },
  { t: '5. Planes, contrato y pagos', c: [[
    'Pagas cada mes por medio de Hotmart, que cobra de forma automática al medio de pago que registraste. El total se ve antes de pagar.',
    'Quien paga firma un contrato dentro de su cuenta, con el precio, el cobro y la forma de terminarlo. Si algo es distinto a estos términos, vale el contrato. Puedes leerlo antes de comprar en [el modelo de contrato](contrato.html).',
    'Las personas invitadas a un grupo no pagan ni firman contrato, solo aceptan estos términos.',
    'Por cada pago, KUNA Medios expide una factura electrónica y la envía al correo de la cuenta.',
    `Si un cobro falla, hay ${DIAS.pagar} días para pagar y ${DIAS.gracia} de gracia. Después, y con aviso previo por correo, la cuenta pasa a modo consulta: se ve todo, pero no se registra nada nuevo hasta que se pague.`]] },
  { t: '6. Cancelar, garantía y devoluciones', c: [[
    '**Cancelar:** cuando quieras y sin multa, desde Hotmart o por correo. Conservas el acceso hasta el último día pagado.',
    `**Garantía y retracto:** dentro de los ${DIAS.garantia} días calendario o los 5 días hábiles siguientes a tu primer pago, lo que dure más, te devolvemos todo aunque hayas usado la app.`,
    '**Devolución:** máximo en 15 días calendario desde tu solicitud.',
    '**Reversión del pago:** en caso de fraude, una compra que no hiciste o un servicio que no recibiste, presenta la queja y avisa a tu banco dentro de los 5 días hábiles siguientes a conocer el problema.']] },
  { t: '7. Planes en grupo', c: ['Quien paga agrega a las personas de su grupo con su permiso. En Dúo y Familia el grupo ve el nombre, la racha y los días cumplidos de cada quien. En Empresa solo se ve el total del equipo. Nadie ve el peso, las comidas ni la entrevista de otra persona.'] },
  { t: '8. Uso correcto', c: ['No está permitido compartir la cuenta, copiar o revender el contenido, entrar a cuentas ajenas ni dañar el servicio. Podemos suspender una cuenta que lo haga. Te explicamos la razón y puedes responder antes, salvo que haya un riesgo inmediato para otras personas.'] },
  { t: '9. La app en tu celular', c: ['La app de Android se descarga desde esta página y, por ahora, no está en Google Play. En iPhone se agrega al inicio desde Safari. Descárgala solo desde nuestra página.'] },
  { t: '10. Fallas y responsabilidad', c: ['Puede haber interrupciones por mantenimiento, por internet o por fallas de los proveedores. Si una falla nuestra te impide usar lo que pagaste, te devolvemos la parte que corresponda. Nada de este texto limita tus derechos como consumidor.'] },
  { t: '11. Quejas y reclamos', c: [`Escribe a ${P.correo}. Si no quedas conforme, puedes acudir a la Superintendencia de Industria y Comercio ([www.sic.gov.co](https://www.sic.gov.co)).`] },
  { t: '12. Cambios y ley aplicable', c: ['Los cambios importantes se avisan antes de aplicarse y te pedimos aceptarlos de nuevo. Aplican las leyes de Colombia.'] }
];

const datos = [
  { t: '1. Quién responde por tus datos', c: [`${quien}. Es la empresa que presta el servicio Kuerpo y la responsable del tratamiento.`] },
  { t: '2. Qué datos tratamos y para qué', c: [[
    '**Nombre, correo, ciudad y teléfono:** crear tu cuenta, avisarte sobre el servicio y darte soporte.',
    '**Datos de salud y hábitos** (edad, sexo, peso, medidas, respuestas de salud, relación con la comida, sueño, estrés, alimentación y retos cumplidos): saber si el programa es adecuado para ti, armar y ajustar tu plan y mostrarte tu progreso.',
    '**Contrato firmado:** nombre, documento, fecha y hora, dirección de internet y dispositivo, para probar la firma.',
    '**Pagos:** plan, valor, fecha, estado y referencia que nos envía Hotmart, para activar tu cuenta y llevar la contabilidad. Hotmart también puede enviarnos los datos de contacto y el documento que escribiste al comprar. No recibimos números de tarjeta.',
    '**Facturación:** nombre o razón social, documento y correo, para expedir tu factura y enviártela.',
    '**Test de la página:** si dejas tus datos, los usamos para enviarte tu resultado y contarte sobre los planes. Puedes pedir que no te escribamos más.'],
    'No vendemos tus datos ni los usamos para publicidad de terceros.'] },
  { t: '3. Datos sensibles', c: [
    'Los datos de salud son sensibles. **No estás en la obligación de autorizarlos.** Te los pedimos aparte, al empezar tu entrevista, porque sin ellos no podemos saber si el programa es seguro para ti ni armar tu plan. Si prefieres no darlos, puedes pedir la devolución dentro del plazo de garantía.',
    'Puedes retirar ese permiso en «Mis datos». Al hacerlo se borran tu entrevista, tus planes, tus medidas y tus registros diarios.'] },
  { t: '4. Menores de edad', c: ['Kuerpo es solo para mayores de 18 años. Si sabes de un menor con cuenta, escríbenos y la borramos.'] },
  { t: '5. Tu autorización', c: ['La das marcando la casilla al crear tu cuenta, y aparte la de salud. Guardamos la fecha, la hora y la versión del texto que aceptaste.'] },
  { t: '6. Quién puede ver tus datos', c: [[
    '**Tu grupo,** si entraste por Dúo o Familia: tu nombre, tu racha y tus días cumplidos. En Empresa, solo el total del equipo.',
    '**Proveedores que hacen funcionar el servicio:** Supabase (base de datos y archivos), GitHub (página web), Google (tipos de letra), Resend (correos) y Hotmart (pagos).',
    '**La DIAN:** los datos de la factura.',
    '**Autoridades,** cuando la ley lo exija.'],
    'Estos proveedores pueden guardar o procesar datos fuera de Colombia, por ejemplo en Brasil o Estados Unidos. Lo hacen solo para prestar el servicio y con obligaciones de seguridad y confidencialidad.'] },
  { t: '7. Tus derechos', c: [['Conocer, actualizar y corregir tus datos.', 'Pedir prueba de la autorización que diste.', 'Saber cómo se han usado.', 'Pedir que se borren o retirar la autorización, salvo lo que la ley obligue a conservar.', 'Consultarlos gratis.', 'Quejarte ante la Superintendencia de Industria y Comercio, después de hacer el trámite con nosotros.']] },
  { t: '8. Cómo ejercerlos', c: [`Escribe a ${P.correo}, donde el área de atención al cliente recibe las solicitudes. Cuéntanos tu nombre, qué necesitas y cómo responderte.`, ['**Consultas:** se responden en 10 días hábiles, con una prórroga máxima de 5 días hábiles.', '**Reclamos** para corregir, borrar o retirar la autorización: 15 días hábiles, con una prórroga máxima de 8 días hábiles. Si falta información, te la pedimos dentro de los 5 días siguientes.']] },
  { t: '9. Seguridad y tiempo de conservación', c: ['La conexión viaja cifrada y cada persona solo puede ver su información. Ningún sistema es infalible: si un incidente afecta tus datos, te avisamos a ti y a la autoridad como exija la ley.', [
    'Tus datos se guardan mientras tengas la cuenta. Tu entrevista, planes, medidas y registros se borran cuando pasan 12 meses sin plan y sin que entres.',
    'La app guarda una copia en tu celular para abrir sin internet. Se borra al cerrar sesión.',
    'Los contratos y los soportes de pago se conservan 10 años, por las normas comerciales y tributarias.']] },
  { t: '10. Cambios y vigencia', c: ['Si cambia el responsable o la finalidad, te avisamos antes. Una finalidad nueva necesita una autorización nueva. La base de datos se mantiene mientras se preste el servicio.'] }
];

// Texto exacto que se firma: de aquí sale la huella SHA-256 que comparan el navegador y el servidor.
const plano = secciones => secciones.map(s => [s.t, ...s.c.flat()].join('\n')).join('\n\n');
const huella = async texto => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto)))].map(b => b.toString(16).padStart(2, '0')).join('');

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const linea = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2">$1</a>');
const html = secciones => secciones.map(s => `<h2>${esc(s.t)}</h2>` + s.c.map(x => Array.isArray(x) ? `<ul>${x.map(y => `<li>${linea(y)}</li>`).join('')}</ul>` : `<p>${linea(x)}</p>`).join('')).join('');

globalThis.KLEGAL = { VERSION, DESDE, P, DIAS, PLANES, dinero, contrato, terminos, datos, plano, huella, html };
})();
