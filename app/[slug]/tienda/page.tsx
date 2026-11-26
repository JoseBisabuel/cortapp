import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ChevronRight, Package } from "lucide-react";

import { getPublicOrganization } from "@/lib/public-data";
import { getPublicCatalog, isStoreEnabled } from "@/lib/store-data";
import { groupProducts } from "@/lib/store-groups";
import { PublicShell } from "@/components/publico/shell";
import { AgendaBanner } from "@/components/tienda/agenda-banner";
import { StoreBottomBar } from "@/components/tienda/bottom-bar";
import { ProductCard } from "@/components/tienda/product-card";
import { StoreHeader } from "@/components/tienda/store-header";

export async function generateMetadata({ params }: PageProps<"/[slug]/tienda">): Promise<Metadata> {
  const { slug } = await params;
  const org = await getPublicOrganization(slug.toLowerCase());
  if (!org || !org.is_active) return { title: "Tienda no disponible" };
  return {
    title: `Tienda · ${org.name}`,
    description: `Productos de ${org.name}: pídelos por WhatsApp.`,
    openGraph: { title: `Tienda · ${org.name}`, type: "website", locale: "es_AR", images: org.logo_url ? [org.logo_url] : undefined },
  };
}

export default async function TiendaPublicaPage({ params, searchParams }: PageProps<"/[slug]/tienda">) {
  const { slug: rawSlug } = await params;
  const query = await searchParams;
  const org = await getPublicOrganization(rawSlug.toLowerCase());
  if (!org || !org.is_active || !(await isStoreEnabled(org.id))) notFound();

  const { categories, products } = await getPublicCatalog(org.id);
  const groups = groupProducts(categories, products);
  const requested = Array.isArray(query.categoria) ? query.categoria[0] : query.categoria;
  const selected = groups.find((g) => g.id === requested) ?? null;

  // Una sola categoría (o ninguna): se muestran los productos directo, con
  // su nombre. Con varias, el cliente elige primero la categoría.
  const direct = groups.length === 1 ? groups[0] : null;
  const showing = direct ?? selected;

  return (
    <PublicShell themeColor={org.theme_color}>
      <StoreHeader slug={org.slug} name={org.name} logoUrl={org.logo_url} backHref={`/${org.slug}`} backLabel="Inicio" />
      <main className="mx-auto flex max-w-2xl flex-col gap-6 px-5 py-6">
        <div>
          <p className="pub-accent text-sm font-semibold uppercase tracking-wider">Tienda</p>
          <h1 className="font-display text-3xl font-bold">{showing ? showing.name : "Elige una categoría"}</h1>
        </div>

        {groups.length === 0 ? (
          <div className="pub-card flex flex-col items-center gap-2 p-10 text-center">
            <Package className="pub-muted h-10 w-10" aria-hidden="true" />
            <p className="pub-muted">Muy pronto tendremos productos a la venta.</p>
          </div>
        ) : showing ? (
          <>
            {!direct && (
              <Link href={`/${org.slug}/tienda`} className="pub-muted inline-flex items-center gap-1 self-start text-sm hover:text-[var(--pub-text)]">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Todas las categorías
              </Link>
            )}
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {showing.products.map((product) => (
                <ProductCard key={product.id} slug={org.slug} product={product} />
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
                    href={`/${org.slug}/tienda?categoria=${group.id}`}
                    className="pub-card group flex items-center gap-4 overflow-hidden p-3 transition-colors hover:border-[var(--accent)]"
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

        <AgendaBanner slug={org.slug} />
      </main>
      <StoreBottomBar slug={org.slug} />
    </PublicShell>
  );
}
