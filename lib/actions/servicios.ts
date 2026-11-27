"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { logActivity } from "@/lib/activity";
import { friendlyDbError } from "@/lib/db-errors";
import { canManageSede, requireManager, requireOwner } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { validImageUrl } from "@/lib/storage";
import type { ActionResult } from "@/lib/actions/types";
import { serviceSchema } from "@/lib/validations/config";
import { PROVIDER_FILTER } from "@/lib/providers";

/** Crea (serviceId = null) o actualiza un servicio. Solo el dueño. */
export async function saveService(
  serviceId: string | null,
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const profile = await requireOwner();

  const parsed = serviceSchema.safeParse({
    name: formData.get("name") ?? "",
    description: formData.get("description") ?? "",
    price: formData.get("price") ?? "",
    durationMin: formData.get("durationMin") ?? "",
    sortOrder: formData.get("sortOrder") || 0,
    isActive: formData.get("isActive") === "on",
    barberoIds: formData.getAll("barberoIds").map(String),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const supabase = await createClient();

  // Solo barberos de esta barbería.
  let barberoIds: string[] = [];
  if (parsed.data.barberoIds.length > 0) {
    const { data: valid } = await supabase
      .from("profiles")
      .select("id")
      .eq("organization_id", profile.organization_id)
      .or(PROVIDER_FILTER)
      .in("id", parsed.data.barberoIds);
    barberoIds = (valid ?? []).map((b) => b.id);
  }

  const values = {
    name: parsed.data.name,
    description: parsed.data.description,
    price: parsed.data.price,
    duration_min: parsed.data.durationMin,
    sort_order: parsed.data.sortOrder,
    is_active: parsed.data.isActive,
    photo_url: validImageUrl(formData.get("photoUrl"), profile.organization_id),
    photo_url_2: validImageUrl(formData.get("photoUrl2"), profile.organization_id),
  };

  let id = serviceId;
  if (serviceId) {
    const { error } = await supabase
      .from("services")
      .update(values)
      .eq("id", serviceId)
      .eq("organization_id", profile.organization_id);
    if (error) return { error: friendlyDbError(error, "saveService:update", "No se pudo guardar el servicio") };
  } else {
    const { data, error } = await supabase
      .from("services")
      .insert({ ...values, organization_id: profile.organization_id })
      .select("id")
      .single();
    if (error || !data) return { error: friendlyDbError(error, "saveService:insert", "No se pudo crear el servicio") };
    id = data.id;
  }

  // Barberos que prestan el servicio: se reemplaza la lista completa.
  await supabase.from("barbero_services").delete().eq("service_id", id!);
  if (barberoIds.length > 0) {
    const { error } = await supabase.from("barbero_services").insert(
      barberoIds.map((barbero_id) => ({
        barbero_id,
        service_id: id!,
        organization_id: profile.organization_id,
      }))
    );
    if (error) return { error: friendlyDbError(error, "saveService:barberos", "No se pudieron asignar los barberos") };
  }

  await logActivity(profile, {
    action: serviceId ? "Actualizó un servicio" : "Creó un servicio",
    entity: "servicio",
    entityId: id!,
    details: `${parsed.data.name} · $ ${parsed.data.price}`,
  });
  revalidatePath("/dashboard/servicios");
  if (!serviceId) redirect("/dashboard/servicios");
  return { ok: true };
}

export async function deleteService(serviceId: string): Promise<ActionResult> {
  const profile = await requireOwner();
  const supabase = await createClient();

  const { data: service } = await supabase
    .from("services")
    .select("name")
    .eq("id", serviceId)
    .eq("organization_id", profile.organization_id)
    .maybeSingle();
  if (!service) return { error: "Servicio no encontrado" };

  const { error } = await supabase.from("services").delete().eq("id", serviceId);
  if (error) {
    return {
      error: friendlyDbError(error, "deleteService", "No se pudo eliminar el servicio", {
        "23503": "El servicio ya tiene citas o ventas. Desactívalo en lugar de eliminarlo.",
      }),
    };
  }

  await logActivity(profile, { action: "Eliminó un servicio", entity: "servicio", entityId: serviceId, details: service.name });
  revalidatePath("/dashboard/servicios");
  redirect("/dashboard/servicios");
}

/** Apaga o enciende un servicio en UNA sede (dueño o admin de esa sede). */
export async function toggleServiceInSede(
  serviceId: string,
  sedeId: string,
  enabled: boolean
): Promise<ActionResult> {
  const profile = await requireManager();
  if (!(await canManageSede(profile, sedeId))) return { error: "No tienes permiso sobre esta sede" };

  const supabase = await createClient();
  const { data: service } = await supabase
    .from("services")
    .select("name")
    .eq("id", serviceId)
    .eq("organization_id", profile.organization_id)
    .maybeSingle();
  if (!service) return { error: "Servicio no encontrado" };

  const { error } = enabled
    ? await supabase.from("service_sede_off").delete().eq("service_id", serviceId).eq("sede_id", sedeId)
    : await supabase
        .from("service_sede_off")
        .upsert({ service_id: serviceId, sede_id: sedeId, organization_id: profile.organization_id! });
  if (error) return { error: friendlyDbError(error, "toggleServiceInSede", "No se pudo cambiar el servicio en la sede") };

  await logActivity(profile, {
    action: enabled ? "Activó un servicio en la sede" : "Desactivó un servicio en la sede",
    entity: "servicio",
    entityId: serviceId,
    details: service.name,
    sedeId,
  });
  revalidatePath("/dashboard/servicios");
  return { ok: true };
}
