// Kuerpo: configuración del sitio.
// Lo único que hay que llenar para pasar de demostración a producción.
// La "anon key" de Supabase es pública por diseño (la seguridad la dan las reglas RLS de la base de datos).
globalThis.KUERPO = {
  // 1) Supabase → Project Settings → API
  SUPABASE_URL: 'https://brdmuqudbmqhwsagnihq.supabase.co',      // ej. 'https://abcdxyz.supabase.co'
  SUPABASE_ANON_KEY: 'sb_publishable_uIrZ9HHax0CqBAGRkKRWWQ_5ilypIHw', // ej. 'eyJhbGciOi...'

  // 2) Hotmart → Producto → Ofertas/Planes → enlace de pago de cada plan
  PAY: {
    esencial: 'https://pay.hotmart.com/A108860565U?off=nvaimn5c',
    impulso: 'https://pay.hotmart.com/A108860565U?off=ieo355l1',
    total: 'https://pay.hotmart.com/A108860565U?off=6n07c7py',
    duo: 'https://pay.hotmart.com/A108860565U?off=tydzu7fu',
    familia: 'https://pay.hotmart.com/A108860565U?off=0s0u8qwc'
  },

  // 3) Correo de contacto que ve el cliente
  CONTACTO: 'info@kunamedios.com',

  // Versión de los textos legales de js/legal.js. Al cambiarla, cada persona los acepta otra vez.
  LEGAL: '2026-12-31',

  // Portal donde el cliente gestiona su suscripción en Hotmart
  HOTMART_CLIENTE: 'https://consumer.hotmart.com'
};
// Sin URL y clave anon de Supabase el sitio funciona en modo demostración (datos guardados solo en este navegador).
globalThis.KUERPO.DEMO = !(globalThis.KUERPO.SUPABASE_URL && globalThis.KUERPO.SUPABASE_ANON_KEY);
