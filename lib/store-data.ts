import "server-only";
import { cache } from "react";

import { createAdminClient } from "@/lib/supabase/admin";
import type { PublicCategory, PublicProduct } from "@/lib/store-catalog";

export type { PublicCategory, PublicProduct } from "@/lib/store-catalog";
export { pickFeatured } from "@/lib/store-catalog";

/**
 * Lecturas PÚBLICAS de la tienda (sin sesión, con service role). Cada función
 * filtra por la barbería y devuelve solo lo que se muestra al cliente.
 */

/** ¿La barbería tiene la tienda contratada? */
export const isStoreEnabled = cache(async (organizationId: string): Promise<boolean> => {
  const admin = createAdminClient();
  const { data } = await admin
    .from("organization_modules")
    .select("enabled, modules!inner(key)")
    .eq("organization_id", organizationId)
    .eq("modules.key", "tienda")
    .eq("enabled", true)
    .maybeSingle();
  return Boolean(data);
});

export const getPublicCatalog = cache(
  async (organizationId: string): Promise<{ categories: PublicCategory[]; products: PublicProduct[] }> => {
    const admin = createAdminClient();
    const [{ data: categories }, { data: products }] = await Promise.all([
      admin
        .from("product_categories")
        .select("id, name")
        .eq("organization_id", organizationId)
        .order("sort_order")
        .order("name"),
      admin
        .from("products")
        .select("id, category_id, name, description, price, photos, is_featured, is_available, track_stock, stock")
        .eq("organization_id", organizationId)
        .order("sort_order")
        .order("name"),
    ]);

    return {
      categories: categories ?? [],
      products: (products ?? []).map((p) => {
        const units = p.track_stock ? (p.stock ?? 0) : null;
        return {
          id: p.id,
          categoryId: p.category_id,
          name: p.name,
          description: p.description,
          price: p.price,
          photos: p.photos ?? [],
          featured: p.is_featured,
          soldOut: !p.is_available || units === 0,
          fewLeft: units !== null && units > 0 && units <= 3 ? units : null,
        };
      }),
    };
  }
);
