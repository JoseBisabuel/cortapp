"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { logActivity } from "@/lib/activity";
import { friendlyDbError } from "@/lib/db-errors";
import { requireOwner } from "@/lib/permissions";
import { isPublicModuleEnabled } from "@/lib/public-modules";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ActionResult } from "@/lib/actions/types";
import { passwordSchema } from "@/lib/validations/auth";

/** Clientes y fidelización: solo el dueño. */

const uuid = z.string().uuid();

async function loadClient(clientId: string) {
  const owner = await requireOwner();
  if (!uuid.safeParse(clientId).success) return { owner, client: null };
  const admin = createAdminClient();
  const { data: client } = await admin
    .from("clients")
    .select("id, full_name, phone, profile_id, stamps, no_show_count")
    .eq("id", clientId)
    .eq("organization_id", owner.organization_id)
    .maybeSingle();
  return { owner, client };
}

function refresh(clientId: string) {
  revalidatePath("/dashboard/clientes");
  revalidatePath(`/dashboard/clientes/${clientId}`);
}

async function requireLoyalty(organizationId: string): Promise<string | null> {
  return (await isPublicModuleEnabled(organizationId, "fidelizacion"))
    ? null
    : "La fidelización no está activa. Pídele a NovaStudio que active el módulo.";
}

// ------------------------------------------------------------------- sellos

export async function addStampManual(clientId: string, note: string): Promise<ActionResult> {
  const { owner, client } = await loadClient(clientId);
  if (!client) return { error: "Cliente no encontrado" };
  const blocked = await requireLoyalty(owner.organization_id);
  if (blocked) return { error: blocked };

  const admin = createAdminClient();
  const { error } = await admin.rpc("add_stamp", {
    p_org: owner.organization_id,
    p_client: client.id,
    p_appt: null,
    p_actor: owner.id,
    p_note: note.slice(0, 200) || "Sello a mano",
  });
  if (error) return { error: friendlyDbError(error, "addStampManual", "No se pudo sumar el sello") };

  await logActivity(owner, { action: "Sumó un sello a mano", entity: "cliente", entityId: client.id, details: client.full_name });
  refresh(client.id);
  return { ok: true };
}

export async function removeStampManual(clientId: string): Promise<ActionResult> {
  const { owner, client } = await loadClient(clientId);
  if (!client) return { error: "Cliente no encontrado" };
  const blocked = await requireLoyalty(owner.organization_id);
  if (blocked) return { error: blocked };

  const admin = createAdminClient();
  const { error } = await admin.rpc("remove_stamp", {
    p_org: owner.organization_id,
    p_client: client.id,
    p_actor: owner.id,
    p_note: "Corrección",
  });
  if (error) return { error: friendlyDbError(error, "removeStampManual", "No se pudo quitar el sello") };

  await logActivity(owner, { action: "Quitó un sello", entity: "cliente", entityId: client.id, details: client.full_name });
  refresh(client.id);
  return { ok: true };
}

export async function redeemReward(clientId: string): Promise<ActionResult> {
  const { owner, client } = await loadClient(clientId);
  if (!client) return { error: "Cliente no encontrado" };
  const blocked = await requireLoyalty(owner.organization_id);
  if (blocked) return { error: blocked };

  const admin = createAdminClient();
  const { error } = await admin.rpc("redeem_reward", { p_org: owner.organization_id, p_client: client.id, p_actor: owner.id });
  if (error) return { error: friendlyDbError(error, "redeemReward", "No se pudo canjear el premio") };

  await logActivity(owner, { action: "Canjeó el premio de fidelización", entity: "cliente", entityId: client.id, details: client.full_name });
  refresh(client.id);
  return { ok: true };
}

const programSchema = z.object({
  stampsRequired: z.coerce.number().int("Debe ser un número entero").min(2, "Mínimo 2 sellos").max(50, "Máximo 50 sellos"),
  reward: z.string().trim().min(1, "Escribe el premio").max(120, "Máximo 120 caracteres"),
});

export async function saveLoyaltyProgram(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const owner = await requireOwner();
  const blocked = await requireLoyalty(owner.organization_id);
  if (blocked) return { error: blocked };
  const parsed = programSchema.safeParse({ stampsRequired: formData.get("stampsRequired"), reward: formData.get("reward") ?? "" });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const admin = createAdminClient();
  const { error } = await admin.from("loyalty_programs").upsert({
    organization_id: owner.organization_id,
    stamps_required: parsed.data.stampsRequired,
    reward: parsed.data.reward,
    updated_at: new Date().toISOString(),
  });
  if (error) return { error: friendlyDbError(error, "saveLoyaltyProgram", "No se pudo guardar la tarjeta") };

  await logActivity(owner, {
    action: "Configuró la tarjeta de sellos",
    entity: "fidelizacion",
    details: `${parsed.data.stampsRequired} sellos → ${parsed.data.reward}`,
  });
  revalidatePath("/dashboard/clientes", "layout");
  return { ok: true };
}

// --------------------------------------------------------------- contraseña

async function setAuthPassword(profileId: string, password: string) {
  const admin = createAdminClient();
  return admin.auth.admin.updateUserById(profileId, { password });
}

async function resolveRequests(profileId: string, ownerId: string) {
  const admin = createAdminClient();
  await admin
    .from("password_requests")
    .update({ resolved_at: new Date().toISOString(), resolved_by: ownerId })
    .eq("profile_id", profileId)
    .is("resolved_at", null);
}

/** Pone una contraseña nueva elegida por el dueño. */
export async function setClientPassword(clientId: string, _prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { owner, client } = await loadClient(clientId);
  if (!client?.profile_id) return { error: "Este cliente no tiene cuenta" };
  const parsed = passwordSchema.safeParse(formData.get("password") ?? "");
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const { error } = await setAuthPassword(client.profile_id, parsed.data);
  if (error) return { error: friendlyDbError(error, "setClientPassword", "No se pudo cambiar la contraseña") };

  const admin = createAdminClient();
  await admin.from("clients").update({ custom_password: true }).eq("id", client.id);
  await resolveRequests(client.profile_id, owner.id);
  await logActivity(owner, { action: "Cambió la contraseña de un cliente", entity: "cliente", entityId: client.id, details: client.full_name });
  refresh(client.id);
  return { ok: true };
}

/** Vuelve a dejar el celular como contraseña. */
export async function resetClientPassword(clientId: string): Promise<ActionResult> {
  const { owner, client } = await loadClient(clientId);
  if (!client?.profile_id) return { error: "Este cliente no tiene cuenta" };

  const { error } = await setAuthPassword(client.profile_id, client.phone.replace(/\D/g, "").slice(-10));
  if (error) return { error: friendlyDbError(error, "resetClientPassword", "No se pudo restablecer la contraseña") };

  const admin = createAdminClient();
  await admin.from("clients").update({ custom_password: false }).eq("id", client.id);
  await resolveRequests(client.profile_id, owner.id);
  await logActivity(owner, { action: "Restableció la contraseña de un cliente a su celular", entity: "cliente", entityId: client.id, details: client.full_name });
  refresh(client.id);
  return { ok: true };
}

/** Borra las inasistencias: vuelve a poder reservar en línea. */
export async function resetNoShows(clientId: string): Promise<ActionResult> {
  const { owner, client } = await loadClient(clientId);
  if (!client) return { error: "Cliente no encontrado" };
  const admin = createAdminClient();
  const { error } = await admin.from("clients").update({ no_show_count: 0 }).eq("id", client.id);
  if (error) return { error: friendlyDbError(error, "resetNoShows", "No se pudo desbloquear") };
  await logActivity(owner, { action: "Borró las inasistencias de un cliente", entity: "cliente", entityId: client.id, details: client.full_name });
  refresh(client.id);
  return { ok: true };
}
