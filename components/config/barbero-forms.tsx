"use client";

import * as React from "react";
import { useActionState } from "react";

import {
  createBarbero,
  setBarberoPassword,
  setBarberoSedes,
  updateBarbero,
} from "@/lib/actions/barberos";
import { USERNAME_HELP } from "@/lib/validations/auth";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, FormMessage, SubmitButton, TextArea } from "@/components/form-bits";
import { ImageUploader } from "@/components/image-uploader";

interface SedeOption {
  id: string;
  name: string;
}

export function CreateBarberoForm({
  organizationId,
  sedes,
  fixedSede,
}: {
  organizationId: string;
  sedes: SedeOption[];
  /** El administrador de sede solo crea barberos para su sede. */
  fixedSede: boolean;
}) {
  const [state, action, pending] = useActionState(createBarbero, undefined);

  return (
    <form action={action} className="flex flex-col gap-5">
      <Field id="fullName" label="Nombre completo" required maxLength={120} />
      <Field id="username" label="Usuario" required autoCapitalize="none" help={USERNAME_HELP} />
      <Field id="password" label="Contraseña inicial" type="password" required minLength={8} autoComplete="new-password" help="Mínimo 8 caracteres. Entrégasela al barbero; la puedes cambiar cuando quieras." />
      <TextArea id="bio" label="Biografía corta (opcional)" maxLength={300} help="Máximo 300 caracteres. Aparece en el perfil público." />
      <Field id="specialties" label="Especialidades (opcional)" maxLength={200} placeholder="Degradados, barba, diseño de cejas" />
      <ImageUploader name="avatarUrl" label="Foto (opcional)" organizationId={organizationId} folder="barberos" maxSize={512} square />

      {fixedSede || sedes.length === 1 ? (
        <>
          <input type="hidden" name="sedeIds" value={sedes[0]?.id} />
          <p className="text-sm text-brand-muted">Se asignará a tu sede ({sedes[0]?.name}).</p>
        </>
      ) : (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium text-brand-ink">Sedes donde trabaja</legend>
          {sedes.map((s, i) => (
            <Checkbox key={s.id} id={`sede-${s.id}`} name="sedeIds" value={s.id} label={s.name} defaultChecked={i === 0} />
          ))}
        </fieldset>
      )}

      <FormMessage state={state} />
      <div>
        <SubmitButton pending={pending}>Crear barbero</SubmitButton>
      </div>
    </form>
  );
}

export function EditBarberoForm({
  barberoId,
  organizationId,
  fullName,
  bio,
  specialties,
  avatarUrl,
  isActive,
}: {
  barberoId: string;
  organizationId: string;
  fullName: string;
  bio: string | null;
  specialties: string | null;
  avatarUrl: string | null;
  isActive: boolean;
}) {
  const [state, action, pending] = useActionState(updateBarbero.bind(null, barberoId), undefined);

  return (
    <form action={action} className="flex flex-col gap-5">
      <Field id="fullName" label="Nombre completo" defaultValue={fullName} required maxLength={120} />
      <TextArea id="bio" label="Biografía corta" defaultValue={bio ?? ""} maxLength={300} help="Máximo 300 caracteres." />
      <Field id="specialties" label="Especialidades" defaultValue={specialties ?? ""} maxLength={200} />
      <ImageUploader name="avatarUrl" label="Foto" organizationId={organizationId} folder="barberos" initialUrl={avatarUrl} maxSize={512} square />
      <Checkbox id="isActive" name="isActive" label="Barbero activo (puede entrar y recibir citas)" defaultChecked={isActive} />
      <FormMessage state={state} />
      <div>
        <SubmitButton pending={pending}>Guardar</SubmitButton>
      </div>
    </form>
  );
}

export function BarberoSedesForm({
  barberoId,
  sedes,
  selected,
}: {
  barberoId: string;
  /** Sedes que el usuario puede asignar (todas para el dueño, la suya para el admin de sede). */
  sedes: SedeOption[];
  selected: string[];
}) {
  const [chosen, setChosen] = React.useState<string[]>(selected);
  const [pending, startTransition] = React.useTransition();
  const [message, setMessage] = React.useState<{ type: "ok" | "error"; text: string } | null>(null);

  function toggle(id: string, checked: boolean) {
    setChosen((current) => (checked ? [...current, id] : current.filter((s) => s !== id)));
    setMessage(null);
  }

  function save() {
    startTransition(async () => {
      const result = await setBarberoSedes(barberoId, chosen);
      setMessage(result?.error ? { type: "error", text: result.error } : { type: "ok", text: "Sedes guardadas." });
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {sedes.map((s) => (
        <Checkbox key={s.id} id={`bs-${s.id}`} label={s.name} checked={chosen.includes(s.id)} onChange={(e) => toggle(s.id, e.target.checked)} />
      ))}
      {message && (
        <p role={message.type === "error" ? "alert" : "status"} className={message.type === "error" ? "text-sm text-brand-danger" : "text-sm text-brand-success"}>
          {message.text}
        </p>
      )}
      <div>
        <Button type="button" onClick={save} disabled={pending}>
          Guardar sedes
        </Button>
      </div>
    </div>
  );
}

export function BarberoPasswordForm({ barberoId }: { barberoId: string }) {
  const [state, action, pending] = useActionState(setBarberoPassword.bind(null, barberoId), undefined);
  const formRef = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-4">
      <Field id="password" label="Nueva contraseña" type="password" required minLength={8} autoComplete="new-password" />
      <FormMessage state={state} />
      <div>
        <SubmitButton pending={pending} variant="dark">
          Cambiar contraseña
        </SubmitButton>
      </div>
    </form>
  );
}
