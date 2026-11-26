"use client";

import Link from "next/link";
import { Scissors, ShoppingBag, ShoppingCart } from "lucide-react";

import { formatMoney } from "@/lib/dates";
import { useCart } from "@/components/tienda/cart";

/**
 * Barra fija abajo: "Agenda tu corte" siempre a la vista y, si hay productos
 * en el carrito, el acceso al carrito con el total.
 */
export function StoreBottomBar({
  slug,
  screen = "tienda",
  hasStore = true,
  hideCart = false,
}: {
  slug: string;
  /** En la tienda el botón lleva a agendar; en agendar, a la tienda. */
  screen?: "tienda" | "agendar";
  hasStore?: boolean;
  /** En la página del carrito no hace falta el acceso al carrito. */
  hideCart?: boolean;
}) {
  const cart = useCart();
  const hasCart = hasStore && !hideCart && cart.ready && cart.count > 0;
  const showAgenda = screen === "tienda";
  const showStore = screen === "agendar" && hasStore;
  if (!showAgenda && !showStore && !hasCart) return null;

  return (
    <>
      {/* Espacio para que la barra no tape el final de la página. */}
      <div aria-hidden="true" className="h-24" />
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--pub-line)] bg-[color-mix(in_srgb,var(--pub-bg)_88%,transparent)] px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-2xl gap-2">
          {showAgenda && (
            <Link href={`/${slug}/agendar`} className="pub-btn pub-btn-primary flex-1 text-base">
              <Scissors className="h-5 w-5" aria-hidden="true" />
              Agenda tu corte
            </Link>
          )}
          {showStore && (
            <Link href={`/${slug}`} className="pub-btn flex-1 text-base">
              <ShoppingBag className="h-5 w-5" aria-hidden="true" />
              Ver tienda
            </Link>
          )}
          {hasCart && (
            <Link href={`/${slug}/tienda/carrito`} className={`pub-btn ${showAgenda || showStore ? "" : "pub-btn-primary flex-1"} text-base`}>
              <ShoppingCart className="h-5 w-5" aria-hidden="true" />
              <span>
                {cart.count}
                <span className="sr-only"> producto(s) en el carrito</span>
                {!showAgenda && !showStore && <> · {formatMoney(cart.total)}</>}
              </span>
            </Link>
          )}
        </div>
      </div>
    </>
  );
}
