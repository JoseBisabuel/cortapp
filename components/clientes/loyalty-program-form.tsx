"use client";

import { useActionState } from "react";

import { saveLoyaltyProgram } from "@/lib/actions/clientes";
import { Field, FormMessage, SubmitButton } from "@/components/form-bits";

export function LoyaltyProgramForm({ stampsRequired, reward }: { stampsRequired: number; reward: string }) {
  const [state, action, pending] = useActionState(saveLoyaltyProgram, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field
        id="stampsRequired"
        label="Sellos para ganar el premio"
        type="number"
        min={2}
        max={50}
        defaultValue={stampsRequired}
        required
        className="max-w-48"
      />
      <Field
        id="reward"
        label="Premio"
        defaultValue={reward}
        required
        maxLength={120}
        placeholder="Corte gratis, 20 % de descuento, barba de regalo..."
        help="Texto libre: es lo que verá el cliente en su tarjeta."
      />
      <FormMessage state={state} />
      <div>
        <SubmitButton pending={pending}>Guardar</SubmitButton>
      </div>
    </form>
  );
}
