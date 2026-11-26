"use server";

import { revalidatePath } from "next/cache";

import { logActivity } from "@/lib/activity";
import { friendlyDbError } from "@/lib/db-errors";
import { requireOwner } from "@/lib/permissions";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { validImageUrl } from "@/lib/storage";
import type { ActionResult } from "@/lib/actions/types";
import { agendaSettingsSchema, brandSchema } from "@/lib/validations/config";
import { fiscalSchema } from "@/lib/validations/fiscal";

/** Marca de la barbería: nombre, eslogan, color, logo, portada y redes. */
export async function updateBrand(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const profile = await requireOwner();

  const parsed = brandSchema.safeParse({
    name: formData.get("name") ?? "",
    tagline: formData.get("tagline") ?? "",
    themeColor: formData.get("themeColor") ?? "",
    instagramUrl: formData.get("instagramUrl") ?? "",
    tiktokUrl: formData.get("tiktokUrl") ?? "",
    facebookUrl: formData.get("facebookUrl") ?? "",
    whatsappTemplate: formData.get("whatsappTemplate") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  // Se escribe con la service role y una lista cerrada de columnas: el dueño
  // nunca puede tocar plan, límites ni estado de la suscripción.
  const admin = createAdminClient();
  const { error } = await admin
    .from("organizations")
    .update({
      name: parsed.data.name,
      tagline: parsed.data.tagline,
      theme_color: parsed.data.themeColor,
      logo_url: validImageUrl(formData.get("logoUrl"), profile.organization_id),
      cover_url: validImageUrl(formData.get("coverUrl"), profile.organization_id),
      instagram_url: parsed.data.instagramUrl,
      tiktok_url: parsed.data.tiktokUrl,
      facebook_url: parsed.data.facebookUrl,
      whatsapp_template: parsed.data.whatsappTemplate,
    })
    .eq("id", profile.organization_id);
  if (error) return { error: friendlyDbError(error, "updateBrand", "No se pudo guardar la información") };

  await logActivity(profile, { action: "Actualizó el perfil de la barbería", entity: "organizacion" });
  revalidatePath("/dashboard/barberia");
  revalidatePath(`/[slug]`, "page");
  return { ok: true };
}

/** Parámetros de la agenda (intervalo, anticipación, límites, tolerancia...). */
export async function saveAgendaSettings(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const profile = await requireOwner();

  const parsed = agendaSettingsSchema.safeParse({
    slotStepMin: formData.get("slotStepMin"),
    bufferMin: formData.get("bufferMin"),
    minNoticeMin: formData.get("minNoticeMin"),
    maxDaysAhead: formData.get("maxDaysAhead"),
    maxActivePerPhone: formData.get("maxActivePerPhone"),
    cancelLimitMin: formData.get("cancelLimitMin"),
    toleranceMin: formData.get("toleranceMin"),
    noShowBlockCount: formData.get("noShowBlockCount"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Revisa los valores" };

  const supabase = await createClient();
  const { error } = await supabase.from("agenda_settings").upsert({
    organization_id: profile.organization_id,
    slot_step_min: parsed.data.slotStepMin,
    buffer_min: parsed.data.bufferMin,
    min_notice_min: parsed.data.minNoticeMin,
    max_days_ahead: parsed.data.maxDaysAhead,
    max_active_per_phone: parsed.data.maxActivePerPhone,
    cancel_limit_min: parsed.data.cancelLimitMin,
    tolerance_min: parsed.data.toleranceMin,
    no_show_block_count: parsed.data.noShowBlockCount,
    updated_at: new Date().toISOString(),
  });
  if (error) return { error: friendlyDbError(error, "saveAgendaSettings", "No se pudieron guardar los parámetros") };

  await logActivity(profile, { action: "Cambió los parámetros de la agenda", entity: "agenda" });
  revalidatePath("/dashboard/agenda/ajustes");
  return { ok: true };
}

/** Datos del emisor para los comprobantes impresos. Todos opcionales. */
export async function updateFiscal(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const profile = await requireOwner();

  const parsed = fiscalSchema.safeParse({
    legalName: formData.get("legalName") ?? "",
    taxId: formData.get("taxId") ?? "",
    iibb: formData.get("iibb") ?? "",
    ivaCondition: formData.get("ivaCondition") ?? "",
    billingAddress: formData.get("billingAddress") ?? "",
    activityStart: formData.get("activityStart") ?? "",
    pointOfSale: formData.get("pointOfSale") || 1,
    invoiceFooter: formData.get("invoiceFooter") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  // Lista cerrada de columnas con la service role (igual que la marca).
  const admin = createAdminClient();
  const { error } = await admin
    .from("organizations")
    .update({
      legal_name: parsed.data.legalName,
      tax_id: parsed.data.taxId,
      iibb: parsed.data.iibb,
      iva_condition: parsed.data.ivaCondition,
      billing_address: parsed.data.billingAddress,
      activity_start: parsed.data.activityStart,
      point_of_sale: parsed.data.pointOfSale,
      invoice_footer: parsed.data.invoiceFooter,
    })
    .eq("id", profile.organization_id);
  if (error) return { error: friendlyDbError(error, "updateFiscal", "No se pudieron guardar los datos del comprobante") };

  await logActivity(profile, { action: "Actualizó los datos para comprobantes", entity: "organizacion" });
  revalidatePath("/dashboard/barberia");
  return { ok: true };
}
