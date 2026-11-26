import { addDaysToDate, isoWeekday } from "./availability.ts";

/** Períodos rápidos de los informes (fechas locales "YYYY-MM-DD"). */

const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

export function monthStart(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

export function monthEnd(date: string): string {
  const [y, m] = date.split("-").map(Number);
  const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
  return addDaysToDate(next, -1);
}

export function presets(today: string) {
  const weekStart = addDaysToDate(today, 1 - isoWeekday(today));
  const lastMonthDay = addDaysToDate(monthStart(today), -1);
  return [
    { key: "hoy", label: "Hoy", from: today, to: today },
    { key: "semana", label: "Esta semana", from: weekStart, to: today },
    { key: "mes", label: "Este mes", from: monthStart(today), to: today },
    { key: "mes-anterior", label: "Mes anterior", from: monthStart(lastMonthDay), to: lastMonthDay },
  ];
}

/** Rango pedido en la dirección, con límites sensatos (máx. 1 año). */
export function resolveRange(params: { desde?: unknown; hasta?: unknown }, today: string): { from: string; to: string } {
  let from = isDate(params.desde) ? params.desde : monthStart(today);
  let to = isDate(params.hasta) ? params.hasta : today;
  if (from > to) [from, to] = [to, from];
  if (addDaysToDate(from, 366) < to) from = addDaysToDate(to, -366);
  return { from, to };
}
