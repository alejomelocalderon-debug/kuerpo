// Kuerpo: configuración del sitio.
// Lo único que hay que llenar para pasar de demostración a producción.
// La "anon key" de Supabase es pública por diseño (la seguridad la dan las reglas RLS de la base de datos).
window.KUERPO = {
  // 1) Supabase → Project Settings → API
  SUPABASE_URL: 'https://brdmuqudbmqhwsagnihq.supabase.co',      // ej. 'https://abcdxyz.supabase.co'
  SUPABASE_ANON_KEY: 'sb_publishable_uIrZ9HHax0CqBAGRkKRWWQ_5ilypIHw', // ej. 'eyJhbGciOi...'

  // 2) Hotmart → Producto → Ofertas/Planes → enlace de pago de cada plan
  PAY: {
    esencial: '',
    impulso: '',
    total: '',
    duo: '',
    familia: ''
  },

  // 3) Correo de contacto que ve el cliente
  CONTACTO: 'hola@kuerpo.fit',

  // Portal donde el cliente gestiona su suscripción en Hotmart
  HOTMART_CLIENTE: 'https://consumer.hotmart.com'
};
// Sin URL y clave anon de Supabase el sitio funciona en modo demostración (datos guardados solo en este navegador).
window.KUERPO.DEMO = !(window.KUERPO.SUPABASE_URL && window.KUERPO.SUPABASE_ANON_KEY);
