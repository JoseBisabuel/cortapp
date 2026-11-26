"use client";

import { useActionState } from "react";

import { updateFiscal } from "@/lib/actions/barberia";
import { IVA_CONDITIONS_EMISOR } from "@/lib/fiscal-ar";
import { Label } from "@/components/ui/label";
import { Field, FormMessage, SubmitButton, TextArea, selectClass } from "@/components/form-bits";

interface FiscalFormProps {
  legalName: string | null;
  taxId: string | null;
  iibb: string | null;
  ivaCondition: string | null;
  billingAddress: string | null;
  activityStart: string | null;
  pointOfSale: number;
  invoiceFooter: string | null;
}

/** Datos del emisor que salen en el comprobante impreso. Todos opcionales. */
export function FiscalForm(props: FiscalFormProps) {
  const [state, action, pending] = useActionState(updateFiscal, undefined);

  return (
    <form action={action} className="flex flex-col gap-4">
      <p className="text-sm text-brand-muted">
        Todo es opcional. Lo que no completes sale en blanco en el comprobante, para llenarlo a mano.
      </p>
      <Field id="legalName" label="Razón social" defaultValue={props.legalName ?? ""} maxLength={120} placeholder="Juan Pérez o Barbería SRL" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="taxId" label="CUIT" defaultValue={props.taxId ?? ""} maxLength={20} inputMode="numeric" placeholder="20-12345678-6" />
        <Field id="iibb" label="Ingresos Brutos (N.º)" defaultValue={props.iibb ?? ""} maxLength={30} />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ivaCondition">Condición frente al IVA</Label>
          <select id="ivaCondition" name="ivaCondition" defaultValue={props.ivaCondition ?? ""} className={selectClass}>
            <option value="">Sin indicar</option>
            {IVA_CONDITIONS_EMISOR.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <Field id="activityStart" label="Inicio de actividades" type="date" defaultValue={props.activityStart ?? ""} />
        <Field
          id="pointOfSale"
          label="Punto de venta"
          type="number"
          min={1}
          max={99999}
          defaultValue={props.pointOfSale}
          required
          help="Sale en el número del comprobante: 00001-00000012."
        />
      </div>
      <Field id="billingAddress" label="Domicilio comercial" defaultValue={props.billingAddress ?? ""} maxLength={200} placeholder="Calle 123, Ciudad, Provincia" />
      <TextArea id="invoiceFooter" label="Texto al pie del comprobante" defaultValue={props.invoiceFooter ?? ""} maxLength={300} placeholder="¡Gracias por tu compra! Cambios dentro de los 7 días con este comprobante." />
      <FormMessage state={state} />
      <div>
        <SubmitButton pending={pending}>Guardar datos</SubmitButton>
      </div>
    </form>
  );
}
