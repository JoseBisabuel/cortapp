"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { logActivity } from "@/lib/activity";
import { todayLocal } from "@/lib/agenda-data";
import { addDaysToDate } from "@/lib/availability";
import { LOCAL_UTC_OFFSET, localToISO } from "@/lib/dates";
import { friendlyDbError } from "@/lib/db-errors";
import { legalTemplate, type LegalKind } from "@/lib/legal";
import { requireOwner } from "@/lib/permissions";
import { isPublicModuleEnabled } from "@/lib/public-modules";
import { validImageUrl } from "@/lib/storage";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/actions/types";

/** Contenido de la página pública (solo el dueño). */

function revalidatePublic() {
  revalidatePath("/[slug]", "layout");
  revalidatePath("/dashboard/pagina", "layout");
}

async function requireModuleOn(organizationId: string, key: "noticias" | "galeria") {
  if (await isPublicModuleEnabled(organizationId, key)) return null;
  return key === "noticias"
    ? "Los avisos no están activos. Pídele a NovaStudio que active el módulo «Noticias y avisos»."
    : "La galería no está activa. Pídele a NovaStudio que active el módulo «Galería».";
}

// ------------------------------------------------------------ textos legales

const legalKind = z.enum(["reglas", "privacidad"]);

async function insertLegalVersion(organizationId: string, kind: LegalKind, content: string, actorId: string) {
  const admin = createAdminClient();
  const { data: last } = await admin
    .from("legal_documents")
    .select("version")
    .eq("organization_id", organizationId)
    .eq("kind", kind)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  const version = (last?.version ?? 0) + 1;
  const { error } = await admin
    .from("legal_documents")
    .insert({ organization_id: organizationId, kind, version, content, created_by: actorId });
  return { version, error };
}

export async function saveLegalDocument(kind: string, _prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const owner = await requireOwner();
  const parsedKind = legalKind.safeParse(kind);
  const content = String(formData.get("content") ?? "").trim();
  if (!parsedKind.success) return { error: "Documento inválido" };
  if (content.length < 20) return { error: "El texto es demasiado corto" };
  if (content.length > 20000) return { error: "El texto es demasiado largo (máximo 20.000 caracteres)" };

  const { version, error } = await insertLegalVersion(owner.organization_id, parsedKind.data, content, owner.id);
  if (error) return { error: friendlyDbError(error, "saveLegalDocument", "No se pudo guardar el texto") };

  await logActivity(owner, {
    action: parsedKind.data === "reglas" ? "Publicó una versión nueva de las reglas" : "Publicó una versión nueva de la política de datos",
    entity: "legal",
    details: `Versión ${version}`,
  });
  revalidatePublic();
  return { ok: true };
}

/** Vuelve a la plantilla (como versión nueva, para no perder el historial). */
export async function restoreLegalTemplate(kind: string): Promise<ActionResult> {
  const owner = await requireOwner();
  const parsedKind = legalKind.safeParse(kind);
  if (!parsedKind.success) return { error: "Documento inválido" };
  const admin = createAdminClient();
  const { data: org } = await admin.from("organizations").select("name").eq("id", owner.organization_id).single();
  const content = await legalTemplate(owner.organization_id, org?.name ?? "", parsedKind.data);
  const { version, error } = await insertLegalVersion(owner.organization_id, parsedKind.data, content, owner.id);
  if (error) return { error: friendlyDbError(error, "restoreLegalTemplate", "No se pudo restaurar la plantilla") };
  await logActivity(owner, { action: "Restauró la plantilla de un texto legal", entity: "legal", details: `${parsedKind.data} · versión ${version}` });
  revalidatePublic();
  return { ok: true };
}

// ------------------------------------------------------------------- avisos

const announcementSchema = z
  .object({
    title: z.string().trim().min(1, "Escribe el título").max(80, "Máximo 80 caracteres"),
    body: z.string().trim().max(500, "Máximo 500 caracteres").transform((v) => (v === "" ? null : v)),
    kind: z.enum(["aviso", "promo", "importante"]),
    startsAt: z.string().trim(),
    endsAt: z.string().trim(),
    isActive: z.boolean(),
  })
  .transform((v, ctx) => {
    const starts = v.startsAt ? localToISO(v.startsAt) : new Date().toISOString();
    const ends = v.endsAt ? localToISO(v.endsAt) : null;
    if (!starts || (v.endsAt && !ends)) {
      ctx.addIssue({ code: "custom", message: "Fecha u hora inválida" });
      return z.NEVER;
    }
    if (ends && ends <= starts) {
      ctx.addIssue({ code: "custom", message: "La fecha de fin debe ser posterior a la de inicio" });
      return z.NEVER;
    }
    return { ...v, starts, ends };
  });

export async function saveAnnouncement(announcementId: string | null, _prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const owner = await requireOwner();
  const blocked = await requireModuleOn(owner.organization_id, "noticias");
  if (blocked) return { error: blocked };

  const parsed = announcementSchema.safeParse({
    title: formData.get("title") ?? "",
    body: formData.get("body") ?? "",
    kind: formData.get("kind") ?? "aviso",
    startsAt: formData.get("startsAt") ?? "",
    endsAt: formData.get("endsAt") ?? "",
    isActive: formData.get("isActive") === "on",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const values = {
    title: parsed.data.title,
    body: parsed.data.body,
    kind: parsed.data.kind,
    starts_at: parsed.data.starts,
    ends_at: parsed.data.ends,
    is_active: parsed.data.isActive,
    image_url: validImageUrl(formData.get("imageUrl"), owner.organization_id),
  };

  const supabase = await createClient();
  const { error } = announcementId
    ? await supabase.from("announcements").update(values).eq("id", announcementId).eq("organization_id", owner.organization_id)
    : await supabase.from("announcements").insert({ ...values, organization_id: owner.organization_id, created_by: owner.id });
  if (error) return { error: friendlyDbError(error, "saveAnnouncement", "No se pudo guardar el aviso") };

  await logActivity(owner, { action: announcementId ? "Editó un aviso" : "Publicó un aviso", entity: "aviso", details: parsed.data.title });
  revalidatePublic();
  return { ok: true };
}

export async function deleteAnnouncement(announcementId: string): Promise<ActionResult> {
  const owner = await requireOwner();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("announcements")
    .delete()
    .eq("id", announcementId)
    .eq("organization_id", owner.organization_id)
    .select("title")
    .maybeSingle();
  if (error || !data) return { error: friendlyDbError(error, "deleteAnnouncement", "No se pudo eliminar el aviso") };
  await logActivity(owner, { action: "Eliminó un aviso", entity: "aviso", details: data.title });
  revalidatePublic();
  return { ok: true };
}

// ------------------------------------------------------------------ galería

const categorySchema = z.enum(["local", "trabajos", "productos"]);

export async function addGalleryPhotos(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const owner = await requireOwner();
  const blocked = await requireModuleOn(owner.organization_id, "galeria");
  if (blocked) return { error: blocked };
  const category = categorySchema.safeParse(formData.get("category") ?? "trabajos");
  if (!category.success) return { error: "Elige una categoría" };

  const urls = [
    ...new Set(
      formData
        .getAll("photos")
        .map((v) => validImageUrl(v, owner.organization_id))
        .filter((u): u is string => Boolean(u))
    ),
  ];
  if (urls.length === 0) return { error: "Sube al menos una foto" };

  const supabase = await createClient();
  const { count } = await supabase.from("gallery_photos").select("id", { count: "exact", head: true }).eq("organization_id", owner.organization_id);
  if ((count ?? 0) + urls.length > 60) return { error: "La galería admite hasta 60 fotos. Borra algunas primero." };

  const { error } = await supabase
    .from("gallery_photos")
    .insert(urls.map((url, i) => ({ organization_id: owner.organization_id, url, category: category.data, sort_order: (count ?? 0) + i })));
  if (error) return { error: friendlyDbError(error, "addGalleryPhotos", "No se pudieron guardar las fotos") };

  await logActivity(owner, { action: "Agregó fotos a la galería", entity: "galeria", details: `${urls.length} foto(s)` });
  revalidatePublic();
  return { ok: true };
}

export async function updateGalleryPhoto(photoId: string, caption: string, category: string): Promise<ActionResult> {
  const owner = await requireOwner();
  const parsedCategory = categorySchema.safeParse(category);
  if (!parsedCategory.success) return { error: "Categoría inválida" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("gallery_photos")
    .update({ caption: caption.trim().slice(0, 120) || null, category: parsedCategory.data })
    .eq("id", photoId)
    .eq("organization_id", owner.organization_id);
  if (error) return { error: friendlyDbError(error, "updateGalleryPhoto", "No se pudo guardar") };
  revalidatePublic();
  return { ok: true };
}

export async function deleteGalleryPhoto(photoId: string): Promise<ActionResult> {
  const owner = await requireOwner();
  const supabase = await createClient();
  const { error } = await supabase.from("gallery_photos").delete().eq("id", photoId).eq("organization_id", owner.organization_id);
  if (error) return { error: friendlyDbError(error, "deleteGalleryPhoto", "No se pudo eliminar la foto") };
  await logActivity(owner, { action: "Eliminó una foto de la galería", entity: "galeria" });
  revalidatePublic();
  return { ok: true };
}

// ---------------------------------------------------------------- cerrar hoy

const CLOSED_REASON = "Cerrado hoy";

/**
 * Cierra la barbería por el resto del día: nadie puede reservar hoy y la
 * página muestra "Hoy estamos cerrados". Devuelve cuántas citas había, para
 * avisarles.
 */
export async function closeToday(note: string): Promise<ActionResult & { appointments?: number }> {
  const owner = await requireOwner();
  const admin = createAdminClient();
  const { data: sede } = await admin.from("sedes").select("id").eq("organization_id", owner.organization_id).limit(1).maybeSingle();
  if (!sede) return { error: "Primero configura tu sede" };

  const today = todayLocal();
  const start = new Date().toISOString();
  const end = `${addDaysToDate(today, 1)}T00:00:00${LOCAL_UTC_OFFSET}`;
  const reason = note.trim() ? `${CLOSED_REASON}: ${note.trim().slice(0, 100)}` : CLOSED_REASON;

  const { error } = await admin.from("schedule_blocks").insert({
    organization_id: owner.organization_id,
    sede_id: sede.id,
    barbero_id: null,
    starts_at: start,
    ends_at: new Date(end).toISOString(),
    reason,
    created_by: owner.id,
  });
  if (error) return { error: friendlyDbError(error, "closeToday", "No se pudo cerrar el día") };

  const { count } = await admin
    .from("appointments")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", owner.organization_id)
    .eq("status", "agendada")
    .gte("starts_at", start)
    .lt("starts_at", new Date(end).toISOString());

  await logActivity(owner, { action: "Cerró la barbería por hoy", entity: "sede", details: reason, sedeId: sede.id });
  revalidatePublic();
  revalidatePath("/dashboard");
  return { ok: true, appointments: count ?? 0 };
}

export async function reopenToday(): Promise<ActionResult> {
  const owner = await requireOwner();
  const admin = createAdminClient();
  const { error } = await admin
    .from("schedule_blocks")
    .delete()
    .eq("organization_id", owner.organization_id)
    .is("barbero_id", null)
    .like("reason", `${CLOSED_REASON}%`)
    .gt("ends_at", new Date().toISOString());
  if (error) return { error: friendlyDbError(error, "reopenToday", "No se pudo abrir de nuevo") };
  await logActivity(owner, { action: "Volvió a abrir la barbería hoy", entity: "sede" });
  revalidatePublic();
  revalidatePath("/dashboard");
  return { ok: true };
}
