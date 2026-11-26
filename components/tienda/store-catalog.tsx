import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ChevronRight, Package } from "lucide-react";

import type { PublicCategory, PublicProduct } from "@/lib/store-catalog";
import { groupProducts } from "@/lib/store-groups";
import { ProductCard } from "@/components/tienda/product-card";

/**
 * Catálogo de la tienda. Con una sola categoría se ven los productos directo
 * (con su nombre); con varias, el cliente elige primero la categoría.
 */
export function StoreCatalog({
  slug,
  categories,
  products,
  selectedCategory,
}: {
  slug: string;
  categories: PublicCategory[];
  products: PublicProduct[];
  selectedCategory: string | null;
}) {
  const groups = groupProducts(categories, products);
  const direct = groups.length === 1 ? groups[0] : null;
  const showing = direct ?? groups.find((g) => g.id === selectedCategory) ?? null;

  return (
    <section aria-labelledby="tienda-title" className="flex scroll-mt-4 flex-col gap-4" id="tienda">
      <div>
        <p className="pub-accent text-sm font-semibold uppercase tracking-wider">Tienda</p>
        <h2 id="tienda-title" className="font-display text-3xl font-bold">
          {showing ? showing.name : "Elige una categoría"}
        </h2>
      </div>

      {groups.length === 0 ? (
        <div className="pub-card flex flex-col items-center gap-2 p-10 text-center">
          <Package className="pub-muted h-10 w-10" aria-hidden="true" />
          <p className="pub-muted">Muy pronto tendremos productos a la venta.</p>
        </div>
      ) : showing ? (
        <>
          {!direct && (
            <Link href={`/${slug}#tienda`} className="pub-muted inline-flex items-center gap-1 self-start text-sm hover:text-[var(--pub-text)]">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Todas las categorías
            </Link>
          )}
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {showing.products.map((product) => (
              <ProductCard key={product.id} slug={slug} product={product} />
            ))}
          </ul>
        </>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {groups.map((group) => {
            const cover = group.products.find((p) => p.photos[0])?.photos[0];
            return (
              <li key={group.id}>
                <Link
                  href={`/${slug}?categoria=${group.id}#tienda`}
                  className="pub-card flex items-center gap-4 overflow-hidden p-3 transition-colors hover:border-[var(--accent)]"
                >
                  <span className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[var(--pub-card-2)]">
                    {cover ? (
                      <Image src={cover} alt="" fill sizes="80px" className="object-cover" />
                    ) : (
                      <Package className="pub-muted absolute inset-0 m-auto h-8 w-8" aria-hidden="true" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-lg font-semibold">{group.name}</span>
                    <span className="pub-muted text-sm">{group.products.length} producto(s)</span>
                  </span>
                  <ChevronRight className="pub-accent h-5 w-5 shrink-0" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
