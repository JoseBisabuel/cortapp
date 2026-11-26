import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { requireBusinessPage } from "@/lib/business-admin";
import { PROVIDER_FILTER } from "@/lib/providers";
import { isPublicModuleEnabled } from "@/lib/public-modules";
import { createClient } from "@/lib/supabase/server";
import { SaleForm, type SaleFormProps } from "@/components/negocio/sale-form";

const isUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);

export default async function NuevaVentaPage({ searchParams }: PageProps<"/dashboard/caja/nueva">) {
  const owner = await requireBusinessPage("inventario_ventas");
  const query = await searchParams;
  const citaId = isUuid(query.cita) ? query.cita : null;
  const pedidoId = isUuid(query.pedido) ? query.pedido : null;

  const supabase = await createClient();
  const [{ data: services }, { data: products }, { data: barberos }, loyaltyOn, { data: program }] = await Promise.all([
    supabase.from("services").select("id, name, price").eq("is_active", true).order("sort_order").order("name"),
    supabase.from("products").select("id, name, price, track_stock, stock, is_available").order("sort_order").order("name"),
    supabase.from("profiles").select("id, full_name").or(PROVIDER_FILTER).eq("is_active", true).order("full_name"),
    isPublicModuleEnabled(owner.organization_id, "fidelizacion"),
    supabase.from("loyalty_programs").select("stamps_required, reward").eq("organization_id", owner.organization_id).maybeSingle(),
  ]);

  // Cobrar una cita: llega con el cliente, el barbero y el servicio cargados.
  let appointment: SaleFormProps["appointment"] = null;
  if (citaId) {
    const { data: appt } = await supabase
      .from("appointments")
      .select("id, client_id, barbero_id, service_id, service_name, price, client_name, status")
      .eq("id", citaId)
      .eq("organization_id", owner.organization_id)
      .maybeSingle();
    if (appt && (appt.status === "agendada" || appt.status === "atendida")) {
      const { data: client } = await supabase.from("clients").select("stamps").eq("id", appt.client_id).maybeSingle();
      appointment = {
        id: appt.id,
        client: { id: appt.client_id, name: appt.client_name, stamps: client?.stamps ?? 0 },
        barberoId: appt.barbero_id,
        serviceId: appt.service_id,
        serviceName: appt.service_name,
        price: appt.price,
      };
    }
  }

  // Cobrar un pedido de la tienda: llega con sus productos (el stock ya se descontó).
  let order: SaleFormProps["order"] = null;
  if (pedidoId) {
    const [{ data: o }, { data: items }] = await Promise.all([
      supabase.from("orders").select("id, number, customer_name, status").eq("id", pedidoId).eq("organization_id", owner.organization_id).maybeSingle(),
      supabase.from("order_items").select("product_id, product_name, unit_price, quantity").eq("order_id", pedidoId),
    ]);
    if (o && o.status !== "cancelado") {
      order = {
        id: o.id,
        number: o.number,
        customerName: o.customer_name,
        items: (items ?? [])
          .filter((i) => i.product_id)
          .map((i) => ({ productId: i.product_id!, name: i.product_name, price: i.unit_price, quantity: i.quantity })),
      };
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Link href="/dashboard/caja" className="inline-flex items-center gap-1 text-sm text-brand-muted hover:text-brand-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Volver a la caja
      </Link>
      <div>
        <h1 className="font-display text-2xl font-bold text-brand-ink">
          {appointment ? "Cobrar cita" : order ? `Cobrar pedido N.º ${order.number}` : "Nueva venta"}
        </h1>
        {appointment && <p className="text-sm text-brand-muted">Al cobrar, la cita queda como atendida y suma su sello.</p>}
        {order && <p className="text-sm text-brand-muted">Al cobrar, el pedido queda entregado y pagado.</p>}
      </div>
      <SaleForm
        services={services ?? []}
        products={(products ?? []).map((p) => ({ id: p.id, name: p.name, price: p.price, stock: p.track_stock ? (p.stock ?? 0) : null, available: p.is_available }))}
        barberos={barberos ?? []}
        loyalty={{ on: loyaltyOn, required: program?.stamps_required ?? 10, reward: program?.reward ?? "Corte gratis" }}
        appointment={appointment}
        order={order}
      />
    </div>
  );
}
