import "server-only";

import { addDaysToDate, isoWeekday, localDateOf } from "@/lib/availability";
import { LOCAL_UTC_OFFSET } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import type { AppointmentStatus } from "@/lib/supabase/types";

export interface AgendaAppointment {
  id: string;
  starts_at: string;
  ends_at: string;
  client_name: string;
  client_phone: string;
  service_name: string;
  price: number;
  status: AppointmentStatus;
  source: "web" | "staff";
  barbero_id: string;
  barberoName: string;
  /** Fecha local "YYYY-MM-DD" de la cita. */
  date: string;
  /** Ya tiene una venta pagada (solo lo sabe el dueño). */
  charged: boolean;
}

export const APPOINTMENT_STATUS_LABEL: Record<AppointmentStatus, string> = {
  agendada: "Agendada",
  atendida: "Atendida",
  no_asistio: "No asistió",
  cancelada_cliente: "Cancelada por el cliente",
  cancelada_barberia: "Cancelada por la barbería",
};

/** Lunes de la semana de la fecha dada. */
export function weekStart(date: string): string {
  return addDaysToDate(date, 1 - isoWeekday(date));
}

export function todayLocal(): string {
  return localDateOf(Date.now());
}

/**
 * Citas entre dos fechas locales (incluidas). RLS ya limita: el dueño ve
 * todas las de su barbería; el barbero, solo las suyas.
 */
export async function getAgenda(params: {
  from: string;
  to: string;
  barberoId?: string | null;
}): Promise<AgendaAppointment[]> {
  const supabase = await createClient();
  let query = supabase
    .from("appointments")
    .select("id, starts_at, ends_at, client_name, client_phone, service_name, price, status, source, barbero_id")
    .gte("starts_at", `${params.from}T00:00:00${LOCAL_UTC_OFFSET}`)
    .lte("starts_at", `${params.to}T23:59:59${LOCAL_UTC_OFFSET}`)
    .order("starts_at");
  if (params.barberoId) query = query.eq("barbero_id", params.barberoId);
  const { data: rows } = await query;

  const ids = [...new Set((rows ?? []).map((r) => r.barbero_id))];
  const { data: barberos } = ids.length
    ? await supabase.from("profiles").select("id, full_name").in("id", ids)
    : { data: [] as { id: string; full_name: string }[] };
  const names = new Map((barberos ?? []).map((b) => [b.id, b.full_name]));

  // Citas ya cobradas (RLS: solo el dueño ve las ventas; para el barbero queda vacío).
  const apptIds = (rows ?? []).map((r) => r.id);
  const { data: sales } = apptIds.length
    ? await supabase.from("sales").select("appointment_id").in("appointment_id", apptIds).eq("status", "pagada")
    : { data: [] as { appointment_id: string | null }[] };
  const charged = new Set((sales ?? []).map((s) => s.appointment_id));

  return (rows ?? []).map((r) => ({
    ...r,
    barberoName: names.get(r.barbero_id) ?? "Barbero",
    date: localDateOf(new Date(r.starts_at).getTime()),
    charged: charged.has(r.id),
  }));
}
