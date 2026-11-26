"use client";

import { useActionState } from "react";

import { createManualAppointment } from "@/lib/actions/agenda";
import { formatMoney } from "@/lib/dates";
import { Label } from "@/components/ui/label";
import { Field, FormMessage, SubmitButton, selectClass } from "@/components/form-bits";

interface ManualAppointmentFormProps {
  /** null = es el propio barbero (se asigna solo). */
  barberos: { id: string; full_name: string }[] | null;
  services: { id: string; name: string; price: number; duration_min: number }[];
  defaultDate: string;
  stepMinutes: number;
}

export function ManualAppointmentForm({ barberos, services, defaultDate, stepMinutes }: ManualAppointmentFormProps) {
  const [state, action, pending] = useActionState(createManualAppointment, undefined);

  return (
    <form action={action} className="flex flex-col gap-5">
      {barberos && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="barberoId">Barbero</Label>
          <select id="barberoId" name="barberoId" required defaultValue={barberos.length === 1 ? barberos[0].id : ""} className={selectClass}>
            <option value="" disabled>
              Elige el barbero
            </option>
            {barberos.map((b) => (
              <option key={b.id} value={b.id}>
                {b.full_name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="serviceId">Servicio</Label>
        <select id="serviceId" name="serviceId" required defaultValue={services.length === 1 ? services[0].id : ""} className={selectClass}>
          <option value="" disabled>
            Elige el servicio
          </option>
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} · {formatMoney(s.price)} · {s.duration_min} min
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="date" label="Fecha" type="date" required defaultValue={defaultDate} />
        <Field id="time" label="Hora" type="time" required step={stepMinutes * 60} help="Puedes cargarla aunque esté fuera del horario de atención." />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="name" label="Nombre del cliente" required minLength={2} maxLength={120} autoComplete="off" />
        <Field
          id="phone"
          label="Celular del cliente"
          type="tel"
          inputMode="tel"
          required
          placeholder="3456 54-4511"
          help="Para avisarle por WhatsApp y llevar su historial."
        />
      </div>

      <FormMessage state={state} />
      <div>
        <SubmitButton pending={pending}>Crear cita</SubmitButton>
      </div>
    </form>
  );
}
