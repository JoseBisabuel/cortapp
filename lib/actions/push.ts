"use server";

import { z } from "zod";

import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/actions/types";

const subscriptionSchema = z.object({
  endpoint: z.string().url().max(1000).startsWith("https://"),
  keys: z.object({
    p256dh: z.string().min(10).max(200),
    auth: z.string().min(4).max(100),
  }),
});

/** Guarda el dispositivo actual para recibir avisos (dueño o barbero). */
export async function savePushSubscription(input: unknown, userAgent: string): Promise<ActionResult> {
  const profile = await requireProfile();
  if (profile.role !== "owner" && profile.role !== "barbero") return { error: "Los avisos son para el personal" };

  const parsed = subscriptionSchema.safeParse(input);
  if (!parsed.success) return { error: "El navegador devolvió una suscripción inválida" };

  const supabase = await createClient();
  // Si el dispositivo ya estaba registrado (por ejemplo, con otro usuario), se reemplaza.
  await supabase.from("push_subscriptions").delete().eq("endpoint", parsed.data.endpoint);
  const { error } = await supabase.from("push_subscriptions").insert({
    user_id: profile.id,
    organization_id: profile.organization_id,
    endpoint: parsed.data.endpoint,
    p256dh: parsed.data.keys.p256dh,
    auth: parsed.data.keys.auth,
    user_agent: userAgent.slice(0, 300),
  });
  if (error) {
    console.error("[savePushSubscription]", error);
    return { error: "No se pudo activar los avisos en este dispositivo" };
  }
  return { ok: true };
}

export async function deletePushSubscription(endpoint: string): Promise<ActionResult> {
  await requireProfile();
  const supabase = await createClient();
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint.slice(0, 1000));
  return { ok: true };
}
