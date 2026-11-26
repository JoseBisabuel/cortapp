import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Banknote, MessageCircle, Printer } from "lucide-react";
import { isPublicModuleEnabled } from "@/lib/public-modules";

import { formatDateTime, formatMoney } from "@/lib/dates";
import { ORDER_STATUS_LABEL } from "@/lib/order-status";
import { formatMobile } from "@/lib/phone";
import { requireStorePage } from "@/lib/store-admin";
import { createClient } from "@/lib/supabase/server";
import { whatsappLink } from "@/lib/whatsapp";
import { OrderStatusControl } from "@/components/tienda/admin-controls";
import { OrderCustomerForm } from "@/components/tienda/order-customer-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function PedidoPage({ params }: PageProps<"/dashboard/tienda/pedidos/[orderId]">) {
  const { orderId } = await params;
  const profile = await requireStorePage();
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) notFound();

  const supabase = await createClient();
  const [{ data: order }, { data: items }] = await Promise.all([
    supabase.from("orders").select("*").eq("id", orderId).eq("organization_id", profile.organization_id).maybeSingle(),
    supabase.from("order_items").select("id, product_name, unit_price, quantity").eq("order_id", orderId),
  ]);
  if (!order) notFound();
  const salesOn = await isPublicModuleEnabled(profile.organization_id, "inventario_ventas");
  const { data: sale } = salesOn
    ? await supabase.from("sales").select("id, number").eq("order_id", order.id).eq("status", "pagada").maybeSingle()
    : { data: null };

  const message = `Hola ${order.customer_name}, te escribimos por tu pedido N.º ${order.number}.`;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <Link href="/dashboard/tienda/pedidos" className="inline-flex items-center gap-1 text-sm text-brand-muted hover:text-brand-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Volver a pedidos
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">Pedido N.º {order.number}</h1>
          <p className="text-sm text-brand-muted">
            {formatDateTime(order.created_at)} · {ORDER_STATUS_LABEL[order.status]}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {salesOn && order.status !== "cancelado" &&
            (sale ? (
              <Button asChild variant="outline">
                <Link href={`/dashboard/caja/${sale.id}`}>
                  <Banknote aria-hidden="true" />
                  Cobrado (venta N.º {sale.number})
                </Link>
              </Button>
            ) : (
              <Button asChild>
                <Link href={`/dashboard/caja/nueva?pedido=${order.id}`}>
                  <Banknote aria-hidden="true" />
                  Cobrar pedido
                </Link>
              </Button>
            ))}
          <Button asChild variant="outline">
            <Link href={`/dashboard/tienda/pedidos/${order.id}/comprobante`}>
              <Printer aria-hidden="true" />
              Imprimir comprobante
            </Link>
          </Button>
          <Button asChild variant="outline">
            <a href={whatsappLink(order.customer_phone, message)} target="_blank" rel="noopener noreferrer">
              <MessageCircle aria-hidden="true" />
              Escribir al cliente
            </a>
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Cliente</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-1 text-sm">
          <p className="font-medium text-brand-ink">{order.customer_name}</p>
          <p className="text-brand-muted">{formatMobile(order.customer_phone)}</p>
          {order.notes && <p className="mt-2 rounded-[var(--radius-brand-sm)] bg-black/5 p-3 text-brand-ink">Nota: {order.notes}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Productos</CardTitle>
        </CardHeader>
        <CardContent>
          <table className="w-full text-sm">
            <thead className="text-left text-brand-muted">
              <tr>
                <th scope="col" className="pb-2 font-medium">Producto</th>
                <th scope="col" className="pb-2 text-right font-medium">Cant.</th>
                <th scope="col" className="pb-2 text-right font-medium">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border">
              {(items ?? []).map((item) => (
                <tr key={item.id}>
                  <td className="py-2 text-brand-ink">
                    {item.product_name}
                    <span className="block text-xs text-brand-muted">{formatMoney(item.unit_price)} c/u</span>
                  </td>
                  <td className="py-2 text-right">{item.quantity}</td>
                  <td className="py-2 text-right">{formatMoney(item.unit_price * item.quantity)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-brand-border">
                <th scope="row" colSpan={2} className="pt-3 text-left font-semibold text-brand-ink">Total</th>
                <td className="pt-3 text-right text-base font-bold text-brand-ink">{formatMoney(order.total)}</td>
              </tr>
            </tfoot>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Datos del cliente para el comprobante</CardTitle>
        </CardHeader>
        <CardContent>
          <OrderCustomerForm
            orderId={order.id}
            docType={order.customer_doc_type}
            doc={order.customer_doc}
            ivaCondition={order.customer_iva_condition}
            address={order.customer_address}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Estado del pedido</CardTitle>
        </CardHeader>
        <CardContent>
          <OrderStatusControl orderId={order.id} status={order.status} />
        </CardContent>
      </Card>
    </div>
  );
}
