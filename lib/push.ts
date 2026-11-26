import "server-only";

import webpush from "web-push";

import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Notificaciones push GRATIS (estándar Web Push, sin Firebase ni pagos).
 * Llegan al celular o computador donde el personal tocó "Activar avisos",
 * aunque CortApp esté cerrada. Si faltan las llaves VAPID, no se envía nada
 * y la app sigue funcionando igual.
 */

export interface PushMessage {
  title: string;
  body: string;
  /** Página que se abre al tocar el aviso. */
  url: string;
  /** Avisos con la misma etiqueta se reemplazan en vez de amontonarse. */
  tag?: string;
}

let configured: boolean | null = null;

function configure(): boolean {
  if (configured !== null) return configured;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) {
    configured = false;
    return false;
  }
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "https://cortapp-phi.vercel.app", publicKey, privateKey);
  configured = true;
  return true;
}

/**
 * Envía el aviso al dueño de la barbería y, si se indica, a un barbero.
 * Nunca lanza error: un aviso que falla no debe romper una reserva.
 */
export async function notifyStaff(
  organizationId: string,
  message: PushMessage,
  options: { barberoId?: string | null; ownersOnly?: boolean } = {}
): Promise<void> {
  if (!configure()) return;
  try {
    const admin = createAdminClient();
    const { data: staff } = await admin
      .from("profiles")
      .select("id, role")
      .eq("organization_id", organizationId)
      .eq("is_active", true)
      .in("role", ["owner", "barbero"]);

    const recipients = (staff ?? [])
      .filter((p) => p.role === "owner" || (!options.ownersOnly && p.id === options.barberoId))
      .map((p) => p.id);
    if (recipients.length === 0) return;

    const { data: subscriptions } = await admin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .in("user_id", recipients);
    if (!subscriptions || subscriptions.length === 0) return;

    const payload = JSON.stringify(message);
    const expired: string[] = [];
    await Promise.all(
      subscriptions.map(async (sub) => {
        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
            payload,
            { TTL: 60 * 60 * 12, urgency: "high" }
          );
        } catch (error) {
          const status = (error as { statusCode?: number }).statusCode;
          // 404/410: el dispositivo ya no existe o quitó el permiso.
          if (status === 404 || status === 410) expired.push(sub.id);
          else console.error("[notifyStaff]", status, (error as Error).message);
        }
      })
    );
    if (expired.length > 0) await admin.from("push_subscriptions").delete().in("id", expired);
  } catch (error) {
    console.error("[notifyStaff]", error);
  }
}
