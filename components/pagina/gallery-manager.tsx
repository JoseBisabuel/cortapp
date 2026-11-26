"use client";

import * as React from "react";
import Image from "next/image";
import { useActionState } from "react";
import { Check, Loader2, Trash2 } from "lucide-react";

import { addGalleryPhotos, deleteGalleryPhoto, updateGalleryPhoto } from "@/lib/actions/contenido";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormMessage, SubmitButton, selectClass } from "@/components/form-bits";
import { MultiImageUploader } from "@/components/multi-image-uploader";

const CATEGORIES = [
  { value: "trabajos", label: "Trabajos (cortes, barbas)" },
  { value: "local", label: "El local" },
  { value: "productos", label: "Productos y herramientas" },
];

export function GalleryUploadForm({ organizationId }: { organizationId: string }) {
  const [state, action, pending] = useActionState(addGalleryPhotos, undefined);
  // Cambiar la "key" vacía el subidor después de guardar.
  const [round, setRound] = React.useState(0);

  React.useEffect(() => {
    if (state?.ok) setRound((r) => r + 1);
  }, [state]);

  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="category">Categoría</Label>
        <select id="category" name="category" defaultValue="trabajos" className={`${selectClass} max-w-sm`}>
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>
      <MultiImageUploader key={round} name="photos" label="Fotos" help="Hasta 12 por vez. Se reducen solas antes de subir." organizationId={organizationId} folder="galeria" max={12} />
      <FormMessage state={state} />
      <div>
        <SubmitButton pending={pending}>Agregar a la galería</SubmitButton>
      </div>
    </form>
  );
}

interface PhotoItem {
  id: string;
  url: string;
  caption: string | null;
  category: string;
}

export function GalleryGrid({ photos }: { photos: PhotoItem[] }) {
  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
      {photos.map((photo) => (
        <GalleryItem key={photo.id} photo={photo} />
      ))}
    </ul>
  );
}

function GalleryItem({ photo }: { photo: PhotoItem }) {
  const [caption, setCaption] = React.useState(photo.caption ?? "");
  const [category, setCategory] = React.useState(photo.category);
  const [pending, startTransition] = React.useTransition();
  const [status, setStatus] = React.useState<string | null>(null);
  const dirty = caption !== (photo.caption ?? "") || category !== photo.category;

  function save() {
    setStatus(null);
    startTransition(async () => {
      const result = await updateGalleryPhoto(photo.id, caption, category);
      setStatus(result?.error ?? "Guardado");
    });
  }

  function remove() {
    if (!window.confirm("¿Eliminar esta foto de la galería?")) return;
    startTransition(async () => {
      const result = await deleteGalleryPhoto(photo.id);
      if (result?.error) setStatus(result.error);
    });
  }

  return (
    <li className="flex flex-col gap-2 rounded-[var(--radius-brand-md)] border border-brand-border bg-white p-2">
      <div className="relative aspect-square overflow-hidden rounded-[var(--radius-brand-sm)]">
        <Image src={photo.url} alt={caption} fill sizes="240px" className="object-cover" />
      </div>
      <Input value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={120} placeholder="Descripción (opcional)" aria-label="Descripción de la foto" />
      <select value={category} onChange={(e) => setCategory(e.target.value)} className={selectClass} aria-label="Categoría de la foto">
        {CATEGORIES.map((c) => (
          <option key={c.value} value={c.value}>
            {c.label}
          </option>
        ))}
      </select>
      <div className="flex justify-between gap-2">
        <Button type="button" size="sm" variant="outline" onClick={save} disabled={pending || !dirty}>
          {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Check aria-hidden="true" />}
          Guardar
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={remove} disabled={pending} className="text-brand-danger" aria-label="Eliminar foto">
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
      {status && (
        <p role="status" className="text-xs text-brand-muted">
          {status}
        </p>
      )}
    </li>
  );
}
