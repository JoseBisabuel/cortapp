import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getPublicOrganization } from "@/lib/public-data";
import { loadPublicProfile } from "@/lib/public-profile";
import { AgendarScreen } from "@/components/publico/agendar-screen";
import {
  GallerySection,
  HoursSection,
  LegalLinks,
  LocationSection,
  NewsSection,
  NoticeBanners,
  ProfileHero,
  QuickActions,
} from "@/components/publico/profile-parts";
import { ProfileUnavailable } from "@/components/publico/profile-states";
import { PublicShell } from "@/components/publico/shell";
import { AgendaBanner } from "@/components/tienda/agenda-banner";
import { StoreBottomBar } from "@/components/tienda/bottom-bar";
import { StoreCatalog } from "@/components/tienda/store-catalog";

export async function generateMetadata({ params }: PageProps<"/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const org = await getPublicOrganization(slug.toLowerCase());
  if (!org || !org.is_active) return { title: "Barbería no disponible" };
  const description = org.tagline ?? `Agenda tu cita en ${org.name}. Servicios, tienda, horarios y ubicación.`;
  return {
    title: org.name,
    description,
    openGraph: { title: org.name, description, type: "website", locale: "es_AR" },
  };
}

/**
 * Portada de la barbería. Con tienda: es la TIENDA, con un banner grande para
 * agendar. Sin tienda: es directamente la pantalla de agendar.
 */
export default async function PublicHomePage({ params, searchParams }: PageProps<"/[slug]">) {
  const { slug } = await params;
  const query = await searchParams;
  const loaded = await loadPublicProfile(slug);
  if (loaded.state === "missing") notFound();
  if (loaded.state !== "ok") {
    return <ProfileUnavailable name={loaded.org.name} themeColor={loaded.org.theme_color} inactive={loaded.state === "inactive"} />;
  }
  const p = loaded;
  if (!p.hasStore || !p.catalog) return <AgendarScreen p={p} isHome />;

  const categoria = Array.isArray(query.categoria) ? query.categoria[0] : query.categoria;

  return (
    <PublicShell themeColor={p.org.theme_color}>
      <main>
        <ProfileHero p={p} />
        <div className="mx-auto flex max-w-2xl flex-col gap-6 px-5 pb-12">
          <NoticeBanners p={p} />
          <QuickActions p={p} screen="tienda" />
          <AgendaBanner slug={p.org.slug} />
          <StoreCatalog slug={p.org.slug} categories={p.catalog.categories} products={p.catalog.products} selectedCategory={categoria ?? null} />
          <NewsSection p={p} />
          <GallerySection p={p} />
          <HoursSection p={p} />
          <LocationSection p={p} />
          <LegalLinks slug={p.org.slug} />
        </div>
      </main>
      <StoreBottomBar slug={p.org.slug} screen="tienda" hasStore />
    </PublicShell>
  );
}
