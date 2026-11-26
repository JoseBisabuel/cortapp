import { todayLocal } from "@/lib/agenda-data";
import { requireBusinessPage } from "@/lib/business-admin";
import { PAYMENT_LABEL } from "@/lib/business";
import { formatIsoDate, formatMoney } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { CajaNav } from "@/components/negocio/caja-nav";
import { DeleteExpenseButton, ExpenseForm } from "@/components/negocio/expense-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function GastosPage() {
  const owner = await requireBusinessPage("gastos_informes");
  const supabase = await createClient();
  const { data: expenses } = await supabase
    .from("expenses")
    .select("*")
    .eq("organization_id", owner.organization_id)
    .order("spent_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(60);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-brand-ink">Caja</h1>
        <p className="text-sm text-brand-muted">Lo que sale de la barbería: alquiler, insumos, sueldos… Los gastos en efectivo se restan en el cierre de caja.</p>
      </div>
      <CajaNav active="gastos" showExpenses />

      <Card>
        <CardHeader>
          <CardTitle>Nuevo gasto</CardTitle>
        </CardHeader>
        <CardContent>
          <ExpenseForm organizationId={owner.organization_id} defaultDate={todayLocal()} />
        </CardContent>
      </Card>

      {(expenses ?? []).length === 0 ? (
        <p className="text-center text-sm text-brand-muted">Aún no registraste gastos.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-brand-border rounded-[var(--radius-brand-md)] border border-brand-border bg-white">
          {(expenses ?? []).map((e) => (
            <li key={e.id} className="flex items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-brand-ink">
                  {e.category}
                  {e.description && <span className="font-normal text-brand-muted"> · {e.description}</span>}
                </p>
                <p className="text-xs text-brand-muted">
                  {formatIsoDate(e.spent_on)} · {PAYMENT_LABEL[e.method]}
                  {e.receipt_url && (
                    <>
                      {" · "}
                      <a href={e.receipt_url} target="_blank" rel="noopener noreferrer" className="underline">
                        ver recibo
                      </a>
                    </>
                  )}
                </p>
              </div>
              <span className="font-semibold text-brand-ink">{formatMoney(e.amount)}</span>
              <DeleteExpenseButton expenseId={e.id} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
