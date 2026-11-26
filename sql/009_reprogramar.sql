-- CortApp · Reprogramar una cita con su enlace seguro. Ejecutar después de 008.
-- Idempotente.
--
-- Todo ocurre en UNA transacción: se libera la cita vieja y se reserva la
-- nueva con book_appointment (que valida horario, anti-choque, límites...).
-- Si la nueva hora falla por cualquier motivo, la excepción deshace también
-- la cancelación y la cita original queda intacta.

create or replace function reschedule_appointment_by_token(
  p_org uuid,
  p_token text,
  p_new_starts_at timestamptz,
  p_barbero uuid
)
returns table (out_id uuid, out_token text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old appointments%rowtype;
  v_limit int;
begin
  select * into v_old from appointments
  where organization_id = p_org and token = p_token
  for update;
  if not found then
    raise exception 'No encontramos esa cita';
  end if;
  if v_old.status <> 'agendada' then
    raise exception 'Esta cita ya no se puede reprogramar';
  end if;

  -- Mismo plazo que para cancelar.
  select cancel_limit_min into v_limit from agenda_settings where organization_id = p_org;
  if v_old.starts_at < now() + make_interval(mins => coalesce(v_limit, 120)) then
    raise exception 'Ya pasó el tiempo límite para reprogramar. Escríbele a la barbería.';
  end if;

  -- Se libera primero el cupo viejo: así no choca con la nueva hora (por
  -- ejemplo, moverla 30 minutos) ni cuenta contra el límite de citas activas.
  update appointments
     set status = 'cancelada_cliente',
         cancelled_by = 'cliente',
         status_changed_at = now()
   where id = v_old.id;

  return query
    select b.out_id, b.out_token
    from book_appointment(
      p_org, v_old.sede_id, v_old.service_id, p_barbero,
      p_new_starts_at, v_old.client_name, v_old.client_phone, true, 'web', null
    ) b;
end;
$$;

revoke all on function reschedule_appointment_by_token(uuid, text, timestamptz, uuid)
  from public, anon, authenticated;
grant execute on function reschedule_appointment_by_token(uuid, text, timestamptz, uuid)
  to service_role;
