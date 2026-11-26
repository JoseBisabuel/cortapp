"use server";

import { revalidatePath } from "next/cache";

import { logActivity } from "@/lib/activity";
import { localToISO } from "@/lib/dates";
import { friendlyDbError } from "@/lib/db-errors";
import { canManageSede, requireManager } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/actions/types";
import { blockSchema, hoursSchema, sedeSchema } from "@/lib/validations/config";

function readSede(formData: FormData) {
  return sedeSchema.safeParse({
    name: formData.get("name") ?? "",
    address: formData.get("address") ?? "",
    phone: formData.get("phone") ?? "",
    whatsapp: formData.get("whatsapp") ?? "",
  });
}

export async function updateSede(
  sedeId: string,
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const profile = await requireManager();
  if (!(await canManageSede(profile, sedeId))) return { error: "No tienes permiso sobre esta sede" };

  const parsed = readSede(formData);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { error } = await supabase
    .from("sedes")
    .update({
      name: parsed.data.name,
      address: parsed.data.address,
      phone: parsed.data.phone,
      whatsapp: parsed.data.whatsapp,
      // Desactivar una sede solo lo hace el dueño.
      ...(profile.role === "owner" ? { is_active: formData.get("isActive") === "on" } : {}),
    })
    .eq("id", sedeId);
  if (error) return { error: friendlyDbError(error, "updateSede", "No se pudo guardar la sede") };

  await logActivity(profile, {
    action: "Actualizó los datos de una sede",
    entity: "sede",
    entityId: sedeId,
    details: parsed.data.name,
    sedeId,
  });
  revalidatePath("/dashboard/sedes");
  revalidatePath(`/dashboard/sedes/${sedeId}`);
  return { ok: true };
}

/**
 * Horario semanal de la sede (barberoId vacío) o de un barbero en esa sede.
 * `blocksJson` es una lista [{weekday, start, end}].
 */
export async function saveHours(
  sedeId: string,
  barberoId: string | null,
  blocksJson: string
): Promise<ActionResult> {
  const profile = await requireManager();
  if (!(await canManageSede(profile, sedeId))) return { error: "No tienes permiso sobre esta sede" };

  let raw: unknown;
  try {
    raw = JSON.parse(blocksJson);
  } catch {
    return { error: "Horario inválido" };
  }
  const parsed = hoursSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Horario inválido" };

  const supabase = await createClient();

  if (barberoId) {
    // El barbero debe trabajar en esa sede.
    const { data: link } = await supabase
      .from("barbero_sedes")
      .select("barbero_id")
      .eq("barbero_id", barberoId)
      .eq("sede_id", sedeId)
      .maybeSingle();
    if (!link) return { error: "Ese barbero no trabaja en esta sede" };
  }

  const { error } = await supabase.rpc("save_weekly_hours", {
    p_sede: sedeId,
    p_barbero: barberoId,
    p_blocks: parsed.data,
  });
  if (error) return { error: friendlyDbError(error, "saveHours", "No se pudo guardar el horario") };

  await logActivity(profile, {
    action: barberoId ? "Cambió el horario de un barbero" : "Cambió el horario de la sede",
    entity: barberoId ? "barbero" : "sede",
    entityId: barberoId ?? sedeId,
    sedeId,
  });
  revalidatePath(`/dashboard/sedes/${sedeId}`);
  return { ok: true };
}

/** Bloquea una franja (vacaciones, festivo...) en toda la sede o para un barbero. */
export async function createBlock(
  sedeId: string,
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const profile = await requireManager();
  if (!(await canManageSede(profile, sedeId))) return { error: "No tienes permiso sobre esta sede" };

  const parsed = blockSchema.safeParse({
    startsAt: formData.get("startsAt") ?? "",
    endsAt: formData.get("endsAt") ?? "",
    reason: formData.get("reason") ?? "",
    barberoId: formData.get("barberoId") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const startsAt = localToISO(parsed.data.startsAt);
  const endsAt = localToISO(parsed.data.endsAt);
  if (!startsAt || !endsAt) return { error: "Fecha u hora inválida" };
  if (endsAt <= startsAt) return { error: "El fin debe ser posterior al inicio" };

  const supabase = await createClient();
  const { error } = await supabase.from("schedule_blocks").insert({
    organization_id: profile.organization_id!,
    sede_id: sedeId,
    barbero_id: parsed.data.barberoId,
    starts_at: startsAt,
    ends_at: endsAt,
    reason: parsed.data.reason,
    created_by: profile.id,
  });
  if (error) {
    return {
      error: friendlyDbError(error, "createBlock", "No se pudo crear el bloqueo", {
        "23503": "Ese barbero no trabaja en esta sede",
      }),
    };
  }

  await logActivity(profile, {
    action: "Creó un bloqueo de agenda",
    entity: "bloqueo",
    details: parsed.data.reason ?? undefined,
    sedeId,
  });
  revalidatePath(`/dashboard/sedes/${sedeId}`);
  return { ok: true };
}

export async function deleteBlock(sedeId: string, blockId: string): Promise<ActionResult> {
  const profile = await requireManager();
  if (!(await canManageSede(profile, sedeId))) return { error: "No tienes permiso sobre esta sede" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("schedule_blocks")
    .delete()
    .eq("id", blockId)
    .eq("sede_id", sedeId);
  if (error) return { error: friendlyDbError(error, "deleteBlock", "No se pudo quitar el bloqueo") };

  await logActivity(profile, { action: "Quitó un bloqueo de agenda", entity: "bloqueo", entityId: blockId, sedeId });
  revalidatePath(`/dashboard/sedes/${sedeId}`);
  return { ok: true };
}
