"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { logActivity } from "@/lib/activity";
import { friendlyDbError } from "@/lib/db-errors";
import { requireOwner } from "@/lib/permissions";
import { validImageUrl } from "@/lib/storage";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ActionResult } from "@/lib/actions/types";

/**
 * "Yo también atiendo": el dueño aparece como un barbero más en la reserva y
 * en la agenda, sin crear otra cuenta.
 */
export async function setOwnerAttends(attends: boolean): Promise<ActionResult> {
  const owner = await requireOwner();
  const admin = createAdminClient();

  const { data: sede } = await admin
    .from("sedes")
    .select("id")
    .eq("organization_id", owner.organization_id)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (!sede) return { error: "Primero configura tu sede" };

  if (attends) {
    const { error } = await admin.from("profiles").update({ attends: true }).eq("id", owner.id);
    if (error) return { error: friendlyDbError(error, "setOwnerAttends:on", "No se pudo activar") };
    await admin
      .from("barbero_sedes")
      .upsert({ barbero_id: owner.id, sede_id: sede.id, organization_id: owner.organization_id }, { ignoreDuplicates: true });
  } else {
    // No se puede dejar de atender con citas pendientes a su nombre.
    const { count } = await admin
      .from("appointments")
      .select("id", { count: "exact", head: true })
      .eq("barbero_id", owner.id)
      .eq("status", "agendada")
      .gte("ends_at", new Date().toISOString());
    if ((count ?? 0) > 0) {
      return { error: `Tienes ${count} cita(s) pendientes a tu nombre. Atiéndelas, cancélalas o pásalas a otro barbero primero.` };
    }
    const { error } = await admin.from("profiles").update({ attends: false }).eq("id", owner.id);
    if (error) return { error: friendlyDbError(error, "setOwnerAttends:off", "No se pudo desactivar") };
    await admin.from("barbero_sedes").delete().eq("barbero_id", owner.id);
    await admin.from("barbero_services").delete().eq("barbero_id", owner.id);
    await admin.from("weekly_hours").delete().eq("barbero_id", owner.id);
  }

  await logActivity(owner, {
    action: attends ? "Activó «Yo también atiendo»" : "Desactivó «Yo también atiendo»",
    entity: "barbero",
    entityId: owner.id,
  });
  revalidatePath("/dashboard/barberos");
  revalidatePath("/[slug]", "page");
  return { ok: true };
}

const ownerProfileSchema = z.object({
  bio: z.string().trim().max(300, "Máximo 300 caracteres").transform((v) => (v === "" ? null : v)),
  specialties: z.string().trim().max(200, "Máximo 200 caracteres").transform((v) => (v === "" ? null : v)),
});

/** Foto, biografía y especialidades del dueño cuando también atiende. */
export async function updateOwnerProviderProfile(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const owner = await requireOwner();
  const parsed = ownerProfileSchema.safeParse({
    bio: formData.get("bio") ?? "",
    specialties: formData.get("specialties") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const admin = createAdminClient();
  const { error } = await admin
    .from("profiles")
    .update({
      bio: parsed.data.bio,
      specialties: parsed.data.specialties,
      avatar_url: validImageUrl(formData.get("avatarUrl"), owner.organization_id),
    })
    .eq("id", owner.id);
  if (error) return { error: friendlyDbError(error, "updateOwnerProviderProfile", "No se pudo guardar") };

  await logActivity(owner, { action: "Actualizó su perfil de barbero", entity: "barbero", entityId: owner.id });
  revalidatePath("/dashboard/barberos");
  revalidatePath("/[slug]", "page");
  return { ok: true };
}
