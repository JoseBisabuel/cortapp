"use client";

import * as React from "react";
import { KeyRound, Loader2 } from "lucide-react";

import { requestPasswordChange } from "@/lib/actions/client-account";

/** El cliente no cambia su contraseña: le pide a la barbería que lo haga. */
export function PasswordRequestButton({ slug, pending }: { slug: string; pending: boolean }) {
  const [sent, setSent] = React.useState(pending);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const result = await requestPasswordChange(slug);
      if (result.ok) setSent(true);
      else setError(result.error ?? "No se pudo enviar el pedido");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {sent ? (
        <p className="pub-muted text-sm" role="status">
          Pedido enviado. La barbería te avisará cuando cambie tu contraseña.
        </p>
      ) : (
        <button type="button" onClick={send} disabled={busy} className="pub-btn self-start">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <KeyRound className="h-4 w-4" aria-hidden="true" />}
          Pedir cambio de contraseña
        </button>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
