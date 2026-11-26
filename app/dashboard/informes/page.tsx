import Link from "next/link";
import { Download } from "lucide-react";

import { todayLocal } from "@/lib/agenda-data";
import { requireBusinessPage } from "@/lib/business-admin";
import { PAYMENT_METHODS } from "@/lib/business";
import { getReport, type ReportRow } from "@/lib/business-data";
import { formatIsoDate, formatMoney } from "@/lib/dates";
import { presets, resolveRange } from "@/lib/report-range";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function InformesPage({ searchParams }: PageProps<"/dashboard/informes">) {
  const owner = await requireBusinessPage("gastos_informes");
  const query = await searchParams;
  const today = todayLocal();
  const { from, to } = resolveRange({ desde: first(query.desde), hasta: first(query.hasta) }, today);
  const report = await getReport(owner.organization_id, from, to);
  const maxDay = Math.max(1, ...report.daily.map((d) => Math.max(d.total, d.expenses)));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">Informes</h1>
          <p className="text-sm text-brand-muted">
            Del {formatIsoDate(from)} al {formatIsoDate(to)}
          </p>
        </div>
        <Button asChild variant="outline">
          <a href={`/dashboard/informes/excel?desde=${from}&hasta=${to}`}>
            <Download aria-hidden="true" />
            Descargar Excel
          </a>
        </Button>
      </div>

      <div className="flex flex-col gap-3 rounded-[var(--radius-brand-md)] border border-brand-border bg-white p-4">
        <div className="flex flex-wrap gap-2">
          {presets(today).map((p) => {
            const active = p.from === from && p.to === to;
            return (
              <Link
                key={p.key}
                href={`/dashboard/informes?desde=${p.from}&hasta=${p.to}`}
                aria-current={active ? "page" : undefined}
                className={`rounded-full border px-3 py-1 text-sm ${active ? "border-brand bg-brand/15 text-brand-ink" : "border-brand-border text-brand-muted hover:text-brand-ink"}`}
              >
                {p.label}
              </Link>
            );
          })}
        </div>
        <form className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1.5 text-sm font-medium text-brand-ink">
            Desde
            <input type="date" name="desde" defaultValue={from} className="h-10 rounded-[var(--radius-brand-sm)] border border-brand-border bg-white px-3 text-sm" />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-brand-ink">
            Hasta
            <input type="date" name="hasta" defaultValue={to} className="h-10 rounded-[var(--radius-brand-sm)] border border-brand-border bg-white px-3 text-sm" />
          </label>
          <Button type="submit" variant="outline">
            Ver
          </Button>
        </form>
      </div>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Ventas", value: formatMoney(report.total), note: `${report.salesCount} venta(s)` },
          { label: "Gastos", value: formatMoney(report.expensesTotal) },
          { label: "Comisiones", value: formatMoney(report.commissions) },
          { label: "Ganancia", value: formatMoney(report.profit), note: "ventas − gastos − comisiones", strong: true },
        ].map((k) => (
          <div key={k.label} className={`rounded-[var(--radius-brand-md)] border p-3 ${k.strong ? "border-brand bg-brand/10" : "border-brand-border bg-white"}`}>
            <dt className="text-xs text-brand-muted">{k.label}</dt>
            <dd className={`text-xl font-bold ${k.strong && report.profit < 0 ? "text-brand-danger" : "text-brand-ink"}`}>{k.value}</dd>
            {k.note && <p className="text-xs text-brand-muted">{k.note}</p>}
          </div>
        ))}
      </dl>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Cómo te pagaron</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-2 text-sm">
              {PAYMENT_METHODS.map((m) => {
                const amount = report.byMethod[m.value] ?? 0;
                const pct = report.total ? Math.round((amount / report.total) * 100) : 0;
                return (
                  <li key={m.value} className="flex flex-col gap-1">
                    <div className="flex justify-between">
                      <span>{m.label}</span>
                      <span className="font-semibold">
                        {formatMoney(amount)} <span className="font-normal text-brand-muted">({pct} %)</span>
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-black/5">
                      <div className="h-2 rounded-full bg-brand" style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-xs text-brand-muted">
              Ticket promedio: {formatMoney(report.averageTicket)}
              {report.discounts > 0 && ` · descuentos: ${formatMoney(report.discounts)}`}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Por barbero</CardTitle>
          </CardHeader>
          <CardContent>
            {report.barberos.length === 0 ? (
              <p className="text-sm text-brand-muted">Sin ventas con barbero asignado en este período.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-brand-muted">
                    <tr>
                      <th scope="col" className="pb-2 font-medium">Barbero</th>
                      <th scope="col" className="pb-2 text-right font-medium">Servicios</th>
                      <th scope="col" className="pb-2 text-right font-medium">Vendido</th>
                      <th scope="col" className="pb-2 text-right font-medium">Comisión</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-border">
                    {report.barberos.map((b) => (
                      <tr key={b.barberoId}>
                        <td className="py-2 text-brand-ink">{b.name}</td>
                        <td className="py-2 text-right">{b.services}</td>
                        <td className="py-2 text-right">{formatMoney(b.servicesAmount + b.productsAmount)}</td>
                        <td className="py-2 text-right font-semibold">{formatMoney(b.commission)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <RankCard title="Servicios más vendidos" rows={report.topServices} />
        <RankCard title="Productos más vendidos" rows={report.topProducts} />
        <RankCard title="Gastos por categoría" rows={report.expensesByCategory} countLabel="gasto(s)" />

        <Card>
          <CardHeader>
            <CardTitle>Día a día</CardTitle>
          </CardHeader>
          <CardContent>
            {report.daily.length === 0 ? (
              <p className="text-sm text-brand-muted">Sin movimientos.</p>
            ) : (
              <ul className="flex flex-col gap-2 text-xs">
                {report.daily.map((d) => (
                  <li key={d.date} className="grid grid-cols-[5rem_1fr] items-center gap-2">
                    <span className="text-brand-muted">{formatIsoDate(d.date).slice(0, 5)}</span>
                    <div className="flex flex-col gap-0.5">
                      <div className="h-2 rounded-full bg-brand" style={{ width: `${(d.total / maxDay) * 100}%` }} title={`Ventas ${formatMoney(d.total)}`} />
                      {d.expenses > 0 && (
                        <div className="h-2 rounded-full bg-brand-danger/60" style={{ width: `${(d.expenses / maxDay) * 100}%` }} title={`Gastos ${formatMoney(d.expenses)}`} />
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 flex gap-4 text-xs text-brand-muted">
              <span className="flex items-center gap-1">
                <span className="h-2 w-4 rounded-full bg-brand" aria-hidden="true" /> Ventas
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-4 rounded-full bg-brand-danger/60" aria-hidden="true" /> Gastos
              </span>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function RankCard({ title, rows, countLabel = "u." }: { title: string; rows: ReportRow[]; countLabel?: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-brand-muted">Sin datos en este período.</p>
        ) : (
          <ol className="flex flex-col divide-y divide-brand-border text-sm">
            {rows.slice(0, 8).map((r) => (
              <li key={r.name} className="flex justify-between gap-3 py-2">
                <span className="min-w-0 truncate text-brand-ink">{r.name}</span>
                <span className="shrink-0">
                  <span className="text-brand-muted">
                    {r.quantity} {countLabel} ·{" "}
                  </span>
                  <span className="font-semibold">{formatMoney(r.amount)}</span>
                </span>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
