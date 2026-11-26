/**
 * Toda la lógica de agenda trabaja en America/Argentina/Buenos_Aires (UTC-3, sin horario de
 * verano). En la base las fechas se guardan en UTC (timestamptz); aquí se
 * centraliza cómo se muestran.
 */
export const TIME_ZONE = "America/Argentina/Buenos_Aires";

/** Desfase fijo de la hora local respecto de UTC (Argentina no tiene horario de verano). */
export const LOCAL_UTC_OFFSET = "-03:00";

export function formatDateTime(value: string | Date): string {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: TIME_ZONE,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(typeof value === "string" ? new Date(value) : value);
}

export function formatDate(value: string | Date): string {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: TIME_ZONE,
    dateStyle: "medium",
  }).format(typeof value === "string" ? new Date(value) : value);
}

/** Días de la semana en formato ISO: 1 = lunes ... 7 = domingo. */
export const WEEKDAYS = [
  { value: 1, label: "Lunes" },
  { value: 2, label: "Martes" },
  { value: 3, label: "Miércoles" },
  { value: 4, label: "Jueves" },
  { value: 5, label: "Viernes" },
  { value: 6, label: "Sábado" },
  { value: 7, label: "Domingo" },
] as const;

/**
 * Convierte el valor de un <input type="datetime-local"> (hora de Argentina)
 * a un instante ISO en UTC. Argentina no tiene horario de verano: siempre -03:00.
 */
export function localToISO(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00${LOCAL_UTC_OFFSET}`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** Instante ISO → valor para <input type="datetime-local"> en hora de Argentina. */
export function isoToLocalInput(iso: string): string {
  const date = new Date(new Date(iso).getTime() - 3 * 60 * 60 * 1000);
  return date.toISOString().slice(0, 16);
}

/** "sábado, 22 de noviembre" (hora de Argentina). */
export function formatLongDate(value: string | Date): string {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(typeof value === "string" ? new Date(value) : value);
}

/** "3:30 p. m." (hora de Argentina). */
export function formatTime(value: string | Date): string {
  const parts = new Intl.DateTimeFormat("es-AR", {
    timeZone: TIME_ZONE,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(typeof value === "string" ? new Date(value) : value);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const period = get("dayPeriod").toLowerCase().includes("p") ? "p. m." : "a. m.";
  return `${get("hour")}:${get("minute")} ${period}`;
}

/** Minutos desde la medianoche → "9:00 a. m.". */
export function formatMinutesOfDay(total: number): string {
  const hours24 = Math.floor(total / 60) % 24;
  const minutes = total % 60;
  const period = hours24 >= 12 ? "p. m." : "a. m.";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${String(minutes).padStart(2, "0")} ${period}`;
}

/** Pesos argentinos sin decimales: $ 25.000 */
export function formatMoney(amount: number): string {
  return `$ ${Math.round(amount).toLocaleString("es-AR")}`;
}

/** "26/11/2026 14:30" (hora de Argentina), para comprobantes. */
export function formatReceiptDateTime(value: string | Date): string {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(typeof value === "string" ? new Date(value) : value);
}

/** "2026-11-26" → "26/11/2026" (sin cambiar de zona horaria). */
export function formatIsoDate(value: string): string {
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}
