-- CortApp · Fase 3 · Clientes, citas y reserva segura. Ejecutar después de 007.
-- Idempotente.
--
-- Seguridad: el rol anónimo NO tiene ningún permiso directo sobre estas
-- tablas. Reservar y cancelar se hace solo con las funciones de abajo, que
-- solo ejecuta la service role (desde acciones del servidor que ya limitan
-- intentos por celular e IP).

alter table organizations
  add column if not exists whatsapp_template text check (char_length(whatsapp_template) <= 800);

-- ==========================================================================
-- clients: un cliente por celular dentro de cada barbería (E.164)
-- (la Fase 5 amplía esta tabla con cuenta, PIN, cumpleaños, fidelización...)
-- ==========================================================================
create table if not exists clients (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id) on delete cascade,
  phone text not null check (phone ~ '^\+[0-9]{8,15}$'),
  full_name text not null check (char_length(full_name) between 1 and 120),
  -- Inasistencias acumuladas (control de reservas en línea).
  no_show_count int not null default 0 check (no_show_count >= 0),
  created_at timestamptz not null default now(),
  unique (organization_id, phone),
  unique (id, organization_id)
);

create index if not exists clients_org_name_idx on clients (organization_id, full_name);

-- ==========================================================================
-- appointments
-- ==========================================================================
create table if not exists appointments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id) on delete cascade,
  sede_id uuid not null,
  barbero_id uuid not null,
  service_id uuid not null,
  client_id uuid not null,
  -- Copias del momento de la reserva: el historial no cambia si luego se
  -- renombra un servicio o cambia un precio.
  client_name text not null,
  client_phone text not null,
  service_name text not null,
  price int not null default 0 check (price >= 0),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  -- Fin de la ocupación = fin del servicio + intervalo de limpieza.
  busy_until timestamptz not null,
  time_range tstzrange generated always as (tstzrange(starts_at, busy_until, '[)')) stored,
  status text not null default 'agendada'
    check (status in ('agendada', 'atendida', 'cancelada_cliente', 'cancelada_barberia', 'no_asistio')),
  -- Token aleatorio (64 caracteres hex) para ver/cancelar la cita sin cuenta.
  token text not null unique,
  source text not null default 'web' check (source in ('web', 'staff')),
  created_by uuid references profiles (id) on delete set null,
  consented_at timestamptz,
  cancelled_by text check (cancelled_by in ('cliente', 'barberia')),
  -- Auditoría del último cambio de estado.
  status_changed_by uuid references profiles (id) on delete set null,
  status_changed_at timestamptz,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at and busy_until >= ends_at),
  foreign key (sede_id, organization_id) references sedes (id, organization_id),
  foreign key (barbero_id, organization_id) references profiles (id, organization_id),
  foreign key (service_id, organization_id) references services (id, organization_id),
  foreign key (client_id, organization_id) references clients (id, organization_id),
  -- ANTI-CHOQUE: un barbero nunca puede tener dos citas vigentes que se
  -- crucen. Lo garantiza la base de datos, aunque dos personas reserven a la vez.
  constraint appointments_no_overlap
    exclude using gist (barbero_id with =, time_range with &&)
    where (status in ('agendada', 'atendida'))
);

create index if not exists appointments_org_starts_idx on appointments (organization_id, starts_at);
create index if not exists appointments_barbero_starts_idx on appointments (barbero_id, starts_at);
create index if not exists appointments_sede_starts_idx on appointments (sede_id, starts_at);
create index if not exists appointments_phone_status_idx on appointments (organization_id, client_phone, status);
create index if not exists appointments_client_idx on appointments (client_id);

-- ==========================================================================
-- RLS: el personal solo LEE. Dueño: todo; admin de sede: su sede; barbero:
-- sus propias citas. No hay políticas de escritura: los cambios van por
-- funciones o acciones del servidor.
-- ==========================================================================
alter table clients enable row level security;
drop policy if exists clients_select on clients;
create policy clients_select on clients for select
  using (is_staff_of(organization_id));

alter table appointments enable row level security;
drop policy if exists appointments_select on appointments;
create policy appointments_select on appointments for select
  using (
    is_super_admin()
    or (
      organization_id = current_profile_org()
      and (
        current_profile_role() = 'owner'
        or (current_profile_role() = 'admin_sede' and sede_id = current_profile_sede())
        or (current_profile_role() = 'barbero' and barbero_id = auth.uid())
      )
    )
  );

-- ==========================================================================
-- book_appointment: valida TODO y reserva. Solo la service role la ejecuta.
-- p_source = 'web' aplica todas las reglas del cliente (horario, anticipación,
-- límites). 'staff' (cita manual del panel) se salta horario y anticipación,
-- pero nunca el anti-choque.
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
    where pr.id = p_barbero and pr.organization_id = p_org and pr.role = 'barbero' and pr.is_active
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
  if p_phone is null or p_phone !~ '^\+573[0-9]{9}$' then
    raise exception 'Escribe un celular colombiano válido (10 dígitos que empiezan por 3)';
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
    -- si no, el de atención de la sede. Horas de Colombia.
    v_local := p_starts_at at time zone 'America/Bogota';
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

-- ==========================================================================
-- cancel_appointment_by_token: el cliente cancela con su enlace seguro,
-- respetando el tiempo límite configurado. El cupo queda libre al instante.
-- ==========================================================================
create or replace function cancel_appointment_by_token(p_org uuid, p_token text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_appt appointments%rowtype;
  v_limit int;
begin
  select * into v_appt from appointments
  where organization_id = p_org and token = p_token
  for update;
  if not found then
    raise exception 'No encontramos esa cita';
  end if;
  if v_appt.status <> 'agendada' then
    raise exception 'Esta cita ya no se puede cancelar';
  end if;

  select cancel_limit_min into v_limit from agenda_settings where organization_id = p_org;
  if v_appt.starts_at < now() + make_interval(mins => coalesce(v_limit, 120)) then
    raise exception 'Ya pasó el tiempo límite para cancelar. Escríbele a la barbería.';
  end if;

  update appointments
     set status = 'cancelada_cliente',
         cancelled_by = 'cliente',
         status_changed_at = now()
   where id = v_appt.id;
end;
$$;

revoke all on function book_appointment(uuid, uuid, uuid, uuid, timestamptz, text, text, boolean, text, uuid)
  from public, anon, authenticated;
revoke all on function cancel_appointment_by_token(uuid, text) from public, anon, authenticated;
grant execute on function book_appointment(uuid, uuid, uuid, uuid, timestamptz, text, text, boolean, text, uuid)
  to service_role;
grant execute on function cancel_appointment_by_token(uuid, text) to service_role;
