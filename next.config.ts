import type { NextConfig } from "next";

// Encabezados de seguridad para todas las rutas. La CSP se afinará en la fase
// de seguridad (Turnstile, mapas, etc.); por ahora ya impide incrustar la app
// en otros sitios y restringe orígenes de conexión.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "object-src 'none'",
      // Mapa de Google Maps embebido en el perfil público.
      "frame-src https://www.google.com https://maps.google.com https://challenges.cloudflare.com",
      `img-src 'self' data: blob: ${supabaseUrl}`,
      `connect-src 'self' ${supabaseUrl} ${supabaseUrl.replace("https://", "wss://")} https://challenges.cloudflare.com`,
      // Next necesita estilos y scripts en línea para hidratar.
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com" +
        (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""),
    ].join("; "),
  },
];

const supabaseHost = supabaseUrl ? new URL(supabaseUrl).hostname : null;

const nextConfig: NextConfig = {
  // Permite abrir la app en desarrollo también como 127.0.0.1 (sin esto el
  // navegador no carga el JavaScript y los formularios no funcionan).
  allowedDevOrigins: ["127.0.0.1"],
  // Las imágenes de vitrina viven en el Storage público de Supabase.
  images: {
    remotePatterns: supabaseHost
      ? [{ protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/**" }]
      : [],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  experimental: {
    serverActions: { bodySizeLimit: "4.4mb" },
  },
};

export default nextConfig;
