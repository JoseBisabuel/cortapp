-- CortApp · Límite de servicios y productos por barbería. Ejecutar después de 019.
-- Se puede ejecutar más de una vez.
--
-- Lo fija el super admin en /superadmin → la barbería → Plan, límites y
-- suscripción. Vacío (null) = sin límite, así las barberías existentes siguen
-- igual. La base lo exige aunque la interfaz falle.

alter table organizations add column if not exists max_servicios int check (max_servicios is null or max_servicios >= 0);
alter table organizations add column if not exists max_productos int check (max_productos is null or max_productos >= 0);

create or replace function enforce_catalog_limits()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_max int;
  v_count int;
begin
  if tg_table_name = 'services' then
    select max_servicios into v_max from organizations where id = new.organization_id;
    if v_max is not null then
      select count(*) into v_count from services where organization_id = new.organization_id;
      if v_count >= v_max then
        raise exception 'Alcanzaste el máximo de servicios de tu plan';
      end if;
    end if;
  elsif tg_table_name = 'products' then
    select max_productos into v_max from organizations where id = new.organization_id;
    if v_max is not null then
      select count(*) into v_count from products where organization_id = new.organization_id;
      if v_count >= v_max then
        raise exception 'Alcanzaste el máximo de productos de tu plan';
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists services_catalog_limit on services;
create trigger services_catalog_limit before insert on services
  for each row execute function enforce_catalog_limits();

drop trigger if exists products_catalog_limit on products;
create trigger products_catalog_limit before insert on products
  for each row execute function enforce_catalog_limits();

-- Segunda foto del servicio (la primera sigue en photo_url). Los productos
-- ya guardan su lista de fotos; el máximo de 2 lo exige la aplicación.
alter table services add column if not exists photo_url_2 text;
