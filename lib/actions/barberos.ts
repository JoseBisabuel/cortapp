"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { logActivity } from "@/lib/activity";
import { friendlyDbError } from "@/lib/db-errors";
import { requireManager } from "@/lib/permissions";
import { createAdminClient } from "@/lib/supabase/admin";
import { validImageUrl } from "@/lib/storage";
import { createUserWithProfile } from "@/lib/users";
import type { ActionResult } from "@/lib/actions/types";
import type { Profile } from "@/lib/supabase/types";
import {
  barberoCreateSchema,
  barberoUpdateSchema,
  passwordChangeSchema,
} from "@/lib/validations/config";

type Manager = Profile & { organization_id: string };

/**
 * Comprueba que el barbero sea de esta barbería y que quien pide pueda
 * gestionarlo: el dueño a cualquiera; el admin de sede solo a los de su sede.
 */
async function loadManagedBarbero(manager: Manager, barberoId: string) {
  const admin = createAdminClient();
  const { data: barbero } = await admin
    .from("profiles")
    .select("id, username, full_name")
    .eq("id", barberoId)
    .eq("organization_id", manager.organization_id)
    .eq("role", "barbero")
    .maybeSingle();
  if (!barbero) return null;

  if (manager.role === "admin_sede") {
    const { data: link } = await admin
      .from("barbero_sedes")
      .select("barbero_id")
      .eq("barbero_id", barberoId)
      .eq("sede_id", manager.sede_id!)
      .maybeSingle();
    if (!link) return null;
  }
  return barbero;
}

/** Sedes de la barbería que el usuario puede asignar a un barbero. */
async function assignableSedeIds(manager: Manager, requested: string[]): Promise<string[]> {
  if (manager.role === "admin_sede") return manager.sede_id ? [manager.sede_id] : [];
  const admin = createAdminClient();
  const { data } = await admin
    .from("sedes")
    .select("id")
    .eq("organization_id", manager.organization_id)
    .in("id", requested);
  return (data ?? []).map((s) => s.id);
}

export async function createBarbero(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const manager = await requireManager();

  const parsed = barberoCreateSchema.safeParse({
    fullName: formData.get("fullName") ?? "",
    username: formData.get("username") ?? "",
    password: formData.get("password") ?? "",
    bio: formData.get("bio") ?? "",
    specialties: formData.get("specialties") ?? "",
    // El admin de sede solo crea barberos para su propia sede.
    sedeIds:
      manager.role === "admin_sede" && manager.sede_id
        ? [manager.sede_id]
        : formData.getAll("sedeIds").map(String),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const sedeIds = await assignableSedeIds(manager, parsed.data.sedeIds);
  if (sedeIds.length === 0) return { error: "Elige al menos una sede válida" };

  const created = await createUserWithProfile({
    organizationId: manager.organization_id,
    username: parsed.data.username,
    fullName: parsed.data.fullName,
    password: parsed.data.password,
    role: "barbero",
  });
  if ("error" in created) return { error: created.error };

  const admin = createAdminClient();
  const { error: detailsError } = await admin
    .from("profiles")
    .update({
      bio: parsed.data.bio,
      specialties: parsed.data.specialties,
      avatar_url: validImageUrl(formData.get("avatarUrl"), manager.organization_id),
    })
    .eq("id", created.userId);
  if (detailsError) console.error("[createBarbero:details]", detailsError);

  const { error: linkError } = await admin.from("barbero_sedes").insert(
    sedeIds.map((sede_id) => ({
      barbero_id: created.userId,
      sede_id,
      organization_id: manager.organization_id,
    }))
  );
  if (linkError) {
    // Sin sedes el barbero no sirve: se deshace para no dejar un usuario suelto.
    await admin.auth.admin.deleteUser(created.userId);
    return { error: friendlyDbError(linkError, "createBarbero:sedes", "No se pudo asignar la sede") };
  }

  await logActivity(manager, {
    action: "Creó un barbero",
    entity: "barbero",
    entityId: created.userId,
    details: `${parsed.data.fullName} (${parsed.data.username})`,
    sedeId: manager.role === "admin_sede" ? manager.sede_id : sedeIds[0],
  });
  revalidatePath("/dashboard/barberos");
  redirect(`/dashboard/barberos/${created.userId}`);
}

export async function updateBarbero(
  barberoId: string,
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const manager = await requireManager();
  const barbero = await loadManagedBarbero(manager, barberoId);
  if (!barbero) return { error: "Barbero no encontrado" };

  const parsed = barberoUpdateSchema.safeParse({
    fullName: formData.get("fullName") ?? "",
    bio: formData.get("bio") ?? "",
    specialties: formData.get("specialties") ?? "",
    isActive: formData.get("isActive") === "on",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const admin = createAdminClient();
  const { error } = await admin
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      bio: parsed.data.bio,
      specialties: parsed.data.specialties,
      is_active: parsed.data.isActive,
      avatar_url: validImageUrl(formData.get("avatarUrl"), manager.organization_id),
    })
    .eq("id", barberoId);
  if (error) return { error: friendlyDbError(error, "updateBarbero", "No se pudo guardar el barbero") };

  await logActivity(manager, {
    action: parsed.data.isActive ? "Actualizó un barbero" : "Desactivó un barbero",
    entity: "barbero",
    entityId: barberoId,
    details: barbero.username,
  });
  revalidatePath("/dashboard/barberos");
  revalidatePath(`/dashboard/barberos/${barberoId}`);
  return { ok: true };
}

/**
 * Sedes donde trabaja el barbero. El dueño las define todas; el admin de sede
 * solo puede sumar o quitar su propia sede.
 */
export async function setBarberoSedes(
  barberoId: string,
  sedeIds: string[]
): Promise<ActionResult> {
  const manager = await requireManager();
  const barbero = await loadManagedBarbero(manager, barberoId);
  if (!barbero) return { error: "Barbero no encontrado" };

  const admin = createAdminClient();
  const { data: current } = await admin
    .from("barbero_sedes")
    .select("sede_id")
    .eq("barbero_id", barberoId);
  const currentIds = (current ?? []).map((c) => c.sede_id);

  const allowed = await assignableSedeIds(manager, sedeIds);
  // Para el admin de sede, "allowed" es solo su sede: lo demás se conserva igual.
  const finalIds =
    manager.role === "admin_sede"
      ? [
          ...currentIds.filter((id) => id !== manager.sede_id),
          ...(sedeIds.includes(manager.sede_id!) ? allowed : []),
        ]
      : allowed;

  if (finalIds.length === 0) return { error: "El barbero debe trabajar al menos en una sede" };

  const toAdd = finalIds.filter((id) => !currentIds.includes(id));
  const toRemove = currentIds.filter((id) => !finalIds.includes(id));

  if (toRemove.length > 0) {
    const { error } = await admin
      .from("barbero_sedes")
      .delete()
      .eq("barbero_id", barberoId)
      .in("sede_id", toRemove);
    if (error) return { error: friendlyDbError(error, "setBarberoSedes:remove", "No se pudieron quitar las sedes") };
    // Su horario propio en las sedes que deja ya no aplica.
    await admin.from("weekly_hours").delete().eq("barbero_id", barberoId).in("sede_id", toRemove);
  }
  if (toAdd.length > 0) {
    const { error } = await admin.from("barbero_sedes").insert(
      toAdd.map((sede_id) => ({
        barbero_id: barberoId,
        sede_id,
        organization_id: manager.organization_id,
      }))
    );
    if (error) return { error: friendlyDbError(error, "setBarberoSedes:add", "No se pudieron asignar las sedes") };
  }

  await logActivity(manager, {
    action: "Cambió las sedes de un barbero",
    entity: "barbero",
    entityId: barberoId,
    details: barbero.username,
  });
  revalidatePath(`/dashboard/barberos/${barberoId}`);
  return { ok: true };
}

/** El dueño o el admin de sede cambia la contraseña de un barbero de su alcance. */
export async function setBarberoPassword(
  barberoId: string,
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const manager = await requireManager();
  const barbero = await loadManagedBarbero(manager, barberoId);
  if (!barbero) return { error: "Barbero no encontrado" };

  const parsed = passwordChangeSchema.safeParse({ password: formData.get("password") ?? "" });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(barberoId, { password: parsed.data.password });
  if (error) {
    console.error("[setBarberoPassword]", error);
    return { error: "No se pudo cambiar la contraseña" };
  }

  await logActivity(manager, {
    action: "Cambió la contraseña de un barbero",
    entity: "barbero",
    entityId: barberoId,
    details: barbero.username,
  });
  return { ok: true };
}
