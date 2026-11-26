"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";

import { deleteOrganization, setOrganizationActive } from "@/lib/actions/superadmin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function OrganizationDangerZone({
  organizationId,
  slug,
  isActive,
}: {
  organizationId: string;
  slug: string;
  isActive: boolean;
}) {
  const [pending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);
  const [confirm, setConfirm] = React.useState("");

  function toggleActive() {
    setError(null);
    startTransition(async () => {
      const result = await setOrganizationActive(organizationId, !isActive);
      if (result?.error) setError(result.error);
    });
  }

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await deleteOrganization(organizationId, confirm);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="text-sm text-brand-muted">
          {isActive
            ? "Al suspender, el perfil público muestra «temporalmente no disponible» y se cierran las sesiones de su personal."
            : "La barbería está suspendida. Al reactivarla, todo vuelve a funcionar."}
        </p>
        <Button variant={isActive ? "outline" : "default"} onClick={toggleActive} disabled={pending} className="self-start">
          {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
          {isActive ? "Suspender barbería" : "Reactivar barbería"}
        </Button>
      </div>

      <div className="flex flex-col gap-2 border-t border-brand-border pt-4">
        <p className="text-sm font-medium text-brand-danger">Eliminar barbería</p>
        <p className="text-sm text-brand-muted">
          Borra para siempre la barbería, sus sedes, usuarios y datos. Para confirmar escribe{" "}
          <strong className="text-brand-ink">{slug}</strong>.
        </p>
        <Label htmlFor="confirm-slug" className="sr-only">
          Escribe el enlace de la barbería para confirmar
        </Label>
        <Input id="confirm-slug" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
        <Button variant="destructive" onClick={remove} disabled={pending || confirm.trim() !== slug} className="self-start">
          Eliminar definitivamente
        </Button>
      </div>

      {error && (
        <p role="alert" className="text-sm text-brand-danger">
          {error}
        </p>
      )}
    </div>
  );
}
