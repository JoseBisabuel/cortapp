"use client";

import * as React from "react";
import Link from "next/link";
import { Banknote, Check, Loader2, MessageCircle, RotateCcw, UserX, X } from "lucide-react";

import { setAppointmentStatus } from "@/lib/actions/agenda";
import { Button } from "@/components/ui/button";

interface AppointmentActionsProps {
  appointmentId: string;
  status: string;
  /** Ya pasó la hora de inicio (para ofrecer "Atendida" / "No asistió"). */
  started: boolean;
  whatsappUrl: string;
  /** false = barbero: solo ve la cita y puede escribirle al cliente. */
  canManage: boolean;
  /** Enlace para cobrar la cita (solo admin con ventas activas). */
  chargeHref?: string | null;
  charged?: boolean;
}

/** Botones de una cita: atendida, no asistió, cancelar, deshacer y WhatsApp. */
export function AppointmentActions({
  appointmentId,
  status,
  started,
  whatsappUrl,
  canManage,
  chargeHref = null,
  charged = false,
}: AppointmentActionsProps) {
  const [pending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);

  function change(next: string, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setError(null);
    startTransition(async () => {
      const result = await setAppointmentStatus(appointmentId, next);
      if (result?.error) setError(result.error);
    });
  }

  const cancelled = status === "cancelada_cliente" || status === "cancelada_barberia";

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {chargeHref && (
          <Button asChild size="sm">
            <Link href={chargeHref}>
              <Banknote aria-hidden="true" />
              Cobrar
            </Link>
          </Button>
        )}
        {charged && (
          <span className="inline-flex items-center gap-1 text-sm font-medium text-brand-success">
            <Check className="h-4 w-4" aria-hidden="true" />
            Cobrada
          </span>
        )}
        {canManage && status === "agendada" && (
          <>
            <Button type="button" size="sm" onClick={() => change("atendida")} disabled={pending}>
              {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Check aria-hidden="true" />}
              Atendida
            </Button>
            {started && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => change("no_asistio", "¿Marcar que el cliente no asistió? Suma una inasistencia a su historial.")}
                disabled={pending}
              >
                <UserX aria-hidden="true" />
                No asistió
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => change("cancelada_barberia", "¿Cancelar esta cita? El horario queda libre. Avísale al cliente por WhatsApp.")}
              disabled={pending}
              className="text-brand-danger"
            >
              <X aria-hidden="true" />
              Cancelar
            </Button>
          </>
        )}
        {canManage && (status === "atendida" || status === "no_asistio" || cancelled) && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => change("agendada", cancelled ? "¿Reactivar esta cita? Solo funciona si el horario sigue libre." : undefined)}
            disabled={pending}
          >
            <RotateCcw aria-hidden="true" />
            {cancelled ? "Reactivar" : "Deshacer"}
          </Button>
        )}
        <Button asChild size="sm" variant="outline">
          <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
            <MessageCircle aria-hidden="true" />
            WhatsApp
          </a>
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
