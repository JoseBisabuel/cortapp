import { countNewOrders, requireStorePage } from "@/lib/store-admin";
import { createClient } from "@/lib/supabase/server";
import { CategoryManager } from "@/components/tienda/category-manager";
import { StoreNav } from "@/components/tienda/store-nav";

export default async function CategoriasPage() {
  const profile = await requireStorePage();
  const supabase = await createClient();
  const [{ data: categories }, { data: products }, newOrders] = await Promise.all([
    supabase.from("product_categories").select("id, name").order("sort_order").order("name"),
    supabase.from("products").select("category_id"),
    countNewOrders(profile.organization_id),
  ]);

  const counts = new Map<string, number>();
  for (const p of products ?? []) if (p.category_id) counts.set(p.category_id, (counts.get(p.category_id) ?? 0) + 1);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-brand-ink">Tienda</h1>
        <p className="text-sm text-brand-muted">
          Si tienes una sola categoría, tus clientes ven los productos directo. Con varias, eligen primero la categoría.
        </p>
      </div>
      <StoreNav active="categorias" newOrders={newOrders} />
      <CategoryManager
        categories={(categories ?? []).map((c) => ({ id: c.id, name: c.name, productCount: counts.get(c.id) ?? 0 }))}
      />
    </div>
  );
}
