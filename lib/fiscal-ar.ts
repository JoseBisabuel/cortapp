/**
 * Datos fiscales de Argentina para el comprobante impreso. CortApp emite
 * comprobantes NO fiscales (letra X); la factura electrónica de ARCA (con
 * CAE y QR) es otra etapa.
 */

/** Condiciones frente al IVA del emisor. */
export const IVA_CONDITIONS_EMISOR = [
  "Responsable Inscripto",
  "Monotributista",
  "Exento",
  "IVA no alcanzado",
] as const;

/** Condiciones frente al IVA del cliente (receptor). */
export const IVA_CONDITIONS_CLIENTE = [
  "Consumidor Final",
  "Responsable Inscripto",
  "Monotributista",
  "Exento",
] as const;

export const DOC_TYPES = ["DNI", "CUIT", "CUIL"] as const;

/** Leyenda obligatoria de un comprobante que no es factura. */
export const NOT_INVOICE_LEGEND = "DOCUMENTO NO VÁLIDO COMO FACTURA";

/** Solo los dígitos de un CUIT/CUIL. */
export function cuitDigits(value: string): string {
  return value.replace(/\D/g, "");
}

/** CUIT/CUIL válido: 11 dígitos con dígito verificador correcto. */
export function isValidCuit(value: string): boolean {
  const digits = cuitDigits(value);
  if (!/^\d{11}$/.test(digits)) return false;
  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const sum = weights.reduce((acc, w, i) => acc + w * Number(digits[i]), 0);
  const mod = 11 - (sum % 11);
  const check = mod === 11 ? 0 : mod === 10 ? 9 : mod;
  return check === Number(digits[10]);
}

/** 20123456786 → 20-12345678-6 */
export function formatCuit(value: string): string {
  const d = cuitDigits(value);
  return d.length === 11 ? `${d.slice(0, 2)}-${d.slice(2, 10)}-${d.slice(10)}` : value;
}

/** Número de comprobante argentino: punto de venta (5) - número (8). */
export function receiptNumber(pointOfSale: number, number: number): string {
  return `${String(pointOfSale).padStart(5, "0")}-${String(number).padStart(8, "0")}`;
}
