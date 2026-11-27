import Image from "next/image";
import Link from "next/link";
import { ExternalLink, Package, Plus } from "lucide-react";

import { getCurrentOrganization } from "@/lib/auth";
import { formatMoney } from "@/lib/dates";
import { countNewOrders, requireStorePage } from "@/lib/store-admin";
import { createClient } from "@/lib/supabase/server";
import { AvailabilitySwitch } from "@/components/tienda/admin-controls";
import { StoreNav } from "@/components/tienda/store-nav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { selectClass } from "@/components/form-bits";

export default async function TiendaPage({ searchParams }: PageProps<"/dashboard/tienda">) {
  const profile = await requireStorePage();
  const query = await searchParams;
  const filter = Array.isArray(query.categoria) ? query.categoria[0] : query.categoria;

  const supabase = await createClient();
  const [org, { data: categories }, { data: products }, newOrders] = await Promise.all([
    getCurrentOrganization(profile.organization_id),
    supabase.from("product_categories").select("id, name").order("sort_order").order("name"),
    supabase.from("products").select("*").order("sort_order").order("name"),
    countNewOrders(profile.organization_id),
  ]);

  const categoryName = new Map((categories ?? []).map((c) => [c.id, c.name]));
  const visible = (products ?? []).filter((p) =>
    !filter ? true : filter === "sin" ? p.category_id === null : p.category_id === filter
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">Tienda</h1>
          <p className="text-sm text-brand-muted">Tus productos aparecen en tu página pública con carrito y pedido por WhatsApp.{org?.max_productos != null && ` Tu plan permite ${org.max_productos} producto(s).`}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {org && (
            <Button asChild variant="outline">
              <Link href={`/${org.slug}/tienda`} target="_blank">
                <ExternalLink aria-hidden="true" />
                Ver tienda
              </Link>
            </Button>
          )}
          {(org?.max_productos == null || (products ?? []).length < org.max_productos) && (
            <Button asChild>
              <Link href="/dashboard/tienda/nuevo">
                <Plus aria-hidden="true" />
                Nuevo producto
              </Link>
            </Button>
          )}
        </div>
      </div>

      <StoreNav active="productos" newOrders={newOrders} />

      {(categories ?? []).length > 0 && (products ?? []).length > 0 && (
        <form className="flex items-end gap-2">
          <label className="flex flex-col gap-1.5 text-sm font-medium text-brand-ink">
            Filtrar por categoría
            <select name="categoria" defaultValue={filter ?? ""} className={`${selectClass} min-w-52`}>
              <option value="">Todas</option>
              {(categories ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
              <option value="sin">Sin categoría</option>
            </select>
          </label>
          <Button type="submit" variant="outline">
            Filtrar
          </Button>
        </form>
      )}

      {visible.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-[var(--radius-brand-md)] border border-dashed border-brand-border bg-white p-10 text-center text-brand-muted">
          <Package className="h-8 w-8" aria-hidden="true" />
          {(products ?? []).length === 0
            ? "Aún no tienes productos. Crea el primero con «Nuevo producto»."
            : "No hay productos en esta categoría."}
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {visible.map((product) => {
            const soldOut = product.track_stock && (product.stock ?? 0) === 0;
            return (
              <li key={product.id}>
                <Card>
                  <CardContent className="flex flex-wrap items-center gap-3 p-4">
                    {product.photos[0] ? (
                      <Image src={product.photos[0]} alt="" width={64} height={64} className="h-16 w-16 shrink-0 rounded-[var(--radius-brand-sm)] object-cover" />
                    ) : (
                      <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[var(--radius-brand-sm)] bg-black/5 text-brand-muted">
                        <Package className="h-6 w-6" aria-hidden="true" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-brand-ink">{product.name}</p>
                      <p className="text-sm text-brand-muted">
                        {formatMoney(product.price)}
                        {" · "}
                        {product.category_id ? categoryName.get(product.category_id) : "Sin categoría"}
                        {product.track_stock && ` · ${product.stock ?? 0} en stock`}
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {product.is_featured && <Badge variant="outline">Destacado</Badge>}
                        {soldOut && <Badge variant="danger">Agotado</Badge>}
                      </div>
                    </div>
                    <AvailabilitySwitch productId={product.id} name={product.name} available={product.is_available} />
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/dashboard/tienda/${product.id}`}>Editar</Link>
                    </Button>
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
