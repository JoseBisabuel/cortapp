import type { Metadata, Viewport } from "next";
import { Geist, Playfair_Display } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const display = Playfair_Display({ variable: "--font-display", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "CortApp", template: "%s · CortApp" },
  description: "CortApp — agenda en línea y tarjeta digital para barberías.",
  applicationName: "CortApp",
  icons: { icon: "/brand/logo-icon.svg" },
  appleWebApp: { capable: true, title: "CortApp", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#14110f",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${geistSans.variable} ${display.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
