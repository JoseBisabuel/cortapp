-- CortApp · Límite de intentos persistente en la base de datos (login, PIN,
-- reservas...). Solo la service role puede usarlo: el navegador no.

create table if not exists rate_limits (
  key text primary key,
  hits int not null default 0,
  window_started_at timestamptz not null default now()
);

-- RLS activado y SIN políticas: nadie con anon/authenticated puede leerla.
alter table rate_limits enable row level security;

-- Registra un intento y devuelve los segundos que faltan para poder
-- reintentar (0 = permitido). Atómico: dos peticiones simultáneas no se pisan.
create or replace function rate_limit_hit(p_key text, p_max int, p_window_seconds int)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hits int;
  v_started timestamptz;
begin
  insert into rate_limits as r (key, hits, window_started_at)
  values (p_key, 1, now())
  on conflict (key) do update set
    hits = case
      when r.window_started_at < now() - make_interval(secs => p_window_seconds) then 1
      else r.hits + 1 end,
    window_started_at = case
      when r.window_started_at < now() - make_interval(secs => p_window_seconds) then now()
      else r.window_started_at end
  returning hits, window_started_at into v_hits, v_started;

  if v_hits > p_max then
    return greatest(1, ceil(extract(epoch from (v_started + make_interval(secs => p_window_seconds) - now())))::int);
  end if;
  return 0;
end;
$$;

-- Consulta (sin sumar) cuántos segundos faltan para poder reintentar: 0 = libre.
-- Se usa ANTES de validar la contraseña para que quien ya está bloqueado no
-- pueda seguir probando claves.
create or replace function rate_limit_check(p_key text, p_max int, p_window_seconds int)
returns int
language sql
security definer
set search_path = public
stable
as $$
  select coalesce((
    select greatest(1, ceil(extract(epoch from (window_started_at + make_interval(secs => p_window_seconds) - now())))::int)
    from rate_limits
    where key = p_key
      and hits >= p_max
      and window_started_at >= now() - make_interval(secs => p_window_seconds)
  ), 0)
$$;

-- Borra el contador de una clave (p. ej. tras un login correcto).
create or replace function rate_limit_reset(p_key text)
returns void
language sql
security definer
set search_path = public
as $$ delete from rate_limits where key = p_key $$;

revoke all on function rate_limit_hit(text, int, int) from public, anon, authenticated;
revoke all on function rate_limit_check(text, int, int) from public, anon, authenticated;
revoke all on function rate_limit_reset(text) from public, anon, authenticated;
grant execute on function rate_limit_hit(text, int, int) to service_role;
grant execute on function rate_limit_check(text, int, int) to service_role;
grant execute on function rate_limit_reset(text) to service_role;
