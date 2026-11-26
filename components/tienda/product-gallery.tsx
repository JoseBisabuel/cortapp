"use client";

import * as React from "react";
import Image from "next/image";
import { Package } from "lucide-react";

/** Foto principal grande y miniaturas para cambiarla. */
export function ProductGallery({ photos, name, soldOut }: { photos: string[]; name: string; soldOut: boolean }) {
  const [active, setActive] = React.useState(0);
  const current = photos[active];

  return (
    <div className="flex flex-col gap-3">
      <div className="pub-card relative aspect-square overflow-hidden">
        {current ? (
          <Image
            src={current}
            alt={photos.length > 1 ? `${name}, foto ${active + 1} de ${photos.length}` : name}
            fill
            priority
            sizes="(min-width: 672px) 640px, 100vw"
            className={`object-cover ${soldOut ? "opacity-60 grayscale" : ""}`}
          />
        ) : (
          <span className="flex h-full items-center justify-center">
            <Package className="pub-muted h-14 w-14" aria-hidden="true" />
          </span>
        )}
      </div>
      {photos.length > 1 && (
        <ul className="flex gap-2 overflow-x-auto pb-1">
          {photos.map((photo, index) => (
            <li key={photo}>
              <button
                type="button"
                onClick={() => setActive(index)}
                aria-label={`Ver foto ${index + 1}`}
                aria-pressed={index === active}
                className={`relative block h-16 w-16 overflow-hidden rounded-xl border-2 ${
                  index === active ? "border-[var(--accent)]" : "border-transparent opacity-70 hover:opacity-100"
                }`}
              >
                <Image src={photo} alt="" fill sizes="64px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
