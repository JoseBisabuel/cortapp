-- CortApp · Fase 7 · Negocio: ventas en el local, comisiones, gastos y
-- cierre de caja. Solo el dueño (admin) cobra y ve estos datos.
-- Ejecutar después de 017. Se puede ejecutar más de una vez.

-- ==========================================================================
-- Comisiones por barbero: porcentaje o valor fijo, para servicios y productos.
-- ==========================================================================
create table if not exists barbero_commissions (
  profile_id uuid primary key references profiles (id) on delete cascade,
  organization_id uuid not null references organizations (id) on delete cascade,
  service_mode text not null default 'porcentaje' check (service_mode in ('porcentaje', 'fijo')),
  service_value numeric(12, 2) not null default 0 check (service_value >= 0),
  product_mode text not null default 'porcentaje' check (product_mode in ('porcentaje', 'fijo')),
  product_value numeric(12, 2) not null default 0 check (product_value >= 0),
  updated_at timestamptz not null default now(),
  check (service_mode <> 'porcentaje' or service_value <= 100),
  check (product_mode <> 'porcentaje' or product_value <= 100)
);
alter table barbero_commissions enable row level security;
drop policy if exists barbero_commissions_owner on barbero_commissions;
create policy barbero_commissions_owner on barbero_commissions for all
  using (is_owner_of(organization_id)) with check (is_owner_of(organization_id));

-- ==========================================================================
-- Ventas
-- ==========================================================================
create table if not exists sales (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id) on delete cascade,
  number int not null,
  client_id uuid,
  customer_name text check (char_length(customer_name) <= 120),
  appointment_id uuid unique references appointments (id) on delete set null,
  order_id uuid unique references orders (id) on delete set null,
  subtotal int not null check (subtotal >= 0),
  discount int not null default 0 check (discount >= 0),
  discount_reason text check (char_length(discount_reason) <= 120),
  total int not null check (total >= 0),
  loyalty_redeemed boolean not null default false,
  notes text check (char_length(notes) <= 300),
  status text not null default 'pagada' check (status in ('pagada', 'anulada')),
  void_reason text check (char_length(void_reason) <= 200),
  voided_at timestamptz,
  voided_by uuid references profiles (id) on delete set null,
  created_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (organization_id, number),
  unique (id, organization_id),
  foreign key (client_id, organization_id) references clients (id, organization_id)
);
create index if not exists sales_org_created_idx on sales (organization_id, created_at desc);

create table if not exists sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null,
  organization_id uuid not null,
  kind text not null check (kind in ('servicio', 'producto')),
  service_id uuid references services (id) on delete set null,
  product_id uuid references products (id) on delete set null,
  name text not null,
  unit_price int not null check (unit_price >= 0),
  quantity int not null check (quantity between 1 and 999),
  barbero_id uuid references profiles (id) on delete set null,
  -- Comisión calculada al momento de la venta (no cambia si luego se edita el porcentaje).
  commission int not null default 0 check (commission >= 0),
  foreign key (sale_id, organization_id) references sales (id, organization_id) on delete cascade
);
create index if not exists sale_items_sale_idx on sale_items (sale_id);
create index if not exists sale_items_barbero_idx on sale_items (barbero_id);

create table if not exists sale_payments (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null,
  organization_id uuid not null,
  method text not null check (method in ('efectivo', 'transferencia', 'tarjeta', 'mercadopago')),
  amount int not null check (amount > 0),
  foreign key (sale_id, organization_id) references sales (id, organization_id) on delete cascade
);
create index if not exists sale_payments_sale_idx on sale_payments (sale_id);

create table if not exists sale_counters (
  organization_id uuid primary key references organizations (id) on delete cascade,
  last_number int not null default 0
);

-- ==========================================================================
-- Gastos y cierre de caja
-- ==========================================================================
create table if not exists expenses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id) on delete cascade,
  spent_on date not null,
  category text not null check (char_length(category) between 1 and 40),
  description text check (char_length(description) <= 200),
  amount int not null check (amount > 0),
  method text not null default 'efectivo' check (method in ('efectivo', 'transferencia', 'tarjeta', 'mercadopago')),
  receipt_url text,
  created_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists expenses_org_date_idx on expenses (organization_id, spent_on desc);

create table if not exists cash_closings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations (id) on delete cascade,
  closed_on date not null,
  opening_cash int not null default 0 check (opening_cash >= 0),
  cash_sales int not null default 0,
  cash_expenses int not null default 0,
  expected_cash int not null,
  counted_cash int not null check (counted_cash >= 0),
  difference int not null,
  by_method jsonb not null default '{}'::jsonb,
  notes text check (char_length(notes) <= 300),
  closed_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (organization_id, closed_on)
);

-- RLS: todo esto es solo del dueño. Las ventas se crean con create_sale.
alter table sales enable row level security;
drop policy if exists sales_owner_select on sales;
create policy sales_owner_select on sales for select using (is_owner_of(organization_id));
alter table sale_items enable row level security;
drop policy if exists sale_items_owner_select on sale_items;
create policy sale_items_owner_select on sale_items for select using (is_owner_of(organization_id));
alter table sale_payments enable row level security;
drop policy if exists sale_payments_owner_select on sale_payments;
create policy sale_payments_owner_select on sale_payments for select using (is_owner_of(organization_id));
alter table sale_counters enable row level security;
alter table expenses enable row level security;
drop policy if exists expenses_owner on expenses;
create policy expenses_owner on expenses for all
  using (is_owner_of(organization_id)) with check (is_owner_of(organization_id));
alter table cash_closings enable row level security;
drop policy if exists cash_closings_owner on cash_closings;
create policy cash_closings_owner on cash_closings for all
  using (is_owner_of(organization_id)) with check (is_owner_of(organization_id));

-- ==========================================================================
-- create_sale: registra una venta completa en una sola operación.
-- p_data = {
--   client_id?, customer_name?, barbero_id?, appointment_id?, order_id?,
--   discount?, discount_reason?, redeem_reward?, notes?,
--   items: [{ kind: 'servicio'|'producto', id, quantity, barbero_id? }],
--   payments: [{ method, amount }]
-- }
-- ==========================================================================
create or replace function create_sale(p_org uuid, p_actor uuid, p_data jsonb)
returns table (out_id uuid, out_number int, out_total int)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_number int;
  v_item jsonb;
  v_pay jsonb;
  v_kind text;
  v_qty int;
  v_line_barbero uuid;
  v_default_barbero uuid := nullif(p_data ->> 'barbero_id', '')::uuid;
  v_client uuid := nullif(p_data ->> 'client_id', '')::uuid;
  v_appt uuid := nullif(p_data ->> 'appointment_id', '')::uuid;
  v_order uuid := nullif(p_data ->> 'order_id', '')::uuid;
  v_discount int := greatest(coalesce((p_data ->> 'discount')::int, 0), 0);
  v_subtotal int := 0;
  v_total int;
  v_paid int := 0;
  v_name text;
  v_price int;
  v_service services%rowtype;
  v_product products%rowtype;
  v_appt_row appointments%rowtype;
  v_comm barbero_commissions%rowtype;
  v_commission int;
  v_loyalty boolean;
begin
  if not exists (select 1 from organizations where id = p_org and is_active) then
    raise exception 'La barbería no está activa';
  end if;
  if p_data -> 'items' is null or jsonb_typeof(p_data -> 'items') <> 'array'
     or jsonb_array_length(p_data -> 'items') = 0 or jsonb_array_length(p_data -> 'items') > 50 then
    raise exception 'Agrega al menos un servicio o producto';
  end if;

  if v_client is not null and not exists (select 1 from clients where id = v_client and organization_id = p_org) then
    raise exception 'Cliente no encontrado';
  end if;

  -- Cita que se cobra: debe ser de la barbería y no estar cobrada ni cancelada.
  if v_appt is not null then
    select * into v_appt_row from appointments where id = v_appt and organization_id = p_org for update;
    if not found then
      raise exception 'Cita no encontrada';
    end if;
    if v_appt_row.status not in ('agendada', 'atendida') then
      raise exception 'Esa cita está cancelada o el cliente no asistió';
    end if;
    if exists (select 1 from sales where appointment_id = v_appt and status = 'pagada') then
      raise exception 'Esa cita ya fue cobrada';
    end if;
    v_client := coalesce(v_client, v_appt_row.client_id);
    v_default_barbero := coalesce(v_default_barbero, v_appt_row.barbero_id);
  end if;

  if v_order is not null then
    if not exists (select 1 from orders where id = v_order and organization_id = p_org and status <> 'cancelado') then
      raise exception 'Pedido no encontrado o cancelado';
    end if;
    if exists (select 1 from sales where order_id = v_order and status = 'pagada') then
      raise exception 'Ese pedido ya fue cobrado';
    end if;
  end if;

  -- Numeración correlativa por barbería.
  insert into sale_counters (organization_id, last_number) values (p_org, 1)
  on conflict (organization_id) do update set last_number = sale_counters.last_number + 1
  returning last_number into v_number;

  insert into sales (organization_id, number, client_id, customer_name, appointment_id, order_id,
                     subtotal, discount, discount_reason, total, notes, created_by)
  values (p_org, v_number, v_client, nullif(btrim(coalesce(p_data ->> 'customer_name', '')), ''),
          v_appt, v_order, 0, 0, nullif(btrim(coalesce(p_data ->> 'discount_reason', '')), ''), 0,
          nullif(btrim(coalesce(p_data ->> 'notes', '')), ''), p_actor)
  returning id into v_id;

  for v_item in select * from jsonb_array_elements(p_data -> 'items') loop
    v_kind := v_item ->> 'kind';
    v_qty := coalesce((v_item ->> 'quantity')::int, 1);
    if v_qty < 1 or v_qty > 999 then
      raise exception 'Cantidad inválida';
    end if;
    v_line_barbero := coalesce(nullif(v_item ->> 'barbero_id', '')::uuid, v_default_barbero);
    if v_line_barbero is not null and not exists (
      select 1 from profiles where id = v_line_barbero and organization_id = p_org
        and (role = 'barbero' or (role = 'owner' and attends))
    ) then
      raise exception 'El barbero elegido no es de esta barbería';
    end if;

    if v_kind = 'servicio' then
      select * into v_service from services where id = (v_item ->> 'id')::uuid and organization_id = p_org;
      if not found then
        raise exception 'Uno de los servicios ya no existe';
      end if;
      v_name := v_service.name;
      v_price := v_service.price;
    elsif v_kind = 'producto' then
      select * into v_product from products where id = (v_item ->> 'id')::uuid and organization_id = p_org for update;
      if not found then
        raise exception 'Uno de los productos ya no existe';
      end if;
      v_name := v_product.name;
      v_price := v_product.price;
      -- El pedido de la tienda ya descontó su stock al hacerse.
      if v_order is null and v_product.track_stock then
        if coalesce(v_product.stock, 0) < v_qty then
          raise exception 'Solo quedan % unidad(es) de «%»', coalesce(v_product.stock, 0), v_product.name;
        end if;
        update products set stock = stock - v_qty, updated_at = now() where id = v_product.id;
      end if;
    else
      raise exception 'Tipo de ítem inválido';
    end if;

    -- Comisión del barbero en este momento.
    v_commission := 0;
    if v_line_barbero is not null then
      select * into v_comm from barbero_commissions where profile_id = v_line_barbero;
      if found then
        if v_kind = 'servicio' then
          v_commission := case when v_comm.service_mode = 'fijo'
            then round(v_comm.service_value * v_qty)
            else round(v_price * v_qty * v_comm.service_value / 100) end;
        else
          v_commission := case when v_comm.product_mode = 'fijo'
            then round(v_comm.product_value * v_qty)
            else round(v_price * v_qty * v_comm.product_value / 100) end;
        end if;
      end if;
    end if;

    insert into sale_items (sale_id, organization_id, kind, service_id, product_id, name, unit_price, quantity, barbero_id, commission)
    values (v_id, p_org, v_kind,
            case when v_kind = 'servicio' then v_service.id end,
            case when v_kind = 'producto' then v_product.id end,
            v_name, v_price, v_qty, v_line_barbero, v_commission);
    v_subtotal := v_subtotal + v_price * v_qty;
  end loop;

  if v_discount > v_subtotal then
    raise exception 'El descuento no puede ser mayor que el total';
  end if;
  v_total := v_subtotal - v_discount;

  if p_data -> 'payments' is not null and jsonb_typeof(p_data -> 'payments') = 'array' then
    for v_pay in select * from jsonb_array_elements(p_data -> 'payments') loop
      if coalesce((v_pay ->> 'amount')::int, 0) > 0 then
        if v_pay ->> 'method' not in ('efectivo', 'transferencia', 'tarjeta', 'mercadopago') then
          raise exception 'Forma de pago inválida';
        end if;
        insert into sale_payments (sale_id, organization_id, method, amount)
        values (v_id, p_org, v_pay ->> 'method', (v_pay ->> 'amount')::int);
        v_paid := v_paid + (v_pay ->> 'amount')::int;
      end if;
    end loop;
  end if;
  if v_paid <> v_total then
    raise exception 'Los pagos suman % y el total es %. Revisa los montos.', v_paid, v_total;
  end if;

  update sales set subtotal = v_subtotal, discount = v_discount, total = v_total where id = v_id;

  -- Premio de fidelización: descuenta los sellos de la tarjeta.
  if coalesce((p_data ->> 'redeem_reward')::boolean, false) then
    if v_client is null then
      raise exception 'Para canjear el premio elige el cliente';
    end if;
    perform redeem_reward(p_org, v_client, p_actor);
    update sales set loyalty_redeemed = true where id = v_id;
  end if;

  -- La cita cobrada queda atendida y, con fidelización, suma su sello.
  if v_appt is not null then
    if v_appt_row.status = 'agendada' then
      update appointments set status = 'atendida', status_changed_by = p_actor, status_changed_at = now() where id = v_appt;
    end if;
    select exists (
      select 1 from organization_modules om join modules m on m.id = om.module_id
      where om.organization_id = p_org and m.key = 'fidelizacion' and om.enabled
    ) into v_loyalty;
    if v_loyalty then
      perform add_stamp(p_org, v_appt_row.client_id, v_appt, p_actor, null);
    end if;
  end if;

  -- El pedido de la tienda queda entregado y pagado.
  if v_order is not null then
    update orders set status = 'entregado', payment_status = 'pagado',
           payment_method = coalesce((select method from sale_payments where sale_id = v_id order by amount desc limit 1), payment_method),
           status_changed_by = p_actor, status_changed_at = now()
     where id = v_order;
  end if;

  return query select v_id, v_number, v_total;
end;
$$;

-- Anula una venta: devuelve el stock de los productos (si no venía de un pedido).
create or replace function void_sale(p_org uuid, p_sale uuid, p_actor uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sale sales%rowtype;
begin
  select * into v_sale from sales where id = p_sale and organization_id = p_org for update;
  if not found then
    raise exception 'Venta no encontrada';
  end if;
  if v_sale.status = 'anulada' then
    raise exception 'Esta venta ya estaba anulada';
  end if;
  if v_sale.order_id is null then
    update products p set stock = p.stock + i.quantity, updated_at = now()
      from sale_items i
     where i.sale_id = p_sale and i.kind = 'producto' and p.id = i.product_id and p.track_stock and p.stock is not null;
  end if;
  update sales set status = 'anulada', voided_at = now(), voided_by = p_actor,
         void_reason = nullif(btrim(coalesce(p_reason, '')), '')
   where id = p_sale;
end;
$$;

revoke all on function create_sale(uuid, uuid, jsonb) from public, anon, authenticated;
revoke all on function void_sale(uuid, uuid, uuid, text) from public, anon, authenticated;
grant execute on function create_sale(uuid, uuid, jsonb) to service_role;
grant execute on function void_sale(uuid, uuid, uuid, text) to service_role;

-- Módulos ya existentes en el catálogo: se actualiza la descripción.
update modules set description = 'Ventas en el local (servicios y productos), formas de pago, comprobante y comisiones por barbero.'
 where key = 'inventario_ventas';
update modules set description = 'Gastos, cierre de caja diario, reportes y exportación a Excel.'
 where key = 'gastos_informes';

-- Reservas en línea: hasta una semana hacia adelante (se cambia en Agenda → Ajustes).
alter table agenda_settings alter column max_days_ahead set default 7;
update agenda_settings set max_days_ahead = 7 where max_days_ahead = 30;
