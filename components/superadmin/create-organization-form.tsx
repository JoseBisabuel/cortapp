"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";

import { createOrganization } from "@/lib/actions/superadmin";
import { USERNAME_HELP } from "@/lib/validations/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function Field({
  id,
  label,
  help,
  ...props
}: { id: string; label: string; help?: string } & React.ComponentProps<"input">) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} name={id} aria-describedby={help ? `${id}-help` : undefined} {...props} />
      {help && (
        <p id={`${id}-help`} className="text-xs text-brand-muted">
          {help}
        </p>
      )}
    </div>
  );
}

export function CreateOrganizationForm() {
  const [state, action, pending] = useActionState(createOrganization, undefined);

  return (
    <Card>
      <CardContent className="p-5">
        <form action={action} className="flex flex-col gap-4">
          <Field id="name" label="Nombre de la barbería" required maxLength={120} />
          <Field
            id="slug"
            label="Enlace público"
            help="La dirección pública será tu-dominio/ESTE-TEXTO. Minúsculas, números y guiones."
            required
            maxLength={60}
            autoCapitalize="none"
          />
          <Field id="maxBarberos" label="Máx. barberos" type="number" min={0} max={100} defaultValue={1} />
          <hr className="border-brand-border" />
          <p className="text-sm font-medium text-brand-ink">Dueño de la barbería</p>
          <Field id="ownerFullName" label="Nombre completo" required maxLength={120} />
          <Field id="ownerUsername" label="Usuario" help={USERNAME_HELP} required autoCapitalize="none" />
          <Field
            id="ownerPassword"
            label="Contraseña inicial"
            type="password"
            help="Mínimo 8 caracteres. El dueño debe cambiarla al entrar."
            required
            autoComplete="new-password"
          />

          {state?.error && (
            <p role="alert" className="rounded-[var(--radius-brand-sm)] bg-brand-danger/10 px-3 py-2 text-sm text-brand-danger">
              {state.error}
            </p>
          )}

          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
            Crear barbería
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
