import "server-only";
import { cache } from "react";

import { getCurrentProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export interface ClientSession {
  profileId: string;
  organizationId: string;
  username: string;
  fullName: string;
  clientId: string | null;
  phone: string | null;
  stamps: number;
}

/**
 * Cliente con sesión EN ESTA barbería (o null). El cliente no tiene permisos
 * de lectura directos (RLS): sus datos se leen aquí con la service role, solo
 * después de comprobar que la sesión es suya.
 */
export const getClientSession = cache(async (organizationId: string): Promise<ClientSession | null> => {
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "cliente" || profile.organization_id !== organizationId || !profile.is_active) {
    return null;
  }
  const admin = createAdminClient();
  const { data: client } = await admin
    .from("clients")
    .select("id, phone, stamps")
    .eq("organization_id", organizationId)
    .eq("profile_id", profile.id)
    .maybeSingle();
  return {
    profileId: profile.id,
    organizationId,
    username: profile.username,
    fullName: profile.full_name,
    clientId: client?.id ?? null,
    phone: client?.phone ?? null,
    stamps: client?.stamps ?? 0,
  };
});
