"use client";

import * as React from "react";
import { useActionState } from "react";
import { Loader2, Trash2 } from "lucide-react";

import { createExpense, deleteExpense } from "@/lib/actions/negocio";
import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from "@/lib/business";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Field, FormMessage, SubmitButton, selectClass } from "@/components/form-bits";
import { ImageUploader } from "@/components/image-uploader";

export function ExpenseForm({ organizationId, defaultDate }: { organizationId: string; defaultDate: string }) {
  const [state, action, pending] = useActionState(createExpense, undefined);
  const [round, setRound] = React.useState(0);
  React.useEffect(() => {
    if (state?.ok) setRound((r) => r + 1);
  }, [state]);

  return (
    <form key={round} action={action} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="spentOn" label="Fecha" type="date" defaultValue={defaultDate} required />
        <Field id="amount" label="Monto ($)" type="number" min={1} step={1} required inputMode="numeric" />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="category">Categoría</Label>
          <select id="category" name="category" defaultValue="" required className={selectClass}>
            <option value="" disabled>
              Elegir…
            </option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="method">Pagado con</Label>
          <select id="method" name="method" defaultValue="efectivo" className={selectClass}>
            {PAYMENT_METHODS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <Field id="description" label="Detalle (opcional)" maxLength={200} placeholder="Ej.: 2 cajas de cuchillas" />
      <ImageUploader name="receiptUrl" label="Foto del recibo (opcional)" organizationId={organizationId} folder="recibos" maxSize={1400} />
      <FormMessage state={state} />
      <div>
        <SubmitButton pending={pending}>Registrar gasto</SubmitButton>
      </div>
    </form>
  );
}

export function DeleteExpenseButton({ expenseId }: { expenseId: string }) {
  const [pending, startTransition] = React.useTransition();
  return (
    <Button
      type="button"
      size="icon"
      variant="ghost"
      className="text-brand-danger"
      aria-label="Eliminar gasto"
      disabled={pending}
      onClick={() => {
        if (window.confirm("¿Eliminar este gasto?")) startTransition(async () => void (await deleteExpense(expenseId)));
      }}
    >
      {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Trash2 aria-hidden="true" />}
    </Button>
  );
}
