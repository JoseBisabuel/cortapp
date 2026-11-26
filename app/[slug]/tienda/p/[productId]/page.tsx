import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { formatMoney } from "@/lib/dates";
import { getPublicOrganization } from "@/lib/public-data";
import { getPublicCatalog, isStoreEnabled } from "@/lib/store-data";
import { PublicShell } from "@/components/publico/shell";
import { AddToCart } from "@/components/tienda/add-to-cart";
import { AgendaBanner } from "@/components/tienda/agenda-banner";
import { StoreBottomBar } from "@/components/tienda/bottom-bar";
import { ProductGallery } from "@/components/tienda/product-gallery";
import { StoreHeader } from "@/components/tienda/store-header";

async function load(slug: string, productId: string) {
  const org = await getPublicOrganization(slug.toLowerCase());
  if (!org || !org.is_active || !(await isStoreEnabled(org.id))) return null;
  const { categories, products } = await getPublicCatalog(org.id);
  const product = products.find((p) => p.id === productId);
  if (!product) return null;
  const category = categories.find((c) => c.id === product.categoryId) ?? null;
  return { org, product, category };
}

export async function generateMetadata({ params }: PageProps<"/[slug]/tienda/p/[productId]">): Promise<Metadata> {
  const { slug, productId } = await params;
  const data = await load(slug, productId);
  if (!data) return { title: "Producto no disponible" };
  const { org, product } = data;
  const description = product.description?.slice(0, 160) ?? `${product.name} en ${org.name}.`;
  return {
    title: `${product.name} · ${org.name}`,
    description,
    openGraph: { title: product.name, description, type: "website", locale: "es_AR", images: product.photos[0] ? [product.photos[0]] : undefined },
  };
}

export default async function ProductoPublicoPage({ params }: PageProps<"/[slug]/tienda/p/[productId]">) {
  const { slug, productId } = await params;
  const data = await load(slug, productId);
  if (!data) notFound();
  const { org, product, category } = data;

  return (
    <PublicShell themeColor={org.theme_color}>
      <StoreHeader
        slug={org.slug}
        name={org.name}
        logoUrl={org.logo_url}
        backHref={category ? `/${org.slug}/tienda?categoria=${category.id}` : `/${org.slug}/tienda`}
        backLabel={category ? category.name : "Tienda"}
      />
      <main className="mx-auto flex max-w-2xl flex-col gap-6 px-5 py-6">
        <ProductGallery photos={product.photos} name={product.name} soldOut={product.soldOut} />

        <div className="flex flex-col gap-3">
          {category && (
            <Link href={`/${org.slug}/tienda?categoria=${category.id}`} className="pub-accent self-start text-sm font-semibold uppercase tracking-wider">
              {category.name}
            </Link>
          )}
          <h1 className="font-display text-3xl font-bold leading-tight">{product.name}</h1>
          <p className="pub-accent text-3xl font-bold">{formatMoney(product.price)}</p>
          {product.soldOut ? (
            <p className="pub-muted text-sm">Este producto está agotado por ahora.</p>
          ) : (
            product.fewLeft && <p className="text-sm font-semibold">¡Quedan solo {product.fewLeft}!</p>
          )}
          <AddToCart
            product={{ id: product.id, name: product.name, price: product.price, photo: product.photos[0] ?? null }}
            soldOut={product.soldOut}
            withQuantity
          />
        </div>

        {product.description && (
          <section aria-labelledby="descripcion-title" className="pub-card p-5">
            <h2 id="descripcion-title" className="font-display text-xl font-bold">Descripción</h2>
            <p className="pub-muted mt-2 whitespace-pre-line text-sm leading-relaxed">{product.description}</p>
          </section>
        )}

        <AgendaBanner slug={org.slug} />
      </main>
      <StoreBottomBar slug={org.slug} />
    </PublicShell>
  );
}
