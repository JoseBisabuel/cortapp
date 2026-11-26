import "server-only";

import type { AvailabilityParams, BarberoAvailability, HourWindow } from "@/lib/availability";
import { getAgendaSettings } from "@/lib/public-data";
import { createAdminClient } from "@/lib/supabase/admin";
import { PROVIDER_FILTER } from "@/lib/providers";

const toMinutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

/**
 * Reúne de la base todo lo que el cálculo de disponibilidad necesita para una
 * sede y un servicio entre dos instantes. Devuelve null si la barbería, la
 * sede o el servicio no están disponibles.
 */
export async function loadAvailabilityParams(args: {
  organizationId: string;
  sedeId: string;
  serviceId: string;
  /** null = cualquier barbero. */
  barberoId: string | null;
  fromMs: number;
  toMs: number;
}): Promise<AvailabilityParams | null> {
  const admin = createAdminClient();
  const { organizationId, sedeId, serviceId, barberoId } = args;

  const [{ data: sede }, { data: service }, { data: off }, settings] = await Promise.all([
    admin.from("sedes").select("id").eq("id", sedeId).eq("organization_id", organizationId).eq("is_active", true).maybeSingle(),
    admin
      .from("services")
      .select("id, duration_min")
      .eq("id", serviceId)
      .eq("organization_id", organizationId)
      .eq("is_active", true)
      .maybeSingle(),
    admin.from("service_sede_off").select("service_id").eq("service_id", serviceId).eq("sede_id", sedeId),
    getAgendaSettings(organizationId),
  ]);
  if (!sede || !service || (off ?? []).length > 0) return null;

  // Barberos de la sede que prestan el servicio (si no tiene asignados, todos).
  const [{ data: sedeLinks }, { data: serviceLinks }] = await Promise.all([
    admin.from("barbero_sedes").select("barbero_id").eq("sede_id", sedeId),
    admin.from("barbero_services").select("barbero_id").eq("service_id", serviceId),
  ]);
  const assigned = (serviceLinks ?? []).map((l) => l.barbero_id);
  let candidateIds = (sedeLinks ?? []).map((l) => l.barbero_id).filter((id) => assigned.length === 0 || assigned.includes(id));
  if (barberoId) candidateIds = candidateIds.filter((id) => id === barberoId);
  if (candidateIds.length === 0) return null;

  const { data: activeBarberos } = await admin
    .from("profiles")
    .select("id")
    .eq("organization_id", organizationId)
    .or(PROVIDER_FILTER)
    .eq("is_active", true)
    .in("id", candidateIds);
  const barberoIds = (activeBarberos ?? []).map((b) => b.id);
  if (barberoIds.length === 0) return null;

  const fromIso = new Date(args.fromMs).toISOString();
  const toIso = new Date(args.toMs).toISOString();

  const [{ data: hours }, { data: blocks }, { data: busy }] = await Promise.all([
    admin.from("weekly_hours").select("barbero_id, weekday, start_time, end_time").eq("sede_id", sedeId),
    admin
      .from("schedule_blocks")
      .select("barbero_id, starts_at, ends_at")
      .eq("sede_id", sedeId)
      .lt("starts_at", toIso)
      .gt("ends_at", fromIso),
    admin
      .from("appointments")
      .select("barbero_id, starts_at, busy_until")
      .in("barbero_id", barberoIds)
      .in("status", ["agendada", "atendida"])
      .lt("starts_at", toIso)
      .gt("busy_until", fromIso),
  ]);

  const windowsOf = (owner: string | null): Partial<Record<number, HourWindow[]>> => {
    const result: Partial<Record<number, HourWindow[]>> = {};
    for (const h of hours ?? []) {
      if (h.barbero_id !== owner) continue;
      (result[h.weekday] ??= []).push({ startMin: toMinutes(h.start_time), endMin: toMinutes(h.end_time) });
    }
    return result;
  };

  const sedeWindows = windowsOf(null);
  const barberos: BarberoAvailability[] = barberoIds.map((id) => {
    // Un barbero con horario propio en esta sede solo atiende en esas franjas.
    const own = (hours ?? []).some((h) => h.barbero_id === id);
    return { id, windowsByWeekday: own ? windowsOf(id) : sedeWindows };
  });

  return {
    durationMin: service.duration_min,
    bufferMin: settings.buffer_min,
    stepMin: settings.slot_step_min,
    minNoticeMin: settings.min_notice_min,
    maxDaysAhead: settings.max_days_ahead,
    now: Date.now(),
    barberos,
    blocks: (blocks ?? []).map((b) => ({
      barberoId: b.barbero_id,
      start: new Date(b.starts_at).getTime(),
      end: new Date(b.ends_at).getTime(),
    })),
    busy: (busy ?? []).map((b) => ({
      barberoId: b.barbero_id,
      start: new Date(b.starts_at).getTime(),
      end: new Date(b.busy_until).getTime(),
    })),
  };
}
