"use client";

import * as React from "react";
import Image from "next/image";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";

import { compressImage } from "@/lib/image-compress";
import { IMAGES_BUCKET } from "@/lib/storage";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

interface ImageUploaderProps {
  /** Nombre del campo oculto que viaja con el formulario (URL de la imagen). */
  name: string;
  label: string;
  organizationId: string;
  /** Subcarpeta dentro de la carpeta de la barbería: "logo", "servicios"... */
  folder: string;
  initialUrl?: string | null;
  maxSize?: number;
  square?: boolean;
  /** Proporción de la vista previa, p. ej. "16/6" para portadas. */
  aspect?: string;
}

/**
 * Elige una imagen, la reduce en el navegador y la sube al bucket público,
 * dentro de <organization_id>/<carpeta>/. Las políticas de Storage solo
 * dejan escribir al personal de esa barbería. El formulario recibe la URL.
 */
export function ImageUploader({
  name,
  label,
  organizationId,
  folder,
  initialUrl = null,
  maxSize = 1200,
  square = false,
  aspect = "1/1",
}: ImageUploaderProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [url, setUrl] = React.useState<string | null>(initialUrl);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function onFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setError(null);
    setBusy(true);
    try {
      const compressed = await compressImage(file, { maxSize, square });
      if (compressed.size > 2 * 1024 * 1024) throw new Error("La imagen sigue siendo muy pesada (máx. 2 MB)");

      const path = `${organizationId}/${folder}/${crypto.randomUUID()}.${compressed.name.split(".").pop()}`;
      const supabase = createClient();
      const { error: uploadError } = await supabase.storage
        .from(IMAGES_BUCKET)
        .upload(path, compressed, { contentType: compressed.type, upsert: false });
      if (uploadError) throw new Error("No se pudo subir la imagen. Intenta de nuevo.");

      const { data } = supabase.storage.from(IMAGES_BUCKET).getPublicUrl(path);
      setUrl(data.publicUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo subir la imagen");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium text-brand-ink">{label}</span>
      <input type="hidden" name={name} value={url ?? ""} />
      <div
        className="relative w-full max-w-xs overflow-hidden rounded-[var(--radius-brand-md)] border border-dashed border-brand-border bg-black/5"
        style={{ aspectRatio: aspect }}
      >
        {url ? (
          <Image src={url} alt={label} fill sizes="320px" className="object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-brand-muted">
            <ImagePlus className="h-8 w-8" aria-hidden="true" />
          </div>
        )}
      </div>
      <div className="flex gap-2">
        <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={onFile} aria-label={label} />
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => inputRef.current?.click()}>
          {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <ImagePlus aria-hidden="true" />}
          {url ? "Cambiar" : "Subir imagen"}
        </Button>
        {url && (
          <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => setUrl(null)}>
            <Trash2 aria-hidden="true" />
            Quitar
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-xs text-brand-danger">
          {error}
        </p>
      )}
    </div>
  );
}
