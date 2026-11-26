"use client";

import * as React from "react";
import { useActionState } from "react";

import { setOwnerAttends, updateOwnerProviderProfile } from "@/lib/actions/owner-attends";
import { Switch } from "@/components/ui/switch";
import { Field, FormMessage, SubmitButton, TextArea } from "@/components/form-bits";
import { ImageUploader } from "@/components/image-uploader";

interface OwnerAttendsCardProps {
  organizationId: string;
  attends: boolean;
  avatarUrl: string | null;
  bio: string | null;
  specialties: string | null;
}

/** "Yo también atiendo": el dueño aparece como barbero sin crear otra cuenta. */
export function OwnerAttendsCard({ organizationId, attends, avatarUrl, bio, specialties }: OwnerAttendsCardProps) {
  const [on, setOn] = React.useState(attends);
  const [pending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);
  const [state, action, saving] = useActionState(updateOwnerProviderProfile, undefined);

  function toggle(value: boolean) {
    setOn(value);
    setError(null);
    startTransition(async () => {
      const result = await setOwnerAttends(value);
      if (result?.error) {
        setOn(!value);
        setError(result.error);
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <label className="flex items-start justify-between gap-4">
        <span>
          <span className="block font-medium text-brand-ink">Yo también atiendo</span>
          <span className="block text-sm text-brand-muted">
            Apareces como un barbero más: los clientes pueden reservar contigo y tus citas salen en tu agenda.
          </span>
        </span>
        <Switch checked={on} onCheckedChange={toggle} disabled={pending} aria-label="Yo también atiendo" />
      </label>
      {error && (
        <p role="alert" className="text-sm text-brand-danger">
          {error}
        </p>
      )}

      {on && (
        <form action={action} className="flex flex-col gap-4 border-t border-brand-border pt-4">
          <p className="text-sm text-brand-muted">
            Tu horario propio se define en <strong>Mi sede → Horario de cada barbero</strong>. Si no lo defines, usas el de la sede.
          </p>
          <ImageUploader name="avatarUrl" label="Tu foto (opcional)" organizationId={organizationId} folder="barberos" initialUrl={avatarUrl} maxSize={512} square />
          <Field id="specialties" label="Especialidades" defaultValue={specialties ?? ""} maxLength={200} placeholder="Degradados, barba, diseño" />
          <TextArea id="bio" label="Biografía corta" defaultValue={bio ?? ""} maxLength={300} />
          <FormMessage state={state} />
          <div>
            <SubmitButton pending={saving} variant="outline">
              Guardar mi perfil
            </SubmitButton>
          </div>
        </form>
      )}
    </div>
  );
}
