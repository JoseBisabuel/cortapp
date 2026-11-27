"use client";

import * as React from "react";
import { useActionState } from "react";
import { Loader2 } from "lucide-react";

import { deleteService, saveService } from "@/lib/actions/servicios";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, FormMessage, SubmitButton, TextArea } from "@/components/form-bits";
import { ImageUploader } from "@/components/image-uploader";

interface ServiceFormProps {
  organizationId: string;
  barberos: { id: string; full_name: string }[];
  service?: {
    id: string;
    name: string;
    description: string | null;
    price: number;
    duration_min: number;
    photo_url: string | null;
    photo_url_2: string | null;
    is_active: boolean;
    sort_order: number;
    barberoIds: string[];
  };
}

export function ServiceForm({ organizationId, barberos, service }: ServiceFormProps) {
  const [state, action, pending] = useActionState(saveService.bind(null, service?.id ?? null), undefined);
  const [deleting, startTransition] = React.useTransition();
  const [deleteError, setDeleteError] = React.useState<string | null>(null);

  function remove() {
    if (!service || !window.confirm("¿Eliminar este servicio? Esta acción no se puede deshacer.")) return;
    setDeleteError(null);
    startTransition(async () => {
      const result = await deleteService(service.id);
      if (result?.error) setDeleteError(result.error);
    });
  }

  return (
    <form action={action} className="flex flex-col gap-5">
      <Field id="name" label="Nombre del servicio" defaultValue={service?.name ?? ""} required maxLength={80} placeholder="Corte clásico" />
      <TextArea id="description" label="Descripción corta" defaultValue={service?.description ?? ""} maxLength={300} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field id="price" label="Precio (ARS)" type="number" min={0} step={500} defaultValue={service?.price ?? ""} required inputMode="numeric" help="Pesos, sin puntos ni decimales." />
        <Field id="durationMin" label="Duración (min)" type="number" min={5} max={480} step={5} defaultValue={service?.duration_min ?? 30} required />
        <Field id="sortOrder" label="Orden" type="number" min={0} max={999} defaultValue={service?.sort_order ?? 0} help="Los menores salen primero." />
      </div>
      <ImageUploader name="photoUrl" label="Foto 1 (opcional)" organizationId={organizationId} folder="servicios" initialUrl={service?.photo_url ?? null} maxSize={900} aspect="4/3" />
      <ImageUploader name="photoUrl2" label="Foto 2 (opcional)" organizationId={organizationId} folder="servicios" initialUrl={service?.photo_url_2 ?? null} maxSize={900} aspect="4/3" />

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium text-brand-ink">Barberos que lo prestan</legend>
        {barberos.length === 0 ? (
          <p className="text-sm text-brand-muted">Aún no tienes barberos. Créalos en la sección Barberos.</p>
        ) : (
          barberos.map((b) => (
            <Checkbox key={b.id} id={`barbero-${b.id}`} name="barberoIds" value={b.id} label={b.full_name} defaultChecked={service?.barberoIds.includes(b.id)} />
          ))
        )}
      </fieldset>

      <Checkbox id="isActive" name="isActive" label="Servicio activo (los clientes pueden pedirlo)" defaultChecked={service?.is_active ?? true} />

      <FormMessage state={state} />
      {deleteError && (
        <p role="alert" className="text-sm text-brand-danger">
          {deleteError}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <SubmitButton pending={pending}>{service ? "Guardar" : "Crear servicio"}</SubmitButton>
        {service && (
          <Button type="button" variant="outline" onClick={remove} disabled={deleting}>
            {deleting && <Loader2 className="animate-spin" aria-hidden="true" />}
            Eliminar
          </Button>
        )}
      </div>
    </form>
  );
}
