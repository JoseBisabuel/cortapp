import "server-only";
import { cache } from "react";

import { resolveSlugAlias } from "@/lib/slug-alias";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Organization, Sede } from "@/lib/supabase/types";
import { PROVIDER_FILTER } from "@/lib/providers";

/**
 * Lecturas para las páginas PÚBLICAS (perfil, cita). Usan la service role
 * porque quien visita no tiene sesión; por eso cada función filtra por la
 * barbería del enlace y devuelve solo los campos pensados para mostrarse.
 */

export type PublicOrganization = Pick<
  Organization,
  | "id"
  | "name"
  | "slug"
  | "tagline"
  | "logo_url"
  | "cover_url"
  | "theme_color"
  | "instagram_url"
  | "tiktok_url"
  | "facebook_url"
  | "whatsapp_template"
  | "is_active"
>;

const ORG_COLUMNS =
  "id, name, slug, tagline, logo_url, cover_url, theme_color, instagram_url, tiktok_url, facebook_url, whatsapp_template, is_active";

/**
 * Barbería por su enlace. Si el enlace es uno anterior (la barbería lo
 * cambió) o una variante, devuelve la misma barbería con su enlace oficial.
 */
export const getPublicOrganization = cache(async (slug: string): Promise<PublicOrganization | null> => {
  const admin = createAdminClient();
  const { data } = await admin.from("organizations").select(ORG_COLUMNS).eq("slug", slug).maybeSingle();
  if (data) return data;
  const canonical = await resolveSlugAlias(slug);
  if (!canonical) return null;
  const { data: current } = await admin.from("organizations").select(ORG_COLUMNS).eq("slug", canonical).maybeSingle();
  return current ?? null;
});

export const getPublicSedes = cache(async (organizationId: string): Promise<Sede[]> => {
  const admin = createAdminClient();
  const { data } = await admin
    .from("sedes")
    .select("*")
    .eq("organization_id", organizationId)
    .eq("is_active", true)
    .order("created_at");
  return data ?? [];
});

export interface PublicService {
  id: string;
  name: string;
  description: string | null;
  price: number;
  duration_min: number;
  photo_url: string | null;
  photo_url_2: string | null;
  /** Barberos que lo prestan; vacío = cualquiera de la sede. */
  barberoIds: string[];
}

export interface PublicBarbero {
  id: string;
  full_name: string;
  bio: string | null;
  specialties: string | null;
  avatar_url: string | null;
}

/** Servicios activos que se prestan en la sede, con los barberos que los hacen. */
export async function getPublicServices(organizationId: string, sedeId: string): Promise<PublicService[]> {
  const admin = createAdminClient();
  const [{ data: services }, { data: off }, { data: links }] = await Promise.all([
    admin
      .from("services")
      .select("id, name, description, price, duration_min, photo_url, photo_url_2")
      .eq("organization_id", organizationId)
      .eq("is_active", true)
      .order("sort_order")
      .order("name"),
    admin.from("service_sede_off").select("service_id").eq("sede_id", sedeId),
    admin.from("barbero_services").select("service_id, barbero_id").eq("organization_id", organizationId),
  ]);

  const offIds = new Set((off ?? []).map((o) => o.service_id));
  return (services ?? [])
    .filter((s) => !offIds.has(s.id))
    .map((s) => ({
      ...s,
      barberoIds: (links ?? []).filter((l) => l.service_id === s.id).map((l) => l.barbero_id),
    }));
}

/** Barberos activos que trabajan en la sede. */
export async function getPublicBarberos(organizationId: string, sedeId: string): Promise<PublicBarbero[]> {
  const admin = createAdminClient();
  const { data: links } = await admin.from("barbero_sedes").select("barbero_id").eq("sede_id", sedeId);
  const ids = (links ?? []).map((l) => l.barbero_id);
  if (ids.length === 0) return [];

  const { data } = await admin
    .from("profiles")
    .select("id, full_name, bio, specialties, avatar_url")
    .eq("organization_id", organizationId)
    .or(PROVIDER_FILTER)
    .eq("is_active", true)
    .in("id", ids)
    .order("full_name");
  return data ?? [];
}

/** Horario de atención de la sede y bloqueos vigentes de toda la sede. */
export async function getSedeSchedule(sedeId: string) {
  const admin = createAdminClient();
  const [{ data: hours }, { data: blocks }] = await Promise.all([
    admin.from("weekly_hours").select("weekday, start_time, end_time").eq("sede_id", sedeId).is("barbero_id", null),
    admin
      .from("schedule_blocks")
      .select("starts_at, ends_at")
      .eq("sede_id", sedeId)
      .is("barbero_id", null)
      .gte("ends_at", new Date().toISOString()),
  ]);
  return { hours: hours ?? [], blocks: blocks ?? [] };
}

export const getAgendaSettings = cache(async (organizationId: string) => {
  const admin = createAdminClient();
  const { data } = await admin.from("agenda_settings").select("*").eq("organization_id", organizationId).maybeSingle();
  return (
    data ?? {
      organization_id: organizationId,
      slot_step_min: 30,
      buffer_min: 0,
      min_notice_min: 60,
      max_days_ahead: 7,
      max_active_per_phone: 2,
      cancel_limit_min: 120,
      tolerance_min: 10,
      no_show_block_count: 3,
      updated_at: new Date().toISOString(),
    }
  );
});
