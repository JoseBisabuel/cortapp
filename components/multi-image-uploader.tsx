"use client";

import * as React from "react";
import Image from "next/image";
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, Trash2 } from "lucide-react";

import { compressImage } from "@/lib/image-compress";
import { IMAGES_BUCKET } from "@/lib/storage";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

interface MultiImageUploaderProps {
  /** Nombre del campo que se repite una vez por foto (formData.getAll). */
  name: string;
  label: string;
  help?: string;
  organizationId: string;
  folder: string;
  initialUrls?: string[];
  max?: number;
}

/**
 * Varias fotos (la primera es la principal). Se reducen en el navegador y se
 * suben a <organization_id>/<carpeta>/ en el bucket público.
 */
export function MultiImageUploader({
  name,
  label,
  help,
  organizationId,
  folder,
  initialUrls = [],
  max = 6,
}: MultiImageUploaderProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [urls, setUrls] = React.useState<string[]>(initialUrls);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function onFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []).slice(0, max - urls.length);
    event.target.value = "";
    if (files.length === 0) return;

    setError(null);
    setBusy(true);
    const supabase = createClient();
    try {
      for (const file of files) {
        const compressed = await compressImage(file, { maxSize: 1200, square: false });
        if (compressed.size > 2 * 1024 * 1024) throw new Error("Una imagen sigue siendo muy pesada (máx. 2 MB)");
        const path = `${organizationId}/${folder}/${crypto.randomUUID()}.${compressed.name.split(".").pop()}`;
        const { error: uploadError } = await supabase.storage
          .from(IMAGES_BUCKET)
          .upload(path, compressed, { contentType: compressed.type, upsert: false });
        if (uploadError) throw new Error("No se pudo subir una imagen. Intenta de nuevo.");
        const { data } = supabase.storage.from(IMAGES_BUCKET).getPublicUrl(path);
        setUrls((current) => [...current, data.publicUrl].slice(0, max));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo subir la imagen");
    } finally {
      setBusy(false);
    }
  }

  function move(index: number, delta: number) {
    setUrls((current) => {
      const next = [...current];
      const target = index + delta;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium text-brand-ink">{label}</span>
      {help && <p className="text-xs text-brand-muted">{help}</p>}
      {urls.map((url) => (
        <input key={url} type="hidden" name={name} value={url} />
      ))}

      {urls.length > 0 && (
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {urls.map((url, index) => (
            <li key={url} className="flex flex-col gap-1">
              <div className="relative aspect-square overflow-hidden rounded-[var(--radius-brand-sm)] border border-brand-border bg-black/5">
                <Image src={url} alt={`Foto ${index + 1}`} fill sizes="160px" className="object-cover" />
                {index === 0 && (
                  <span className="absolute left-1 top-1 rounded bg-brand-ink/80 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    Principal
                  </span>
                )}
              </div>
              <div className="flex justify-between">
                <button
                  type="button"
                  onClick={() => move(index, -1)}
                  disabled={index === 0}
                  aria-label={`Mover foto ${index + 1} a la izquierda`}
                  className="rounded p-1 text-brand-muted hover:text-brand-ink disabled:opacity-30"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setUrls((current) => current.filter((u) => u !== url))}
                  aria-label={`Quitar foto ${index + 1}`}
                  className="rounded p-1 text-brand-danger hover:bg-brand-danger/10"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => move(index, 1)}
                  disabled={index === urls.length - 1}
                  aria-label={`Mover foto ${index + 1} a la derecha`}
                  className="rounded p-1 text-brand-muted hover:text-brand-ink disabled:opacity-30"
                >
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {urls.length < max && (
        <div>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={onFiles}
            aria-label={label}
          />
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => inputRef.current?.click()}>
            {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <ImagePlus aria-hidden="true" />}
            {busy ? "Subiendo..." : `Agregar fotos (${urls.length}/${max})`}
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-xs text-brand-danger">
          {error}
        </p>
      )}
    </div>
  );
}
