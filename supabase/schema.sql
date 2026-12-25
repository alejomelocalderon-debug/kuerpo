-- Kuerpo: base de datos (Supabase / Postgres)
-- Pegar completo en Supabase → SQL Editor → Run. Se puede correr de nuevo sin romper nada.

-- ============ TABLAS ============

-- Suscripciones: las escribe SOLO el webhook de Hotmart. Una fila por correo de comprador.
create table if not exists public.subscriptions (
  email text primary key,
  nombre text,
  telefono text,
  status text not null default 'activa',      -- activa | cancelada | atrasada | reembolsada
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

-- >>> GRUPOS (desde aquí hasta <<< se puede correr solo sobre una base que ya existe)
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
  where s.status in ('activa','atrasada')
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

-- Acceso de quien entró por un grupo. No muestra el pago ni los datos del titular.
create or replace function public.mi_acceso()
returns jsonb language sql security definer set search_path = public stable as $$
  select jsonb_build_object('status', a.status, 'plan', a.plan, 'plan_nombre', a.plan_nombre, 'invitado', true)
  from public.acceso_de(auth.jwt() ->> 'email') a;
$$;

create or replace function public.grupo_agregar(correo text)
returns void language plpgsql security definer set search_path = public as $$
declare yo text := lower(auth.jwt() ->> 'email'); nuevo text := lower(trim(correo)); s public.subscriptions;
begin
  -- el bloqueo de la fila evita pasarse del cupo con dos invitaciones a la vez
  select * into s from public.subscriptions
    where lower(email) = yo and status in ('activa','atrasada') and plan in ('duo','familia','empresa') for update;
  if not found then raise exception 'KUERPO_NO_TITULAR'; end if;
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
