"use client";

import * as React from "react";

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  photo: string | null;
  quantity: number;
}

interface CartContextValue {
  slug: string;
  items: CartItem[];
  /** false hasta leer el carrito guardado (evita parpadeos al cargar). */
  ready: boolean;
  count: number;
  total: number;
  add: (item: Omit<CartItem, "quantity">, quantity?: number) => void;
  setQuantity: (productId: string, quantity: number) => void;
  remove: (productId: string) => void;
  replace: (items: CartItem[]) => void;
  clear: () => void;
}

const CartContext = React.createContext<CartContextValue | null>(null);

const MAX_QUANTITY = 99;
const MAX_ITEMS = 30;

/**
 * Carrito de la tienda. Vive en el celular del cliente (localStorage), uno
 * por barbería, sin necesidad de registrarse. Los precios que guarda son solo
 * para mostrar: el pedido real se calcula en el servidor.
 */
export function CartProvider({ slug, children }: { slug: string; children: React.ReactNode }) {
  const storageKey = `cortapp.cart.${slug}`;
  const [items, setItems] = React.useState<CartItem[]>([]);
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
      if (Array.isArray(saved)) {
        setItems(
          saved
            .filter((i) => i && typeof i.productId === "string" && typeof i.quantity === "number")
            .slice(0, MAX_ITEMS)
        );
      }
    } catch {
      /* carrito vacío si no se puede leer */
    }
    setReady(true);
  }, [storageKey]);

  React.useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(items));
    } catch {
      /* sin almacenamiento: el carrito dura mientras la página esté abierta */
    }
  }, [items, ready, storageKey]);

  const value = React.useMemo<CartContextValue>(() => {
    const clamp = (n: number) => Math.max(1, Math.min(MAX_QUANTITY, Math.round(n)));
    return {
      slug,
      items,
      ready,
      count: items.reduce((sum, i) => sum + i.quantity, 0),
      total: items.reduce((sum, i) => sum + i.price * i.quantity, 0),
      add: (item, quantity = 1) =>
        setItems((current) => {
          const existing = current.find((i) => i.productId === item.productId);
          if (existing) {
            return current.map((i) =>
              i.productId === item.productId ? { ...i, ...item, quantity: clamp(i.quantity + quantity) } : i
            );
          }
          if (current.length >= MAX_ITEMS) return current;
          return [...current, { ...item, quantity: clamp(quantity) }];
        }),
      setQuantity: (productId, quantity) =>
        setItems((current) => current.map((i) => (i.productId === productId ? { ...i, quantity: clamp(quantity) } : i))),
      remove: (productId) => setItems((current) => current.filter((i) => i.productId !== productId)),
      replace: (next) => setItems(next.slice(0, MAX_ITEMS)),
      clear: () => setItems([]),
    };
  }, [items, ready, slug]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = React.useContext(CartContext);
  if (!context) throw new Error("useCart debe usarse dentro de <CartProvider>");
  return context;
}
