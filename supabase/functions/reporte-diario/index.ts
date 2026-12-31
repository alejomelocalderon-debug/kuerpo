// Kuerpo: envía cada día a info@kunamedios.com la base de datos de leads y clientes (CSV adjunto).
// Variables (Supabase → Edge Functions → Secrets):
//   RESEND_API_KEY    clave de Resend
//   REPORTE_CLAVE     una clave inventada; la misma va en el cron de schema.sql
//   REPORTE_PARA      (opcional) por defecto info@kunamedios.com
//   CORREO_REMITENTE  ej. Kuerpo <reportes@kuerpo.fit>
// Desplegar con "Verify JWT" APAGADO; la protege REPORTE_CLAVE.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { encodeBase64 } from 'jsr:@std/encoding@1/base64';
import { avisar } from './avisos.ts';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

const csv = (filas: Record<string, unknown>[]) => {
  if (!filas.length) return 'sin datos\n';
  const cols = Object.keys(filas[0]);
  const c = (v: unknown) => {
    const s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '﻿' + [cols.join(','), ...filas.map(f => cols.map(k => c(f[k])).join(','))].join('\n') + '\n';
};
const b64 = (s: string) => encodeBase64(new TextEncoder().encode(s));

Deno.serve(async (req) => {
  if (req.headers.get('x-kuerpo-clave') !== Deno.env.get('REPORTE_CLAVE')) return new Response('no autorizado', { status: 401 });

  // Primero los avisos del contrato. Si algo falla ahí, el reporte sale igual y lo cuenta.
  const avisos = await avisar(db).catch((e) => { console.error('avisos', e); return { error: String(e?.message ?? e) }; });

  const ayer = new Date(Date.now() - 864e5).toISOString();
  const mesPasado = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1).toISOString();
  const [facturar, leads, nuevosLeads, subs, pagos] = await Promise.all([
    db.rpc('por_facturar', { desde: mesPasado }),
    db.from('leads').select('creado,nombre,email,whatsapp,meta,plan_sugerido,riesgo,fuente').order('creado', { ascending: false }),
    db.from('leads').select('id', { count: 'exact', head: true }).gte('creado', ayer),
    db.from('subscriptions').select('email,nombre,telefono,status,plan_nombre,precio,moneda,proxima_renovacion,atrasada_desde,bloqueo_desde,acceso_hasta,creada,actualizada').order('creada', { ascending: false }),
    db.from('payments').select('fecha,email,evento,plan_nombre,valor,moneda,estado').gte('fecha', ayer)
  ]);

  const S = subs.data ?? [];
  const activas = S.filter(s => s.status === 'activa');
  const ingresosMes = activas.reduce((t, s) => t + (Number(s.precio) || 0), 0);
  const nuevas = S.filter(s => s.creada >= ayer).length;
  const bajas = S.filter(s => s.status !== 'activa' && s.actualizada >= ayer).length;
  const hoy = new Date().toISOString().slice(0, 10);
  const F = (facturar.data ?? []) as Record<string, any>[];
  const ayerBogota = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date(ayer));
  const deAyer = F.filter(f => f.fecha >= ayerBogota);
  const t = (v: unknown) => String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
  const tabla = deAyer.length ? `<table cellpadding="6" border="1" style="border-collapse:collapse"><tr>${['Hacer', 'Fecha', 'Nombre', 'Documento', 'Correo', 'Concepto', 'Valor'].map(x => `<th>${x}</th>`).join('')}</tr>${deAyer.map(f =>
    `<tr>${[f.hacer, f.fecha, f.nombre, f.documento ? `${f.tipo_doc ?? ''} ${f.documento}` : 'FALTA: pídelo al cliente', f.correo, f.concepto, `${f.moneda ?? ''} ${f.valor ?? ''}`].map(x => `<td>${t(x)}</td>`).join('')}</tr>`).join('')}</table>` : '<p>No hay pagos nuevos.</p>';

  const html = `<div style="font-family:Arial,sans-serif">
    <h2>Kuerpo · reporte del ${hoy}</h2>
    <table cellpadding="6" style="border-collapse:collapse">
      <tr><td>Leads nuevos (24 h)</td><td><b>${nuevosLeads.count ?? 0}</b></td></tr>
      <tr><td>Leads totales</td><td><b>${(leads.data ?? []).length}</b></td></tr>
      <tr><td>Clientes activos</td><td><b>${activas.length}</b></td></tr>
      <tr><td>Altas (24 h)</td><td><b>${nuevas}</b></td></tr>
      <tr><td>Bajas o atrasos (24 h)</td><td><b>${bajas}</b></td></tr>
      <tr><td>Pagos registrados (24 h)</td><td><b>${(pagos.data ?? []).length}</b></td></tr>
      <tr><td>Ingreso mensual recurrente aprox.</td><td><b>USD ${ingresosMes.toLocaleString('es-CO', { maximumFractionDigits: 2 })}</b></td></tr>
    </table>
    <h3>Por facturar en el portal de la DIAN (ayer y hoy)</h3>
    ${facturar.error ? '<p>No se pudo leer la lista. Revisa los registros de la función.</p>' : tabla}
    <p>Avisos a clientes: ${t(JSON.stringify(avisos))}</p>
    <p>Adjuntos: leads.csv (todos los leads), clientes.csv (todas las suscripciones) y facturar.csv (pagos y devoluciones desde el mes pasado). Ábrelos en Excel o Google Sheets.</p></div>`;

  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: Deno.env.get('CORREO_REMITENTE') ?? 'Kuerpo <onboarding@resend.dev>',
      to: [Deno.env.get('REPORTE_PARA') ?? 'info@kunamedios.com'],
      subject: `Kuerpo · ${nuevosLeads.count ?? 0} leads nuevos · ${activas.length} clientes activos`,
      html,
      attachments: [
        { filename: `leads-${hoy}.csv`, content: b64(csv(leads.data ?? [])) },
        { filename: `clientes-${hoy}.csv`, content: b64(csv(S)) },
        { filename: `facturar-${hoy}.csv`, content: b64(csv(F)) }
      ]
    })
  });
  return new Response(r.ok ? 'enviado' : 'error ' + (await r.text()), { status: r.ok ? 200 : 500 });
});
