"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireRole } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { createAdminClient } from "@/lib/supabase/admin";
import { friendlyDbError } from "@/lib/db-errors";
import { createUserWithProfile } from "@/lib/users";
import {
  changeSlugSchema,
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
    maxServicios: formData.get("maxServicios") ?? "",
    maxProductos: formData.get("maxProductos") ?? "",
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
      max_servicios: parsed.data.maxServicios,
      max_productos: parsed.data.maxProductos,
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
    details: `${parsed.data.plan}: ${parsed.data.maxBarberos} barberos, ${parsed.data.maxServicios ?? "sin límite"} servicios, ${parsed.data.maxProductos ?? "sin límite"} productos`,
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

/**
 * Cambia el enlace público de una barbería. El enlace anterior (y las
 * variantes que se indiquen) quedan como alias y llevan al nuevo: no se rompen
 * enlaces compartidos, QR impresos ni páginas instaladas en el celular.
 */
export async function changeOrganizationSlug(
  organizationId: string,
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const actor = await requireRole("super_admin");
  const parsed = changeSlugSchema.safeParse({ slug: formData.get("slug") ?? "", aliases: formData.get("aliases") ?? "" });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const { slug: newSlug, aliases } = parsed.data;

  const admin = createAdminClient();
  const { data: org } = await admin.from("organizations").select("id, slug, name").eq("id", organizationId).maybeSingle();
  if (!org) return { error: "Barbería no encontrada" };
  if (org.slug === newSlug) return { error: "Ese ya es el enlace actual" };

  // Ningún enlace puede ser de otra barbería (ni oficial ni como alias).
  const wanted = [newSlug, ...aliases];
  const [{ data: usedSlugs }, { data: usedAliases }] = await Promise.all([
    admin.from("organizations").select("slug").in("slug", wanted).neq("id", organizationId),
    admin.from("slug_aliases").select("alias").in("alias", wanted).neq("organization_id", organizationId),
  ]);
  const taken = [...(usedSlugs ?? []).map((o) => o.slug), ...(usedAliases ?? []).map((a) => a.alias)];
  if (taken.length > 0) return { error: `Ya lo usa otra barbería: ${taken.join(", ")}` };

  // Si vuelve a un enlace que tenía como alias, deja de ser alias.
  await admin.from("slug_aliases").delete().eq("organization_id", organizationId).in("alias", [newSlug]);
  const { error } = await admin.from("organizations").update({ slug: newSlug }).eq("id", organizationId);
  if (error) return { error: friendlyDbError(error, "changeOrganizationSlug", "No se pudo cambiar el enlace") };

  const { error: aliasError } = await admin
    .from("slug_aliases")
    .upsert([org.slug, ...aliases].map((alias) => ({ alias, organization_id: organizationId })), { onConflict: "alias" });
  if (aliasError) {
    // Se deshace el cambio: sin el alias, el enlace anterior dejaría de funcionar.
    await admin.from("organizations").update({ slug: org.slug }).eq("id", organizationId);
    return { error: friendlyDbError(aliasError, "changeOrganizationSlug:alias", "No se pudo guardar el enlace anterior; no se hizo el cambio") };
  }

  await logActivity(actor, {
    action: "Cambió el enlace de una barbería",
    entity: "organizacion",
    entityId: organizationId,
    details: `/${org.slug} → /${newSlug}`,
    organizationId,
  });
  revalidatePath(`/superadmin/organizaciones/${organizationId}`);
  revalidatePath("/superadmin");
  revalidatePath("/[slug]", "layout");
  return { ok: true };
}
