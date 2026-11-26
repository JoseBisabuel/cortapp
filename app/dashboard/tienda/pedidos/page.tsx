import Link from "next/link";
import { ShoppingBag } from "lucide-react";

import { formatDateTime, formatMoney } from "@/lib/dates";
import { ORDER_STATUS_LABEL } from "@/lib/order-status";
import { countNewOrders, requireStorePage } from "@/lib/store-admin";
import { createClient } from "@/lib/supabase/server";
import type { OrderStatus } from "@/lib/supabase/types";
import { StoreNav } from "@/components/tienda/store-nav";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

const STATUS_VARIANT = {
  nuevo: "default",
  confirmado: "outline",
  entregado: "success",
  cancelado: "muted",
} as const;

export default async function PedidosPage({ searchParams }: PageProps<"/dashboard/tienda/pedidos">) {
  const profile = await requireStorePage();
  const query = await searchParams;
  const estado = Array.isArray(query.estado) ? query.estado[0] : query.estado;
  const filter = estado && estado in ORDER_STATUS_LABEL ? (estado as OrderStatus) : null;

  const supabase = await createClient();
  let ordersQuery = supabase
    .from("orders")
    .select("id, number, customer_name, total, status, created_at")
    .eq("organization_id", profile.organization_id)
    .order("created_at", { ascending: false })
    .limit(100);
  if (filter) ordersQuery = ordersQuery.eq("status", filter);
  const [{ data: orders }, newOrders] = await Promise.all([ordersQuery, countNewOrders(profile.organization_id)]);

  const filters = [{ value: null, label: "Todos" }, ...Object.entries(ORDER_STATUS_LABEL).map(([value, label]) => ({ value, label }))];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-brand-ink">Tienda</h1>
        <p className="text-sm text-brand-muted">Pedidos que tus clientes enviaron desde la tienda. También te llegan por WhatsApp.</p>
      </div>
      <StoreNav active="pedidos" newOrders={newOrders} />

      <nav aria-label="Filtrar pedidos por estado" className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <Link
            key={f.label}
            href={f.value ? `/dashboard/tienda/pedidos?estado=${f.value}` : "/dashboard/tienda/pedidos"}
            aria-current={filter === f.value ? "page" : undefined}
            className={`rounded-full border px-3 py-1 text-sm ${
              filter === f.value ? "border-brand bg-brand/15 text-brand-ink" : "border-brand-border text-brand-muted hover:text-brand-ink"
            }`}
          >
            {f.label}
          </Link>
        ))}
      </nav>

      {(orders ?? []).length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-[var(--radius-brand-md)] border border-dashed border-brand-border bg-white p-10 text-center text-brand-muted">
          <ShoppingBag className="h-8 w-8" aria-hidden="true" />
          {filter ? "No hay pedidos en este estado." : "Aún no tienes pedidos."}
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {(orders ?? []).map((order) => (
            <li key={order.id}>
              <Link href={`/dashboard/tienda/pedidos/${order.id}`} className="block">
                <Card className="transition-shadow hover:shadow-md">
                  <CardContent className="flex items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-brand-ink">
                        N.º {order.number} · {order.customer_name}
                      </p>
                      <p className="text-sm text-brand-muted">{formatDateTime(order.created_at)}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="font-semibold text-brand-ink">{formatMoney(order.total)}</span>
                      <Badge variant={STATUS_VARIANT[order.status]}>{ORDER_STATUS_LABEL[order.status]}</Badge>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
