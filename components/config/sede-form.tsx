"use client";

import { useActionState } from "react";

import { updateSede } from "@/lib/actions/sedes";
import { Checkbox, Field, FormMessage, SubmitButton } from "@/components/form-bits";

interface SedeFormProps {
  sedeId: string;
  name?: string;
  address?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  isActive?: boolean;
  canToggleActive?: boolean;
}

export function SedeForm({ sedeId, name, address, phone, whatsapp, isActive = true, canToggleActive }: SedeFormProps) {
  const [state, action, pending] = useActionState(
    updateSede.bind(null, sedeId),
    undefined
  );

  return (
    <form action={action} className="flex flex-col gap-4">
      <Field id="name" label="Nombre de la sede" defaultValue={name ?? ""} required maxLength={120} />
      <Field id="address" label="Dirección" defaultValue={address ?? ""} maxLength={200} help="Se usa en el perfil público y en el mapa." />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="phone" label="Teléfono (para llamadas)" type="tel" defaultValue={phone ?? ""} inputMode="tel" />
        <Field
          id="whatsapp"
          label="WhatsApp de la sede"
          type="tel"
          defaultValue={whatsapp ?? ""}
          inputMode="tel"
          help="Celular argentino con código de área, por ejemplo 3456 54-4511. Aquí llegan las confirmaciones de citas."
        />
      </div>
      {canToggleActive && <Checkbox id="isActive" name="isActive" label="Sede activa (visible para los clientes)" defaultChecked={isActive} />}
      <FormMessage state={state} />
      <div>
        <SubmitButton pending={pending}>Guardar</SubmitButton>
      </div>
    </form>
  );
}
