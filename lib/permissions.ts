import "server-only";

import { redirect } from "next/navigation";

import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/supabase/types";

/** Dueño o administrador de sede (quienes configuran la barbería). */
export async function requireManager(): Promise<Profile & { organization_id: string }> {
  const profile = await requireProfile();
  if (
    (profile.role !== "owner" && profile.role !== "admin_sede") ||
    !profile.organization_id
  ) {
    redirect("/dashboard");
  }
  return profile as Profile & { organization_id: string };
}

export async function requireOwner(): Promise<Profile & { organization_id: string }> {
  const profile = await requireProfile();
  if (profile.role !== "owner" || !profile.organization_id) redirect("/dashboard");
  return profile as Profile & { organization_id: string };
}

/**
 * ¿Puede este usuario administrar la sede? El dueño, cualquier sede de su
 * barbería; el administrador de sede, solo la suya. La base de datos (RLS)
 * vuelve a comprobarlo, pero aquí se hace para dar un mensaje claro.
 */
export async function canManageSede(profile: Profile, sedeId: string): Promise<boolean> {
  if (profile.role === "admin_sede") return profile.sede_id === sedeId;
  if (profile.role !== "owner") return false;

  const supabase = await createClient();
  const { data } = await supabase
    .from("sedes")
    .select("id")
    .eq("id", sedeId)
    .eq("organization_id", profile.organization_id!)
    .maybeSingle();
  return Boolean(data);
}

/** Sedes que el usuario puede administrar (todas para el dueño, una para el admin de sede). */
export async function manageableSedes(profile: Profile) {
  const supabase = await createClient();
  const query = supabase
    .from("sedes")
    .select("*")
    .eq("organization_id", profile.organization_id!)
    .order("created_at");
  const { data } = await (profile.role === "admin_sede" && profile.sede_id
    ? query.eq("id", profile.sede_id)
    : query);
  return data ?? [];
}
