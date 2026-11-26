import * as React from "react";

import { BrandFooter } from "@/components/brand-footer";
import { AutoRefresh } from "@/components/publico/auto-refresh";
import { DEFAULT_THEME_COLOR, isHexColor, readableInk } from "@/lib/theme";

/**
 * Envoltorio de todas las páginas públicas de una barbería: tema oscuro con
 * el color de la barbería como acento y el pie de página de NovaStudio.
 */
export function PublicShell({
  themeColor,
  children,
}: {
  themeColor: string | null;
  children: React.ReactNode;
}) {
  const accent = isHexColor(themeColor) ? themeColor : DEFAULT_THEME_COLOR;
  const style = { "--accent": accent, "--accent-ink": readableInk(accent) } as React.CSSProperties;

  return (
    <div className="pub flex min-h-screen flex-col" style={style}>
      <AutoRefresh />
      <div className="flex-1">{children}</div>
      <BrandFooter className="!py-6 text-white/50 [&_a]:text-white/80" />
    </div>
  );
}
