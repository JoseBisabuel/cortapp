import { todayLocal } from "@/lib/agenda-data";
import { requireBusinessPage } from "@/lib/business-admin";
import { PAYMENT_METHODS } from "@/lib/business";
import { getDaySummary } from "@/lib/business-data";
import { formatDateTime, formatIsoDate, formatMoney } from "@/lib/dates";
import { isPublicModuleEnabled } from "@/lib/public-modules";
import { createClient } from "@/lib/supabase/server";
import { CajaNav } from "@/components/negocio/caja-nav";
import { ClosingForm } from "@/components/negocio/closing-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function CierrePage({ searchParams }: PageProps<"/dashboard/caja/cierre">) {
  const owner = await requireBusinessPage("inventario_ventas");
  const query = await searchParams;
  const raw = Array.isArray(query.fecha) ? query.fecha[0] : query.fecha;
  const date = raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : todayLocal();

  const supabase = await createClient();
  const [summary, expensesOn, { data: closing }, { data: recent }] = await Promise.all([
    getDaySummary(owner.organization_id, date),
    isPublicModuleEnabled(owner.organization_id, "gastos_informes"),
    supabase.from("cash_closings").select("*").eq("organization_id", owner.organization_id).eq("closed_on", date).maybeSingle(),
    supabase.from("cash_closings").select("closed_on, counted_cash, difference").eq("organization_id", owner.organization_id).order("closed_on", { ascending: false }).limit(10),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-brand-ink">Caja</h1>
        <p className="text-sm text-brand-muted">Al final del día, cuenta el efectivo y compáralo con lo que registró CortApp.</p>
      </div>
      <CajaNav active="cierre" showExpenses={expensesOn} />

      <form className="flex items-end gap-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-brand-ink">
          Día
          <input type="date" name="fecha" defaultValue={date} className="h-10 rounded-[var(--radius-brand-sm)] border border-brand-border bg-white px-3 text-sm" />
        </label>
        <Button type="submit" variant="outline">
          Ver
        </Button>
      </form>

      <Card>
        <CardHeader>
          <CardTitle>Lo vendido el {formatIsoDate(date)}</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {PAYMENT_METHODS.map((m) => (
              <div key={m.value}>
                <dt className="text-xs text-brand-muted">{m.label}</dt>
                <dd className="font-bold text-brand-ink">{formatMoney(summary.byMethod[m.value] ?? 0)}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-sm text-brand-muted">
            {summary.salesCount} venta(s) · total {formatMoney(summary.total)} · gastos {formatMoney(summary.expensesTotal)}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{closing ? `Cierre guardado (${formatDateTime(closing.created_at)})` : "Cerrar la caja"}</CardTitle>
        </CardHeader>
        <CardContent>
          <ClosingForm
            date={date}
            cashSales={summary.byMethod.efectivo ?? 0}
            cashExpenses={summary.expensesByMethod.efectivo ?? 0}
            initial={closing ? { opening: closing.opening_cash, counted: closing.counted_cash, notes: closing.notes } : null}
          />
        </CardContent>
      </Card>

      {(recent ?? []).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Últimos cierres</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col divide-y divide-brand-border text-sm">
              {(recent ?? []).map((c) => (
                <li key={c.closed_on} className="flex justify-between gap-3 py-2">
                  <span className="text-brand-ink">{formatIsoDate(c.closed_on)}</span>
                  <span className={c.difference === 0 ? "text-brand-success" : "text-brand-danger"}>
                    {c.difference === 0 ? "Cuadró" : `${c.difference > 0 ? "Sobró" : "Faltó"} ${formatMoney(Math.abs(c.difference))}`}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
