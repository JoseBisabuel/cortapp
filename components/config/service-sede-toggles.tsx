"use client";

import * as React from "react";

import { toggleServiceInSede } from "@/lib/actions/servicios";
import { Switch } from "@/components/ui/switch";

interface ServiceSedeTogglesProps {
  serviceId: string;
  sedes: { id: string; name: string; enabled: boolean }[];
}

/** Interruptores "este servicio se presta en esta sede". */
export function ServiceSedeToggles({ serviceId, sedes }: ServiceSedeTogglesProps) {
  const [pending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);

  function onToggle(sedeId: string, enabled: boolean) {
    setError(null);
    startTransition(async () => {
      const result = await toggleServiceInSede(serviceId, sedeId, enabled);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
      {sedes.map((sede) => (
        <div key={sede.id} className="flex items-center gap-2 text-sm">
          <Switch
            id={`${serviceId}-${sede.id}`}
            checked={sede.enabled}
            disabled={pending}
            onCheckedChange={(checked) => onToggle(sede.id, checked)}
            aria-label={`Prestar en ${sede.name}`}
          />
          <label htmlFor={`${serviceId}-${sede.id}`} className="text-brand-ink">
            {sede.name}
          </label>
        </div>
      ))}
      {error && (
        <p role="alert" className="w-full text-xs text-brand-danger">
          {error}
        </p>
      )}
    </div>
  );
}
