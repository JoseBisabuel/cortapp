"use client";

import * as React from "react";
import { useActionState } from "react";

import { saveCommission } from "@/lib/actions/negocio";
import { Input } from "@/components/ui/input";
import { FormMessage, SubmitButton, selectClass } from "@/components/form-bits";

interface CommissionFormProps {
  barberoId: string;
  serviceMode: "porcentaje" | "fijo";
  serviceValue: number;
  productMode: "porcentaje" | "fijo";
  productValue: number;
}

/** Comisión del barbero: porcentaje o valor fijo, para servicios y para productos. */
export function CommissionForm(props: CommissionFormProps) {
  const [state, action, pending] = useActionState(saveCommission.bind(null, props.barberoId), undefined);

  return (
    <form action={action} className="flex flex-col gap-4">
      <CommissionRow name="service" label="Por cada servicio" mode={props.serviceMode} value={props.serviceValue} />
      <CommissionRow name="product" label="Por cada producto vendido" mode={props.productMode} value={props.productValue} />
      <p className="text-xs text-brand-muted">
        La comisión se calcula al cobrar y queda guardada en cada venta: si la cambias, no afecta a las ventas anteriores.
      </p>
      <FormMessage state={state} />
      <div>
        <SubmitButton pending={pending}>Guardar comisión</SubmitButton>
      </div>
    </form>
  );
}

function CommissionRow({ name, label, mode, value }: { name: "service" | "product"; label: string; mode: "porcentaje" | "fijo"; value: number }) {
  const [current, setCurrent] = React.useState(mode);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium text-brand-ink">{label}</legend>
      <div className="flex flex-wrap items-center gap-2">
        <select name={`${name}Mode`} value={current} onChange={(e) => setCurrent(e.target.value as "porcentaje" | "fijo")} className={`${selectClass} w-auto`} aria-label={`Tipo de comisión: ${label}`}>
          <option value="porcentaje">Porcentaje (%)</option>
          <option value="fijo">Valor fijo ($)</option>
        </select>
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-brand-muted">{current === "fijo" ? "$" : "%"}</span>
          <Input
            name={`${name}Value`}
            type="number"
            min={0}
            max={current === "porcentaje" ? 100 : undefined}
            step={current === "porcentaje" ? 0.5 : 1}
            defaultValue={value}
            className="w-36 pl-8"
            aria-label={`Valor de la comisión: ${label}`}
            inputMode="decimal"
          />
        </div>
      </div>
    </fieldset>
  );
}
