import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getPublicOrganization, getPublicSedes } from "@/lib/public-data";
import { getPublicCatalog, isStoreEnabled } from "@/lib/store-data";
import { PublicShell } from "@/components/publico/shell";
import { StoreBottomBar } from "@/components/tienda/bottom-bar";
import { CartView } from "@/components/tienda/cart-view";
import { StoreHeader } from "@/components/tienda/store-header";

export const metadata: Metadata = { title: "Tu carrito", robots: { index: false } };

export default async function CarritoPage({ params }: PageProps<"/[slug]/tienda/carrito">) {
  const { slug } = await params;
  const org = await getPublicOrganization(slug.toLowerCase());
  if (!org || !org.is_active || !(await isStoreEnabled(org.id))) notFound();

  const [{ products }, sedes] = await Promise.all([getPublicCatalog(org.id), getPublicSedes(org.id)]);

  return (
    <PublicShell themeColor={org.theme_color}>
      <StoreHeader slug={org.slug} name={org.name} logoUrl={org.logo_url} backHref={`/${org.slug}/tienda`} backLabel="Seguir comprando" />
      <main className="mx-auto flex max-w-2xl flex-col gap-6 px-5 py-6">
        <h1 className="font-display text-3xl font-bold">Tu carrito</h1>
        <CartView
          slug={org.slug}
          catalog={products.map((p) => ({ id: p.id, name: p.name, price: p.price, photo: p.photos[0] ?? null, soldOut: p.soldOut }))}
          hasWhatsapp={Boolean(sedes[0]?.whatsapp)}
          turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || null}
        />
      </main>
      <StoreBottomBar slug={org.slug} hideCart />
    </PublicShell>
  );
}
