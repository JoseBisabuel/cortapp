import "server-only";

import { addDaysToDate } from "@/lib/availability";
import { LOCAL_UTC_OFFSET } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

/** Lecturas del negocio (solo el dueño, por RLS). Las ventas anuladas no suman. */

const dayRange = (from: string, to: string) => ({
  start: new Date(`${from}T00:00:00${LOCAL_UTC_OFFSET}`).toISOString(),
  end: new Date(`${addDaysToDate(to, 1)}T00:00:00${LOCAL_UTC_OFFSET}`).toISOString(),
});

export interface DaySummary {
  salesCount: number;
  total: number;
  byMethod: Record<string, number>;
  expensesTotal: number;
  expensesByMethod: Record<string, number>;
}

export async function getDaySummary(organizationId: string, date: string): Promise<DaySummary> {
  const supabase = await createClient();
  const { start, end } = dayRange(date, date);
  const [{ data: sales }, { data: expenses }] = await Promise.all([
    supabase
      .from("sales")
      .select("id, total, sale_payments(method, amount)")
      .eq("organization_id", organizationId)
      .eq("status", "pagada")
      .gte("created_at", start)
      .lt("created_at", end),
    supabase.from("expenses").select("amount, method").eq("organization_id", organizationId).eq("spent_on", date),
  ]);

  const byMethod: Record<string, number> = {};
  for (const sale of (sales ?? []) as unknown as { total: number; sale_payments: { method: string; amount: number }[] }[]) {
    for (const p of sale.sale_payments ?? []) byMethod[p.method] = (byMethod[p.method] ?? 0) + p.amount;
  }
  const expensesByMethod: Record<string, number> = {};
  for (const e of expenses ?? []) expensesByMethod[e.method] = (expensesByMethod[e.method] ?? 0) + e.amount;

  return {
    salesCount: (sales ?? []).length,
    total: (sales ?? []).reduce((sum, s) => sum + s.total, 0),
    byMethod,
    expensesTotal: (expenses ?? []).reduce((sum, e) => sum + e.amount, 0),
    expensesByMethod,
  };
}

export interface ReportRow {
  name: string;
  quantity: number;
  amount: number;
}

export interface BarberoReport {
  barberoId: string;
  name: string;
  services: number;
  servicesAmount: number;
  productsAmount: number;
  commission: number;
}

export interface Report {
  from: string;
  to: string;
  salesCount: number;
  gross: number;
  discounts: number;
  total: number;
  byMethod: Record<string, number>;
  expensesTotal: number;
  expensesByCategory: ReportRow[];
  commissions: number;
  profit: number;
  averageTicket: number;
  topServices: ReportRow[];
  topProducts: ReportRow[];
  barberos: BarberoReport[];
  daily: { date: string; total: number; expenses: number }[];
  sales: { number: number; date: string; customer: string; total: number; methods: string }[];
  expenses: { date: string; category: string; description: string; method: string; amount: number }[];
}

type SaleRow = {
  number: number;
  created_at: string;
  customer_name: string | null;
  subtotal: number;
  discount: number;
  total: number;
  client_id: string | null;
  sale_items: { kind: string; name: string; unit_price: number; quantity: number; barbero_id: string | null; commission: number }[];
  sale_payments: { method: string; amount: number }[];
};

export async function getReport(organizationId: string, from: string, to: string): Promise<Report> {
  const supabase = await createClient();
  const { start, end } = dayRange(from, to);
  const [{ data: salesRaw }, { data: expenses }] = await Promise.all([
    supabase
      .from("sales")
      .select("number, created_at, customer_name, subtotal, discount, total, client_id, sale_items(kind, name, unit_price, quantity, barbero_id, commission), sale_payments(method, amount)")
      .eq("organization_id", organizationId)
      .eq("status", "pagada")
      .gte("created_at", start)
      .lt("created_at", end)
      .order("created_at")
      .limit(5000),
    supabase
      .from("expenses")
      .select("spent_on, category, description, method, amount")
      .eq("organization_id", organizationId)
      .gte("spent_on", from)
      .lte("spent_on", to)
      .order("spent_on"),
  ]);
  const sales = (salesRaw ?? []) as unknown as SaleRow[];

  const clientIds = [...new Set(sales.map((s) => s.client_id).filter((id): id is string => Boolean(id)))];
  const barberoIds = [...new Set(sales.flatMap((s) => s.sale_items.map((i) => i.barbero_id)).filter((id): id is string => Boolean(id)))];
  const [{ data: clients }, { data: barberos }] = await Promise.all([
    clientIds.length ? supabase.from("clients").select("id, full_name").in("id", clientIds) : Promise.resolve({ data: [] }),
    barberoIds.length ? supabase.from("profiles").select("id, full_name").in("id", barberoIds) : Promise.resolve({ data: [] }),
  ]);
  const clientName = new Map((clients ?? []).map((c) => [c.id, c.full_name]));
  const barberoName = new Map((barberos ?? []).map((b) => [b.id, b.full_name]));

  const localDate = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date(iso));

  const byMethod: Record<string, number> = {};
  const services = new Map<string, ReportRow>();
  const products = new Map<string, ReportRow>();
  const perBarbero = new Map<string, BarberoReport>();
  const daily = new Map<string, { total: number; expenses: number }>();
  let commissions = 0;

  for (const sale of sales) {
    for (const p of sale.sale_payments) byMethod[p.method] = (byMethod[p.method] ?? 0) + p.amount;
    const day = localDate(sale.created_at);
    const d = daily.get(day) ?? { total: 0, expenses: 0 };
    d.total += sale.total;
    daily.set(day, d);

    for (const item of sale.sale_items) {
      const amount = item.unit_price * item.quantity;
      const target = item.kind === "servicio" ? services : products;
      const row = target.get(item.name) ?? { name: item.name, quantity: 0, amount: 0 };
      row.quantity += item.quantity;
      row.amount += amount;
      target.set(item.name, row);
      commissions += item.commission;
      if (item.barbero_id) {
        const b = perBarbero.get(item.barbero_id) ?? {
          barberoId: item.barbero_id,
          name: barberoName.get(item.barbero_id) ?? "Barbero",
          services: 0,
          servicesAmount: 0,
          productsAmount: 0,
          commission: 0,
        };
        if (item.kind === "servicio") {
          b.services += item.quantity;
          b.servicesAmount += amount;
        } else {
          b.productsAmount += amount;
        }
        b.commission += item.commission;
        perBarbero.set(item.barbero_id, b);
      }
    }
  }

  const expensesByCategory = new Map<string, ReportRow>();
  for (const e of expenses ?? []) {
    const row = expensesByCategory.get(e.category) ?? { name: e.category, quantity: 0, amount: 0 };
    row.quantity += 1;
    row.amount += e.amount;
    expensesByCategory.set(e.category, row);
    const d = daily.get(e.spent_on) ?? { total: 0, expenses: 0 };
    d.expenses += e.amount;
    daily.set(e.spent_on, d);
  }

  const total = sales.reduce((sum, s) => sum + s.total, 0);
  const expensesTotal = (expenses ?? []).reduce((sum, e) => sum + e.amount, 0);
  const byAmount = (a: ReportRow, b: ReportRow) => b.amount - a.amount;

  return {
    from,
    to,
    salesCount: sales.length,
    gross: sales.reduce((sum, s) => sum + s.subtotal, 0),
    discounts: sales.reduce((sum, s) => sum + s.discount, 0),
    total,
    byMethod,
    expensesTotal,
    expensesByCategory: [...expensesByCategory.values()].sort(byAmount),
    commissions,
    profit: total - expensesTotal - commissions,
    averageTicket: sales.length ? Math.round(total / sales.length) : 0,
    topServices: [...services.values()].sort(byAmount),
    topProducts: [...products.values()].sort(byAmount),
    barberos: [...perBarbero.values()].sort((a, b) => b.servicesAmount + b.productsAmount - (a.servicesAmount + a.productsAmount)),
    daily: [...daily.entries()].map(([date, v]) => ({ date, ...v })).sort((a, b) => a.date.localeCompare(b.date)),
    sales: sales.map((s) => ({
      number: s.number,
      date: s.created_at,
      customer: s.customer_name ?? (s.client_id ? clientName.get(s.client_id) ?? "" : "") ?? "",
      total: s.total,
      methods: s.sale_payments.map((p) => p.method).join(", "),
    })),
    expenses: (expenses ?? []).map((e) => ({
      date: e.spent_on,
      category: e.category,
      description: e.description ?? "",
      method: e.method,
      amount: e.amount,
    })),
  };
}
