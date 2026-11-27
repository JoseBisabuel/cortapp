import "server-only";
import { cache } from "react";

import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Si «slug» es un enlace anterior (o una variante) de una barbería, devuelve
 * el enlace oficial actual; si no, null. Un enlace oficial nunca es alias.
 */
export const resolveSlugAlias = cache(async (slug: string): Promise<string | null> => {
  if (!/^[a-z0-9-]{2,60}$/.test(slug)) return null;
  const admin = createAdminClient();
  const { data: alias } = await admin.from("slug_aliases").select("organization_id").eq("alias", slug).maybeSingle();
  if (!alias) return null;
  const { data: org } = await admin.from("organizations").select("slug").eq("id", alias.organization_id).maybeSingle();
  return org && org.slug !== slug ? org.slug : null;
});
