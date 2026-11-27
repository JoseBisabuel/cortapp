-- CortApp · Cambio de enlace de la barbería. Ejecutar después de 018.
-- Se puede ejecutar más de una vez.
--
-- Cuando una barbería cambia su enlace (por ejemplo de /stilo24k a
-- /matimedinaestilista), el enlace anterior y las variantes que se quieran
-- aceptar quedan guardados aquí y llevan a la página nueva. Así no se rompen
-- los enlaces compartidos, los QR impresos ni las páginas ya instaladas en el
-- celular.

create table if not exists slug_aliases (
  alias text primary key check (alias ~ '^[a-z0-9-]{2,60}$'),
  organization_id uuid not null references organizations (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists slug_aliases_org_idx on slug_aliases (organization_id);

-- Solo la service role lo usa (la lectura pública va por el servidor).
alter table slug_aliases enable row level security;

-- Un enlace no puede ser a la vez el oficial de una barbería y el alias de otra.
create or replace function slug_aliases_check()
returns trigger
language plpgsql
as $$
begin
  if exists (select 1 from organizations where slug = new.alias and id <> new.organization_id) then
    raise exception 'Ese enlace ya es el de otra barbería';
  end if;
  return new;
end;
$$;
drop trigger if exists slug_aliases_check on slug_aliases;
create trigger slug_aliases_check before insert or update on slug_aliases
  for each row execute function slug_aliases_check();

create or replace function organizations_slug_check()
returns trigger
language plpgsql
as $$
begin
  if exists (select 1 from slug_aliases where alias = new.slug and organization_id <> new.id) then
    raise exception 'Ese enlace ya lo usa otra barbería';
  end if;
  return new;
end;
$$;
drop trigger if exists organizations_slug_check on organizations;
create trigger organizations_slug_check before insert or update of slug on organizations
  for each row execute function organizations_slug_check();

-- El enlace de cada barbería se cambia desde /superadmin → la barbería →
-- «Enlace público». El anterior queda guardado aquí automáticamente.
