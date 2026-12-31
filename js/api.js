// Kuerpo: capa de datos. Usa Supabase en producción y localStorage en modo demostración.
(() => {
const K = window.KUERPO;
const hoyISO = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const mesISO = (d = new Date()) => hoyISO(d).slice(0, 7);

// La app guarda una copia en el celular para abrir sin internet. Se borra al salir de la cuenta.
const COPIA = 'kuerpo-copia';
const borrarCopia = () => { try { localStorage.removeItem(COPIA); } catch (e) {} };

// En el celular la casa del miembro es la app; en computador, el panel.
// K.WEB solo existe dentro de la app de Android (movil/movil.js): los enlaces que salen de ahí van a la página pública.
const base = () => K.WEB ?? location.origin + location.pathname.replace(/[^/]*$/, '');
const instalada = () => !!K.WEB || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const casa = () => instalada() || innerWidth <= 800 ? 'app.html' : 'miembros.html';

// ---------- Supabase ----------
function supa() {
  const sb = window.supabase.createClient(K.SUPABASE_URL, K.SUPABASE_ANON_KEY);
  // Sin internet getUser() responde "sin usuario"; se avisa como error de red para no confundirlo con una sesión cerrada.
  const uid = async () => {
    const { data, error } = await sb.auth.getUser();
    if (error?.name === 'AuthRetryableFetchError') throw error;
    return data.user;
  };
  const one = async q => { const { data, error } = await q; if (error) throw error; return data; };
  return {
    async session() { const u = await uid(); return u ? { id: u.id, email: u.email } : null; },
    async canRegister(email) { return one(sb.rpc('puede_registrarse', { correo: email })); },
    async signUp(email, pw, nombre, docs = []) {
      const { data, error } = await sb.auth.signUp({ email, password: pw, options: { data: { nombre, legal: { v: K.LEGAL, docs } }, emailRedirectTo: base() + 'encuesta.html' } });
      if (error) throw new Error(/KUERPO_SIN_PAGO|Database error/i.test(error.message) ? 'SIN_PAGO' : error.message);
      return { needsConfirm: !data.session };
    },
    async signIn(email, pw) { const { error } = await sb.auth.signInWithPassword({ email, password: pw }); if (error) throw new Error(/Email not confirmed/i.test(error.message) ? 'SIN_CONFIRMAR' : 'CREDENCIALES'); },
    async signOut() { borrarCopia(); await sb.auth.signOut(); },
    async reset(email) { const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: base() + 'registro.html?nueva=1' }); if (error) throw error; },
    async setPassword(pw) { const { error } = await sb.auth.updateUser({ password: pw }); if (error) throw error; },
    onRecovery(cb) { sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') cb(); }); },
    async profile() { const u = await uid(); return one(sb.from('profiles').select('*').eq('id', u.id).maybeSingle()); },
    async saveProfile(p) { const u = await uid(); return one(sb.from('profiles').upsert({ ...p, id: u.id, email: u.email })); },
    // La suscripción propia o la del grupo que invitó a este correo, con su estado: normal, pago o contrato (modo consulta), cerrada.
    async subscription() { const a = await one(sb.rpc('mi_acceso')); return a?.status ? a : null; },
    async autorizar(docs) { return one(sb.rpc('autorizar', { docs, v: K.LEGAL })); },
    async retirarSalud() { await one(sb.rpc('retirar_salud')); borrarCopia(); },
    // Firma en el servidor (supabase/functions/firmar-contrato). Los mensajes de error ya vienen listos para mostrar.
    async firmar(f) {
      const { data, error } = await sb.functions.invoke('firmar-contrato', { body: f });
      if (error) throw new Error((await error.context?.json?.().catch(() => null))?.error ?? 'No pudimos guardar la firma. Revisa tu conexión e intenta de nuevo.');
      return data;
    },
    async pdfContrato(c) { return (await one(sb.storage.from('contratos').createSignedUrl(c.pdf, 3600, { download: `contrato-kuerpo-${c.numero}.pdf` }))).signedUrl; },
    async grupo() { return one(sb.rpc('grupo_ver')); },
    async grupoAgregar(correo) { return one(sb.rpc('grupo_agregar', { correo })); },
    async grupoQuitar(correo) { return one(sb.rpc('grupo_quitar', { correo })); },
    async payments() { return one(sb.from('payments').select('*').order('fecha', { ascending: false })); },
    async intake(tipo) { const u = await uid(); return one(sb.from('intakes').select('*').eq('user_id', u.id).eq('tipo', tipo).order('creada', { ascending: false }).limit(1).maybeSingle()); },
    async lastIntake() { const u = await uid(); return one(sb.from('intakes').select('*').eq('user_id', u.id).order('creada', { ascending: false }).limit(1).maybeSingle()); },
    async saveIntake(tipo, respuestas, riesgo) { const u = await uid(); return one(sb.from('intakes').insert({ user_id: u.id, tipo, respuestas, riesgo })); },
    async plan() { const u = await uid(); return one(sb.from('plans').select('*').eq('user_id', u.id).lte('mes', mesISO()).order('mes', { ascending: false }).limit(1).maybeSingle()); },
    async savePlan(mes, datos) { const u = await uid(); return one(sb.from('plans').upsert({ user_id: u.id, mes, datos }, { onConflict: 'user_id,mes' })); },
    async logs(desde) { const u = await uid(); return one(sb.from('daily_logs').select('*').eq('user_id', u.id).gte('dia', desde).order('dia')); },
    async saveLog(dia, datos, puntaje) { const u = await uid(); return one(sb.from('daily_logs').upsert({ user_id: u.id, dia, datos, puntaje })); },
    async measures() { const u = await uid(); return one(sb.from('measures').select('*').eq('user_id', u.id).order('dia')); },
    async saveMeasure(dia, peso, cintura) { const u = await uid(); return one(sb.from('measures').upsert({ user_id: u.id, dia, peso, cintura })); },
    async addLead(l) { const { error } = await sb.from('leads').insert(l); if (error) throw error; }
  };
}

// ---------- Demostración (todo en este navegador) ----------
function demo() {
  const KEY = K.DEMO_KEY ?? 'kuerpo-db';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const st = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const me = () => st.users?.[st.sesion];
  st.users ??= {}; st.leads ??= [];
  const nuevo = (email, nombre) => ({ id: 'demo-' + Date.now(), email, pw: '', profile: { nombre, email }, intakes: [], plans: [], logs: {}, measures: [],
    sub: { estado: 'normal', status: 'activa', plan: 'impulso', plan_nombre: 'Impulso', precio: 17.90, moneda: 'USD', proxima_renovacion: hoyISO(new Date(Date.now() + 30 * 864e5)) },
    pays: [{ fecha: new Date().toISOString(), plan_nombre: 'Kuerpo Impulso', valor: 17.90, moneda: 'USD', metodo: 'CREDIT_CARD', estado: 'APPROVED', transaccion: 'HP' + Date.now() }] });
  return {
    async session() { const u = me(); return u ? { id: u.id, email: u.email } : null; },
    async canRegister() { return true; },
    async signUp(email, pw, nombre, docs = []) { const u = st.users[email] ?? nuevo(email, nombre); u.pw = pw; u.sub.docs = docs.map(doc => ({ doc, version: K.LEGAL })); st.users[email] = u; st.sesion = email; save(); return { needsConfirm: false }; },
    async signIn(email, pw) { const u = st.users[email]; if (!u || u.pw !== pw) throw new Error('CREDENCIALES'); st.sesion = email; save(); },
    async signOut() { borrarCopia(); delete st.sesion; save(); },
    async reset() {},
    async setPassword(pw) { if (me()) { me().pw = pw; save(); } },
    onRecovery() {},
    async profile() { return me()?.profile ?? null; },
    async saveProfile(p) { Object.assign(me().profile, p); save(); },
    async subscription() { return me()?.sub ?? null; },
    async autorizar(docs) { const s = me().sub; s.docs = [...(s.docs ?? []), ...docs.map(doc => ({ doc, version: K.LEGAL }))]; save(); },
    async retirarSalud() { const u = me(); u.sub.docs = (u.sub.docs ?? []).filter(d => d.doc !== 'salud'); Object.assign(u, { intakes: [], plans: [], logs: {}, measures: [] }); save(); },
    async firmar(f) { const u = me(); if (u.pw !== f.clave) throw new Error('La contraseña no es correcta.'); u.sub.contrato = { numero: 'KU-DEMO', plan: u.sub.plan, firmado_en: new Date().toISOString(), vigente: true }; save(); return { numero: 'KU-DEMO', enviado: false }; },
    async pdfContrato() { return null; },
    async grupo() { return null; },
    async payments() { return me()?.pays ?? []; },
    async intake(tipo) { return [...(me()?.intakes ?? [])].reverse().find(i => i.tipo === tipo) ?? null; },
    async lastIntake() { return me()?.intakes.at(-1) ?? null; },
    async saveIntake(tipo, respuestas, riesgo) { me().intakes.push({ tipo, respuestas, riesgo, creada: new Date().toISOString() }); save(); },
    async plan() { return [...(me()?.plans ?? [])].filter(p => p.mes <= mesISO()).sort((a, b) => a.mes < b.mes ? -1 : 1).at(-1) ?? null; },
    async savePlan(mes, datos) { const u = me(); u.plans = u.plans.filter(p => p.mes !== mes); u.plans.push({ mes, datos, creado: new Date().toISOString() }); save(); },
    async logs(desde) { return Object.entries(me()?.logs ?? {}).filter(([d]) => d >= desde).sort().map(([dia, v]) => ({ dia, ...v })); },
    async saveLog(dia, datos, puntaje) { me().logs[dia] = { datos, puntaje }; save(); },
    async measures() { return [...(me()?.measures ?? [])].sort((a, b) => a.dia < b.dia ? -1 : 1); },
    async saveMeasure(dia, peso, cintura) { const u = me(); u.measures = u.measures.filter(m => m.dia !== dia); u.measures.push({ dia, peso, cintura }); save(); },
    async addLead(l) { st.leads.push({ ...l, creado: new Date().toISOString() }); save(); }
  };
}

window.KAPI = K.DEMO ? demo() : supa();
window.KAPI.hoyISO = hoyISO;
window.KAPI.mesISO = mesISO;
// Lo que falta por aceptar en la versión vigente, y si quien paga tiene pendiente la firma.
const porAceptar = (sub, docs = ['terminos', 'datos']) => docs.filter(d => !sub?.docs?.some(x => x.doc === d && x.version === K.LEGAL));
const porFirmar = sub => !!sub && !sub.invitado && ['activa', 'atrasada'].includes(sub.status) && !sub.contrato?.vigente;
Object.assign(window.KAPI, { COPIA, instalada, casa, base, porAceptar, porFirmar, enConsulta: sub => ['pago', 'contrato'].includes(sub?.estado) });
})();
