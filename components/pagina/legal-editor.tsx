"use client";

import * as React from "react";
import { useActionState } from "react";
import { RotateCcw } from "lucide-react";

import { restoreLegalTemplate, saveLegalDocument } from "@/lib/actions/contenido";
import { Button } from "@/components/ui/button";
import { FormMessage, SubmitButton } from "@/components/form-bits";

interface LegalEditorProps {
  kind: "reglas" | "privacidad";
  content: string;
  version: number;
}

export function LegalEditor({ kind, content, version }: LegalEditorProps) {
  const [state, action, pending] = useActionState(saveLegalDocument.bind(null, kind), undefined);
  const [restoring, startTransition] = React.useTransition();
  const [restoreError, setRestoreError] = React.useState<string | null>(null);

  function restore() {
    if (!window.confirm("¿Volver al texto de la plantilla? Se guarda como una versión nueva y el historial no se pierde.")) return;
    setRestoreError(null);
    startTransition(async () => {
      const result = await restoreLegalTemplate(kind);
      if (result?.error) setRestoreError(result.error);
    });
  }

  return (
    // La "key" recarga el texto cuando llega una versión nueva.
    <form key={version} action={action} className="flex flex-col gap-3">
      <p className="text-xs text-brand-muted">
        {kind === "reglas"
          ? "Una regla por línea."
          : "Escribe «## » al inicio de una línea para que sea un título; el resto son párrafos."}{" "}
        Al guardar se publica una versión nueva y queda registrada.
      </p>
      <textarea
        name="content"
        defaultValue={content}
        rows={kind === "reglas" ? 8 : 18}
        maxLength={20000}
        required
        aria-label={kind === "reglas" ? "Texto de las reglas" : "Texto de la política de datos"}
        className="rounded-[var(--radius-brand-sm)] border border-brand-border bg-white px-3 py-2 font-mono text-sm leading-relaxed text-brand-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      />
      <FormMessage state={state} />
      {restoreError && (
        <p role="alert" className="text-sm text-brand-danger">
          {restoreError}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SubmitButton pending={pending}>Publicar versión nueva</SubmitButton>
        <Button type="button" variant="ghost" onClick={restore} disabled={restoring}>
          <RotateCcw aria-hidden="true" />
          Volver a la plantilla
        </Button>
      </div>
    </form>
  );
}
