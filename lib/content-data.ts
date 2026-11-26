import "server-only";
import { cache } from "react";

import { createAdminClient } from "@/lib/supabase/admin";
import type { Announcement, GalleryPhoto } from "@/lib/supabase/types";

/** Lecturas PÚBLICAS del contenido (service role, filtradas por barbería). */

export const getActiveAnnouncements = cache(async (organizationId: string): Promise<Announcement[]> => {
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const { data } = await admin
    .from("announcements")
    .select("*")
    .eq("organization_id", organizationId)
    .eq("is_active", true)
    .lte("starts_at", now)
    .or(`ends_at.is.null,ends_at.gt.${now}`)
    .order("starts_at", { ascending: false })
    .limit(10);
  return data ?? [];
});

export const getGallery = cache(async (organizationId: string): Promise<GalleryPhoto[]> => {
  const admin = createAdminClient();
  const { data } = await admin
    .from("gallery_photos")
    .select("*")
    .eq("organization_id", organizationId)
    .order("sort_order")
    .order("created_at", { ascending: false })
    .limit(60);
  return data ?? [];
});

/** Si la barbería tocó "Cerrar hoy", el motivo (o null si está abierta). */
export const getClosedToday = cache(async (organizationId: string): Promise<string | null> => {
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const { data } = await admin
    .from("schedule_blocks")
    .select("reason")
    .eq("organization_id", organizationId)
    .is("barbero_id", null)
    .like("reason", "Cerrado hoy%")
    .lte("starts_at", now)
    .gt("ends_at", now)
    .limit(1)
    .maybeSingle();
  return data?.reason ?? null;
});
