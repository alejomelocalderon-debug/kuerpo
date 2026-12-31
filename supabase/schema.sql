-- Kuerpo: base de datos (Supabase / Postgres)
-- Pegar completo en Supabase → SQL Editor → Run. Se puede correr de nuevo sin romper nada.

-- ============ TABLAS ============

-- Suscripciones: las escribe SOLO el webhook de Hotmart. Una fila por correo de comprador.
create table if not exists public.subscriptions (
  email text primary key,
  nombre text,
  telefono text,
  status text not null default 'activa',      -- activa | cancelada | atrasada | reembolsada (qué abre cada uno: estado_de)
  plan text,                                  -- esencial | impulso | total | duo | familia | empresa
  plan_nombre text,
  precio numeric,
  moneda text,
  subscriber_code text,
  proxima_renovacion date,
  cupos int,                                  -- solo Empresa: cuántas personas pagó
  creada timestamptz default now(),
  actualizada timestamptz default now()
);

-- Pagos (facturación): uno por transacción de Hotmart
create table if not exists public.payments (
  id bigserial primary key,
  email text not null,
  transaccion text unique,
  evento text,
  plan_nombre text,
  valor numeric,
  moneda text,
  metodo text,
  estado text,
  fecha timestamptz default now(),
  raw jsonb
);
create index if not exists payments_email on public.payments (lower(email));

-- Perfil de cada usuario con cuenta
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  nombre text,
  ciudad text,
  telefono text,
  autoriza_datos boolean default false,
  autoriza_fecha timestamptz,
  creado timestamptz default now()
);

-- Encuestas: la inicial y los check-in mensuales
create table if not exists public.intakes (
  id bigserial primary key,
  user_id uuid not null references auth.users on delete cascade,
  tipo text not null default 'inicial',      -- inicial | mensual
  respuestas jsonb not null,
  riesgo boolean default false,
  creada timestamptz default now()
);

-- Plan generado para cada mes
create table if not exists public.plans (
  id bigserial primary key,
  user_id uuid not null references auth.users on delete cascade,
  mes text not null,                          -- '2026-12'
  datos jsonb not null,
  creado timestamptz default now(),
  unique (user_id, mes)
);

-- Registro diario (retos marcados)
create table if not exists public.daily_logs (
  user_id uuid not null references auth.users on delete cascade,
  dia date not null,
  datos jsonb not null default '{}',
  puntaje int default 0,                      -- 0 a 100
  primary key (user_id, dia)
);

-- Medidas (peso, cintura)
create table if not exists public.measures (
  user_id uuid not null references auth.users on delete cascade,
  dia date not null,
  peso numeric,
  cintura numeric,
  primary key (user_id, dia)
);

-- Leads: personas que hicieron el test de la landing y dejaron su correo
create table if not exists public.leads (
  id bigserial primary key,
  creado timestamptz default now(),
  nombre text,
  email text not null,
  whatsapp text,
  meta text,
  plan_sugerido text,
  test jsonb,
  riesgo boolean default false,
  autoriza boolean not null,
  fuente text
);

-- ============ SEGURIDAD (RLS) ============
alter table public.subscriptions enable row level security;
alter table public.payments enable row level security;
alter table public.profiles enable row level security;
alter table public.intakes enable row level security;
alter table public.plans enable row level security;
alter table public.daily_logs enable row level security;
alter table public.measures enable row level security;
alter table public.leads enable row level security;

-- Cada quien ve solo lo suyo
drop policy if exists "ver mi suscripcion" on public.subscriptions;
create policy "ver mi suscripcion" on public.subscriptions for select to authenticated
  using (lower(email) = lower(auth.jwt() ->> 'email'));

drop policy if exists "ver mis pagos" on public.payments;
create policy "ver mis pagos" on public.payments for select to authenticated
  using (lower(email) = lower(auth.jwt() ->> 'email'));

drop policy if exists "mi perfil" on public.profiles;
create policy "mi perfil" on public.profiles for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "mis encuestas" on public.intakes;
create policy "mis encuestas" on public.intakes for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "mis planes" on public.plans;
create policy "mis planes" on public.plans for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "mi registro" on public.daily_logs;
create policy "mi registro" on public.daily_logs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "mis medidas" on public.measures;
create policy "mis medidas" on public.measures for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Leads: cualquiera puede dejar sus datos (con autorización), nadie los puede leer desde la web
drop policy if exists "dejar lead" on public.leads;
create policy "dejar lead" on public.leads for insert to anon, authenticated
  with check (autoriza = true and length(email) between 5 and 200);

-- >>> CUENTAS (desde aquí hasta el final del archivo, menos el reporte, se puede correr solo sobre una base que ya existe)
-- ============ ESTADO DE LA CUENTA ============
-- Reglas del contrato (los textos legales): si un cobro falla hay 5 días para pagar y 10 de gracia; después la cuenta pasa
-- a modo consulta (se ve todo, no se registra nada nuevo). Nada se bloquea sin que haya salido antes el aviso por correo:
-- la fecha de bloqueo la escribe la tarea diaria (functions/reporte-diario/avisos.ts) solo cuando el correo se envió.
alter table public.subscriptions
  add column if not exists atrasada_desde date,   -- día en que falló el cobro
  add column if not exists bloqueo_desde date,    -- primer día en modo consulta por pago, ya avisado
  add column if not exists firma_limite date,     -- primer día en modo consulta por no firmar, ya avisado
  add column if not exists acceso_hasta date;     -- último día pagado, cuando la suscripción se cancela

create or replace function public.hoy_bogota()
returns date language sql stable set search_path = '' as $$ select (now() at time zone 'America/Bogota')::date $$;

-- Términos, política de datos y datos de salud (sensibles, siempre aparte y retirables), con versión y hora del servidor
create table if not exists public.autorizaciones (
  user_id uuid not null references auth.users on delete cascade,
  doc text not null check (doc in ('terminos', 'datos', 'salud')),
  version text not null check (length(version) between 1 and 20),
  aceptada timestamptz not null default now(),
  retirada timestamptz,
  origen text not null default 'registro',
  primary key (user_id, doc, version)
);

-- Contratos firmados: los escribe solo la función firmar-contrato. Se conservan aunque se borre la cuenta.
create table if not exists public.contratos (
  id uuid primary key default gen_random_uuid(),
  numero text not null unique default 'KU-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
  user_id uuid references auth.users on delete set null,
  email text not null check (email = lower(email)),
  version text not null,
  plan text not null,
  precio numeric not null,
  moneda text not null,
  nombre text not null,
  tipo_doc text not null,
  documento text not null,
  texto_hash text not null,
  pdf_hash text not null,
  pdf_ruta text not null,
  ip text,
  dispositivo text,
  firmado_en timestamptz not null default now(),
  enviado_en timestamptz,                       -- nulo: la copia por correo no ha salido y la tarea diaria reintenta
  termina_en date                               -- último día de servicio, cuando la suscripción termina
);
create unique index if not exists contratos_uno_vigente on public.contratos (email) where termina_en is null;
create index if not exists contratos_usuario on public.contratos (user_id);

alter table public.autorizaciones enable row level security;
alter table public.contratos enable row level security;
revoke all on public.autorizaciones, public.contratos from anon, authenticated;
grant select on public.autorizaciones, public.contratos to authenticated;
drop policy if exists "ver mis autorizaciones" on public.autorizaciones;
create policy "ver mis autorizaciones" on public.autorizaciones for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "ver mis contratos" on public.contratos;
create policy "ver mis contratos" on public.contratos for select to authenticated using (user_id = (select auth.uid()));

-- normal | pago | contrato (modo consulta por pago o por no firmar) | cerrada
create or replace function public.estado_de(s public.subscriptions)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when s.status = 'cancelada' then case when s.acceso_hasta >= public.hoy_bogota() then 'normal' else 'cerrada' end
    when s.status = 'atrasada' and s.bloqueo_desde <= public.hoy_bogota() then 'pago'
    when s.status = 'activa' and s.firma_limite <= public.hoy_bogota() and not exists (
      select 1 from public.contratos c where c.email = lower(s.email) and (c.termina_en is null or c.termina_en >= public.hoy_bogota())) then 'contrato'
    when s.status in ('activa', 'atrasada') then 'normal'
    else 'cerrada' end;
$$;
revoke execute on function public.estado_de(public.subscriptions) from public, anon, authenticated;

-- Fechas que dependen del cambio de estado que avisa Hotmart
create or replace function public.cambio_de_estado()
returns trigger language plpgsql security definer set search_path = '' as $$
declare hoy date := public.hoy_bogota(); antes text := case when tg_op = 'UPDATE' then old.status end;
begin
  -- Hotmart manda la cancelación después del reembolso, y a veces un atraso después de cancelar: manda lo primero.
  if antes = 'reembolsada' and new.status in ('cancelada', 'atrasada') then new.status := antes; end if;
  if antes = 'cancelada' and new.status = 'atrasada' then new.status := antes; end if;
  if new.status is not distinct from antes then return new; end if;

  if new.status = 'activa' then
    new.atrasada_desde := null; new.bloqueo_desde := null; new.acceso_hasta := null;
    if antes in ('cancelada', 'reembolsada') then new.firma_limite := null; end if;
    update public.contratos c set termina_en = null where c.id = (
      select x.id from public.contratos x where x.email = lower(new.email) order by x.firmado_en desc limit 1) and c.termina_en >= hoy;
  elsif new.status = 'atrasada' then
    new.atrasada_desde := hoy; new.bloqueo_desde := null;
  elsif new.status = 'cancelada' then
    -- Queda abierta hasta el último día pagado. Si había un cobro sin pagar, el periodo pagado ya terminó.
    new.acceso_hasta := case when antes = 'atrasada' then hoy else greatest(hoy, coalesce(
      case when new.proxima_renovacion > hoy then new.proxima_renovacion - 1 end,
      (select ((max(p.fecha) at time zone 'America/Bogota') + interval '1 month')::date - 1 from public.payments p
        where lower(p.email) = lower(new.email) and p.estado in ('APPROVED', 'COMPLETE', 'COMPLETED')), hoy)) end;
  end if;
  if new.status in ('cancelada', 'reembolsada') then
    update public.contratos set termina_en = case when new.status = 'cancelada' then new.acceso_hasta else hoy - 1 end
      where email = lower(new.email) and (termina_en is null or termina_en >= hoy);
  end if;
  return new;
end $$;
revoke execute on function public.cambio_de_estado() from public, anon, authenticated;
drop trigger if exists kuerpo_cambio_de_estado on public.subscriptions;
create trigger kuerpo_cambio_de_estado before insert or update on public.subscriptions
  for each row execute function public.cambio_de_estado();

-- >>> GRUPOS
-- ============ PLANES EN GRUPO (Dúo, Familia, Empresa) ============
-- Quien paga es el titular y agrega los correos de su grupo desde la app. Cada persona crea su propia cuenta.
alter table public.subscriptions add column if not exists cupos int;
create table if not exists public.grupo (
  email text primary key check (email = lower(trim(email))),
  titular text not null references public.subscriptions (email) on update cascade on delete cascade,
  creado timestamptz default now()
);
create index if not exists grupo_titular on public.grupo (titular);
alter table public.grupo enable row level security; -- sin políticas: solo se usa por las funciones de abajo

-- Suscripción que le da acceso a un correo: la propia o, si no tiene, la de su grupo
create or replace function public.acceso_de(correo text)
returns setof public.subscriptions language sql security definer set search_path = public stable as $$
  select s.* from public.subscriptions s
  where public.estado_de(s) <> 'cerrada'
    and (lower(s.email) = lower(trim(correo))
      or (s.plan in ('duo','familia','empresa')
          and s.email = (select g.titular from public.grupo g where g.email = lower(trim(correo)))))
  order by (lower(s.email) = lower(trim(correo))) desc limit 1;
$$;
revoke execute on function public.acceso_de(text) from public, anon, authenticated;

create or replace function public.cupos_de(s public.subscriptions)
returns int language sql immutable set search_path = public as $$
  select case s.plan when 'duo' then 2 when 'familia' then 5 when 'empresa' then coalesce(s.cupos, 10) else 1 end;
$$;

-- Todo lo que la app necesita saber de la cuenta de quien entró: estado, plan, autorizaciones y contrato.
-- A quien entró por un grupo no le muestra el pago ni los datos del titular.
create or replace function public.mi_acceso()
returns jsonb language plpgsql security definer set search_path = public stable as $$
declare yo text := lower(auth.jwt() ->> 'email'); a public.subscriptions; r jsonb;
begin
  select * into a from public.acceso_de(yo);
  if a.email is null then select * into a from public.subscriptions where lower(email) = yo limit 1; end if;
  r := jsonb_build_object(
    'estado', case when a.email is null then 'cerrada' else public.estado_de(a) end,
    'status', a.status, 'plan', a.plan, 'plan_nombre', a.plan_nombre, 'invitado', a.email is not null and lower(a.email) <> yo,
    'docs', (select coalesce(jsonb_agg(jsonb_build_object('doc', doc, 'version', version)), '[]') from public.autorizaciones where user_id = auth.uid() and retirada is null),
    'contrato', (select jsonb_build_object('id', c.id, 'numero', c.numero, 'plan', c.plan, 'firmado_en', c.firmado_en, 'termina_en', c.termina_en,
        'vigente', c.termina_en is null or c.termina_en >= public.hoy_bogota(), 'pdf', c.pdf_ruta)
      from public.contratos c where c.user_id = auth.uid() order by c.firmado_en desc limit 1));
  if lower(a.email) = yo then
    r := r || jsonb_build_object('precio', a.precio, 'moneda', a.moneda, 'proxima_renovacion', a.proxima_renovacion, 'cupos', public.cupos_de(a),
      'acceso_hasta', a.acceso_hasta, 'atrasada_desde', a.atrasada_desde, 'bloqueo_desde', a.bloqueo_desde, 'firma_limite', a.firma_limite);
  end if;
  return r;
end $$;

create or replace function public.grupo_agregar(correo text)
returns void language plpgsql security definer set search_path = public as $$
declare yo text := lower(auth.jwt() ->> 'email'); nuevo text := lower(trim(correo)); s public.subscriptions;
begin
  -- el bloqueo de la fila evita pasarse del cupo con dos invitaciones a la vez
  select * into s from public.subscriptions
    where lower(email) = yo and plan in ('duo','familia','empresa') for update;
  if not found or public.estado_de(s) <> 'normal' then raise exception 'KUERPO_NO_TITULAR'; end if;
  if nuevo !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' then raise exception 'KUERPO_CORREO'; end if;
  if (select count(*) from public.grupo where titular = s.email) + 1 >= public.cupos_de(s) then raise exception 'KUERPO_LLENO'; end if;
  if exists (select 1 from public.acceso_de(nuevo)) then raise exception 'KUERPO_YA_TIENE'; end if;
  insert into public.grupo (email, titular) values (nuevo, s.email)
    on conflict (email) do update set titular = excluded.titular, creado = now(); -- su grupo anterior ya no está activo
end $$;

create or replace function public.grupo_quitar(correo text)
returns void language sql security definer set search_path = public as $$
  delete from public.grupo where email = lower(trim(correo)) and titular = lower(auth.jwt() ->> 'email');
$$;

-- Tablero del grupo. Solo comparte nombre, racha y días cumplidos: nunca peso, comidas ni encuesta.
-- En Empresa nadie ve los datos de otra persona, solo el total.
create or replace function public.grupo_ver()
returns jsonb language plpgsql security definer set search_path = public stable as $$
declare yo text := lower(auth.jwt() ->> 'email'); s public.subscriptions; hoy date := (now() at time zone 'America/Bogota')::date; r jsonb;
begin
  select * into s from public.acceso_de(yo);
  if s.email is null or s.plan not in ('duo','familia','empresa') then return null; end if;
  with gente as (
    select lower(s.email) as email, true as titular, s.creada as creado
    union all select g.email, false, g.creado from public.grupo g where g.titular = s.email
  ), datos as (
    select g.email, g.titular, g.creado, p.id, split_part(p.nombre, ' ', 1) as nombre,
      (select count(*) from public.daily_logs l where l.user_id = p.id and l.puntaje >= 60 and l.dia >= date_trunc('month', hoy)::date and l.dia <= hoy) as mes,
      -- días seguidos cumplidos que terminan hoy o ayer
      coalesce((select count(*) from (
          select l.dia, row_number() over (order by l.dia desc) as n from public.daily_logs l where l.user_id = p.id and l.puntaje >= 60 and l.dia <= hoy) x
        where x.dia + x.n::int = (select max(l.dia) + 1 from public.daily_logs l where l.user_id = p.id and l.puntaje >= 60 and l.dia <= hoy)
          and (select max(l.dia) from public.daily_logs l where l.user_id = p.id and l.puntaje >= 60 and l.dia <= hoy) >= hoy - 1), 0) as racha
    from gente g left join auth.users u on lower(u.email) = g.email left join public.profiles p on p.id = u.id
  )
  select jsonb_build_object(
    'plan', s.plan, 'titular', lower(s.email) = yo, 'cupos', public.cupos_de(s),
    'personas', count(*), 'con_cuenta', count(id),
    -- en Empresa el total sale desde 5 cuentas, para que no se pueda deducir lo de una sola persona
    'dias_mes', case when s.plan <> 'empresa' or count(id) >= 5 then coalesce(sum(mes), 0) end,
    'gente', jsonb_agg(jsonb_build_object('yo', email = yo, 'titular', titular, 'cuenta', id is not null)
        || case when lower(s.email) = yo then jsonb_build_object('email', email) else '{}'::jsonb end
        || case when s.plan <> 'empresa' or email = yo then jsonb_build_object('nombre', nombre, 'racha', racha, 'mes', mes) else '{}'::jsonb end
      order by titular desc, creado) filter (where s.plan <> 'empresa' or lower(s.email) = yo or email = yo)
  ) into r from datos;
  return r;
end $$;

revoke execute on function public.mi_acceso(), public.grupo_agregar(text), public.grupo_quitar(text), public.grupo_ver() from public, anon;
grant execute on function public.mi_acceso(), public.grupo_agregar(text), public.grupo_quitar(text), public.grupo_ver() to authenticated;

-- ============ SOLO SE REGISTRA QUIEN PAGÓ O FUE INVITADO A UN GRUPO ============

-- ¿Este correo tiene acceso? (la usa la página de registro para dar un mensaje claro)
create or replace function public.puede_registrarse(correo text)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.acceso_de(correo));
$$;
grant execute on function public.puede_registrarse(text) to anon, authenticated;

-- Bloqueo real: si el correo no ha pagado, la cuenta no se crea
create or replace function public.solo_con_pago()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.acceso_de(new.email)) then
    raise exception 'KUERPO_SIN_PAGO';
  end if;
  return new;
end $$;
drop trigger if exists kuerpo_solo_con_pago on auth.users;
create trigger kuerpo_solo_con_pago before insert on auth.users
  for each row execute function public.solo_con_pago();
-- <<< GRUPOS

-- Al crear la cuenta se crea su perfil
create or replace function public.crear_perfil()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, nombre)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'nombre',
          (select nombre from public.subscriptions where lower(email) = lower(new.email))))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists kuerpo_crear_perfil on auth.users;
create trigger kuerpo_crear_perfil after insert on auth.users
  for each row execute function public.crear_perfil();

-- ============ AUTORIZACIONES ============
-- Lo que marcó al registrarse llega en los datos de la cuenta: {"legal": {"v": "...", "docs": ["terminos", "datos"]}}
create or replace function public.guardar_autorizaciones()
returns trigger language plpgsql security definer set search_path = '' as $$
declare l jsonb := new.raw_user_meta_data -> 'legal';
begin
  if jsonb_typeof(l -> 'docs') = 'array' and length(coalesce(l ->> 'v', '')) between 1 and 20 then
    insert into public.autorizaciones (user_id, doc, version)
      select distinct new.id, d, l ->> 'v' from jsonb_array_elements_text(l -> 'docs') d where d in ('terminos', 'datos', 'salud')
      on conflict do nothing;
  end if;
  return new;
end $$;
revoke execute on function public.guardar_autorizaciones() from public, anon, authenticated;
drop trigger if exists kuerpo_guardar_autorizaciones on auth.users;
create trigger kuerpo_guardar_autorizaciones after insert on auth.users
  for each row execute function public.guardar_autorizaciones();

-- Aceptar desde la cuenta. Volver a aceptar algo retirado lo activa otra vez.
create or replace function public.autorizar(docs text[], v text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'KUERPO_SIN_SESION'; end if;
  insert into public.autorizaciones as a (user_id, doc, version, origen)
    select auth.uid(), d, v, 'cuenta' from (select distinct unnest(docs) as d) x
    on conflict (user_id, doc, version) do update set aceptada = now(), retirada = null, origen = 'cuenta' where a.retirada is not null;
end $$;

-- Retirar los datos de salud borra la entrevista, el plan, las medidas y los registros diarios. Lo demás se retira eliminando la cuenta.
create or replace function public.retirar_salud()
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.autorizaciones set retirada = now() where user_id = auth.uid() and doc = 'salud' and retirada is null;
  delete from public.intakes where user_id = auth.uid();
  delete from public.plans where user_id = auth.uid();
  delete from public.measures where user_id = auth.uid();
  delete from public.daily_logs where user_id = auth.uid();
end $$;

-- Lo promete la política de datos: tras 12 meses sin plan y sin entrar se borran entrevista, planes, medidas y registros.
-- La llama la tarea diaria. No toca la cuenta, los pagos ni los contratos.
create or replace function public.borrar_cerradas()
returns int language plpgsql security definer set search_path = '' as $$
declare ids uuid[]; limite timestamptz := now() - interval '12 months';
begin
  select coalesce(array_agg(u.id), '{}') into ids from auth.users u
    where coalesce(u.last_sign_in_at, u.created_at) < limite
      and not exists (select 1 from public.acceso_de(u.email))
      and not exists (select 1 from public.subscriptions s where lower(s.email) = lower(u.email) and greatest(s.actualizada, s.acceso_hasta::timestamptz) >= limite)
      and (exists (select 1 from public.intakes where user_id = u.id) or exists (select 1 from public.plans where user_id = u.id)
        or exists (select 1 from public.measures where user_id = u.id) or exists (select 1 from public.daily_logs where user_id = u.id));
  delete from public.intakes where user_id = any (ids);
  delete from public.plans where user_id = any (ids);
  delete from public.measures where user_id = any (ids);
  delete from public.daily_logs where user_id = any (ids);
  return cardinality(ids);
end $$;
revoke execute on function public.borrar_cerradas() from public, anon, authenticated;
grant execute on function public.borrar_cerradas() to service_role;

-- ============ MODO CONSULTA: SE VE TODO, NO SE REGISTRA NADA NUEVO ============
create or replace function public.puede_registrar()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.acceso_de(auth.jwt() ->> 'email') a where public.estado_de(a) = 'normal');
$$;
create or replace function public.autoriza_salud()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.autorizaciones where user_id = auth.uid() and doc = 'salud' and retirada is null);
$$;
revoke execute on function public.autorizar(text[], text), public.retirar_salud(), public.puede_registrar(), public.autoriza_salud() from public, anon;
grant execute on function public.autorizar(text[], text), public.retirar_salud(), public.puede_registrar(), public.autoriza_salud() to authenticated;

do $$ declare t text; begin
  foreach t in array array['daily_logs', 'plans', 'measures', 'intakes'] loop
    execute format('drop policy if exists "cuenta al dia: crear" on public.%I', t);
    execute format('drop policy if exists "cuenta al dia: cambiar" on public.%I', t);
    execute format('create policy "cuenta al dia: crear" on public.%I as restrictive for insert to authenticated with check ((select public.puede_registrar())%s)',
      t, case when t in ('measures', 'intakes') then ' and (select public.autoriza_salud())' else '' end);
    execute format('create policy "cuenta al dia: cambiar" on public.%I as restrictive for update to authenticated using (true) with check ((select public.puede_registrar()))', t);
  end loop;
end $$;

-- ============ CONTRATOS EN PDF ============
-- Carpeta privada: <id de la persona>/<id del contrato>.pdf. Los sube la función; cada quien lee solo los suyos.
insert into storage.buckets (id, name, public) values ('contratos', 'contratos', false) on conflict do nothing;
drop policy if exists "ver mis contratos en pdf" on storage.objects;
create policy "ver mis contratos en pdf" on storage.objects for select to authenticated
  using (bucket_id = 'contratos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ============ PAGOS POR FACTURAR (las facturas se hacen a mano en el portal de la DIAN) ============
alter table public.payments
  add column if not exists aprobado_en timestamptz,   -- desde aquí cuenta para facturar
  add column if not exists devuelto_en timestamptz;   -- desde aquí cuenta para la nota crédito
create or replace function public.fechas_de_pago()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then new.aprobado_en := old.aprobado_en; new.devuelto_en := old.devuelto_en; end if;
  if new.estado in ('APPROVED', 'COMPLETE', 'COMPLETED') then new.aprobado_en := coalesce(new.aprobado_en, now()); end if;
  if new.estado in ('REFUNDED', 'PARTIALLY_REFUNDED', 'CHARGEBACK') then new.devuelto_en := coalesce(new.devuelto_en, now()); end if;
  return new;
end $$;
drop trigger if exists kuerpo_fechas_de_pago on public.payments;
create trigger kuerpo_fechas_de_pago before insert or update on public.payments
  for each row execute function public.fechas_de_pago();

create or replace function public.por_facturar(desde timestamptz)
returns table (hacer text, fecha date, nombre text, tipo_doc text, documento text, correo text, concepto text, valor numeric, moneda text, transaccion text)
language sql stable security definer set search_path = '' as $$
  select x.hacer, (x.cuando at time zone 'America/Bogota')::date, coalesce(c.nombre, s.nombre, p.raw #>> '{data,buyer,name}'),
    coalesce(c.tipo_doc, p.raw #>> '{data,buyer,document_type}'), coalesce(c.documento, p.raw #>> '{data,buyer,document}'),
    p.email, 'Suscripción KUERPO ' || coalesce(p.plan_nombre, ''), p.valor, p.moneda, p.transaccion
  from public.payments p
  cross join lateral (values ('Factura', p.aprobado_en), ('Nota crédito', case when p.aprobado_en is not null then p.devuelto_en end)) x (hacer, cuando)
  left join lateral (select * from public.contratos k where k.email = lower(p.email) order by k.firmado_en desc limit 1) c on true
  left join public.subscriptions s on lower(s.email) = lower(p.email)
  where x.cuando >= desde order by x.cuando;
$$;
revoke execute on function public.por_facturar(timestamptz) from public, anon, authenticated;
grant execute on function public.por_facturar(timestamptz) to service_role;
-- <<< CUENTAS

-- ============ REPORTE DIARIO A info@kunamedios.com ============
-- Activar después de publicar la función "reporte-diario" (ver GUIA.md, paso 6).
-- Reemplazar TU-PROYECTO y TU-CLAVE-REPORTE antes de correr estas líneas.
--
-- create extension if not exists pg_cron;
-- create extension if not exists pg_net;
-- select cron.schedule('kuerpo-reporte-diario', '0 12 * * *',  -- 12:00 UTC = 7:00 a. m. Bogotá
--   $$ select net.http_post(
--        url := 'https://TU-PROYECTO.supabase.co/functions/v1/reporte-diario',
--        headers := '{"Content-Type":"application/json","x-kuerpo-clave":"TU-CLAVE-REPORTE"}'::jsonb,
--        body := '{}'::jsonb) $$);
