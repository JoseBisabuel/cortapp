"use client";

import * as React from "react";
import { Check, Minus, Plus, ShoppingCart } from "lucide-react";

import { useCart } from "@/components/tienda/cart";

interface AddToCartProps {
  product: { id: string; name: string; price: number; photo: string | null };
  soldOut: boolean;
  /** Muestra el selector de cantidad (página del producto). */
  withQuantity?: boolean;
  /** Botón compacto para las tarjetas. */
  compact?: boolean;
}

export function AddToCart({ product, soldOut, withQuantity = false, compact = false }: AddToCartProps) {
  const cart = useCart();
  const [quantity, setQuantity] = React.useState(1);
  const [added, setAdded] = React.useState(false);

  if (soldOut) {
    return (
      <button type="button" className={`pub-btn ${compact ? "w-full" : ""}`} disabled>
        Agotado
      </button>
    );
  }

  function add() {
    cart.add({ productId: product.id, name: product.name, price: product.price, photo: product.photo }, quantity);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1800);
  }

  return (
    <div className={`flex flex-wrap items-center gap-3 ${compact ? "w-full" : ""}`}>
      {withQuantity && (
        <div className="inline-flex items-center rounded-full border border-[var(--pub-line)] bg-[var(--pub-card-2)]">
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            className="flex h-11 w-11 items-center justify-center rounded-full"
            aria-label="Quitar uno"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="min-w-8 text-center font-semibold" aria-live="polite">
            {quantity}
          </span>
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.min(99, q + 1))}
            className="flex h-11 w-11 items-center justify-center rounded-full"
            aria-label="Agregar uno"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
      <button type="button" onClick={add} className={`pub-btn pub-btn-primary ${compact ? "w-full" : ""}`}>
        {added ? <Check className="h-4 w-4" aria-hidden="true" /> : <ShoppingCart className="h-4 w-4" aria-hidden="true" />}
        <span aria-live="polite">{added ? "Agregado" : "Agregar al carrito"}</span>
      </button>
    </div>
  );
}
