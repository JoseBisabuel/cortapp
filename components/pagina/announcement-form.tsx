"use client";

import * as React from "react";
import { useActionState } from "react";
import { Loader2, Trash2 } from "lucide-react";

import { deleteAnnouncement, saveAnnouncement } from "@/lib/actions/contenido";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox, Field, FormMessage, SubmitButton, TextArea, selectClass } from "@/components/form-bits";
import { ImageUploader } from "@/components/image-uploader";

interface AnnouncementFormProps {
  organizationId: string;
  announcement?: {
    id: string;
    title: string;
    body: string | null;
    kind: string;
    imageUrl: string | null;
    startsAt: string;
    endsAt: string;
    isActive: boolean;
  };
  onSaved?: () => void;
}

export function AnnouncementForm({ organizationId, announcement, onSaved }: AnnouncementFormProps) {
  const [state, action, pending] = useActionState(saveAnnouncement.bind(null, announcement?.id ?? null), undefined);
  const [deleting, startTransition] = React.useTransition();
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  const formRef = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (state?.ok) {
      if (!announcement) formRef.current?.reset();
      onSaved?.();
    }
  }, [state, announcement, onSaved]);

  function remove() {
    if (!announcement || !window.confirm(`¿Eliminar el aviso «${announcement.title}»?`)) return;
    setDeleteError(null);
    startTransition(async () => {
      const result = await deleteAnnouncement(announcement.id);
      if (result?.error) setDeleteError(result.error);
    });
  }

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-4">
      <Field id="title" label="Título" defaultValue={announcement?.title ?? ""} required maxLength={80} placeholder="2x1 en cortes los martes" />
      <TextArea id="body" label="Texto (opcional)" defaultValue={announcement?.body ?? ""} maxLength={500} />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="kind">Tipo</Label>
        <select id="kind" name="kind" defaultValue={announcement?.kind ?? "aviso"} className={selectClass}>
          <option value="aviso">Aviso (sale en «Novedades»)</option>
          <option value="promo">Promoción (sale en «Novedades» destacada)</option>
          <option value="importante">Importante (banner arriba de todo)</option>
        </select>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="startsAt" label="Desde (opcional)" type="datetime-local" defaultValue={announcement?.startsAt ?? ""} help="Vacío: desde ahora." />
        <Field id="endsAt" label="Hasta (opcional)" type="datetime-local" defaultValue={announcement?.endsAt ?? ""} help="Vacío: hasta que lo quites." />
      </div>
      <ImageUploader name="imageUrl" label="Imagen (opcional)" organizationId={organizationId} folder="avisos" initialUrl={announcement?.imageUrl ?? null} maxSize={1000} />
      <Checkbox id={`isActive-${announcement?.id ?? "nuevo"}`} name="isActive" label="Publicado" defaultChecked={announcement?.isActive ?? true} />
      <FormMessage state={state} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SubmitButton pending={pending}>{announcement ? "Guardar" : "Publicar aviso"}</SubmitButton>
        {announcement && (
          <Button type="button" variant="ghost" onClick={remove} disabled={deleting} className="text-brand-danger">
            {deleting ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Trash2 aria-hidden="true" />}
            Eliminar
          </Button>
        )}
      </div>
      {deleteError && (
        <p role="alert" className="text-sm text-brand-danger">
          {deleteError}
        </p>
      )}
    </form>
  );
}
