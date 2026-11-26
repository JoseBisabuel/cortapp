/**
 * WhatsApp en CortApp es GRATIS: se abre un enlace wa.me con el mensaje ya
 * escrito y la persona lo envía desde su propio WhatsApp. No se usa la API de
 * pago de Meta ni librerías no oficiales (violan los términos y bloquean el
 * número).
 */

const NOVASTUDIO_WHATSAPP = "573193034610";

/** Enlace wa.me a un número (se asume Argentina si vienen 10 dígitos). */
export function whatsappLink(phone: string, message: string): string {
  const digits = phone.replace(/\D/g, "");
  const full = digits.length === 10 ? `549${digits}` : digits;
  return `https://wa.me/${full}?text=${encodeURIComponent(message)}`;
}

/** Enlace de contacto a NovaStudio (pie de página de todas las vistas). */
export const NOVASTUDIO_CONTACT_URL = `https://wa.me/${NOVASTUDIO_WHATSAPP}?text=${encodeURIComponent(
  "Hola NovaStudio, quiero información sobre CortApp."
)}`;

/**
 * Punto de extensión: si algún día se contrata un envío automático, se
 * implementa esta interfaz sin tocar la agenda. Hoy solo existe la
 * implementación gratuita basada en enlaces.
 */
export interface NotificationProvider {
  /** Devuelve el enlace (o resultado) para avisar a `phone` con `message`. */
  buildMessageLink(phone: string, message: string): string;
}

export const waLinkProvider: NotificationProvider = {
  buildMessageLink: whatsappLink,
};
