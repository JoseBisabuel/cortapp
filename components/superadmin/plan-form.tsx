"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";

import { updatePlan } from "@/lib/actions/superadmin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface PlanFormProps {
  organizationId: string;
  plan: string;
  maxBarberos: number;
  maxServicios: number | null;
  maxProductos: number | null;
  paymentStatus: string;
  subscriptionEndsAt: string | null;
}

export function PlanForm(props: PlanFormProps) {
  const [state, action, pending] = useActionState(updatePlan.bind(null, props.organizationId), undefined);

  return (
    <form action={action} className="grid grid-cols-2 gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="plan">Plan</Label>
        <Input id="plan" name="plan" defaultValue={props.plan} required maxLength={40} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="paymentStatus">Estado de pago</Label>
        <select
          id="paymentStatus"
          name="paymentStatus"
          defaultValue={props.paymentStatus}
          className="h-10 rounded-[var(--radius-brand-sm)] border border-brand-border bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <option value="al_dia">Al día</option>
          <option value="pendiente">Pendiente</option>
          <option value="vencido">Vencido</option>
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="maxBarberos">Máx. barberos</Label>
        <Input id="maxBarberos" name="maxBarberos" type="number" min={0} max={100} defaultValue={props.maxBarberos} required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="maxServicios">Máx. servicios</Label>
        <Input id="maxServicios" name="maxServicios" type="number" min={0} max={9999} defaultValue={props.maxServicios ?? ""} placeholder="Sin límite" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="maxProductos">Máx. productos</Label>
        <Input id="maxProductos" name="maxProductos" type="number" min={0} max={99999} defaultValue={props.maxProductos ?? ""} placeholder="Sin límite" />
      </div>
      <div className="col-span-2 flex flex-col gap-1.5">
        <Label htmlFor="subscriptionEndsAt">Vencimiento de la suscripción</Label>
        <Input id="subscriptionEndsAt" name="subscriptionEndsAt" type="date" defaultValue={props.subscriptionEndsAt ?? ""} />
      </div>

      {state?.error && (
        <p role="alert" className="col-span-2 text-sm text-brand-danger">
          {state.error}
        </p>
      )}
      {state?.ok && (
        <p role="status" className="col-span-2 text-sm text-brand-success">
          Guardado.
        </p>
      )}

      <Button type="submit" disabled={pending} className="col-span-2">
        {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
        Guardar
      </Button>
    </form>
  );
}
