"use client";

import { useActionState } from "react";

import { saveAgendaSettings } from "@/lib/actions/barberia";
import type { AgendaSettings } from "@/lib/supabase/types";
import { Field, FormMessage, SubmitButton, selectClass } from "@/components/form-bits";
import { Label } from "@/components/ui/label";

export function AgendaSettingsForm({ settings }: { settings: AgendaSettings }) {
  const [state, action, pending] = useActionState(saveAgendaSettings, undefined);

  return (
    <form action={action} className="grid gap-5 sm:grid-cols-2">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="slotStepMin">Paso de la grilla de horarios</Label>
        <select id="slotStepMin" name="slotStepMin" defaultValue={settings.slot_step_min} className={selectClass} aria-describedby="slotStepMin-help">
          {[10, 15, 20, 30, 45, 60].map((v) => (
            <option key={v} value={v}>
              Cada {v} minutos
            </option>
          ))}
        </select>
        <p id="slotStepMin-help" className="text-xs text-brand-muted">Cada cuánto se ofrece una hora para agendar.</p>
      </div>
      <Field id="bufferMin" label="Intervalo entre citas (min)" type="number" min={0} max={120} defaultValue={settings.buffer_min} help="Tiempo de limpieza o descanso entre una cita y la siguiente." />
      <Field id="minNoticeMin" label="Anticipación mínima (min)" type="number" min={0} max={10080} defaultValue={settings.min_notice_min} help="Ej.: 60 = no se puede reservar con menos de 1 hora." />
      <Field id="maxDaysAhead" label="Reservar hasta (días)" type="number" min={1} max={365} defaultValue={settings.max_days_ahead} help="Ventana máxima hacia adelante." />
      <Field id="maxActivePerPhone" label="Citas activas por celular" type="number" min={1} max={20} defaultValue={settings.max_active_per_phone} help="Evita que una persona acapare los cupos." />
      <Field id="cancelLimitMin" label="Cancelar hasta (min antes)" type="number" min={0} max={10080} defaultValue={settings.cancel_limit_min} help="Ej.: 120 = hasta 2 horas antes de la cita." />
      <Field id="toleranceMin" label="Tolerancia de espera (min)" type="number" min={0} max={120} defaultValue={settings.tolerance_min} help="Se muestra en las reglas de la barbería." />
      <Field id="noShowBlockCount" label="Bloquear tras N inasistencias" type="number" min={0} max={50} defaultValue={settings.no_show_block_count} help="Con 0 nunca se bloquea. Quien llegue al límite debe escribir por WhatsApp." />
      <div className="sm:col-span-2 flex flex-col gap-3">
        <FormMessage state={state} />
        <div>
          <SubmitButton pending={pending}>Guardar parámetros</SubmitButton>
        </div>
      </div>
    </form>
  );
}
