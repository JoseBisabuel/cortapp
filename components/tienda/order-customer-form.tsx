"use client";

import { useActionState } from "react";

import { updateOrderCustomer } from "@/lib/actions/tienda";
import { DOC_TYPES, IVA_CONDITIONS_CLIENTE } from "@/lib/fiscal-ar";
import { Label } from "@/components/ui/label";
import { Field, FormMessage, SubmitButton, selectClass } from "@/components/form-bits";

interface OrderCustomerFormProps {
  orderId: string;
  docType: string | null;
  doc: string | null;
  ivaCondition: string | null;
  address: string | null;
}

/** Datos opcionales del cliente para el comprobante. Si se dejan vacíos, salen en blanco. */
export function OrderCustomerForm({ orderId, docType, doc, ivaCondition, address }: OrderCustomerFormProps) {
  const [state, action, pending] = useActionState(updateOrderCustomer.bind(null, orderId), undefined);

  return (
    <form action={action} className="flex flex-col gap-4">
      <p className="text-sm text-brand-muted">Opcional. Lo que no completes sale en blanco en el comprobante.</p>
      <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="docType">Documento</Label>
          <select id="docType" name="docType" defaultValue={docType ?? ""} className={selectClass}>
            <option value="">Tipo</option>
            {DOC_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <Field id="doc" label="Número" defaultValue={doc ?? ""} maxLength={20} inputMode="numeric" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ivaCondition">Condición frente al IVA</Label>
        <select id="ivaCondition" name="ivaCondition" defaultValue={ivaCondition ?? ""} className={selectClass}>
          <option value="">Sin indicar</option>
          {IVA_CONDITIONS_CLIENTE.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
      <Field id="address" label="Domicilio" defaultValue={address ?? ""} maxLength={200} />
      <FormMessage state={state} />
      <div>
        <SubmitButton pending={pending} variant="outline">
          Guardar datos del cliente
        </SubmitButton>
      </div>
    </form>
  );
}
