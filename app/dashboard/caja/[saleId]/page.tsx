import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, Plus } from "lucide-react";

import { getCurrentOrganization } from "@/lib/auth";
import { requireBusinessPage } from "@/lib/business-admin";
import { PAYMENT_LABEL } from "@/lib/business";
import { formatDateTime, formatIsoDate, formatMoney, formatReceiptDateTime } from "@/lib/dates";
import { receiptNumber } from "@/lib/fiscal-ar";
import { formatMobile } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";
import { VoidSaleButton } from "@/components/negocio/void-sale-button";
import { ThermalReceipt } from "@/components/tienda/thermal-receipt";
import { Button } from "@/components/ui/button";

export default async function VentaPage({ params, searchParams }: PageProps<"/dashboard/caja/[saleId]">) {
  const { saleId } = await params;
  const query = await searchParams;
  const owner = await requireBusinessPage("inventario_ventas");
  if (!/^[0-9a-f-]{36}$/i.test(saleId)) notFound();

  const supabase = await createClient();
  const [org, { data: sale }, { data: items }, { data: payments }, { data: sede }] = await Promise.all([
    getCurrentOrganization(owner.organization_id),
    supabase.from("sales").select("*").eq("id", saleId).eq("organization_id", owner.organization_id).maybeSingle(),
    supabase.from("sale_items").select("name, unit_price, quantity, kind, barbero_id, commission").eq("sale_id", saleId),
    supabase.from("sale_payments").select("method, amount").eq("sale_id", saleId),
    supabase.from("sedes").select("phone, address").eq("organization_id", owner.organization_id).limit(1).maybeSingle(),
  ]);
  if (!org || !sale) notFound();

  const { data: client } = sale.client_id
    ? await supabase.from("clients").select("full_name, phone").eq("id", sale.client_id).maybeSingle()
    : { data: null };

  return (
    <div className="mx-auto flex max-w-md flex-col gap-4">
      <Link href="/dashboard/caja" className="no-print inline-flex items-center gap-1 text-sm text-brand-muted hover:text-brand-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Volver a la caja
      </Link>

      {query.nueva && (
        <div role="status" className="no-print flex items-center justify-between gap-3 rounded-[var(--radius-brand-md)] bg-brand-success/10 p-3 text-sm text-brand-success">
          <span className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Venta N.º {sale.number} registrada
          </span>
          <Button asChild size="sm" variant="outline">
            <Link href="/dashboard/caja/nueva">
              <Plus aria-hidden="true" />
              Otra venta
            </Link>
          </Button>
        </div>
      )}

      <div className="no-print flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">Venta N.º {sale.number}</h1>
          <p className="text-sm text-brand-muted">
            {formatDateTime(sale.created_at)} · {(payments ?? []).map((p) => `${PAYMENT_LABEL[p.method]} ${formatMoney(p.amount)}`).join(" + ")}
          </p>
          {sale.status === "anulada" && (
            <p className="mt-1 text-sm font-semibold text-brand-danger">
              Anulada{sale.void_reason ? `: ${sale.void_reason}` : ""}
            </p>
          )}
          {sale.loyalty_redeemed && <p className="mt-1 text-sm text-brand-muted">Se canjeó el premio de fidelización.</p>}
        </div>
        {sale.status === "pagada" && <VoidSaleButton saleId={sale.id} />}
      </div>

      <ThermalReceipt
        data={{
          docTitle: "COMPROBANTE DE VENTA",
          emisor: {
            name: org.name,
            legalName: org.legal_name,
            taxId: org.tax_id,
            iibb: org.iibb,
            ivaCondition: org.iva_condition,
            address: org.billing_address ?? sede?.address ?? null,
            activityStart: org.activity_start ? formatIsoDate(org.activity_start) : null,
            phone: sede?.phone ?? null,
            footer: org.invoice_footer,
          },
          number: receiptNumber(org.point_of_sale ?? 1, sale.number),
          dateLabel: formatReceiptDateTime(sale.created_at),
          cancelled: sale.status === "anulada",
          cliente: {
            name: client?.full_name ?? sale.customer_name ?? "Consumidor final",
            docType: null,
            doc: null,
            ivaCondition: null,
            address: null,
            phone: client?.phone ? formatMobile(client.phone) : null,
          },
          items: (items ?? []).map((i) => ({ name: i.name, quantity: i.quantity, unitPrice: i.unit_price })),
          subtotal: sale.subtotal,
          discount: sale.discount,
          total: sale.total,
          payments: (payments ?? []).map((p) => ({ label: PAYMENT_LABEL[p.method] ?? p.method, amount: p.amount })),
        }}
      />
    </div>
  );
}
