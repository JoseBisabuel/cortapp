import type { PublicCategory, PublicProduct } from "./store-catalog.ts";

export const UNCATEGORIZED = "otros";

export interface StoreGroup {
  /** Id de la categoría, o "otros" para los productos sin categoría. */
  id: string;
  name: string;
  products: PublicProduct[];
}

/**
 * Agrupa los productos por categoría, en el orden de las categorías, sin
 * grupos vacíos. Los productos sin categoría van al final en "Otros".
 */
export function groupProducts(categories: PublicCategory[], products: PublicProduct[]): StoreGroup[] {
  const groups: StoreGroup[] = categories
    .map((c) => ({ id: c.id, name: c.name, products: products.filter((p) => p.categoryId === c.id) }))
    .filter((g) => g.products.length > 0);

  const known = new Set(categories.map((c) => c.id));
  const loose = products.filter((p) => !p.categoryId || !known.has(p.categoryId));
  if (loose.length > 0) {
    groups.push({ id: UNCATEGORIZED, name: groups.length > 0 ? "Otros" : "Productos", products: loose });
  }
  return groups;
}
