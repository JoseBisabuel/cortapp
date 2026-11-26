/** Tipos y reglas del catálogo público (sin acceso a la base: se pueden probar). */

export interface PublicCategory {
  id: string;
  name: string;
}

export interface PublicProduct {
  id: string;
  categoryId: string | null;
  name: string;
  description: string | null;
  price: number;
  photos: string[];
  featured: boolean;
  /** No disponible o sin unidades. */
  soldOut: boolean;
  /** Unidades restantes solo cuando quedan pocas (para avisar). */
  fewLeft: number | null;
}

/**
 * Productos destacados para la portada: primero los marcados como destacados
 * y disponibles; si no hay, los primeros disponibles.
 */
export function pickFeatured(products: PublicProduct[], max = 6): PublicProduct[] {
  const available = products.filter((p) => !p.soldOut);
  const featured = available.filter((p) => p.featured);
  return (featured.length > 0 ? featured : available).slice(0, max);
}
