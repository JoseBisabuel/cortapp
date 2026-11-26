-- CortApp · Fase 4 · Panel de agenda, avisos en tiempo real y notificaciones
-- push gratuitas (Web Push). Ejecutar después de 014. Se puede ejecutar más
-- de una vez.

-- ==========================================================================
-- Inasistencias: al marcar "No asistió" se suma al cliente; si se corrige,
-- se resta. Así el bloqueo por inasistencias de la reserva en línea funciona
-- solo.
-- ==========================================================================
create or replace function appointments_no_show_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = old.status then
    return new;
  end if;
  if new.status = 'no_asistio' then
    update clients set no_show_count = no_show_count + 1 where id = new.client_id;
  elsif old.status = 'no_asistio' then
    update clients set no_show_count = greatest(no_show_count - 1, 0) where id = new.client_id;
  end if;
  return new;
end;
$$;

drop trigger if exists appointments_no_show_count on appointments;
create trigger appointments_no_show_count after update of status on appointments
  for each row execute function appointments_no_show_count();
revoke all on function appointments_no_show_count() from public, anon, authenticated;

-- ==========================================================================
-- Suscripciones push: un registro por dispositivo (celular o computador)
-- donde el personal activó los avisos.
-- ==========================================================================
create table if not exists push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete cascade,
  organization_id uuid references organizations (id) on delete cascade,
  endpoint text not null unique check (char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  user_agent text check (char_length(user_agent) <= 300),
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_org_idx on push_subscriptions (organization_id);

alter table push_subscriptions enable row level security;
drop policy if exists push_subscriptions_own on push_subscriptions;
create policy push_subscriptions_own on push_subscriptions for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ==========================================================================
-- Tiempo real: el panel escucha citas y pedidos nuevos. Supabase aplica las
-- mismas reglas de RLS: cada quien solo recibe lo que puede ver.
-- ==========================================================================
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'appointments'
  ) then
    alter publication supabase_realtime add table appointments;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'orders'
  ) then
    alter publication supabase_realtime add table orders;
  end if;
end;
$$;
