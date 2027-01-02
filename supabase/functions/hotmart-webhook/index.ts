// Kuerpo: recibe los avisos de Hotmart (webhook 2.0) y da o quita el acceso.
// Variables (Supabase → Edge Functions → Secrets):
//   HOTMART_HOTTOK   el "hottok" que muestra Hotmart en Herramientas → Webhook
//   RESEND_API_KEY   (opcional) para enviar el correo de bienvenida
//   SITIO_URL        ej. https://kuerpo.fit  o  https://USUARIO.github.io/kuerpo
//   CORREO_REMITENTE ej. Kuerpo <hola@kuerpo.fit>  (dominio verificado en Resend)
// Desplegar con "Verify JWT" APAGADO (Hotmart no envía token de Supabase).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

const ACTIVA = ['PURCHASE_APPROVED', 'PURCHASE_COMPLETE', 'SUBSCRIPTION_CHARGE_SUCCESS', 'SWITCH_PLAN', 'SUBSCRIPTION_REACTIVATION'];
// PURCHASE_CANCELED es un cobro que no pasó; la baja de verdad es SUBSCRIPTION_CANCELLATION.
const FALLO = ['PURCHASE_DELAYED', 'PURCHASE_EXPIRED', 'PURCHASE_CANCELED'];
const ATRASADA = [...FALLO, 'PURCHASE_PROTEST'];
const BAJA: Record<string, string> = {
  SUBSCRIPTION_CANCELLATION: 'cancelada',
  PURCHASE_REFUNDED: 'reembolsada',
  PURCHASE_CHARGEBACK: 'reembolsada'
};

// Nombre del plan en Hotmart → id interno. Ajustar si los nombres cambian.
function planId(nombre = ''): string {
  const n = nombre.toLowerCase();
  if (n.includes('empresa')) return 'empresa';
  if (n.includes('esencial')) return 'esencial';
  if (n.includes('impulso')) return 'impulso';
  if (n.includes('total')) return 'total';
  if (n.includes('dúo') || n.includes('duo')) return 'duo';
  if (n.includes('familia') || n.includes('equipo')) return 'familia';
  return 'impulso';
}

const fecha = (v: unknown) => {
  if (!v) return null;
  const d = new Date(typeof v === 'number' ? v : String(v));
  return isNaN(+d) ? null : d.toISOString().slice(0, 10);
};

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('ok');
  let body: any;
  try { body = await req.json(); } catch { return new Response('json inválido', { status: 400 }); }

  const tok = req.headers.get('x-hotmart-hottok') ?? body?.hottok;
  if (!tok || tok !== Deno.env.get('HOTMART_HOTTOK')) return new Response('no autorizado', { status: 401 });

  const ev: string = body?.event ?? '';
  const d = body?.data ?? {};
  const email: string = (d.buyer?.email ?? d.subscriber?.email ?? d.subscription?.user?.email ?? '').trim().toLowerCase();
  if (!email) return new Response('sin correo', { status: 200 });

  const planNombre = d.plans?.find((p: any) => p.current)?.name ?? d.subscription?.plan?.name ?? d.plan?.name ?? d.offer?.code ?? d.product?.name ?? '';
  const nuevo = ACTIVA.includes(ev) ? 'activa' : ATRASADA.includes(ev) ? 'atrasada' : BAJA[ev];

  const { data: antes } = await db.from('subscriptions').select('status, subscriber_code').eq('email', email).maybeSingle();

  // Quien cambia de plan paga el nuevo y cancela el anterior con el mismo correo:
  // la baja de la suscripción vieja no debe cerrar la que está activa.
  const code = d.subscription?.subscriber?.code ?? d.subscriber?.code ?? d.subscription?.subscriber_code;
  const esVieja = nuevo !== 'activa' && antes?.status === 'activa' && !!code && !!antes.subscriber_code && code !== antes.subscriber_code;
  // Quien nunca ha pagado no recibe acceso por un cobro fallido, y el primer cobro rechazado de otra compra no atrasa la que está al día.
  const sinPago = nuevo !== 'activa' && !antes;
  const otraCompra = FALLO.includes(ev) && antes?.status === 'activa' && d.purchase?.recurrence_number === 1;
  // Las fechas de bloqueo y de cierre las pone la base de datos según el cambio (cambio_de_estado en schema.sql).
  const status = esVieja || sinPago || otraCompra ? undefined : nuevo;

  if (status) {
    const fila: Record<string, unknown> = { email, status, actualizada: new Date().toISOString() };
    if (d.buyer?.name || d.subscriber?.name) fila.nombre = d.buyer?.name ?? d.subscriber?.name;
    if (d.buyer?.checkout_phone) fila.telefono = d.buyer.checkout_phone;
    if (planNombre) { fila.plan = planId(planNombre); fila.plan_nombre = planNombre; }
    if (d.purchase?.price?.value != null) { fila.precio = d.purchase.price.value; fila.moneda = d.purchase.price.currency_value; }
    if (code) fila.subscriber_code = code;
    // En un cobro fallido esa fecha puede ser la del reintento: se conserva la que había.
    const prox = nuevo === 'atrasada' ? null : fecha(d.purchase?.date_next_charge ?? d.date_next_charge);
    if (prox) fila.proxima_renovacion = prox;
    const { error } = await db.from('subscriptions').upsert(fila);
    if (error) return new Response('error: ' + error.message, { status: 500 });
  }

  const tx = d.purchase?.transaction;
  if (tx) {
    await db.from('payments').upsert({
      email, transaccion: tx, evento: ev, plan_nombre: planNombre,
      valor: d.purchase?.price?.value ?? null, moneda: d.purchase?.price?.currency_value ?? null,
      metodo: d.purchase?.payment?.type ?? null, estado: d.purchase?.status ?? ev,
      fecha: d.purchase?.approved_date ? new Date(d.purchase.approved_date).toISOString() : new Date().toISOString(),
      raw: body
    }, { onConflict: 'transaccion' });
  }

  // Correo de bienvenida solo la primera vez que se activa
  const key = Deno.env.get('RESEND_API_KEY');
  if (key && status === 'activa' && !antes) {
    const sitio = Deno.env.get('SITIO_URL') ?? '';
    const nombre = (d.buyer?.name ?? '').split(' ')[0] || 'hola';
    const link = `${sitio}/registro.html?email=${encodeURIComponent(email)}`;
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: Deno.env.get('CORREO_REMITENTE') ?? 'Kuerpo <onboarding@resend.dev>',
        to: [email],
        subject: 'Tu plan Kuerpo está activo: crea tu cuenta',
        html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto">
          <h1 style="font-size:26px">${nombre}, te damos la bienvenida a Kuerpo</h1>
          <p>Tu pago quedó aprobado. Ahora crea tu cuenta con este mismo correo, responde la entrevista inicial (10 minutos) y tu plan del mes aparece de inmediato en la app, en tu celular o en tu computador.</p>
          <p><a href="${link}" style="display:inline-block;background:#0e1a14;color:#fff;padding:14px 24px;border-radius:99px;text-decoration:none;font-weight:bold">Crear mi cuenta</a></p>
          <p style="color:#666;font-size:13px">Kuerpo es acompañamiento educativo en hábitos, alimentación y ejercicio. No reemplaza la atención médica.</p></div>`
      })
    }).catch(() => {});
  }

  return new Response('ok');
});
