-- Kuerpo: base de datos (Supabase / Postgres)
-- Pegar completo en Supabase → SQL Editor → Run. Se puede correr de nuevo sin romper nada.

-- ============ TABLAS ============

-- Suscripciones: las escribe SOLO el webhook de Hotmart. Una fila por correo de comprador.
create table if not exists public.subscriptions (
  email text primary key,
  nombre text,
  telefono text,
  status text not null default 'activa',      -- activa | cancelada | atrasada | reembolsada
  plan text,                                  -- esencial | impulso | total | duo | familia
  plan_nombre text,
  precio numeric,
  moneda text,
  subscriber_code text,
  proxima_renovacion date,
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

-- ============ SOLO SE REGISTRA QUIEN PAGÓ ============

-- ¿Este correo tiene un plan activo? (la usa la página de registro para dar un mensaje claro)
create or replace function public.puede_registrarse(correo text)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.subscriptions
                 where lower(email) = lower(trim(correo)) and status in ('activa','atrasada'));
$$;
grant execute on function public.puede_registrarse(text) to anon, authenticated;

-- Bloqueo real: si el correo no ha pagado, la cuenta no se crea
create or replace function public.solo_con_pago()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.subscriptions
                 where lower(email) = lower(new.email) and status in ('activa','atrasada')) then
    raise exception 'KUERPO_SIN_PAGO';
  end if;
  return new;
end $$;
drop trigger if exists kuerpo_solo_con_pago on auth.users;
create trigger kuerpo_solo_con_pago before insert on auth.users
  for each row execute function public.solo_con_pago();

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
