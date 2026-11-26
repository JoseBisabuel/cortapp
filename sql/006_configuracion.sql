-- CortApp · Fase 2 · Configuración de la barbería. Ejecutar después de 005.
-- Idempotente. Cubre: perfil/marca, parámetros de agenda, servicios,
-- horarios semanales, bloqueos y especialidades del barbero.

-- ==========================================================================
-- Marca de la barbería (organizations) y especialidades del barbero
-- ==========================================================================
alter table organizations add column if not exists tagline text check (char_length(tagline) <= 120);
alter table organizations add column if not exists cover_url text;
alter table organizations add column if not exists instagram_url text check (char_length(instagram_url) <= 200);
alter table organizations add column if not exists tiktok_url text check (char_length(tiktok_url) <= 200);
alter table organizations add column if not exists facebook_url text check (char_length(facebook_url) <= 200);

alter table profiles add column if not exists specialties text check (char_length(specialties) <= 200);

-- ==========================================================================
-- Funciones de permiso reutilizadas por las políticas
-- ==========================================================================
-- Personal (owner / admin_sede / barbero) de la organización indicada.
create or replace function is_staff_of(p_org uuid)
returns boolean language sql security definer set search_path = public stable
as $$
  select is_super_admin()
    or (current_profile_org() = p_org
        and current_profile_role() in ('owner', 'admin_sede', 'barbero'))
$$;

-- Puede administrar la sede: dueño de la organización o admin de ESA sede.
create or replace function can_manage_sede(p_org uuid, p_sede uuid)
returns boolean language sql security definer set search_path = public stable
as $$
  select is_owner_of(p_org)
    or (current_profile_org() = p_org
        and current_profile_role() = 'admin_sede'
        and current_profile_sede() = p_sede)
$$;

-- ==========================================================================
-- agenda_settings: parámetros de la agenda (una fila por barbería)
-- ==========================================================================
create table if not exists agenda_settings (
  organization_id uuid primary key references organizations (id) on delete cascade,
  -- Paso de la grilla de horarios (cada cuántos minutos se ofrece una hora).
  slot_step_min int not null default 30 check (slot_step_min in (10, 15, 20, 30, 45, 60)),
  -- Descanso/limpieza entre una cita y la siguiente.
  buffer_min int not null default 0 check (buffer_min between 0 and 120),
  -- Anticipación mínima para reservar y ventana máxima hacia adelante.
  min_notice_min int not null default 60 check (min_notice_min between 0 and 10080),
  max_days_ahead int not null default 30 check (max_days_ahead between 1 and 365),
  -- Citas futuras activas permitidas por número de celular.
  max_active_per_phone int not null default 2 check (max_active_per_phone between 1 and 20),
  -- Hasta cuántos minutos antes de la cita se puede cancelar.
  cancel_limit_min int not null default 120 check (cancel_limit_min between 0 and 10080),
  -- Minutos de espera al cliente que llega tarde.
  tolerance_min int not null default 10 check (tolerance_min between 0 and 120),
  -- Tras cuántas inasistencias se bloquea la reserva en línea (0 = nunca).
  no_show_block_count int not null default 3 check (no_show_block_count between 0 and 50),
  updated_at timestamptz not null default now()
);

-- ==========================================================================
-- services: servicios con precio (COP enteros) y duración
-- ==========================================================================
create table if not exists services (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text check (char_length(description) <= 300),
  price int not null default 0 check (price >= 0),
  duration_min int not null check (duration_min between 5 and 480),
  photo_url text,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (id, organization_id)
);

create index if not exists services_org_idx on services (organization_id, sort_order);

-- Servicio desactivado en una sede concreta (la presencia de la fila lo apaga).
create table if not exists service_sede_off (
  service_id uuid not null,
  sede_id uuid not null,
  organization_id uuid not null references organizations (id) on delete cascade,
  primary key (service_id, sede_id),
  foreign key (service_id, organization_id) references services (id, organization_id) on delete cascade,
  foreign key (sede_id, organization_id) references sedes (id, organization_id) on delete cascade
);

-- Qué barberos prestan cada servicio.
create table if not exists barbero_services (
  barbero_id uuid not null,
  service_id uuid not null,
  organization_id uuid not null references organizations (id) on delete cascade,
  primary key (barbero_id, service_id),
  foreign key (barbero_id, organization_id) references profiles (id, organization_id) on delete cascade,
  foreign key (service_id, organization_id) references services (id, organization_id) on delete cascade
);

create index if not exists barbero_services_service_idx on barbero_services (service_id);

-- ==========================================================================
-- weekly_hours: horario semanal por bloques. barbero_id NULL = horario de
-- atención de la sede; con barbero_id = horario de ese barbero en la sede
-- (si un barbero no tiene horario propio se usa el de la sede).
-- weekday ISO: 1 = lunes ... 7 = domingo. Horas en hora de Colombia.
-- ==========================================================================
create table if not exists weekly_hours (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id) on delete cascade,
  sede_id uuid not null,
  barbero_id uuid,
  weekday smallint not null check (weekday between 1 and 7),
  start_time time not null,
  end_time time not null,
  check (start_time < end_time),
  foreign key (sede_id, organization_id) references sedes (id, organization_id) on delete cascade,
  foreign key (barbero_id, organization_id) references profiles (id, organization_id) on delete cascade
);

create index if not exists weekly_hours_sede_idx on weekly_hours (sede_id, barbero_id, weekday);

-- ==========================================================================
-- schedule_blocks: días/horas bloqueados (vacaciones, festivos, "hoy no hay
-- servicio"). barbero_id NULL = toda la sede.
-- ==========================================================================
create table if not exists schedule_blocks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id) on delete cascade,
  sede_id uuid not null,
  barbero_id uuid,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text check (char_length(reason) <= 120),
  created_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  foreign key (sede_id, organization_id) references sedes (id, organization_id) on delete cascade,
  foreign key (barbero_id, organization_id) references profiles (id, organization_id) on delete cascade
);

create index if not exists schedule_blocks_sede_idx on schedule_blocks (sede_id, starts_at);

-- ==========================================================================
-- Guarda de una vez todo el horario de una sede o de un barbero. Es
-- "security invoker": las políticas RLS de weekly_hours siguen aplicando.
-- Todo ocurre en una transacción: nunca queda el horario a medias.
-- p_blocks: [{"weekday":1,"start":"09:00","end":"13:00"}, ...]
-- ==========================================================================
create or replace function save_weekly_hours(p_sede uuid, p_barbero uuid, p_blocks jsonb)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_org uuid;
begin
  select organization_id into v_org from sedes where id = p_sede;
  if v_org is null then
    raise exception 'La sede no existe';
  end if;

  delete from weekly_hours
   where sede_id = p_sede and barbero_id is not distinct from p_barbero;

  insert into weekly_hours (organization_id, sede_id, barbero_id, weekday, start_time, end_time)
  select v_org, p_sede, p_barbero,
         (b ->> 'weekday')::smallint,
         (b ->> 'start')::time,
         (b ->> 'end')::time
  from jsonb_array_elements(coalesce(p_blocks, '[]'::jsonb)) as b;
end;
$$;

-- ==========================================================================
-- RLS
-- ==========================================================================
alter table agenda_settings enable row level security;
drop policy if exists agenda_settings_select on agenda_settings;
create policy agenda_settings_select on agenda_settings for select
  using (is_staff_of(organization_id));
drop policy if exists agenda_settings_write on agenda_settings;
create policy agenda_settings_write on agenda_settings for all
  using (is_owner_of(organization_id)) with check (is_owner_of(organization_id));

alter table services enable row level security;
drop policy if exists services_select on services;
create policy services_select on services for select
  using (is_staff_of(organization_id));
drop policy if exists services_write on services;
create policy services_write on services for all
  using (is_owner_of(organization_id)) with check (is_owner_of(organization_id));

alter table service_sede_off enable row level security;
drop policy if exists service_sede_off_select on service_sede_off;
create policy service_sede_off_select on service_sede_off for select
  using (is_staff_of(organization_id));
drop policy if exists service_sede_off_write on service_sede_off;
create policy service_sede_off_write on service_sede_off for all
  using (can_manage_sede(organization_id, sede_id))
  with check (can_manage_sede(organization_id, sede_id));

alter table barbero_services enable row level security;
drop policy if exists barbero_services_select on barbero_services;
create policy barbero_services_select on barbero_services for select
  using (is_staff_of(organization_id));
drop policy if exists barbero_services_write on barbero_services;
create policy barbero_services_write on barbero_services for all
  using (is_owner_of(organization_id)) with check (is_owner_of(organization_id));

alter table weekly_hours enable row level security;
drop policy if exists weekly_hours_select on weekly_hours;
create policy weekly_hours_select on weekly_hours for select
  using (is_staff_of(organization_id));
drop policy if exists weekly_hours_write on weekly_hours;
create policy weekly_hours_write on weekly_hours for all
  using (can_manage_sede(organization_id, sede_id))
  with check (can_manage_sede(organization_id, sede_id));

alter table schedule_blocks enable row level security;
drop policy if exists schedule_blocks_select on schedule_blocks;
create policy schedule_blocks_select on schedule_blocks for select
  using (is_staff_of(organization_id));
drop policy if exists schedule_blocks_write on schedule_blocks;
create policy schedule_blocks_write on schedule_blocks for all
  using (can_manage_sede(organization_id, sede_id))
  with check (can_manage_sede(organization_id, sede_id));

-- Las barberías ya creadas reciben su fila de parámetros con valores por defecto.
insert into agenda_settings (organization_id)
select id from organizations
on conflict (organization_id) do nothing;
