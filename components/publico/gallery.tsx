"use client";

import * as React from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

interface Photo {
  id: string;
  url: string;
  caption: string | null;
  category: string;
}

const CATEGORY_LABEL: Record<string, string> = { trabajos: "Trabajos", local: "El local", productos: "Productos" };

/** Galería con filtro por categoría y visor a pantalla completa. */
export function Gallery({ photos }: { photos: Photo[] }) {
  const categories = [...new Set(photos.map((p) => p.category))];
  const [filter, setFilter] = React.useState<string | null>(null);
  const [open, setOpen] = React.useState<number | null>(null);
  const visible = filter ? photos.filter((p) => p.category === filter) : photos;

  React.useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") setOpen((i) => (i === null ? i : (i + 1) % visible.length));
      if (e.key === "ArrowLeft") setOpen((i) => (i === null ? i : (i - 1 + visible.length) % visible.length));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, visible.length]);

  const current = open !== null ? visible[open] : null;

  return (
    <div className="flex flex-col gap-4">
      {categories.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar fotos">
          <button type="button" className="pub-chip min-h-9 px-3 text-sm" aria-pressed={filter === null} onClick={() => setFilter(null)}>
            Todas
          </button>
          {categories.map((c) => (
            <button key={c} type="button" className="pub-chip min-h-9 px-3 text-sm" aria-pressed={filter === c} onClick={() => setFilter(c)}>
              {CATEGORY_LABEL[c] ?? c}
            </button>
          ))}
        </div>
      )}
      <ul className="grid grid-cols-3 gap-2">
        {visible.map((photo, index) => (
          <li key={photo.id}>
            <button
              type="button"
              onClick={() => setOpen(index)}
              className="relative block aspect-square w-full overflow-hidden rounded-xl"
              aria-label={photo.caption ? `Ver foto: ${photo.caption}` : `Ver foto ${index + 1}`}
            >
              <Image src={photo.url} alt={photo.caption ?? ""} fill sizes="(min-width: 672px) 210px, 33vw" className="object-cover transition-transform duration-300 hover:scale-105" />
            </button>
          </li>
        ))}
      </ul>

      {current && (
        <div role="dialog" aria-modal="true" aria-label="Foto ampliada" className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4" onClick={() => setOpen(null)}>
          <button type="button" onClick={() => setOpen(null)} className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white" aria-label="Cerrar">
            <X className="h-6 w-6" aria-hidden="true" />
          </button>
          {visible.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen((i) => (i === null ? i : (i - 1 + visible.length) % visible.length));
                }}
                className="absolute left-2 rounded-full bg-white/10 p-2 text-white"
                aria-label="Foto anterior"
              >
                <ChevronLeft className="h-6 w-6" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen((i) => (i === null ? i : (i + 1) % visible.length));
                }}
                className="absolute right-2 rounded-full bg-white/10 p-2 text-white"
                aria-label="Foto siguiente"
              >
                <ChevronRight className="h-6 w-6" aria-hidden="true" />
              </button>
            </>
          )}
          <figure className="flex max-h-full max-w-3xl flex-col items-center gap-3" onClick={(e) => e.stopPropagation()}>
            <div className="relative h-[75vh] w-[90vw] max-w-3xl">
              <Image src={current.url} alt={current.caption ?? ""} fill sizes="90vw" className="object-contain" />
            </div>
            {current.caption && <figcaption className="text-center text-sm text-white/80">{current.caption}</figcaption>}
          </figure>
        </div>
      )}
    </div>
  );
}
