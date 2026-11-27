"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";

import { changeOrganizationSlug } from "@/lib/actions/superadmin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ChangeSlugForm({ organizationId, slug, aliases }: { organizationId: string; slug: string; aliases: string[] }) {
  const [state, action, pending] = useActionState(changeOrganizationSlug.bind(null, organizationId), undefined);

  return (
    <form action={action} className="flex flex-col gap-4">
      <p className="text-sm text-brand-muted">
        Enlace actual: <strong className="text-brand-ink">/{slug}</strong>
        {aliases.length > 0 && (
          <>
            . También llevan a la página: {aliases.map((a) => "/" + a).join(", ")}.
          </>
        )}
      </p>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="slug">Enlace nuevo</Label>
        <Input id="slug" name="slug" required maxLength={60} autoCapitalize="none" placeholder="matimedinaestilista" aria-describedby="slug-help" />
        <p id="slug-help" className="text-xs text-brand-muted">
          Minúsculas, números y guiones, sin espacios ni tildes. El enlace actual sigue funcionando y lleva al nuevo.
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="aliases">Otras formas de escribirlo (opcional)</Label>
        <Input id="aliases" name="aliases" maxLength={400} autoCapitalize="none" placeholder="mati-medina, matimedina" aria-describedby="aliases-help" />
        <p id="aliases-help" className="text-xs text-brand-muted">
          Separadas por coma. Llevan a la misma página. Máximo 8.
        </p>
      </div>
      {state?.error && (
        <p role="alert" className="rounded-[var(--radius-brand-sm)] bg-brand-danger/10 px-3 py-2 text-sm text-brand-danger">
          {state.error}
        </p>
      )}
      {state?.ok && (
        <p role="status" className="rounded-[var(--radius-brand-sm)] bg-brand-success/10 px-3 py-2 text-sm text-brand-success">
          Listo. El enlace nuevo ya funciona; vuelve a compartir el QR y los enlaces.
        </p>
      )}
      <Button type="submit" disabled={pending} className="self-start">
        {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
        Cambiar enlace
      </Button>
    </form>
  );
}
