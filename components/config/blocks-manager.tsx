"use client";

import * as React from "react";
import { useActionState } from "react";
import { Trash2 } from "lucide-react";

import { createBlock, deleteBlock } from "@/lib/actions/sedes";
import { formatDateTime } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, SubmitButton, selectClass } from "@/components/form-bits";
import { Label } from "@/components/ui/label";

export interface BlockItem {
  id: string;
  starts_at: string;
  ends_at: string;
  reason: string | null;
  barberoName: string | null;
}

export function BlocksManager({
  sedeId,
  blocks,
  barberos,
}: {
  sedeId: string;
  blocks: BlockItem[];
  barberos: { id: string; full_name: string }[];
}) {
  const [state, action, pending] = useActionState(createBlock.bind(null, sedeId), undefined);
  const [pendingDelete, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);
  const formRef = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  function remove(blockId: string) {
    setError(null);
    startTransition(async () => {
      const result = await deleteBlock(sedeId, blockId);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <form ref={formRef} action={action} className="grid gap-4 sm:grid-cols-2">
        <Field id="startsAt" label="Desde" type="datetime-local" required />
        <Field id="endsAt" label="Hasta" type="datetime-local" required />
        <Field id="reason" label="Motivo (opcional)" maxLength={120} placeholder="Vacaciones, festivo, hoy no hay servicio..." />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="barberoId">Aplica a</Label>
          <select id="barberoId" name="barberoId" defaultValue="" className={selectClass}>
            <option value="">Toda la sede</option>
            {barberos.map((b) => (
              <option key={b.id} value={b.id}>
                Solo {b.full_name}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2 flex flex-col gap-3">
          <FormMessage state={state} />
          <div>
            <SubmitButton pending={pending}>Bloquear</SubmitButton>
          </div>
        </div>
      </form>

      {error && (
        <p role="alert" className="text-sm text-brand-danger">
          {error}
        </p>
      )}

      {blocks.length === 0 ? (
        <p className="text-sm text-brand-muted">No hay bloqueos próximos.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {blocks.map((block) => (
            <li key={block.id} className="flex items-center justify-between gap-3 rounded-[var(--radius-brand-sm)] border border-brand-border p-3 text-sm">
              <span>
                <strong className="text-brand-ink">{formatDateTime(block.starts_at)}</strong> →{" "}
                <strong className="text-brand-ink">{formatDateTime(block.ends_at)}</strong>
                <span className="block text-brand-muted">
                  {block.barberoName ? `Solo ${block.barberoName}` : "Toda la sede"}
                  {block.reason ? ` · ${block.reason}` : ""}
                </span>
              </span>
              <Button variant="ghost" size="icon" disabled={pendingDelete} onClick={() => remove(block.id)} aria-label="Quitar bloqueo">
                <Trash2 aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
