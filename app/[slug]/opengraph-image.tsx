import { ImageResponse } from "next/og";

import { getPublicOrganization } from "@/lib/public-data";
import { DEFAULT_THEME_COLOR, isHexColor, readableInk } from "@/lib/theme";

/**
 * Imagen que se ve al compartir el enlace de la barbería por WhatsApp o
 * redes. Solo texto y el color de la barbería (sin fotos), para que se
 * genere siempre sin importar el formato del logo.
 */
export const alt = "Agenda tu cita en línea";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const org = await getPublicOrganization(slug.toLowerCase());
  const name = org?.name ?? "CortApp";
  const tagline = org?.tagline ?? "Agenda tu cita en línea, sin esperar respuesta";
  const accent = isHexColor(org?.theme_color) ? org.theme_color : DEFAULT_THEME_COLOR;
  const ink = readableInk(accent);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: `radial-gradient(ellipse at 15% 0%, ${accent}55, transparent 60%), #0f0d0b`,
          color: "#f3ece2",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <div
            style={{
              width: 120,
              height: 120,
              borderRadius: 999,
              background: accent,
              color: ink,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 64,
              fontWeight: 800,
            }}
          >
            {name.trim().charAt(0).toUpperCase()}
          </div>
          <div style={{ display: "flex", fontSize: 30, color: "#a79d90" }}>Barbería</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "flex", fontSize: 84, fontWeight: 800, lineHeight: 1.05 }}>{name.slice(0, 40)}</div>
          <div style={{ display: "flex", fontSize: 36, color: "#a79d90" }}>{tagline.slice(0, 90)}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div
            style={{
              display: "flex",
              background: accent,
              color: ink,
              fontSize: 34,
              fontWeight: 700,
              padding: "18px 36px",
              borderRadius: 999,
            }}
          >
            Agenda tu corte
          </div>
          <div style={{ display: "flex", fontSize: 26, color: "#a79d90" }}>CortApp</div>
        </div>
      </div>
    ),
    size
  );
}
