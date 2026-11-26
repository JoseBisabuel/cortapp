"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Loader2 } from "lucide-react";

import { rescheduleBooking } from "@/lib/actions/public-booking";
import { formatLongDate, formatTime } from "@/lib/dates";
import { SlotPicker, type PickedSlot } from "@/components/publico/slot-picker";

interface RescheduleProps {
  slug: string;
  token: string;
  sedeId: string;
  serviceId: string;
  /** Barbero actual de la cita; se puede cambiar a "cualquiera". */
  barberoId: string;
  barberoName: string;
  maxDaysAhead: number;
}

/** Cambia la hora de la cita: elige otro día y hora; si falla, la cita original no se toca. */
export function RescheduleAppointment(props: RescheduleProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [anyBarbero, setAnyBarbero] = React.useState(false);
  const [slot, setSlot] = React.useState<PickedSlot | null>(null);
  const [refreshKey, setRefreshKey] = React.useState(0);
  const [pending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);

  function confirm() {
    if (!slot) return;
    setError(null);
    startTransition(async () => {
      const res = await rescheduleBooking({
        slug: props.slug,
        token: props.token,
        startsAt: slot.startsAt,
        // Con el mismo barbero se intenta solo con él; con "cualquiera", con todos los libres.
        barberoIds: anyBarbero ? slot.barberoIds : [props.barberoId],
      });
      if (res.ok) {
        router.replace(`/${props.slug}/cita/${res.token}`);
        router.refresh();
        return;
      }
      setError(res.taken ? "Ese horario acaba de ser tomado, elige otro." : res.error);
      if (res.taken) {
        setSlot(null);
        setRefreshKey((k) => k + 1);
      }
    });
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="pub-btn">
        <CalendarClock className="h-4 w-4" aria-hidden="true" />
        Reprogramar mi cita
      </button>
    );
  }

  return (
    <div className="pub-card flex flex-col gap-4 p-4">
      <h2 className="font-display text-xl font-bold">Elige la nueva hora</h2>
      <label className="flex items-center gap-3 text-sm">
        <input
          type="checkbox"
          checked={anyBarbero}
          onChange={(e) => {
            setAnyBarbero(e.target.checked);
            setSlot(null);
          }}
          className="h-5 w-5 accent-[var(--accent)]"
        />
        Con cualquier barbero disponible (hoy: {props.barberoName})
      </label>

      <SlotPicker
        slug={props.slug}
        sedeId={props.sedeId}
        serviceId={props.serviceId}
        barberoId={anyBarbero ? null : props.barberoId}
        maxDaysAhead={props.maxDaysAhead}
        refreshKey={refreshKey}
        selectedStartsAt={slot?.startsAt ?? null}
        onPick={setSlot}
      />

      {error && (
        <p role="alert" className="rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}

      {slot && (
        <p className="text-sm">
          Nueva hora: <strong className="capitalize">{formatLongDate(slot.startsAt)}</strong> a las <strong>{formatTime(slot.startsAt)}</strong>
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={confirm} disabled={!slot || pending} className="pub-btn pub-btn-primary">
          {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Confirmar cambio
        </button>
        <button type="button" onClick={() => setOpen(false)} disabled={pending} className="pub-btn">
          Volver
        </button>
      </div>
    </div>
  );
}
