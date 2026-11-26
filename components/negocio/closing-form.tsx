"use client";

import * as React from "react";
import { useActionState } from "react";

import { saveCashClosing } from "@/lib/actions/negocio";
import { expectedCash } from "@/lib/business";
import { formatMoney } from "@/lib/dates";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormMessage, SubmitButton } from "@/components/form-bits";

interface ClosingFormProps {
  date: string;
  cashSales: number;
  cashExpenses: number;
  initial?: { opening: number; counted: number; notes: string | null } | null;
}

export function ClosingForm({ date, cashSales, cashExpenses, initial }: ClosingFormProps) {
  const [state, action, pending] = useActionState(saveCashClosing, undefined);
  const [opening, setOpening] = React.useState(String(initial?.opening ?? 0));
  const [counted, setCounted] = React.useState(initial ? String(initial.counted) : "");
  const expected = expectedCash(Number(opening) || 0, cashSales, cashExpenses);
  const diff = counted === "" ? null : (Number(counted) || 0) - expected;

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="date" value={date} />
      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="openingCash">Efectivo al abrir (cambio)</Label>
          <Input id="openingCash" name="openingCash" type="number" min={0} value={opening} onChange={(e) => setOpening(e.target.value)} inputMode="numeric" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="countedCash">Efectivo que contaste</Label>
          <Input id="countedCash" name="countedCash" type="number" min={0} value={counted} onChange={(e) => setCounted(e.target.value)} required inputMode="numeric" />
        </div>
      </dl>

      <div className="flex flex-col gap-1 rounded-[var(--radius-brand-sm)] bg-black/5 p-3 text-sm">
        <div className="flex justify-between">
          <span className="text-brand-muted">Efectivo al abrir</span>
          <span>{formatMoney(Number(opening) || 0)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-brand-muted">+ Ventas en efectivo</span>
          <span>{formatMoney(cashSales)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-brand-muted">− Gastos en efectivo</span>
          <span>{formatMoney(cashExpenses)}</span>
        </div>
        <div className="flex justify-between border-t border-brand-border pt-1 font-semibold text-brand-ink">
          <span>Debería haber</span>
          <span>{formatMoney(expected)}</span>
        </div>
        {diff !== null && (
          <div className={`flex justify-between font-bold ${diff === 0 ? "text-brand-success" : "text-brand-danger"}`}>
            <span>{diff === 0 ? "Cuadra exacto" : diff > 0 ? "Sobra" : "Falta"}</span>
            <span>{formatMoney(Math.abs(diff))}</span>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="notes">Notas (opcional)</Label>
        <Input id="notes" name="notes" defaultValue={initial?.notes ?? ""} maxLength={300} placeholder="Ej.: se pagó un proveedor con la caja" />
      </div>
      <FormMessage state={state} />
      <div>
        <SubmitButton pending={pending}>{initial ? "Actualizar cierre" : "Cerrar caja"}</SubmitButton>
      </div>
    </form>
  );
}
