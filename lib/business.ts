/** Constantes y cálculos del negocio (puros: se pueden probar). */

export const PAYMENT_METHODS = [
  { value: "efectivo", label: "Efectivo" },
  { value: "transferencia", label: "Transferencia" },
  { value: "tarjeta", label: "Tarjeta" },
  { value: "mercadopago", label: "Mercado Pago" },
] as const;

export type PaymentMethodValue = (typeof PAYMENT_METHODS)[number]["value"];

export const PAYMENT_LABEL: Record<string, string> = Object.fromEntries(PAYMENT_METHODS.map((m) => [m.value, m.label]));

export const EXPENSE_CATEGORIES = [
  "Alquiler",
  "Luz, agua e internet",
  "Productos e insumos",
  "Herramientas",
  "Sueldos",
  "Comisiones",
  "Impuestos",
  "Publicidad",
  "Otros",
] as const;

/** Comisión de una línea: porcentaje del total de la línea o valor fijo por unidad. */
export function commissionFor(mode: "porcentaje" | "fijo", value: number, unitPrice: number, quantity: number): number {
  if (value <= 0) return 0;
  return Math.round(mode === "fijo" ? value * quantity : (unitPrice * quantity * value) / 100);
}

/** Efectivo que debería haber en la caja al cerrar. */
export function expectedCash(opening: number, cashSales: number, cashExpenses: number): number {
  return opening + cashSales - cashExpenses;
}
