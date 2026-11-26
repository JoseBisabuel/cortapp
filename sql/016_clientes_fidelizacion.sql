-- CortApp · Fase 5 · Clientes con cuenta, fidelización (tarjeta de sellos)
-- y "el dueño también atiende". Ejecutar después de 015. Se puede ejecutar
-- más de una vez.

-- Corrección: guardar "Mi sede" la dejaba desactivada por error. Con una sola
-- sede por barbería, la sede siempre está activa.
update sedes set is_active = true where not is_active;

-- ==========================================================================
-- El dueño también atiende: aparece como un barbero más en la reserva.
-- ==========================================================================
alter table profiles add column if not exists attends boolean not null default false;

-- ==========================================================================
-- Clientes: cuenta (opcional), sellos y autorizaciones.
-- El cliente con cuenta es el mismo registro de "clients" (por celular), así
-- que su historial de citas como invitado no se pierde.
-- ==========================================================================
alter table clients add column if not exists profile_id uuid unique references profiles (id) on delete set null;
alter table clients add column if not exists stamps int not null default 0 check (stamps >= 0);
alter table clients add column if not exists rules_accepted_at timestamptz;
alter table clients add column if not exists data_accepted_at timestamptz;
-- true cuando el dueño le puso una contraseña distinta del celular.
alter table clients add column if not exists custom_password boolean not null default false;

-- ==========================================================================
-- Programa de fidelización: cuántos sellos y qué premio (texto libre).
-- ==========================================================================
create table if not exists loyalty_programs (
  organization_id uuid primary key references organizations (id) on delete cascade,
  stamps_required int not null default 10 check (stamps_required between 2 and 50),
  reward text not null default 'Corte gratis' check (char_length(reward) between 1 and 120),
  updated_at timestamptz not null default now()
);
alter table loyalty_programs enable row level security;
drop policy if exists loyalty_programs_select on loyalty_programs;
create policy loyalty_programs_select on loyalty_programs for select using (is_staff_of(organization_id));
drop policy if exists loyalty_programs_write on loyalty_programs;
create policy loyalty_programs_write on loyalty_programs for all
  using (is_owner_of(organization_id)) with check (is_owner_of(organization_id));

-- Historial de sellos y canjes (auditoría: quién y cuándo).
create table if not exists stamp_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id) on delete cascade,
  client_id uuid not null,
  kind text not null check (kind in ('sello', 'canje', 'ajuste')),
  amount int not null,
  appointment_id uuid references appointments (id) on delete set null,
  note text check (char_length(note) <= 200),
  created_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (client_id, organization_id) references clients (id, organization_id) on delete cascade
);
create index if not exists stamp_events_client_idx on stamp_events (client_id, created_at desc);
-- Una cita da como máximo un sello.
create unique index if not exists stamp_events_one_per_appt on stamp_events (appointment_id)
  where kind = 'sello' and appointment_id is not null;
alter table stamp_events enable row level security;
drop policy if exists stamp_events_select on stamp_events;
create policy stamp_events_select on stamp_events for select using (is_staff_of(organization_id));

-- Suma un sello (por cita atendida o a mano). Devuelve los sellos actuales.
create or replace function add_stamp(p_org uuid, p_client uuid, p_appt uuid, p_actor uuid, p_note text default null)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_stamps int;
begin
  begin
    insert into stamp_events (organization_id, client_id, kind, amount, appointment_id, note, created_by)
    values (p_org, p_client, 'sello', 1, p_appt, nullif(btrim(coalesce(p_note, '')), ''), p_actor);
  exception when unique_violation then
    -- Esa cita ya había dado su sello.
    select stamps into v_stamps from clients where id = p_client and organization_id = p_org;
    return v_stamps;
  end;
  update clients set stamps = stamps + 1 where id = p_client and organization_id = p_org
  returning stamps into v_stamps;
  if v_stamps is null then
    raise exception 'Cliente no encontrado';
  end if;
  return v_stamps;
end;
$$;

-- Quita el sello que dio una cita (al deshacer "Atendida").
create or replace function remove_appointment_stamp(p_org uuid, p_appt uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_client uuid;
begin
  delete from stamp_events
   where organization_id = p_org and appointment_id = p_appt and kind = 'sello'
  returning client_id into v_client;
  if v_client is not null then
    update clients set stamps = greatest(stamps - 1, 0) where id = v_client;
  end if;
end;
$$;

-- Quita un sello a mano (por un error).
create or replace function remove_stamp(p_org uuid, p_client uuid, p_actor uuid, p_note text default null)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_stamps int;
begin
  select stamps into v_stamps from clients where id = p_client and organization_id = p_org for update;
  if v_stamps is null then
    raise exception 'Cliente no encontrado';
  end if;
  if v_stamps = 0 then
    raise exception 'Este cliente no tiene sellos para quitar';
  end if;
  insert into stamp_events (organization_id, client_id, kind, amount, note, created_by)
  values (p_org, p_client, 'ajuste', -1, nullif(btrim(coalesce(p_note, '')), ''), p_actor);
  update clients set stamps = stamps - 1 where id = p_client returning stamps into v_stamps;
  return v_stamps;
end;
$$;

-- Canjea el premio: descuenta los sellos de una tarjeta completa.
create or replace function redeem_reward(p_org uuid, p_client uuid, p_actor uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_required int;
  v_stamps int;
begin
  select stamps_required into v_required from loyalty_programs where organization_id = p_org;
  v_required := coalesce(v_required, 10);
  select stamps into v_stamps from clients where id = p_client and organization_id = p_org for update;
  if v_stamps is null then
    raise exception 'Cliente no encontrado';
  end if;
  if v_stamps < v_required then
    raise exception 'Le faltan % sello(s) para el premio', v_required - v_stamps;
  end if;
  insert into stamp_events (organization_id, client_id, kind, amount, created_by)
  values (p_org, p_client, 'canje', -v_required, p_actor);
  update clients set stamps = stamps - v_required where id = p_client returning stamps into v_stamps;
  return v_stamps;
end;
$$;

revoke all on function add_stamp(uuid, uuid, uuid, uuid, text) from public, anon, authenticated;
revoke all on function remove_appointment_stamp(uuid, uuid) from public, anon, authenticated;
revoke all on function remove_stamp(uuid, uuid, uuid, text) from public, anon, authenticated;
revoke all on function redeem_reward(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function add_stamp(uuid, uuid, uuid, uuid, text) to service_role;
grant execute on function remove_appointment_stamp(uuid, uuid) to service_role;
grant execute on function remove_stamp(uuid, uuid, uuid, text) to service_role;
grant execute on function redeem_reward(uuid, uuid, uuid) to service_role;

-- ==========================================================================
-- Pedidos de cambio de contraseña: el cliente no la cambia; avisa al dueño.
-- ==========================================================================
create table if not exists password_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id) on delete cascade,
  profile_id uuid not null references profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references profiles (id) on delete set null
);
create index if not exists password_requests_org_idx on password_requests (organization_id, resolved_at);
alter table password_requests enable row level security;
drop policy if exists password_requests_select on password_requests;
create policy password_requests_select on password_requests for select using (is_owner_of(organization_id));

-- ==========================================================================
-- Reservas: el dueño que atiende cuenta como barbero (resto idéntico a 011).
-- ==========================================================================
create or replace function book_appointment(
  p_org uuid,
  p_sede uuid,
  p_service uuid,
  p_barbero uuid,
  p_starts_at timestamptz,
  p_name text,
  p_phone text,
  p_consent boolean,
  p_source text default 'web',
  p_created_by uuid default null
)
returns table (out_id uuid, out_token text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org organizations%rowtype;
  v_sede sedes%rowtype;
  v_service services%rowtype;
  v_set agenda_settings%rowtype;
  v_ends timestamptz;
  v_busy timestamptz;
  v_local timestamp;
  v_min int;
  v_dow int;
  v_has_own boolean;
  v_in_hours boolean;
  v_client clients%rowtype;
  v_active int;
  v_token text;
  v_id uuid;
  v_name text := btrim(coalesce(p_name, ''));
begin
  if p_source not in ('web', 'staff') then
    raise exception 'Origen inválido';
  end if;

  select * into v_org from organizations where id = p_org and is_active;
  if not found then
    raise exception 'Esta barbería no está disponible';
  end if;

  select * into v_sede from sedes where id = p_sede and organization_id = p_org and is_active;
  if not found then
    raise exception 'La sede no está disponible';
  end if;

  select * into v_service from services where id = p_service and organization_id = p_org and is_active;
  if not found then
    raise exception 'El servicio no está disponible';
  end if;
  if exists (select 1 from service_sede_off where service_id = p_service and sede_id = p_sede) then
    raise exception 'Este servicio no se presta en esa sede';
  end if;

  -- El barbero debe estar activo, trabajar en la sede y prestar el servicio.
  if not exists (
    select 1 from profiles pr
    join barbero_sedes bs on bs.barbero_id = pr.id and bs.sede_id = p_sede
    where pr.id = p_barbero and pr.organization_id = p_org and (pr.role = 'barbero' or (pr.role = 'owner' and pr.attends)) and pr.is_active
  ) then
    raise exception 'Ese barbero no está disponible en esta sede';
  end if;
  -- Si el servicio no tiene barberos asignados, lo presta cualquiera de la sede.
  if exists (select 1 from barbero_services where service_id = p_service)
     and not exists (select 1 from barbero_services where service_id = p_service and barbero_id = p_barbero) then
    raise exception 'Ese barbero no presta este servicio';
  end if;

  if v_name = '' or char_length(v_name) > 120 then
    raise exception 'Escribe tu nombre';
  end if;
  if p_phone is null or p_phone !~ '^\+549[1-9][0-9]{9}$' then
    raise exception 'Escribe un celular argentino válido (código de área y número, 10 dígitos)';
  end if;
  if p_source = 'web' and not coalesce(p_consent, false) then
    raise exception 'Debes aceptar las reglas y el tratamiento de datos para agendar';
  end if;

  insert into agenda_settings (organization_id) values (p_org) on conflict do nothing;
  select * into v_set from agenda_settings where organization_id = p_org;

  v_ends := p_starts_at + make_interval(mins => v_service.duration_min);
  v_busy := v_ends + make_interval(mins => v_set.buffer_min);

  if p_source = 'web' then
    if p_starts_at < now() + make_interval(mins => v_set.min_notice_min) then
      raise exception 'Ya no se puede reservar con tan poca anticipación, elige otra hora';
    end if;
    if p_starts_at > now() + make_interval(days => v_set.max_days_ahead) then
      raise exception 'Solo se puede reservar hasta % días adelante', v_set.max_days_ahead;
    end if;

    -- Dentro del horario: el del barbero en esta sede si tiene uno propio;
    -- si no, el de atención de la sede. Horas de Argentina.
    v_local := p_starts_at at time zone 'America/Argentina/Buenos_Aires';
    v_dow := extract(isodow from v_local)::int;
    v_min := extract(hour from v_local)::int * 60 + extract(minute from v_local)::int;

    select exists (
      select 1 from weekly_hours where sede_id = p_sede and barbero_id = p_barbero
    ) into v_has_own;

    select exists (
      select 1 from weekly_hours wh
      where wh.sede_id = p_sede
        and wh.barbero_id is not distinct from (case when v_has_own then p_barbero else null end)
        and wh.weekday = v_dow
        and (extract(epoch from wh.start_time) / 60)::int <= v_min
        and v_min + v_service.duration_min <= (extract(epoch from wh.end_time) / 60)::int
        -- Alineada con la grilla: la hora debe caer en un paso desde el inicio del bloque.
        and mod(v_min - (extract(epoch from wh.start_time) / 60)::int, v_set.slot_step_min) = 0
    ) into v_in_hours;
    if not v_in_hours then
      raise exception 'Esa hora está fuera del horario de atención, elige otra';
    end if;

    if exists (
      select 1 from schedule_blocks sb
      where sb.sede_id = p_sede
        and (sb.barbero_id is null or sb.barbero_id = p_barbero)
        and sb.starts_at < v_ends and sb.ends_at > p_starts_at
    ) then
      raise exception 'Ese horario no está disponible, elige otro';
    end if;
  end if;

  -- Cliente por celular dentro de la barbería. Si ya existía se conserva su
  -- nombre original (nadie puede renombrar a otro reservando con su número).
  insert into clients (organization_id, phone, full_name)
  values (p_org, p_phone, v_name)
  on conflict (organization_id, phone) do update set full_name = clients.full_name
  returning * into v_client;

  if p_source = 'web' then
    if v_set.no_show_block_count > 0 and v_client.no_show_count >= v_set.no_show_block_count then
      raise exception 'Por inasistencias repetidas no puedes agendar en línea. Escríbenos por WhatsApp.';
    end if;

    select count(*) into v_active from appointments
    where organization_id = p_org and client_phone = p_phone
      and status = 'agendada' and ends_at > now();
    if v_active >= v_set.max_active_per_phone then
      raise exception 'Ya tienes % citas activas. Cancela una o espera a que pase.', v_active;
    end if;
  end if;

  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');

  begin
    insert into appointments (
      organization_id, sede_id, barbero_id, service_id, client_id,
      client_name, client_phone, service_name, price,
      starts_at, ends_at, busy_until, token, source, created_by, consented_at
    ) values (
      p_org, p_sede, p_barbero, p_service, v_client.id,
      v_name, p_phone, v_service.name, v_service.price,
      p_starts_at, v_ends, v_busy, v_token, p_source, p_created_by,
      case when p_source = 'web' then now() else null end
    ) returning id into v_id;
  exception when exclusion_violation then
    raise exception 'Ese horario acaba de ser tomado, elige otro';
  end;

  return query select v_id, v_token;
end;
$$;
