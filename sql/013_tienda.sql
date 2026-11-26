-- CortApp · Tienda virtual: categorías, productos con fotos, pedidos por
-- WhatsApp (gratis, wa.me). Preparada para sumar pago en línea después
-- (Mercado Pago): cada pedido ya guarda su estado de pago.
-- Ejecutar después de 012. Se puede ejecutar más de una vez.

-- Módulo vendible: lo activa NovaStudio por barbería desde /superadmin.
insert into modules (key, name, description, price) values
  ('tienda', 'Tienda virtual', 'Catálogo de productos con fotos, carrito y pedidos por WhatsApp.', 0)
on conflict (key) do update set name = excluded.name, description = excluded.description;

-- ==========================================================================
-- Categorías
-- ==========================================================================
create table if not exists product_categories (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (id, organization_id)
);
create unique index if not exists product_categories_name_key
  on product_categories (organization_id, lower(name));

-- ==========================================================================
-- Productos. Precio en pesos enteros. "Disponible" lo marca el dueño; si
-- además controla stock, con 0 unidades se muestra agotado solo.
-- ==========================================================================
create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id) on delete cascade,
  category_id uuid,
  name text not null check (char_length(name) between 1 and 100),
  description text check (char_length(description) <= 1000),
  price int not null check (price >= 0),
  photos text[] not null default '{}' check (cardinality(photos) <= 6),
  is_available boolean not null default true,
  is_featured boolean not null default false,
  track_stock boolean not null default false,
  stock int check (stock >= 0),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  -- La categoría debe ser de la misma barbería. Al borrarla, el producto
  -- queda sin categoría (no se borra).
  foreign key (category_id, organization_id)
    references product_categories (id, organization_id) on delete set null (category_id)
);
create index if not exists products_org_idx on products (organization_id, sort_order);

-- ==========================================================================
-- Pedidos. El número es correlativo por barbería (sirve para el comprobante).
-- ==========================================================================
create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id) on delete cascade,
  number int not null,
  customer_name text not null check (char_length(customer_name) between 2 and 120),
  customer_phone text not null,
  notes text check (char_length(notes) <= 500),
  total int not null check (total >= 0),
  status text not null default 'nuevo'
    check (status in ('nuevo', 'confirmado', 'entregado', 'cancelado')),
  -- Pago en línea a futuro: hoy todos los pedidos llegan por WhatsApp.
  payment_method text not null default 'whatsapp',
  payment_status text not null default 'pendiente'
    check (payment_status in ('pendiente', 'pagado', 'reembolsado')),
  payment_reference text,
  status_changed_by uuid references profiles (id) on delete set null,
  status_changed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (organization_id, number),
  unique (id, organization_id)
);
create index if not exists orders_org_idx on orders (organization_id, created_at desc);

create table if not exists order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null,
  organization_id uuid not null,
  product_id uuid references products (id) on delete set null,
  -- Copia del nombre y precio al momento de la compra.
  product_name text not null,
  unit_price int not null check (unit_price >= 0),
  quantity int not null check (quantity between 1 and 99),
  foreign key (order_id, organization_id) references orders (id, organization_id) on delete cascade
);
create index if not exists order_items_order_idx on order_items (order_id);

-- Contador por barbería para numerar pedidos sin choques.
create table if not exists order_counters (
  organization_id uuid primary key references organizations (id) on delete cascade,
  last_number int not null default 0
);

-- ==========================================================================
-- RLS: el personal ve el catálogo; solo el dueño lo edita y ve los pedidos.
-- Los clientes compran por place_order (service role), nunca directo.
-- ==========================================================================
alter table product_categories enable row level security;
drop policy if exists product_categories_select on product_categories;
create policy product_categories_select on product_categories for select
  using (is_staff_of(organization_id));
drop policy if exists product_categories_write on product_categories;
create policy product_categories_write on product_categories for all
  using (is_owner_of(organization_id)) with check (is_owner_of(organization_id));

alter table products enable row level security;
drop policy if exists products_select on products;
create policy products_select on products for select
  using (is_staff_of(organization_id));
drop policy if exists products_write on products;
create policy products_write on products for all
  using (is_owner_of(organization_id)) with check (is_owner_of(organization_id));

alter table orders enable row level security;
drop policy if exists orders_select on orders;
create policy orders_select on orders for select
  using (is_owner_of(organization_id));
drop policy if exists orders_update on orders;
create policy orders_update on orders for update
  using (is_owner_of(organization_id)) with check (is_owner_of(organization_id));

alter table order_items enable row level security;
drop policy if exists order_items_select on order_items;
create policy order_items_select on order_items for select
  using (is_owner_of(organization_id));

alter table order_counters enable row level security;
-- Sin políticas: solo la service role (place_order) lo usa.

-- ==========================================================================
-- Stock: al cancelar un pedido se devuelven las unidades; si se reactiva,
-- se vuelven a descontar (falla si ya no alcanzan).
-- ==========================================================================
create or replace function orders_stock_on_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sign int;
begin
  if new.status = old.status then
    return new;
  end if;
  if new.status = 'cancelado' then
    v_sign := 1;
  elsif old.status = 'cancelado' then
    v_sign := -1;
  else
    return new;
  end if;

  update products p
     set stock = p.stock + v_sign * i.quantity,
         updated_at = now()
    from order_items i
   where i.order_id = new.id
     and p.id = i.product_id
     and p.track_stock
     and p.stock is not null;
  return new;
exception when check_violation then
  raise exception 'No hay unidades suficientes para reactivar este pedido';
end;
$$;

drop trigger if exists orders_stock_on_status on orders;
create trigger orders_stock_on_status after update of status on orders
  for each row execute function orders_stock_on_status();

-- ==========================================================================
-- place_order: el cliente arma el carrito; aquí se valida TODO con los datos
-- reales (precios, disponibilidad, stock), se descuenta stock y se numera.
-- p_items = [{"product_id": "...", "quantity": 2}, ...]
-- ==========================================================================
create or replace function place_order(
  p_org uuid,
  p_name text,
  p_phone text,
  p_items jsonb,
  p_notes text default null
)
returns table (out_id uuid, out_number int, out_total int)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_number int;
  v_total int := 0;
  v_item record;
  v_product products%rowtype;
  v_name text := btrim(coalesce(p_name, ''));
begin
  if not exists (
    select 1 from organization_modules om
    join modules m on m.id = om.module_id
    join organizations o on o.id = om.organization_id
    where om.organization_id = p_org and m.key = 'tienda' and om.enabled and o.is_active
  ) then
    raise exception 'La tienda de esta barbería no está disponible';
  end if;

  if char_length(v_name) < 2 then
    raise exception 'Escribe tu nombre';
  end if;
  if p_phone is null or p_phone !~ '^\+549[1-9][0-9]{9}$' then
    raise exception 'Escribe un celular argentino válido (código de área y número, 10 dígitos)';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 30 then
    raise exception 'El carrito está vacío';
  end if;

  update order_counters set last_number = last_number + 1
   where organization_id = p_org
   returning last_number into v_number;
  if v_number is null then
    insert into order_counters (organization_id, last_number) values (p_org, 1)
    on conflict (organization_id) do update set last_number = order_counters.last_number + 1
    returning last_number into v_number;
  end if;

  insert into orders (organization_id, number, customer_name, customer_phone, notes, total)
  values (p_org, v_number, v_name, p_phone, nullif(btrim(coalesce(p_notes, '')), ''), 0)
  returning id into v_id;

  -- Se agrupa por producto por si el carrito trae el mismo dos veces.
  for v_item in
    select (e ->> 'product_id')::uuid as product_id, sum((e ->> 'quantity')::int)::int as quantity
    from jsonb_array_elements(p_items) e
    group by 1
  loop
    if v_item.quantity is null or v_item.quantity < 1 or v_item.quantity > 99 then
      raise exception 'Cantidad inválida';
    end if;

    select * into v_product from products
     where id = v_item.product_id and organization_id = p_org
     for update;
    if not found then
      raise exception 'Uno de los productos ya no existe. Revisa tu carrito.';
    end if;
    if not v_product.is_available then
      raise exception '«%» no está disponible en este momento', v_product.name;
    end if;
    if v_product.track_stock then
      if coalesce(v_product.stock, 0) < v_item.quantity then
        raise exception 'Solo quedan % unidad(es) de «%»', coalesce(v_product.stock, 0), v_product.name;
      end if;
      update products set stock = stock - v_item.quantity, updated_at = now() where id = v_product.id;
    end if;

    insert into order_items (order_id, organization_id, product_id, product_name, unit_price, quantity)
    values (v_id, p_org, v_product.id, v_product.name, v_product.price, v_item.quantity);
    v_total := v_total + v_product.price * v_item.quantity;
  end loop;

  update orders set total = v_total where id = v_id;
  return query select v_id, v_number, v_total;
end;
$$;

revoke all on function place_order(uuid, text, text, jsonb, text) from public, anon, authenticated;
grant execute on function place_order(uuid, text, text, jsonb, text) to service_role;
revoke all on function orders_stock_on_status() from public, anon, authenticated;
