"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { logActivity } from "@/lib/activity";
import { requireProfile } from "@/lib/auth";
import { formatLongDate, formatTime, localToISO } from "@/lib/dates";
import { friendlyDbError } from "@/lib/db-errors";
import { MOBILE_ERROR, normalizeMobile } from "@/lib/phone";
import { isPublicModuleEnabled } from "@/lib/public-modules";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ActionResult } from "@/lib/actions/types";

/**
 * Agenda del panel. El dueño gestiona todas las citas de su barbería; el
 * barbero, solo las suyas. Las escrituras van con la service role DESPUÉS de
 * comprobar el permiso aquí (la tabla no tiene políticas de escritura).
 */

const STAFF_STATUSES = ["agendada", "atendida", "no_asistio", "cancelada_barberia"] as const;

const STATUS_LOG: Record<(typeof STAFF_STATUSES)[number], string> = {
  agendada: "Volvió a dejar como agendada una cita",
  atendida: "Marcó una cita como atendida",
  no_asistio: "Marcó que el cliente no asistió",
  cancelada_barberia: "Canceló una cita",
};

async function requireAgendaUser() {
  const profile = await requireProfile();
  if ((profile.role !== "owner" && profile.role !== "barbero") || !profile.organization_id) {
    redirect("/dashboard");
  }
  return profile as typeof profile & { organization_id: string };
}

export async function setAppointmentStatus(appointmentId: string, status: string): Promise<ActionResult> {
  const profile = await requireAgendaUser();
  const parsed = z.enum(STAFF_STATUSES).safeParse(status);
  if (!parsed.success || !z.string().uuid().safeParse(appointmentId).success) return { error: "Datos inválidos" };

  const admin = createAdminClient();
  const { data: appt } = await admin
    .from("appointments")
    .select("id, barbero_id, client_id, client_name, starts_at, status, sede_id")
    .eq("id", appointmentId)
    .eq("organization_id", profile.organization_id)
    .maybeSingle();
  if (!appt) return { error: "Cita no encontrada" };
  if (profile.role === "barbero" && appt.barbero_id !== profile.id) return { error: "Solo puedes cambiar tus propias citas" };
  if (appt.status === parsed.data) return { ok: true };

  const { error } = await admin
    .from("appointments")
    .update({
      status: parsed.data,
      cancelled_by: parsed.data === "cancelada_barberia" ? "barberia" : null,
      status_changed_by: profile.id,
      status_changed_at: new Date().toISOString(),
    })
    .eq("id", appointmentId);
  if (error) {
    return {
      error: friendlyDbError(error, "setAppointmentStatus", "No se pudo cambiar el estado de la cita", {
        "23P01": "No se puede: ese horario ya lo ocupa otra cita del mismo barbero.",
      }),
    };
  }

  // Fidelización: la cita atendida suma un sello; al deshacerla, se quita.
  if (await isPublicModuleEnabled(profile.organization_id, "fidelizacion")) {
    if (parsed.data === "atendida") {
      await admin.rpc("add_stamp", {
        p_org: profile.organization_id,
        p_client: appt.client_id,
        p_appt: appt.id,
        p_actor: profile.id,
      });
    } else if (appt.status === "atendida") {
      await admin.rpc("remove_appointment_stamp", { p_org: profile.organization_id, p_appt: appt.id });
    }
  }

  await logActivity(profile, {
    action: STATUS_LOG[parsed.data],
    entity: "cita",
    entityId: appointmentId,
    details: `${appt.client_name} · ${formatLongDate(appt.starts_at)} ${formatTime(appt.starts_at)}`,
    sedeId: appt.sede_id,
  });
  revalidatePath("/dashboard/agenda");
  revalidatePath("/dashboard");
  return { ok: true };
}

const manualSchema = z.object({
  barberoId: z.string().uuid("Elige el barbero"),
  serviceId: z.string().uuid("Elige el servicio"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Elige la fecha"),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Elige la hora"),
  name: z.string().trim().min(2, "Escribe el nombre del cliente").max(120),
  phone: z
    .string()
    .trim()
    .transform((v, ctx) => {
      const normalized = normalizeMobile(v);
      if (!normalized) {
        ctx.addIssue({ code: "custom", message: MOBILE_ERROR });
        return z.NEVER;
      }
      return normalized;
    }),
});

/**
 * Cita cargada por el personal (cliente que llama o llega al local). Se
 * salta horario y anticipación, pero NUNCA el anti-choque.
 */
export async function createManualAppointment(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const profile = await requireAgendaUser();

  const parsed = manualSchema.safeParse({
    barberoId: profile.role === "barbero" ? profile.id : formData.get("barberoId") ?? "",
    serviceId: formData.get("serviceId") ?? "",
    date: formData.get("date") ?? "",
    time: formData.get("time") ?? "",
    name: formData.get("name") ?? "",
    phone: formData.get("phone") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const data = parsed.data;

  const startsAt = localToISO(`${data.date}T${data.time}`);
  if (!startsAt) return { error: "Fecha u hora inválida" };

  const admin = createAdminClient();
  const { data: sede } = await admin
    .from("sedes")
    .select("id")
    .eq("organization_id", profile.organization_id)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (!sede) return { error: "Tu barbería aún no tiene sede configurada" };

  const { data: rows, error } = await admin.rpc("book_appointment", {
    p_org: profile.organization_id,
    p_sede: sede.id,
    p_service: data.serviceId,
    p_barbero: data.barberoId,
    p_starts_at: startsAt,
    p_name: data.name,
    p_phone: data.phone,
    p_consent: false,
    p_source: "staff",
    p_created_by: profile.id,
  });
  if (error || !rows?.[0]) {
    return { error: friendlyDbError(error, "createManualAppointment", "No se pudo crear la cita") };
  }

  await logActivity(profile, {
    action: "Creó una cita manual",
    entity: "cita",
    entityId: rows[0].out_id,
    details: `${data.name} · ${formatLongDate(startsAt)} ${formatTime(startsAt)}`,
    sedeId: sede.id,
  });
  revalidatePath("/dashboard/agenda");
  redirect(`/dashboard/agenda?fecha=${data.date}`);
}
