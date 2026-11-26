-- CortApp · Fase 1 · Esquema base multi-tenant.
-- Ejecutar en el SQL Editor de Supabase, en orden (001, 002, 003, 004).
-- Idempotente: se puede correr dos veces sin romper nada.

create extension if not exists pgcrypto;
create extension if not exists btree_gist; -- se usará en la Fase 3 (anti-choque de citas)

-- ==========================================================================
-- organizations: cada barbería (negocio) que compra CortApp
-- ==========================================================================
create table if not exists organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  logo_url text,
  theme_color text check (theme_color is null or theme_color ~ '^#[0-9a-fA-F]{6}$'),
  is_active boolean not null default true,
  plan text not null default 'basico',
  max_barberos int not null default 1 check (max_barberos >= 0),
  -- Cuántas sedes puede tener la barbería; lo define el super admin.
  max_sedes int not null default 1 check (max_sedes >= 1),
  -- Suscripción (pago manual): vencimiento y estado.
  subscription_ends_at date,
  payment_status text not null default 'al_dia' check (payment_status in ('al_dia', 'pendiente', 'vencido')),
  created_at timestamptz not null default now()
);

-- ==========================================================================
-- sedes: una barbería tiene una o varias sedes (dirección, teléfono, etc.)
-- ==========================================================================
create table if not exists sedes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  address text check (char_length(address) <= 200),
  phone text,
  whatsapp text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  -- Permite FKs compuestos (id, organization_id) desde otras tablas, para que
  -- nadie enlace un dato con la sede de otra barbería.
  unique (id, organization_id)
);

create index if not exists sedes_organization_id_idx on sedes (organization_id);

-- ==========================================================================
-- profiles: personal y clientes (extiende auth.users). El login es por
-- username; auth_email es un correo sintético interno que nunca se muestra.
-- Roles: super_admin (NovaStudio), owner (dueño general), admin_sede
-- (administra una sede), barbero, cliente.
-- ==========================================================================
create table if not exists profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  organization_id uuid references organizations (id) on delete cascade,
  -- Solo para admin_sede: la sede que administra.
  sede_id uuid,
  username text not null check (username ~ '^[a-z0-9._]{4,20}$'),
  full_name text not null check (char_length(full_name) between 1 and 120),
  auth_email text not null unique,
  role text not null check (role in ('super_admin', 'owner', 'admin_sede', 'barbero', 'cliente')),
  -- Foto y bio del barbero (opcionales).
  avatar_url text,
  bio text check (char_length(bio) <= 300),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  foreign key (sede_id, organization_id) references sedes (id, organization_id),
  unique (id, organization_id),
  -- super_admin no pertenece a una barbería; los demás sí.
  check ((role = 'super_admin') = (organization_id is null)),
  check (role = 'admin_sede' or sede_id is null)
);

-- El usuario es único DENTRO de cada barbería (el login pide la barbería
-- primero), así una misma persona puede ser cliente en varias barberías.
-- Los super admin (sin barbería) tienen su propio espacio de usuarios.
create unique index if not exists profiles_org_username_key
  on profiles (organization_id, username) where organization_id is not null;
create unique index if not exists profiles_super_username_key
  on profiles (username) where organization_id is null;
create index if not exists profiles_organization_id_idx on profiles (organization_id);
create index if not exists profiles_org_role_idx on profiles (organization_id, role);
create index if not exists profiles_sede_id_idx on profiles (sede_id);

-- ==========================================================================
-- barbero_sedes: un barbero puede trabajar en varias sedes
-- ==========================================================================
create table if not exists barbero_sedes (
  barbero_id uuid not null,
  sede_id uuid not null,
  organization_id uuid not null references organizations (id) on delete cascade,
  primary key (barbero_id, sede_id),
  foreign key (barbero_id, organization_id) references profiles (id, organization_id) on delete cascade,
  foreign key (sede_id, organization_id) references sedes (id, organization_id) on delete cascade
);

create index if not exists barbero_sedes_sede_idx on barbero_sedes (sede_id);
create index if not exists barbero_sedes_org_idx on barbero_sedes (organization_id);

-- ==========================================================================
-- modules: catálogo de módulos vendibles + los activos de cada barbería
-- ==========================================================================
create table if not exists modules (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  name text not null,
  description text,
  price numeric(12, 2) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists organization_modules (
  organization_id uuid not null references organizations (id) on delete cascade,
  module_id uuid not null references modules (id) on delete cascade,
  enabled boolean not null default false,
  enabled_at timestamptz,
  primary key (organization_id, module_id)
);

-- ==========================================================================
-- activity_log: quién hizo qué, cuándo y en qué sede (auditoría)
-- ==========================================================================
create table if not exists activity_log (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references organizations (id) on delete cascade,
  sede_id uuid,
  user_id uuid references profiles (id) on delete set null,
  username text not null,
  role text not null,
  action text not null,
  entity text,
  entity_id text,
  details text,
  created_at timestamptz not null default now()
);

create index if not exists activity_log_org_created_idx on activity_log (organization_id, created_at desc);
create index if not exists activity_log_sede_created_idx on activity_log (sede_id, created_at desc);
create index if not exists activity_log_user_idx on activity_log (user_id);

-- ==========================================================================
-- Límites del plan, validados en la base de datos (no solo en la interfaz)
-- ==========================================================================
create or replace function enforce_plan_limits()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_max int;
  v_count int;
begin
  if tg_table_name = 'sedes' then
    select max_sedes into v_max from organizations where id = new.organization_id;
    select count(*) into v_count from sedes where organization_id = new.organization_id;
    if v_count >= coalesce(v_max, 1) then
      raise exception 'Alcanzaste el máximo de sedes de tu plan';
    end if;
  elsif tg_table_name = 'profiles' and new.role = 'barbero' then
    select max_barberos into v_max from organizations where id = new.organization_id;
    select count(*) into v_count from profiles
      where organization_id = new.organization_id and role = 'barbero';
    if v_count >= coalesce(v_max, 0) then
      raise exception 'Alcanzaste el máximo de barberos de tu plan';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists sedes_plan_limit on sedes;
create trigger sedes_plan_limit before insert on sedes
  for each row execute function enforce_plan_limits();

drop trigger if exists profiles_plan_limit on profiles;
create trigger profiles_plan_limit before insert on profiles
  for each row execute function enforce_plan_limits();
