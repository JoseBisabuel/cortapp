import "server-only";
import { cache } from "react";

import { createAdminClient } from "@/lib/supabase/admin";

/**
 * ¿La barbería tiene contratado este módulo? Para páginas públicas o de
 * clientes (sin sesión de personal), con la service role.
 */
export const isPublicModuleEnabled = cache(async (organizationId: string, key: string): Promise<boolean> => {
  const admin = createAdminClient();
  const { data } = await admin
    .from("organization_modules")
    .select("enabled, modules!inner(key)")
    .eq("organization_id", organizationId)
    .eq("modules.key", key)
    .eq("enabled", true)
    .maybeSingle();
  return Boolean(data);
});
