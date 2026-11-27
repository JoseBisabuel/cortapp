import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getPublicOrganization } from "@/lib/public-data";
import { resolveSlugAlias } from "@/lib/slug-alias";
import { replaceSlugInPath } from "@/lib/slug-path";
import { CartProvider } from "@/components/tienda/cart";

/** Cada barbería tiene su propio "Agregar a pantalla de inicio". */
export async function generateMetadata({ params }: LayoutProps<"/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const org = await getPublicOrganization(slug.toLowerCase());
  if (!org || !org.is_active) return {};
  return {
    manifest: `/${org.slug}/manifest.webmanifest`,
    appleWebApp: { capable: true, title: org.name, statusBarStyle: "black-translucent" },
    icons: org.logo_url ? { icon: "/brand/logo-icon.svg", apple: org.logo_url } : undefined,
  };
}

/** Todas las páginas públicas de una barbería comparten su carrito. */
export default async function PublicBarberiaLayout({ children, params }: LayoutProps<"/[slug]">) {
  const { slug } = await params;
  const lower = slug.toLowerCase();

  // Enlace anterior o variante (la barbería cambió su enlace): se lleva al
  // oficial, conservando la página (/agendar, la cita, el carrito...).
  const canonical = await resolveSlugAlias(lower);
  if (canonical) {
    const path = (await headers()).get("x-cortapp-path") ?? `/${lower}`;
    redirect(replaceSlugInPath(path, lower, canonical));
  }

  return <CartProvider slug={lower}>{children}</CartProvider>;
}
