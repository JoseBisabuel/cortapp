import { getPublicOrganization } from "@/lib/public-data";
import { DEFAULT_THEME_COLOR, isHexColor } from "@/lib/theme";

/**
 * Manifiesto propio de cada barbería: si un cliente agrega la página a la
 * pantalla de inicio, el ícono lleva el nombre de la barbería y abre SU
 * página (no el panel de CortApp).
 */
export async function GET(_request: Request, ctx: RouteContext<"/[slug]/manifest.webmanifest">) {
  const { slug } = await ctx.params;
  const org = await getPublicOrganization(slug.toLowerCase());
  if (!org || !org.is_active) return new Response("No encontrado", { status: 404 });

  const icons: { src: string; sizes: string; type?: string; purpose?: string }[] = [
    { src: "/icons/192", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "any" },
  ];
  // El logo de la barbería va primero cuando existe.
  if (org.logo_url) icons.unshift({ src: org.logo_url, sizes: "512x512", purpose: "any" });

  const manifest = {
    name: org.name,
    short_name: org.name.slice(0, 24),
    description: org.tagline ?? `Agenda tu cita en ${org.name}`,
    id: `/${org.slug}`,
    start_url: `/${org.slug}`,
    scope: `/${org.slug}`,
    display: "standalone",
    orientation: "portrait",
    background_color: "#0f0d0b",
    theme_color: isHexColor(org.theme_color) ? org.theme_color : DEFAULT_THEME_COLOR,
    lang: "es-AR",
    icons,
  };

  return new Response(JSON.stringify(manifest), {
    headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" },
  });
}
