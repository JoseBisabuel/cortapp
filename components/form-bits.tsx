import * as React from "react";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionResult } from "@/lib/actions/types";

/** Campo con etiqueta, texto de ayuda opcional y aria-describedby. */
export function Field({
  id,
  label,
  help,
  className,
  ...props
}: { id: string; label: string; help?: string } & React.ComponentProps<"input">) {
  return (
    <div className={`flex flex-col gap-1.5 ${className ?? ""}`}>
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

export function TextArea({
  id,
  label,
  help,
  ...props
}: { id: string; label: string; help?: string } & React.ComponentProps<"textarea">) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <textarea
        id={id}
        name={id}
        rows={3}
        aria-describedby={help ? `${id}-help` : undefined}
        className="rounded-[var(--radius-brand-sm)] border border-brand-border bg-white px-3 py-2 text-sm text-brand-ink placeholder:text-brand-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        {...props}
      />
      {help && (
        <p id={`${id}-help`} className="text-xs text-brand-muted">
          {help}
        </p>
      )}
    </div>
  );
}

export function Checkbox({
  id,
  label,
  ...props
}: { id: string; label: string } & React.ComponentProps<"input">) {
  return (
    <label htmlFor={id} className="flex items-center gap-2 text-sm text-brand-ink">
      <input id={id} type="checkbox" className="h-4 w-4 accent-[var(--color-primary)]" {...props} />
      {label}
    </label>
  );
}

export function FormMessage({ state }: { state: ActionResult }) {
  if (state?.error) {
    return (
      <p role="alert" className="rounded-[var(--radius-brand-sm)] bg-brand-danger/10 px-3 py-2 text-sm text-brand-danger">
        {state.error}
      </p>
    );
  }
  if (state?.ok) {
    return (
      <p role="status" className="rounded-[var(--radius-brand-sm)] bg-brand-success/10 px-3 py-2 text-sm text-brand-success">
        Guardado.
      </p>
    );
  }
  return null;
}

export function SubmitButton({
  pending,
  children,
  variant,
}: {
  pending: boolean;
  children: React.ReactNode;
  variant?: "default" | "dark" | "destructive" | "outline";
}) {
  return (
    <Button type="submit" disabled={pending} variant={variant}>
      {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
      {children}
    </Button>
  );
}

export const selectClass =
  "h-10 w-full rounded-[var(--radius-brand-sm)] border border-brand-border bg-white px-3 text-sm text-brand-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand";
