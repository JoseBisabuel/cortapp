import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { getCurrentOrganization } from "@/lib/auth";
import { formatIsoDate, formatReceiptDateTime } from "@/lib/dates";
import { receiptNumber } from "@/lib/fiscal-ar";
import { formatMobile } from "@/lib/phone";
import { requireStorePage } from "@/lib/store-admin";
import { createClient } from "@/lib/supabase/server";
import { ThermalReceipt } from "@/components/tienda/thermal-receipt";

export default async function ComprobantePage({ params }: PageProps<"/dashboard/tienda/pedidos/[orderId]/comprobante">) {
  const { orderId } = await params;
  const profile = await requireStorePage();
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) notFound();

  const supabase = await createClient();
  const [org, { data: order }, { data: items }, { data: sede }] = await Promise.all([
    getCurrentOrganization(profile.organization_id),
    supabase.from("orders").select("*").eq("id", orderId).eq("organization_id", profile.organization_id).maybeSingle(),
    supabase.from("order_items").select("product_name, unit_price, quantity").eq("order_id", orderId),
    supabase.from("sedes").select("phone, address").eq("organization_id", profile.organization_id).limit(1).maybeSingle(),
  ]);
  if (!org || !order) notFound();

  return (
    <div className="mx-auto flex max-w-md flex-col gap-4">
      <Link
        href={`/dashboard/tienda/pedidos/${order.id}`}
        className="no-print inline-flex items-center gap-1 text-sm text-brand-muted hover:text-brand-ink"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Volver al pedido
      </Link>
      <h1 className="no-print font-display text-2xl font-bold text-brand-ink">Comprobante del pedido N.º {order.number}</h1>
      <p className="no-print text-sm text-brand-muted">
        Los datos vacíos salen como una línea para completar a mano. Complétalos en{" "}
        <Link href="/dashboard/barberia" className="underline">
          Mi barbería
        </Link>{" "}
        (emisor) o en el pedido (cliente).
      </p>

      <ThermalReceipt
        data={{
          emisor: {
            name: org.name,
            legalName: org.legal_name,
            taxId: org.tax_id,
            iibb: org.iibb,
            ivaCondition: org.iva_condition,
            // Si no cargó domicilio comercial, se usa la dirección de la sede.
            address: org.billing_address ?? sede?.address ?? null,
            activityStart: org.activity_start ? formatIsoDate(org.activity_start) : null,
            phone: sede?.phone ?? null,
            footer: org.invoice_footer,
          },
          number: receiptNumber(org.point_of_sale ?? 1, order.number),
          dateLabel: formatReceiptDateTime(order.created_at),
          cancelled: order.status === "cancelado",
          cliente: {
            name: order.customer_name,
            docType: order.customer_doc_type,
            doc: order.customer_doc,
            ivaCondition: order.customer_iva_condition,
            address: order.customer_address,
            phone: formatMobile(order.customer_phone),
          },
          items: (items ?? []).map((i) => ({ name: i.product_name, quantity: i.quantity, unitPrice: i.unit_price })),
          total: order.total,
        }}
      />
    </div>
  );
}
