import "server-only";

import { MODULE_KEYS, requireModule } from "@/lib/modules";
import { requireOwner } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";

/** Páginas de la tienda en el panel: solo el dueño y con el módulo contratado. */
export async function requireStorePage() {
  const profile = await requireOwner();
  await requireModule(profile.organization_id, MODULE_KEYS.TIENDA);
  return profile;
}

/** Cantidad de pedidos nuevos (para el aviso en la pestaña). */
export async function countNewOrders(organizationId: string): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", organizationId)
    .eq("status", "nuevo");
  return count ?? 0;
}
