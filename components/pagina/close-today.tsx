"use client";

import * as React from "react";
import Link from "next/link";
import { DoorClosed, DoorOpen, Loader2 } from "lucide-react";

import { closeToday, reopenToday } from "@/lib/actions/contenido";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/**
 * "Cerrar hoy" con un toque: nadie puede reservar hoy y la página muestra
 * "Hoy estamos cerrados". Si había citas, avisa cuántas para escribirles.
 */
export function CloseToday({ closed }: { closed: boolean }) {
  const [isClosed, setIsClosed] = React.useState(closed);
  const [note, setNote] = React.useState("");
  const [pending, startTransition] = React.useTransition();
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  function close() {
    if (!window.confirm("¿Cerrar la barbería por el resto del día? Nadie podrá reservar para hoy.")) return;
    setError(null);
    startTransition(async () => {
      const result = await closeToday(note);
      if (result?.error) {
        setError(result.error);
        return;
      }
      setIsClosed(true);
      setMessage(
        result?.appointments
          ? `Listo. Tenías ${result.appointments} cita(s) para hoy: avísales desde la Agenda (botón WhatsApp) y cancélalas.`
          : "Listo. Hoy no tenías citas pendientes."
      );
    });
  }

  function reopen() {
    setError(null);
    startTransition(async () => {
      const result = await reopenToday();
      if (result?.error) {
        setError(result.error);
        return;
      }
      setIsClosed(false);
      setMessage("Abriste de nuevo: ya se puede reservar para hoy.");
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {isClosed ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-brand-danger">
            <DoorClosed className="h-4 w-4" aria-hidden="true" />
            Hoy está cerrado: no se puede reservar para hoy.
          </p>
          <Button type="button" variant="outline" onClick={reopen} disabled={pending}>
            {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <DoorOpen aria-hidden="true" />}
            Abrir de nuevo
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <label className="flex flex-1 flex-col gap-1.5 text-sm font-medium text-brand-ink">
            Motivo (opcional, se muestra en tu página)
            <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={100} placeholder="Ej.: feriado, corte de luz" />
          </label>
          <Button type="button" variant="destructive" onClick={close} disabled={pending}>
            {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <DoorClosed aria-hidden="true" />}
            Cerrar hoy
          </Button>
        </div>
      )}
      {message && (
        <p role="status" className="text-sm text-brand-muted">
          {message}{" "}
          {message.includes("Agenda") && (
            <Link href="/dashboard/agenda" className="underline">
              Ir a la agenda
            </Link>
          )}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-brand-danger">
          {error}
        </p>
      )}
    </div>
  );
}
