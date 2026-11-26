import { ImageResponse } from "next/og";

// Íconos PNG de la PWA generados al vuelo (192 y 512) a partir de la marca,
// para no depender de archivos binarios. Reemplazables por PNG propios en
// public/icons/ cuando haya logo definitivo.
const ALLOWED = new Set([192, 512]);

export async function GET(_request: Request, ctx: RouteContext<"/icons/[size]">) {
  const { size: raw } = await ctx.params;
  const size = Number(raw);
  if (!ALLOWED.has(size)) return new Response("No encontrado", { status: 404 });

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#14110f",
          color: "#d4a24c",
          fontSize: size * 0.5,
          fontWeight: 700,
        }}
      >
        C
      </div>
    ),
    { width: size, height: size }
  );
}
