"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";

import { fetchAvailableDays, fetchSlots } from "@/lib/actions/public-booking";
import { addDaysToDate, localDateOf, isoWeekday } from "@/lib/availability";
import { nowMs } from "@/lib/clock";
import { formatLongDate, LOCAL_UTC_OFFSET } from "@/lib/dates";

export type PickedSlot = { time: string; label: string; startsAt: string; barberoIds: string[] };

interface SlotPickerProps {
  slug: string;
  sedeId: string;
  serviceId: string;
  /** null = cualquier barbero. */
  barberoId: string | null;
  maxDaysAhead: number;
  onPick: (slot: PickedSlot) => void;
  /** Cambia para forzar una recarga (p. ej. cuando una hora acaba de ser tomada). */
  refreshKey?: number;
  selectedStartsAt?: string | null;
}

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const WEEKDAY_HEADERS = ["L", "M", "X", "J", "V", "S", "D"];

const shiftMonth = (month: string, delta: number) => {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};

/** Calendario del mes (días con cupo resaltados) y horas libres del día elegido. */
export function SlotPicker({
  slug,
  sedeId,
  serviceId,
  barberoId,
  maxDaysAhead,
  onPick,
  refreshKey = 0,
  selectedStartsAt = null,
}: SlotPickerProps) {
  const today = localDateOf(nowMs());
  const currentMonth = today.slice(0, 7);
  const lastMonth = addDaysToDate(today, maxDaysAhead).slice(0, 7);

  const [month, setMonth] = React.useState(currentMonth);
  const [days, setDays] = React.useState<Set<string> | null>(null);
  const [date, setDate] = React.useState<string | null>(null);
  const [slots, setSlots] = React.useState<PickedSlot[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const loadSlots = React.useCallback(
    async (day: string) => {
      setSlots(null);
      setError(null);
      const res = await fetchSlots({ slug, sedeId, serviceId, barberoId, date: day });
      if ("error" in res) {
        setError(res.error);
        setSlots([]);
      } else {
        setSlots(res.slots);
      }
    },
    [slug, sedeId, serviceId, barberoId]
  );

  React.useEffect(() => {
    let cancelled = false;
    setDays(null);
    fetchAvailableDays({ slug, sedeId, serviceId, barberoId, month }).then((res) => {
      if (cancelled) return;
      if ("error" in res) {
        setError(res.error);
        setDays(new Set());
      } else {
        setDays(new Set(res.days));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [slug, sedeId, serviceId, barberoId, month, refreshKey]);

  React.useEffect(() => {
    if (date && refreshKey > 0) void loadSlots(date);
    // Solo debe repetirse cuando se pide refrescar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  const [y, m] = month.split("-").map(Number);
  const leading = isoWeekday(`${month}-01`) - 1;
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const dayLabel = (day: string) => formatLongDate(`${day}T12:00:00${LOCAL_UTC_OFFSET}`);

  return (
    <div className="flex flex-col gap-5">
      {error && (
        <p role="alert" className="rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}

      <div>
        <div className="mb-3 flex items-center justify-between">
          <button type="button" className="pub-chip flex h-10 w-10 items-center justify-center !p-0" disabled={month <= currentMonth} onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Mes anterior">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="font-semibold capitalize">
            {MONTHS[m - 1]} {y}
          </span>
          <button type="button" className="pub-chip flex h-10 w-10 items-center justify-center !p-0" disabled={month >= lastMonth} onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Mes siguiente">
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center text-xs" role="group" aria-label="Días del mes">
          {WEEKDAY_HEADERS.map((d) => (
            <span key={d} className="pub-muted py-1" aria-hidden="true">
              {d}
            </span>
          ))}
          {Array.from({ length: leading }).map((_, i) => (
            <span key={`b${i}`} />
          ))}
          {Array.from({ length: daysInMonth }, (_, i) => {
            const day = `${month}-${String(i + 1).padStart(2, "0")}`;
            const available = days?.has(day) ?? false;
            return (
              <button
                key={day}
                type="button"
                disabled={!available}
                aria-pressed={date === day}
                aria-label={`${dayLabel(day)}, ${available ? "con cupos" : "sin cupos"}`}
                onClick={() => {
                  setDate(day);
                  void loadSlots(day);
                }}
                className="pub-chip !min-h-10 !px-0 text-sm"
              >
                {i + 1}
              </button>
            );
          })}
        </div>
        {days === null && (
          <p className="pub-muted mt-3 flex items-center gap-2 text-xs">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Buscando cupos…
          </p>
        )}
        {days && days.size === 0 && <p className="pub-muted mt-3 text-xs">No hay cupos este mes. Prueba con el siguiente.</p>}
      </div>

      {date && (
        <div>
          <h3 className="mb-2 text-sm font-semibold capitalize">{dayLabel(date)}</h3>
          {slots === null ? (
            <p className="pub-muted flex items-center gap-2 text-xs">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Cargando horas…
            </p>
          ) : slots.length === 0 ? (
            <p className="pub-muted text-sm">Ya no quedan horas ese día. Elige otro.</p>
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {slots.map((s) => (
                <button key={s.startsAt} type="button" aria-pressed={selectedStartsAt === s.startsAt} className="pub-chip text-sm" onClick={() => onPick(s)}>
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
