import type { MetadataRoute } from "next";

// PWA: con este manifiesto el navegador ofrece "Instalar app". Las
// notificaciones push se activan en la Fase 4 (ver docs/manual-pwa.md).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CortApp",
    short_name: "CortApp",
    description: "Agenda y gestión para barberías",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#14110f",
    theme_color: "#14110f",
    lang: "es-AR",
    icons: [
      { src: "/icons/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
