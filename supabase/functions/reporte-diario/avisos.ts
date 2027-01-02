// Kuerpo: lo que el contrato promete y no depende de que alguien toque un botón. Lo corre la tarea diaria.
// Regla común: nada cambia para el cliente si su aviso por correo no salió. Por eso la fecha de bloqueo
// se escribe solo después de que Resend acepta el correo.
import { encodeBase64 } from 'jsr:@std/encoding@1/base64';

// 5 días para pagar y 10 de gracia; el aviso sale mínimo 3 días antes del bloqueo.
const PLAZO = 15, ANTES = 3, FIRMAR_DESDE = 8;

const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
export const suma = (f: string, n: number) => { const [y, m, d] = f.split('-').map(Number); return iso(y, m - 1, d + n); };
export const hoyBogota = (ahora = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(ahora);
const mayor = (a: string, b: string) => (a > b ? a : b);
export const larga = (f: string) => new Intl.DateTimeFormat('es-CO', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(f));

// Los avisos de cobro no se hacen en domingos ni festivos (Ley 2300 de 2023). Tampoco los sábados: la tarea corre a las 7 a. m. y ese día se permiten desde las 8.
export function habil(f: string) {
  const [y, m, d] = f.split('-').map(Number), dia = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  if (dia === 0 || dia === 6) return false;
  if (['01-01', '05-01', '07-20', '08-07', '12-08', '12-25'].includes(f.slice(5))) return false;
  // Domingo de Pascua (algoritmo gregoriano anónimo) y festivos que dependen de él
  const a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const k = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114, pascua = iso(y, Math.floor(k / 31) - 1, (k % 31) + 1);
  if ([-3, -2, 43, 64, 71].some((n) => suma(pascua, n) === f)) return false;
  // Festivos que pasan al lunes siguiente (Ley 51 de 1983)
  return !(dia === 1 && ['01-06', '03-19', '06-29', '08-15', '10-12', '11-01', '11-11'].some((x) => { const o = `${y}-${x}`; return o <= f && suma(o, 6) >= f; }));
}

export async function avisar(db: any) {
  const hoy = hoyBogota(), sitio = Deno.env.get('SITIO_URL') ?? '';
  const r = { cobro: 0, firma: 0, copias: 0, borradas: 0, errores: 0 };

  const correo = async (para: string, clave: string, asunto: string, parrafos: string[], boton: [string, string], adjuntos: unknown[] = []) => {
    const x = await fetch('https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(10000),
      headers: { Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`, 'Content-Type': 'application/json', 'Idempotency-Key': clave },
      body: JSON.stringify({
        from: Deno.env.get('CORREO_REMITENTE') ?? 'Kuerpo <onboarding@resend.dev>', to: [para], subject: asunto, attachments: adjuntos,
        html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto">${parrafos.map((p) => `<p>${p}</p>`).join('')}
          <p><a href="${boton[1]}" style="display:inline-block;background:#0e1a14;color:#fff;padding:14px 24px;border-radius:99px;text-decoration:none;font-weight:bold">${boton[0]}</a></p>
          <p style="color:#666;font-size:13px">Kuerpo, producto creado por KUNA Medios.</p></div>`
      })
    });
    if (!x.ok) { r.errores++; console.error('aviso', clave, x.status, await x.text()); }
    return x.ok;
  };
  const lee = async (q: any) => { const { data, error } = await q; if (error) throw error; return data ?? []; };
  const paso = async (n: string, f: () => Promise<void>) => { try { await f(); } catch (e) { r.errores++; console.error('avisos', n, e); } };

  // 1. Cobro fallido: un solo aviso, con la fecha exacta del bloqueo.
  if (habil(hoy)) await paso('cobro', async () => {
    for (const s of await lee(db.from('subscriptions').select('email, plan_nombre, atrasada_desde').eq('status', 'atrasada').is('bloqueo_desde', null).not('atrasada_desde', 'is', null))) {
      const dia = mayor(suma(s.atrasada_desde, PLAZO + 1), suma(hoy, ANTES + 1));
      if (await correo(s.email, `cobro-${s.email}-${s.atrasada_desde}-${hoy}`, 'No pudimos cobrar tu plan de Kuerpo', [
        'Hotmart no pudo cobrar la renovación de tu plan. Casi siempre es una tarjeta vencida o sin cupo, y se arregla cambiándola en Hotmart.',
        `Tu cuenta sigue funcionando normal. Si el pago no entra, el <b>${larga(dia)}</b> pasa a modo consulta: vas a poder ver tu plan y tu progreso, pero no registrar nada nuevo. Apenas se confirme el pago se abre sola.`,
        'Si ya pagaste, no tienes que hacer nada.'], ['Ver mi estado de cuenta', `${sitio}/miembros.html#cuenta`])) {
        await lee(db.from('subscriptions').update({ bloqueo_desde: dia }).eq('email', s.email).eq('status', 'atrasada').select('email'));
        r.cobro++;
      }
    }
  });

  // 2. Titulares con cuenta y sin contrato vigente
  if (habil(hoy)) await paso('firma', async () => {
    const S = await lee(db.from('subscriptions').select('email, creada').eq('status', 'activa').is('firma_limite', null).lte('creada', new Date(Date.now() - FIRMAR_DESDE * 864e5).toISOString()));
    for (const s of S) {
      const [perfil, firmado] = await Promise.all([
        lee(db.from('profiles').select('id').ilike('email', s.email.replace(/[\\%_]/g, '\\$&')).limit(1)),
        lee(db.from('contratos').select('id').eq('email', s.email.toLowerCase()).or(`termina_en.is.null,termina_en.gte.${hoy}`).limit(1))]);
      if (!perfil.length || firmado.length) continue;
      const dia = suma(hoy, FIRMAR_DESDE);
      if (await correo(s.email, `firma-${s.email}-${hoy}`, 'Falta firmar tu contrato con Kuerpo', [
        'Tu plan está activo, pero todavía no has firmado el contrato. Es mes a mes, sin permanencia, y se firma en dos minutos dentro de tu cuenta.',
        `Si no lo firmas, el <b>${larga(dia)}</b> tu cuenta pasa a modo consulta hasta que lo hagas.`], ['Leer y firmar', `${sitio}/contrato.html`])) {
        await lee(db.from('subscriptions').update({ firma_limite: dia }).eq('email', s.email).select('email'));
        r.firma++;
      }
    }
  });

  // 3. Copias del contrato que no salieron el día de la firma
  await paso('copias', async () => {
    for (const c of await lee(db.from('contratos').select('id, numero, email, pdf_ruta').is('enviado_en', null).not('user_id', 'is', null).limit(50))) {
      const { data, error } = await db.storage.from('contratos').download(c.pdf_ruta);
      if (error) throw error;
      if (await correo(c.email, `copia-${c.id}-${hoy}`, `Tu contrato con Kuerpo ${c.numero}`, [`Aquí está la copia de tu contrato <b>${c.numero}</b>. También la puedes descargar cuando quieras en «Estado de cuenta».`],
        ['Ver mi cuenta', `${sitio}/miembros.html#cuenta`], [{ filename: `contrato-kuerpo-${c.numero}.pdf`, content: encodeBase64(new Uint8Array(await data.arrayBuffer())) }])) {
        await lee(db.from('contratos').update({ enviado_en: new Date().toISOString() }).eq('id', c.id).select('id'));
        r.copias++;
      }
    }
  });

  // 4. Datos de cuentas sin plan y sin uso por 12 meses
  await paso('borradas', async () => { r.borradas = await lee(db.rpc('borrar_cerradas')) || 0; });
  return r;
}
