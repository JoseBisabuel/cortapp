import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getBrands } from "@/lib/brands";
import { getPublicOrganization } from "@/lib/public-data";
import { BrandVideo } from "@/components/publico/brand-video";
import { PublicShell } from "@/components/publico/shell";
import { InstagramIcon } from "@/components/publico/social-icons";
import { AgendaBanner } from "@/components/tienda/agenda-banner";
import { StoreHeader } from "@/components/tienda/store-header";

export const metadata: Metadata = { title: "Nuestras marcas" };

/** Pantalla «Nuestras marcas»: cada marca con un video corto y su Instagram. */
export default async function MarcasPage({ params }: PageProps<"/[slug]/marcas">) {
  const { slug } = await params;
  const org = await getPublicOrganization(slug.toLowerCase());
  if (!org || !org.is_active) notFound();
  const brands = getBrands(org.id);
  if (brands.length === 0) notFound();

  return (
    <PublicShell themeColor={org.theme_color}>
      <StoreHeader slug={org.slug} name={org.name} logoUrl={org.logo_url} backHref={`/${org.slug}`} backLabel="Inicio" />
      <main className="mx-auto flex max-w-2xl flex-col gap-6 px-5 py-8">
        <div>
          <p className="pub-accent text-sm font-semibold uppercase tracking-wider">Nuestras marcas</p>
          <h1 className="font-display text-3xl font-bold leading-tight">Conoce todo lo que hacemos</h1>
          <p className="pub-muted mt-2 text-sm">Toca «Conoce más» para ver cada marca en Instagram.</p>
        </div>

        <ul className="grid grid-cols-2 gap-4">
          {brands.map((brand) => (
            <li key={brand.key} className="pub-card flex flex-col overflow-hidden">
              <div className="relative aspect-[320/654] w-full bg-[var(--pub-card-2)]">
                <BrandVideo src={brand.video} poster={brand.poster} label={`Vista de las publicaciones de ${brand.name}`} />
              </div>
              <div className="flex flex-1 flex-col gap-3 p-4">
                <div>
                  <h2 className="font-display text-lg font-bold leading-snug">{brand.name}</h2>
                  <p className="pub-accent text-xs font-semibold">{brand.handle}</p>
                  <p className="pub-muted mt-2 text-sm">{brand.description}</p>
                </div>
                <a
                  href={brand.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pub-btn pub-btn-primary mt-auto w-full whitespace-nowrap px-3 text-sm"
                  aria-label={`Conoce más de ${brand.name} en Instagram`}
                >
                  <InstagramIcon className="h-4 w-4 shrink-0" />
                  Conoce más
                </a>
              </div>
            </li>
          ))}
        </ul>

        <AgendaBanner slug={org.slug} />
      </main>
    </PublicShell>
  );
}
