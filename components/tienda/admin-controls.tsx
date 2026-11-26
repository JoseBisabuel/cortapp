"use client";

import * as React from "react";

import { setOrderStatus, setProductAvailable } from "@/lib/actions/tienda";
import { ORDER_STATUS_LABEL } from "@/lib/order-status";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

/** Interruptor rápido "disponible / no disponible" en la lista de productos. */
export function AvailabilitySwitch({ productId, name, available }: { productId: string; name: string; available: boolean }) {
  const [checked, setChecked] = React.useState(available);
  const [pending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);

  function onChange(value: boolean) {
    setChecked(value);
    setError(null);
    startTransition(async () => {
      const result = await setProductAvailable(productId, value);
      if (result?.error) {
        setChecked(!value);
        setError(result.error);
      }
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <label className="flex items-center gap-2 text-xs text-brand-muted">
        <Switch checked={checked} onCheckedChange={onChange} disabled={pending} aria-label={`${name} disponible`} />
        {checked ? "Disponible" : "No disponible"}
      </label>
      {error && (
        <p role="alert" className="text-xs text-brand-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** Botones para mover un pedido entre estados. */
export function OrderStatusControl({ orderId, status }: { orderId: string; status: string }) {
  const [pending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);

  function change(next: string) {
    if (next === "cancelado" && !window.confirm("¿Cancelar este pedido? Si controlas stock, las unidades vuelven al inventario.")) return;
    setError(null);
    startTransition(async () => {
      const result = await setOrderStatus(orderId, next);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {Object.entries(ORDER_STATUS_LABEL).map(([value, label]) => (
          <Button
            key={value}
            type="button"
            size="sm"
            variant={value === status ? "default" : value === "cancelado" ? "destructive" : "outline"}
            aria-pressed={value === status}
            disabled={pending || value === status}
            onClick={() => change(value)}
          >
            {label}
          </Button>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-sm text-brand-danger">
          {error}
        </p>
      )}
    </div>
  );
}
