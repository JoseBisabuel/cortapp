/** Color principal que cada barbería elige para su perfil público. */
export const DEFAULT_THEME_COLOR = "#D4A24C";

export const THEME_PRESETS = [
  "#D4A24C",
  "#C0392B",
  "#2563EB",
  "#16A34A",
  "#7C3AED",
  "#0891B2",
  "#DB2777",
  "#EA580C",
];

/** Texto oscuro o claro que se lee bien sobre el color dado (contraste AA). */
export function readableInk(hex: string): "#14110f" | "#ffffff" {
  const channel = (start: number) => {
    const v = parseInt(hex.slice(start, start + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  return luminance > 0.4 ? "#14110f" : "#ffffff";
}

export function isHexColor(value: string | null | undefined): value is string {
  return !!value && /^#[0-9a-fA-F]{6}$/.test(value);
}
