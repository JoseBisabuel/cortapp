/**
 * Celulares argentinos. Se guardan siempre en formato E.164 con el 9 de los
 * móviles: +549 + código de área y número (10 dígitos en total).
 * Acepta como los escribe la gente: 3456 54-4511, 03456 15 544511,
 * +54 9 3456 544511, 549 3456 544511, 0054 9 3456 544511...
 */

/** Devuelve +549XXXXXXXXXX o null si no es un celular argentino válido. */
export function normalizeMobile(input: string): string | null {
  let digits = input.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("54")) {
    digits = digits.slice(2);
    if (digits.startsWith("9")) digits = digits.slice(1);
  }
  if (digits.startsWith("0")) digits = digits.slice(1);
  // Formato antiguo con "15" después del código de área (2 a 4 dígitos).
  if (digits.length === 12) {
    for (const area of [2, 3, 4]) {
      if (digits.slice(area, area + 2) === "15") {
        digits = digits.slice(0, area) + digits.slice(area + 2);
        break;
      }
    }
  }
  // Códigos de área argentinos: 11 (AMBA) o empiezan por 2 o 3.
  if (!/^(11\d{8}|[23]\d{9})$/.test(digits)) return null;
  return `+549${digits}`;
}

export const MOBILE_ERROR = "Escribe un celular argentino válido (código de área y número, 10 dígitos)";

/** Formato legible a partir de +549XXXXXXXXXX: +54 9 3456 544511. */
export function formatMobile(e164: string): string {
  const national = e164.replace(/\D/g, "").slice(-10);
  return `+54 9 ${national}`;
}
