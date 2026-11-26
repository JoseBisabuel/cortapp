"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";

import { resetUserPassword } from "@/lib/actions/superadmin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface Owner {
  id: string;
  username: string;
  full_name: string;
}

export function ResetOwnerPasswordForm({
  organizationId,
  owners,
}: {
  organizationId: string;
  owners: Owner[];
}) {
  const [state, action, pending] = useActionState(
    resetUserPassword.bind(null, organizationId),
    undefined
  );

  if (owners.length === 0) {
    return <p className="text-sm text-brand-muted">Esta barbería no tiene dueño registrado.</p>;
  }

  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="userId">Dueño</Label>
        <select
          id="userId"
          name="userId"
          className="h-10 rounded-[var(--radius-brand-sm)] border border-brand-border bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          {owners.map((owner) => (
            <option key={owner.id} value={owner.id}>
              {owner.full_name} ({owner.username})
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">Nueva contraseña</Label>
        <Input id="password" name="password" type="password" minLength={8} required autoComplete="new-password" />
      </div>

      {state?.error && (
        <p role="alert" className="text-sm text-brand-danger">
          {state.error}
        </p>
      )}
      {state?.ok && (
        <p role="status" className="text-sm text-brand-success">
          Contraseña actualizada.
        </p>
      )}

      <Button type="submit" variant="dark" disabled={pending}>
        {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
        Cambiar contraseña
      </Button>
    </form>
  );
}
