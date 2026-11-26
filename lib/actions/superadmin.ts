"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireRole } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { createAdminClient } from "@/lib/supabase/admin";
import { friendlyDbError } from "@/lib/db-errors";
import { createUserWithProfile } from "@/lib/users";
import {
  createOrganizationSchema,
  planSchema,
  resetPasswordSchema,
} from "@/lib/validations/superadmin";

export type ActionResult = { error?: string; ok?: boolean } | void;

export async function createOrganization(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const actor = await requireRole("super_admin");

  const parsed = createOrganizationSchema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug"),
    ownerFullName: formData.get("ownerFullName"),
    ownerUsername: formData.get("ownerUsername"),
    ownerPassword: formData.get("ownerPassword"),
    maxBarberos: formData.get("maxBarberos") || 1,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const admin = createAdminClient();

  const { data: org, error: orgError } = await admin
    .from("organizations")
    .insert({
      name: parsed.data.name,
      slug: parsed.data.slug,
      max_barberos: parsed.data.maxBarberos,
    })
    .select()
    .single();

  if (orgError || !org) {
    return {
      error: friendlyDbError(
        orgError,
        "createOrganization:org",
        "No se pudo crear la barbería (verifica que el enlace no esté repetido)"
      ),
    };
  }

  // Toda barbería nace con una sede principal; el dueño la completa luego.
  const { error: sedeError } = await admin
    .from("sedes")
    .insert({ organization_id: org.id, name: "Sede principal" });
  if (sedeError) {
    await admin.from("organizations").delete().eq("id", org.id);
    return { error: friendlyDbError(sedeError, "createOrganization:sede", "No se pudo crear la sede") };
  }

  const owner = await createUserWithProfile({
    organizationId: org.id,
    username: parsed.data.ownerUsername,
    fullName: parsed.data.ownerFullName,
    password: parsed.data.ownerPassword,
    role: "owner",
  });
  if ("error" in owner) {
    await admin.from("organizations").delete().eq("id", org.id);
    return { error: owner.error };
  }

  // Parámetros de agenda con valores por defecto.
  await admin.from("agenda_settings").insert({ organization_id: org.id });

  // Módulos: todos apagados salvo la agenda, que es el núcleo del producto.
  const { data: modules } = await admin.from("modules").select("id, key");
  if (modules && modules.length > 0) {
    await admin.from("organization_modules").insert(
      modules.map((m) => ({
        organization_id: org.id,
        module_id: m.id,
        enabled: m.key === "agenda",
        enabled_at: m.key === "agenda" ? new Date().toISOString() : null,
      }))
    );
  }

  await logActivity(actor, {
    action: "Creó barbería",
    entity: "organizacion",
    entityId: org.id,
    details: parsed.data.name,
    organizationId: org.id,
  });
  revalidatePath("/superadmin");
  redirect(`/superadmin/organizaciones/${org.id}`);
}

export async function toggleModule(
  organizationId: string,
  moduleId: string,
  enabled: boolean
): Promise<ActionResult> {
  const actor = await requireRole("super_admin");
  const admin = createAdminClient();

  const { error } = await admin.from("organization_modules").upsert({
    organization_id: organizationId,
    module_id: moduleId,
    enabled,
    enabled_at: enabled ? new Date().toISOString() : null,
  });
  if (error) {
    return { error: friendlyDbError(error, "toggleModule", "No se pudo actualizar el módulo") };
  }

  await logActivity(actor, {
    action: enabled ? "Activó módulo" : "Desactivó módulo",
    entity: "modulo",
    entityId: moduleId,
    organizationId,
  });
  revalidatePath(`/superadmin/organizaciones/${organizationId}`);
  return { ok: true };
}

export async function updatePlan(
  organizationId: string,
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const actor = await requireRole("super_admin");

  const parsed = planSchema.safeParse({
    plan: formData.get("plan"),
    maxBarberos: formData.get("maxBarberos"),
    paymentStatus: formData.get("paymentStatus"),
    subscriptionEndsAt: formData.get("subscriptionEndsAt") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const admin = createAdminClient();
  const { error } = await admin
    .from("organizations")
    .update({
      plan: parsed.data.plan,
      max_barberos: parsed.data.maxBarberos,
      payment_status: parsed.data.paymentStatus,
      subscription_ends_at: parsed.data.subscriptionEndsAt,
    })
    .eq("id", organizationId);
  if (error) {
    return { error: friendlyDbError(error, "updatePlan", "No se pudo guardar el plan") };
  }

  await logActivity(actor, {
    action: "Actualizó plan y límites",
    entity: "organizacion",
    entityId: organizationId,
    details: `${parsed.data.plan}: ${parsed.data.maxBarberos} barberos`,
    organizationId,
  });
  revalidatePath(`/superadmin/organizaciones/${organizationId}`);
  return { ok: true };
}

export async function setOrganizationActive(
  organizationId: string,
  isActive: boolean
): Promise<ActionResult> {
  const actor = await requireRole("super_admin");
  const admin = createAdminClient();

  const { error } = await admin
    .from("organizations")
    .update({ is_active: isActive })
    .eq("id", organizationId);
  if (error) {
    return { error: friendlyDbError(error, "setOrganizationActive", "No se pudo cambiar el estado") };
  }

  await logActivity(actor, {
    action: isActive ? "Activó barbería" : "Desactivó barbería",
    entity: "organizacion",
    entityId: organizationId,
    organizationId,
  });
  revalidatePath(`/superadmin/organizaciones/${organizationId}`);
  revalidatePath("/superadmin");
  return { ok: true };
}

export async function resetUserPassword(
  organizationId: string,
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const actor = await requireRole("super_admin");

  const parsed = resetPasswordSchema.safeParse({
    userId: formData.get("userId"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const admin = createAdminClient();

  // El usuario debe pertenecer a esa barbería y ser su dueño.
  const { data: target } = await admin
    .from("profiles")
    .select("id, username, role")
    .eq("id", parsed.data.userId)
    .eq("organization_id", organizationId)
    .eq("role", "owner")
    .maybeSingle();
  if (!target) return { error: "Usuario no encontrado" };

  const { error } = await admin.auth.admin.updateUserById(target.id, {
    password: parsed.data.password,
  });
  if (error) {
    console.error("[resetUserPassword]", error);
    return { error: "No se pudo cambiar la contraseña" };
  }

  await logActivity(actor, {
    action: "Cambió la contraseña de un dueño",
    entity: "usuario",
    entityId: target.id,
    details: target.username,
    organizationId,
  });
  return { ok: true };
}

export async function deleteOrganization(
  organizationId: string,
  confirmSlug: string
): Promise<ActionResult> {
  const actor = await requireRole("super_admin");
  const admin = createAdminClient();

  const { data: org } = await admin
    .from("organizations")
    .select("name, slug")
    .eq("id", organizationId)
    .single();
  if (!org) return { error: "Barbería no encontrada" };
  // Confirmación fuerte: hay que escribir el enlace de la barbería.
  if (confirmSlug.trim() !== org.slug) {
    return { error: "El texto de confirmación no coincide" };
  }

  // Borrar la organización elimina sus perfiles, pero no los usuarios de
  // Auth: se eliminan aparte para que no queden cuentas huérfanas.
  const { data: users } = await admin
    .from("profiles")
    .select("id")
    .eq("organization_id", organizationId);
  for (const user of users ?? []) {
    await admin.auth.admin.deleteUser(user.id);
  }

  const { error } = await admin.from("organizations").delete().eq("id", organizationId);
  if (error) {
    return { error: friendlyDbError(error, "deleteOrganization", "No se pudo eliminar la barbería") };
  }

  await logActivity(actor, {
    action: "Eliminó barbería",
    entity: "organizacion",
    details: org.name,
    organizationId: null,
  });
  revalidatePath("/superadmin");
  redirect("/superadmin");
}
