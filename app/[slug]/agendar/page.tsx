import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getPublicOrganization } from "@/lib/public-data";
import { loadPublicProfile } from "@/lib/public-profile";
import { AgendarScreen } from "@/components/publico/agendar-screen";
import { ProfileUnavailable } from "@/components/publico/profile-states";

export async function generateMetadata({ params }: PageProps<"/[slug]/agendar">): Promise<Metadata> {
  const { slug } = await params;
  const org = await getPublicOrganization(slug.toLowerCase());
  if (!org || !org.is_active) return { title: "Barbería no disponible" };
  return {
    title: `Agendar cita · ${org.name}`,
    description: `Reserva tu turno en ${org.name} en menos de un minuto.`,
    openGraph: { title: `Agendar cita · ${org.name}`, type: "website", locale: "es_AR" },
  };
}

/** Pantalla de AGENDAR (con banner para ir a la tienda). */
export default async function AgendarPage({ params }: PageProps<"/[slug]/agendar">) {
  const { slug } = await params;
  const loaded = await loadPublicProfile(slug);
  if (loaded.state === "missing") notFound();
  if (loaded.state !== "ok") {
    return <ProfileUnavailable name={loaded.org.name} themeColor={loaded.org.theme_color} inactive={loaded.state === "inactive"} />;
  }
  return <AgendarScreen p={loaded} isHome={!loaded.hasStore} />;
}
