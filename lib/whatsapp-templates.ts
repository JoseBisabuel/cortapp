import { formatMoney, formatLongDate, formatTime } from "@/lib/dates";

/**
 * Mensaje que el cliente envía a la barbería por WhatsApp al agendar (enlace
 * wa.me, gratis). El dueño puede cambiarlo; estas variables se reemplazan:
 * {barberia} {nombre} {servicio} {precio} {fecha} {hora} {barbero} {sede} {enlace}
 */
export const DEFAULT_WHATSAPP_TEMPLATE = `¡Hola! Acabo de agendar en {barberia} 💈
👤 {nombre}
✂️ {servicio} – {precio}
📅 {fecha}
🕒 {hora}
💈 Barbero: {barbero}
Ver / cancelar: {enlace}`;

export const WHATSAPP_VARIABLES = [
  "{barberia}",
  "{nombre}",
  "{servicio}",
  "{precio}",
  "{fecha}",
  "{hora}",
  "{barbero}",
  "{sede}",
  "{enlace}",
] as const;

export interface AppointmentMessageData {
  organizationName: string;
  sedeName: string;
  clientName: string;
  serviceName: string;
  price: number;
  startsAt: string;
  barberoName: string;
  link: string;
}

export function renderWhatsappTemplate(template: string | null, data: AppointmentMessageData): string {
  const values: Record<string, string> = {
    barberia: data.organizationName,
    nombre: data.clientName,
    servicio: data.serviceName,
    precio: formatMoney(data.price),
    fecha: formatLongDate(data.startsAt),
    hora: formatTime(data.startsAt),
    barbero: data.barberoName,
    sede: data.sedeName,
    enlace: data.link,
  };
  return (template?.trim() ? template : DEFAULT_WHATSAPP_TEMPLATE).replace(
    /\{(\w+)\}/g,
    (match, key: string) => values[key] ?? match
  );
}
