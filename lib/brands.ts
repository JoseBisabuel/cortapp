/**
 * «Nuestras marcas»: las marcas hermanas que una barbería muestra en su
 * página, cada una con su Instagram. Es contenido fijo (no se edita desde el
 * panel); va por id de la barbería para que no dependa de su enlace.
 */

export interface Brand {
  key: string;
  name: string;
  handle: string;
  description: string;
  /** Instagram sin parámetros de seguimiento. */
  instagramUrl: string;
  /** Grabación del perfil de Instagram en bucle (sin sonido) e imagen mientras carga. */
  video: string;
  poster: string;
}

const MATI_MEDINA_ORG = "ea4947d0-a0ee-40c4-90f6-ec79c3e25872";

const BRANDS_BY_ORGANIZATION: Record<string, Brand[]> = {
  [MATI_MEDINA_ORG]: [
    {
      key: "mati-medina",
      name: "Mati Medina | Estilista",
      handle: "@matimedina.estilista",
      description: "Hair salon, colorimetría y cortes. Reservas por WhatsApp.",
      instagramUrl: "https://www.instagram.com/matimedina.estilista",
      video: "/marcas/mati-medina.mp4",
      poster: "/marcas/mati-medina-poster.jpg",
    },
    {
      key: "stilo24k",
      name: "Stilo24K",
      handle: "@stilo.24k",
      description: "Tienda streetwear: ropa import, zapatillas y accesorios.",
      instagramUrl: "https://www.instagram.com/stilo.24k",
      video: "/marcas/stilo24k.mp4",
      poster: "/marcas/stilo24k-poster.jpg",
    },
  ],
};

export function getBrands(organizationId: string): Brand[] {
  return BRANDS_BY_ORGANIZATION[organizationId] ?? [];
}
