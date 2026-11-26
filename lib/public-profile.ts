import "server-only";
import { cache } from "react";

import type { HourWindow } from "@/lib/availability";
import { getClientSession } from "@/lib/client-session";
import { nowMs } from "@/lib/clock";
import { getActiveAnnouncements, getClosedToday, getGallery } from "@/lib/content-data";
import { computeOpenStatus } from "@/lib/open-status";
import {
  getAgendaSettings,
  getPublicBarberos,
  getPublicOrganization,
  getPublicSedes,
  getPublicServices,
  getSedeSchedule,
} from "@/lib/public-data";
import { isPublicModuleEnabled } from "@/lib/public-modules";
import { getPublicCatalog, isStoreEnabled } from "@/lib/store-data";

const toMinutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

/**
 * Todo lo que muestran las pantallas públicas de una barbería (tienda y
 * agendar), en una sola carga compartida.
 */
export const loadPublicProfile = cache(async (rawSlug: string) => {
  const org = await getPublicOrganization(rawSlug.toLowerCase());
  if (!org) return { state: "missing" as const };
  if (!org.is_active) return { state: "inactive" as const, org };

  const sedes = await getPublicSedes(org.id);
  const sede = sedes[0];
  if (!sede) return { state: "no-sede" as const, org };

  const [services, barberos, schedule, settings, storeOn, client, newsOn, galleryOn, closedReason] = await Promise.all([
    getPublicServices(org.id, sede.id),
    getPublicBarberos(org.id, sede.id),
    getSedeSchedule(sede.id),
    getAgendaSettings(org.id),
    isStoreEnabled(org.id),
    getClientSession(org.id),
    isPublicModuleEnabled(org.id, "noticias"),
    isPublicModuleEnabled(org.id, "galeria"),
    getClosedToday(org.id),
  ]);
  const [announcements, gallery, catalog] = await Promise.all([
    newsOn ? getActiveAnnouncements(org.id) : Promise.resolve([]),
    galleryOn ? getGallery(org.id) : Promise.resolve([]),
    storeOn ? getPublicCatalog(org.id) : Promise.resolve(null),
  ]);

  const windowsByWeekday: Partial<Record<number, HourWindow[]>> = {};
  for (const h of schedule.hours) {
    (windowsByWeekday[h.weekday] ??= []).push({ startMin: toMinutes(h.start_time), endMin: toMinutes(h.end_time) });
  }
  const status = computeOpenStatus(
    windowsByWeekday,
    schedule.blocks.map((b) => ({ start: new Date(b.starts_at).getTime(), end: new Date(b.ends_at).getTime() })),
    nowMs()
  );

  return {
    state: "ok" as const,
    org,
    sede,
    services,
    barberos,
    settings,
    client,
    closedReason,
    important: announcements.filter((a) => a.kind === "importante"),
    news: announcements.filter((a) => a.kind !== "importante"),
    gallery,
    catalog,
    /** La tienda está contratada y tiene productos: es la portada. */
    hasStore: Boolean(catalog && catalog.products.length > 0),
    windowsByWeekday,
    hasHours: schedule.hours.length > 0,
    status,
  };
});

export type PublicProfile = Extract<Awaited<ReturnType<typeof loadPublicProfile>>, { state: "ok" }>;
