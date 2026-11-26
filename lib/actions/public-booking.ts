"use server";

import { headers } from "next/headers";
import { after } from "next/server";

import { addDaysToDate, localDateOf, computeAvailableDays, computeDaySlots } from "@/lib/availability";
import { loadAvailabilityParams } from "@/lib/availability-data";
import { formatLongDate, formatTime, LOCAL_UTC_OFFSET } from "@/lib/dates";
import { friendlyDbError } from "@/lib/db-errors";
import { googleCalendarUrl } from "@/lib/ics";
import { currentLegalVersions } from "@/lib/legal";
import { getPublicOrganization } from "@/lib/public-data";
import { notifyStaff } from "@/lib/push";
import { hitRateLimit } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { renderWhatsappTemplate } from "@/lib/whatsapp-templates";
import { whatsappLink } from "@/lib/whatsapp";
import { verifyTurnstile } from "@/lib/turnstile";
import {
  bookingSchema,
  cancelSchema,
  daysQuerySchema,
  rescheduleSchema,
  slotsQuerySchema,
} from "@/lib/validations/booking";

/**
 * Acciones PÚBLICAS (sin sesión) de la reserva. Cualquiera puede llamarlas,
 * así que: todo se valida con zod, se limitan los intentos por IP y por
 * celular, y la reserva real la decide book_appointment en la base de datos.
 */

async function requestContext() {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || "desconocida";
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return { ip, origin: `${proto}://${host}` };
}

const TOO_MANY = "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.";

export type DaysResult = { days: string[] } | { error: string };
export type SlotsResult = { slots: { time: string; label: string; startsAt: string; barberoIds: string[] }[] } | { error: string };

export async function fetchAvailableDays(input: unknown): Promise<DaysResult> {
  const parsed = daysQuerySchema.safeParse(input);
  if (!parsed.success) return { error: "Datos inválidos" };
  const { ip } = await requestContext();
  if ((await hitRateLimit(`avail:${ip}`, 120, 600)) > 0) return { error: TOO_MANY };

  const org = await getPublicOrganization(parsed.data.slug);
  if (!org || !org.is_active) return { error: "Barbería no disponible" };

  const [year, month] = parsed.data.month.split("-").map(Number);
  const monthFirst = `${parsed.data.month}-01`;
  const monthLast = addDaysToDate(
    `${month === 12 ? year + 1 : year}-${String(month === 12 ? 1 : month + 1).padStart(2, "0")}-01`,
    -1
  );

  const now = Date.now();
  const today = localDateOf(now);
  // Se pide un rango amplio de una sola vez para no consultar día por día.
  const from = monthFirst < today ? today : monthFirst;
  if (from > monthLast) return { days: [] };

  const fromMs = Date.parse(`${from}T00:00:00${LOCAL_UTC_OFFSET}`);
  const toMs = Date.parse(`${monthLast}T23:59:59${LOCAL_UTC_OFFSET}`);
  const params = await loadAvailabilityParams({
    organizationId: org.id,
    sedeId: parsed.data.sedeId,
    serviceId: parsed.data.serviceId,
    barberoId: parsed.data.barberoId,
    fromMs,
    toMs,
  });
  if (!params) return { days: [] };

  return { days: computeAvailableDays(from, monthLast, params) };
}

export async function fetchSlots(input: unknown): Promise<SlotsResult> {
  const parsed = slotsQuerySchema.safeParse(input);
  if (!parsed.success) return { error: "Datos inválidos" };
  const { ip } = await requestContext();
  if ((await hitRateLimit(`avail:${ip}`, 120, 600)) > 0) return { error: TOO_MANY };

  const org = await getPublicOrganization(parsed.data.slug);
  if (!org || !org.is_active) return { error: "Barbería no disponible" };

  const params = await loadAvailabilityParams({
    organizationId: org.id,
    sedeId: parsed.data.sedeId,
    serviceId: parsed.data.serviceId,
    barberoId: parsed.data.barberoId,
    fromMs: Date.parse(`${parsed.data.date}T00:00:00${LOCAL_UTC_OFFSET}`),
    toMs: Date.parse(`${parsed.data.date}T23:59:59${LOCAL_UTC_OFFSET}`),
  });
  if (!params) return { slots: [] };

  return {
    slots: computeDaySlots(parsed.data.date, params).map((s) => ({
      ...s,
      label: formatTime(s.startsAt),
    })),
  };
}

export interface BookingSuccess {
  token: string;
  appointmentUrl: string;
  whatsappUrl: string | null;
  googleCalendarUrl: string;
  icsUrl: string;
  summary: {
    serviceName: string;
    price: number;
    startsAt: string;
    barberoName: string;
    sedeName: string;
  };
}

export type BookingResult = { ok: true; data: BookingSuccess } | { ok: false; error: string; taken?: boolean };

export async function createBooking(input: unknown): Promise<BookingResult> {
  const parsed = bookingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Revisa los datos" };
  const data = parsed.data;

  const { ip, origin } = await requestContext();
  // Captcha (solo si la barbería de NovaStudio configuró Turnstile).
  if (!(await verifyTurnstile(data.turnstileToken, ip))) {
    return { ok: false, error: "No pudimos verificar que eres una persona. Recarga la página e inténtalo de nuevo." };
  }
  // Límite por celular y por IP para frenar bots y acaparamiento.
  const waits = await Promise.all([
    hitRateLimit(`book:phone:${data.phone}`, 5, 3600),
    hitRateLimit(`book:ip:${ip}`, 15, 3600),
  ]);
  if (Math.max(...waits) > 0) return { ok: false, error: TOO_MANY };

  const org = await getPublicOrganization(data.slug);
  if (!org || !org.is_active) return { ok: false, error: "Esta barbería no está disponible" };

  const admin = createAdminClient();

  // Se prueba cada barbero libre en orden: si otro ganó el cupo con uno, se intenta con el siguiente.
  let booked: { out_id: string; out_token: string } | null = null;
  let lastError: { code?: string; message?: string } | null = null;
  let taken = false;
  for (const barberoId of data.barberoIds) {
    const { data: rows, error } = await admin.rpc("book_appointment", {
      p_org: org.id,
      p_sede: data.sedeId,
      p_service: data.serviceId,
      p_barbero: barberoId,
      p_starts_at: data.startsAt,
      p_name: data.name,
      p_phone: data.phone,
      p_consent: true,
      p_source: "web",
    });
    if (!error && rows && rows[0]) {
      booked = rows[0];
      break;
    }
    lastError = error;
    if (error?.message?.includes("acaba de ser tomado")) {
      taken = true;
      continue;
    }
    break;
  }

  if (!booked) {
    return {
      ok: false,
      taken,
      error: friendlyDbError(lastError, "createBooking", "No se pudo agendar. Intenta de nuevo."),
    };
  }

  // Qué versión de las reglas y de la política aceptó al reservar.
  const versions = await currentLegalVersions(org.id);
  await admin
    .from("appointments")
    .update({ rules_version: versions.rules, privacy_version: versions.privacy })
    .eq("id", booked.out_id);

  const { data: appt } = await admin
    .from("appointments")
    .select("service_name, price, starts_at, ends_at, barbero_id, sede_id")
    .eq("id", booked.out_id)
    .single();
  if (!appt) return { ok: false, error: "Tu cita quedó agendada, pero no pudimos mostrar el resumen." };

  const [{ data: barbero }, { data: sede }] = await Promise.all([
    admin.from("profiles").select("full_name").eq("id", appt.barbero_id).single(),
    admin.from("sedes").select("name, address, whatsapp").eq("id", appt.sede_id).single(),
  ]);

  // Aviso push al dueño y al barbero (después de responder, para no demorar al cliente).
  const bookedAppt = appt;
  after(() =>
    notifyStaff(
      org.id,
      {
        title: "Nueva cita",
        body: `${data.name} · ${bookedAppt.service_name} · ${formatLongDate(bookedAppt.starts_at)} ${formatTime(bookedAppt.starts_at)}`,
        url: `/dashboard/agenda?fecha=${localDateOf(new Date(bookedAppt.starts_at).getTime())}`,
        tag: `cita-${booked!.out_id}`,
      },
      { barberoId: bookedAppt.barbero_id }
    )
  );

  const appointmentUrl = `${origin}/${org.slug}/cita/${booked.out_token}`;
  const message = renderWhatsappTemplate(org.whatsapp_template, {
    organizationName: org.name,
    sedeName: sede?.name ?? "",
    clientName: data.name,
    serviceName: appt.service_name,
    price: appt.price,
    startsAt: appt.starts_at,
    barberoName: barbero?.full_name ?? "",
    link: appointmentUrl,
  });

  const event = {
    uid: booked.out_id,
    title: `${appt.service_name} · ${org.name}`,
    description: `Barbero: ${barbero?.full_name ?? ""}\nVer o cancelar: ${appointmentUrl}`,
    location: sede?.address ?? sede?.name ?? org.name,
    startsAt: appt.starts_at,
    endsAt: appt.ends_at,
  };

  return {
    ok: true,
    data: {
      token: booked.out_token,
      appointmentUrl,
      whatsappUrl: sede?.whatsapp ? whatsappLink(sede.whatsapp, message) : null,
      googleCalendarUrl: googleCalendarUrl(event),
      icsUrl: `/${org.slug}/cita/${booked.out_token}/calendario`,
      summary: {
        serviceName: appt.service_name,
        price: appt.price,
        startsAt: appt.starts_at,
        barberoName: barbero?.full_name ?? "",
        sedeName: sede?.name ?? "",
      },
    },
  };
}

export async function cancelBooking(input: unknown): Promise<{ ok: boolean; error?: string }> {
  const parsed = cancelSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Enlace inválido" };

  const { ip } = await requestContext();
  if ((await hitRateLimit(`cancel:ip:${ip}`, 10, 3600)) > 0) return { ok: false, error: TOO_MANY };

  const org = await getPublicOrganization(parsed.data.slug);
  if (!org) return { ok: false, error: "Barbería no encontrada" };

  const admin = createAdminClient();
  const { error } = await admin.rpc("cancel_appointment_by_token", {
    p_org: org.id,
    p_token: parsed.data.token,
  });
  if (error) {
    return { ok: false, error: friendlyDbError(error, "cancelBooking", "No se pudo cancelar la cita") };
  }
  after(async () => {
    const { data: appt } = await admin
      .from("appointments")
      .select("id, client_name, starts_at, barbero_id")
      .eq("organization_id", org.id)
      .eq("token", parsed.data.token)
      .maybeSingle();
    if (!appt) return;
    await notifyStaff(
      org.id,
      {
        title: "Cita cancelada por el cliente",
        body: `${appt.client_name} · ${formatLongDate(appt.starts_at)} ${formatTime(appt.starts_at)}`,
        url: `/dashboard/agenda?fecha=${localDateOf(new Date(appt.starts_at).getTime())}`,
        tag: `cita-${appt.id}`,
      },
      { barberoId: appt.barbero_id }
    );
  });
  return { ok: true };
}

/** Cambia la hora de una cita con su enlace seguro (atómico: si falla, la cita original no se toca). */
export async function rescheduleBooking(
  input: unknown
): Promise<{ ok: true; token: string } | { ok: false; error: string; taken?: boolean }> {
  const parsed = rescheduleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };

  const { ip } = await requestContext();
  if ((await hitRateLimit(`resched:ip:${ip}`, 10, 3600)) > 0) return { ok: false, error: TOO_MANY };

  const org = await getPublicOrganization(parsed.data.slug);
  if (!org || !org.is_active) return { ok: false, error: "Esta barbería no está disponible" };

  const admin = createAdminClient();
  let lastError: { code?: string; message?: string } | null = null;
  let taken = false;
  for (const barberoId of parsed.data.barberoIds) {
    const { data: rows, error } = await admin.rpc("reschedule_appointment_by_token", {
      p_org: org.id,
      p_token: parsed.data.token,
      p_new_starts_at: parsed.data.startsAt,
      p_barbero: barberoId,
    });
    if (!error && rows && rows[0]) {
      const newId = rows[0].out_id;
      after(async () => {
        const { data: appt } = await admin
          .from("appointments")
          .select("client_name, starts_at, barbero_id")
          .eq("id", newId)
          .maybeSingle();
        if (!appt) return;
        await notifyStaff(
          org.id,
          {
            title: "Cita reprogramada",
            body: `${appt.client_name} · nueva hora: ${formatLongDate(appt.starts_at)} ${formatTime(appt.starts_at)}`,
            url: `/dashboard/agenda?fecha=${localDateOf(new Date(appt.starts_at).getTime())}`,
            tag: `cita-${newId}`,
          },
          { barberoId: appt.barbero_id }
        );
      });
      return { ok: true, token: rows[0].out_token };
    }
    lastError = error;
    if (error?.message?.includes("acaba de ser tomado")) {
      taken = true;
      continue;
    }
    break;
  }
  return {
    ok: false,
    taken,
    error: friendlyDbError(lastError, "rescheduleBooking", "No se pudo reprogramar. Intenta de nuevo."),
  };
}
