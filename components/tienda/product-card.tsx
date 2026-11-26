import Image from "next/image";
import Link from "next/link";
import { Package } from "lucide-react";

import { formatMoney } from "@/lib/dates";
import type { PublicProduct } from "@/lib/store-data";
import { AddToCart } from "@/components/tienda/add-to-cart";

/** Tarjeta de producto para la tienda pública y la portada. */
export function ProductCard({ slug, product }: { slug: string; product: PublicProduct }) {
  const href = `/${slug}/tienda/p/${product.id}`;
  const photo = product.photos[0] ?? null;

  return (
    <li className="pub-card flex flex-col overflow-hidden">
      <Link href={href} className="relative block aspect-square bg-[var(--pub-card-2)]">
        {photo ? (
          <Image
            src={photo}
            alt={product.name}
            fill
            sizes="(min-width: 640px) 33vw, 50vw"
            className={`object-cover transition-transform duration-300 hover:scale-105 ${product.soldOut ? "opacity-50 grayscale" : ""}`}
          />
        ) : (
          <span className="flex h-full items-center justify-center">
            <Package className="pub-muted h-10 w-10" aria-hidden="true" />
          </span>
        )}
        {product.soldOut && (
          <span className="absolute left-2 top-2 rounded-full bg-black/75 px-2.5 py-1 text-xs font-semibold">Agotado</span>
        )}
        {!product.soldOut && product.fewLeft && (
          <span className="absolute left-2 top-2 rounded-full bg-black/75 px-2.5 py-1 text-xs font-semibold">
            ¡Quedan {product.fewLeft}!
          </span>
        )}
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <Link href={href} className="line-clamp-2 font-semibold leading-snug hover:underline">
          {product.name}
        </Link>
        <p className="pub-accent mt-auto text-lg font-bold">{formatMoney(product.price)}</p>
        <AddToCart
          product={{ id: product.id, name: product.name, price: product.price, photo }}
          soldOut={product.soldOut}
          compact
        />
      </div>
    </li>
  );
}
