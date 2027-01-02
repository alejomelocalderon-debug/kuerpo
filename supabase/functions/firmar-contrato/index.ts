// Kuerpo: firma del contrato de suscripción dentro de la cuenta.
// Comprueba correo confirmado y contraseña, arma el texto por su cuenta y lo compara con el que vio la persona,
// guarda el PDF con la constancia y envía la copia. Si el correo falla, la firma vale y la tarea diaria reintenta.
// Variables: RESEND_API_KEY y CORREO_REMITENTE. Desplegar con "Verify JWT" APAGADO: la sesión se revisa aquí.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { encodeBase64 } from 'jsr:@std/encoding@1/base64';
import './config.js'; // copia exacta de js/config.js: de ahí sale el correo de contacto
import './legal.js';  // copia exacta de js/legal.js
import { contratoPdf } from './pdf.ts';

const L = (globalThis as any).KLEGAL;
const url = Deno.env.get('SUPABASE_URL')!, sinSesion = { auth: { persistSession: false, autoRefreshToken: false } };
const db = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, sinSesion);

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const responde = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
class Aviso extends Error { status: number; constructor(m: string, status = 400) { super(m); this.status = status; } }

const limpio = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const TIPOS: Record<string, string> = { CC: 'Cédula de ciudadanía', CE: 'Cédula de extranjería', NIT: 'NIT', PAS: 'Pasaporte', PPT: 'Permiso por protección temporal', EXT: 'Documento de otro país' };
const hex = async (b: Uint8Array) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b as BufferSource))].map((x) => x.toString(16).padStart(2, '0')).join('');

async function firmar(req: Request) {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer /i, '');
  const { data: { user } } = await db.auth.getUser(token);
  if (!user?.email) throw new Aviso('Inicia sesión para firmar.', 401);
  if (!user.email_confirmed_at) throw new Aviso('Primero confirma tu correo.');
  const email = user.email.toLowerCase();

  if (!L.P.nit) throw new Aviso('La firma todavía no está disponible.', 503); // faltan los datos legales de la empresa en legal.js
  const b = await req.json().catch(() => ({}));
  const nombre = limpio(b.nombre, 160), tipo = TIPOS[b.tipo_doc] ? b.tipo_doc as string : '', documento = limpio(b.documento, 30);
  if (b.acepta !== true) throw new Aviso('Marca la casilla para aceptar el contrato.');
  if (nombre.split(' ').length < 2) throw new Aviso('Escribe tu nombre completo.');
  if (!tipo || documento.replace(/[^0-9a-z]/gi, '').length < 5) throw new Aviso('Revisa tu documento.');

  const clave = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, sinSesion).auth;
  const prueba = await clave.signInWithPassword({ email, password: typeof b.clave === 'string' ? b.clave : '' });
  if (prueba.error || prueba.data.user?.id !== user.id) {
    throw prueba.error?.code === 'over_request_rate_limit' ? new Aviso('Demasiados intentos. Espera un momento.', 429) : new Aviso('La contraseña no es correcta.', 403);
  }
  await clave.signOut({ scope: 'local' });

  const { data: s, error: e1 } = await db.from('subscriptions').select('*').eq('email', email).maybeSingle();
  if (e1) throw e1;
  if (!s || !['activa', 'atrasada'].includes(s.status)) throw new Aviso('No encontramos una suscripción activa con tu correo.');
  if (!L.PLANES[s.plan] || !(Number(s.precio) > 0)) throw new Aviso(`Falta el precio de tu plan. Escríbenos a ${L.P.correo} y lo arreglamos.`);
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
  const { data: ya, error: e2 } = await db.from('contratos').select('id, numero').eq('email', email).or(`termina_en.is.null,termina_en.gte.${hoy}`).limit(1);
  if (e2) throw e2;
  if (ya.length) throw new Aviso(`Ya tienes un contrato vigente: ${ya[0].numero}.`, 409);

  const secciones = L.contrato(s), textoHash = await L.huella(L.plano(secciones));
  if (b.huella !== textoHash) throw new Aviso('El contrato cambió mientras lo leías. Recarga la página y léelo otra vez.', 409);

  const id = crypto.randomUUID(), numero = 'KU-' + id.replaceAll('-', '').slice(0, 10).toUpperCase(), ahora = new Date();
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? null, dispositivo = limpio(req.headers.get('user-agent'), 300) || null;
  const pdf = await contratoPdf({
    numero, secciones,
    firma: [
      ['Firmado por', nombre], ['Documento', `${TIPOS[tipo]} ${documento}`], ['Correo confirmado', email], ['Plan', `${L.PLANES[s.plan].nombre}, ${L.dinero(s.precio, s.moneda)} al mes`],
      ['Fecha y hora', new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', dateStyle: 'long', timeStyle: 'medium' }).format(ahora) + ' (hora de Colombia)'],
      ['Dirección de internet', ip ?? 'no disponible'], ['Dispositivo', dispositivo ?? 'no disponible'], ['Versión del texto', L.VERSION], ['Huella SHA-256 del texto', textoHash]
    ],
    nota: `La persona inició sesión con su correo confirmado, aceptó el contrato y repitió su contraseña para firmar. ${L.P.nombre}, con ${L.P.rep} como representante legal, lo aceptó al publicarlo en su página y habilitar esta firma.`
  });
  const ruta = `${user.id}/${id}.pdf`;
  const sube = await db.storage.from('contratos').upload(ruta, pdf, { contentType: 'application/pdf' });
  if (sube.error) throw sube.error;
  const { error: e3 } = await db.from('contratos').insert({
    id, numero, user_id: user.id, email, version: L.VERSION, plan: s.plan, precio: s.precio, moneda: s.moneda ?? 'USD', nombre, tipo_doc: tipo, documento,
    texto_hash: textoHash, pdf_hash: await hex(pdf), pdf_ruta: ruta, ip, dispositivo, firmado_en: ahora.toISOString()
  });
  if (e3) {
    await db.storage.from('contratos').remove([ruta]);
    if (e3.code === '23505') throw new Aviso('Ya tienes un contrato vigente.', 409);
    throw e3;
  }

  let enviado = false;
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`, 'Content-Type': 'application/json', 'Idempotency-Key': `contrato-${id}` },
      body: JSON.stringify({
        from: Deno.env.get('CORREO_REMITENTE') ?? 'Kuerpo <onboarding@resend.dev>', to: [email],
        subject: `Tu contrato con Kuerpo ${numero}`,
        html: `<p>Hola. Aquí está la copia de tu contrato <b>${numero}</b>. También la puedes descargar cuando quieras en «Estado de cuenta».</p>`,
        attachments: [{ filename: `contrato-kuerpo-${numero}.pdf`, content: encodeBase64(pdf) }]
      })
    });
    enviado = r.ok;
    if (!r.ok) console.error('correo contrato', r.status, await r.text());
  } catch (e) { console.error('correo contrato', e); }
  if (enviado) await db.from('contratos').update({ enviado_en: new Date().toISOString() }).eq('id', id);
  return { numero, enviado };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return responde({ error: 'Solo POST' }, 405);
  try { return responde(await firmar(req)); } catch (e) {
    if (e instanceof Aviso) return responde({ error: e.message }, e.status);
    console.error('firmar contrato', e);
    return responde({ error: 'No pudimos guardar la firma. Intenta de nuevo en unos minutos.' }, 500);
  }
});
