import Link from "next/link";
import { Plus, Receipt } from "lucide-react";

import { todayLocal } from "@/lib/agenda-data";
import { addDaysToDate } from "@/lib/availability";
import { requireBusinessPage } from "@/lib/business-admin";
import { PAYMENT_LABEL, PAYMENT_METHODS } from "@/lib/business";
import { getDaySummary } from "@/lib/business-data";
import { formatLongDate, formatMoney, formatTime, LOCAL_UTC_OFFSET } from "@/lib/dates";
import { isPublicModuleEnabled } from "@/lib/public-modules";
import { createClient } from "@/lib/supabase/server";
import { CajaNav } from "@/components/negocio/caja-nav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default async function CajaPage({ searchParams }: PageProps<"/dashboard/caja">) {
  const owner = await requireBusinessPage("inventario_ventas");
  const query = await searchParams;
  const raw = Array.isArray(query.fecha) ? query.fecha[0] : query.fecha;
  const date = raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : todayLocal();
  const today = todayLocal();

  const supabase = await createClient();
  const start = new Date(`${date}T00:00:00${LOCAL_UTC_OFFSET}`).toISOString();
  const end = new Date(`${addDaysToDate(date, 1)}T00:00:00${LOCAL_UTC_OFFSET}`).toISOString();
  const [summary, expensesOn, { data: sales }] = await Promise.all([
    getDaySummary(owner.organization_id, date),
    isPublicModuleEnabled(owner.organization_id, "gastos_informes"),
    supabase
      .from("sales")
      .select("id, number, created_at, customer_name, client_id, total, status, sale_payments(method, amount)")
      .eq("organization_id", owner.organization_id)
      .gte("created_at", start)
      .lt("created_at", end)
      .order("created_at", { ascending: false }),
  ]);

  type Row = { id: string; number: number; created_at: string; customer_name: string | null; client_id: string | null; total: number; status: string; sale_payments: { method: string; amount: number }[] };
  const list = (sales ?? []) as unknown as Row[];
  const clientIds = [...new Set(list.map((s) => s.client_id).filter((id): id is string => Boolean(id)))];
  const { data: clients } = clientIds.length
    ? await supabase.from("clients").select("id, full_name").in("id", clientIds)
    : { data: [] as { id: string; full_name: string }[] };
  const clientName = new Map((clients ?? []).map((c) => [c.id, c.full_name]));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">Caja</h1>
          <p className="text-sm capitalize text-brand-muted">{date === today ? "Hoy" : formatLongDate(`${date}T12:00:00${LOCAL_UTC_OFFSET}`)}</p>
        </div>
        <Button asChild size="lg">
          <Link href="/dashboard/caja/nueva">
            <Plus aria-hidden="true" />
            Nueva venta
          </Link>
        </Button>
      </div>
      <CajaNav active="ventas" showExpenses={expensesOn} />

      <form className="flex items-end gap-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium text-brand-ink">
          Día
          <input type="date" name="fecha" defaultValue={date} className="h-10 rounded-[var(--radius-brand-sm)] border border-brand-border bg-white px-3 text-sm" />
        </label>
        <Button type="submit" variant="outline">
          Ver
        </Button>
      </form>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-[var(--radius-brand-md)] border border-brand bg-brand/10 p-3">
          <dt className="text-xs text-brand-muted">Total vendido</dt>
          <dd className="text-xl font-bold text-brand-ink">{formatMoney(summary.total)}</dd>
        </div>
        {PAYMENT_METHODS.map((m) => (
          <div key={m.value} className="rounded-[var(--radius-brand-md)] border border-brand-border bg-white p-3">
            <dt className="text-xs text-brand-muted">{m.label}</dt>
            <dd className="text-lg font-bold text-brand-ink">{formatMoney(summary.byMethod[m.value] ?? 0)}</dd>
          </div>
        ))}
        <div className="rounded-[var(--radius-brand-md)] border border-brand-border bg-white p-3">
          <dt className="text-xs text-brand-muted">Ventas</dt>
          <dd className="text-lg font-bold text-brand-ink">{summary.salesCount}</dd>
        </div>
      </dl>

      {list.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-[var(--radius-brand-md)] border border-dashed border-brand-border bg-white p-10 text-center text-brand-muted">
          <Receipt className="h-8 w-8" aria-hidden="true" />
          No hay ventas este día.
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((s) => (
            <li key={s.id}>
              <Link href={`/dashboard/caja/${s.id}`} className="block">
                <Card className={`transition-shadow hover:shadow-md ${s.status === "anulada" ? "opacity-60" : ""}`}>
                  <CardContent className="flex items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-brand-ink">
                        N.º {s.number} · {s.customer_name ?? (s.client_id ? clientName.get(s.client_id) : null) ?? "Cliente de paso"}
                      </p>
                      <p className="text-sm text-brand-muted">
                        {formatTime(s.created_at)} · {s.sale_payments.map((p) => PAYMENT_LABEL[p.method]).join(" + ") || "Sin pago"}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className={`font-semibold text-brand-ink ${s.status === "anulada" ? "line-through" : ""}`}>{formatMoney(s.total)}</span>
                      {s.status === "anulada" && <Badge variant="muted">Anulada</Badge>}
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
