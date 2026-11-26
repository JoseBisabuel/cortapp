"use client";

import * as React from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";

import { saveHours } from "@/lib/actions/sedes";
import { WEEKDAYS } from "@/lib/dates";
import { Button } from "@/components/ui/button";

export interface HourBlock {
  weekday: number;
  start: string;
  end: string;
}

interface HoursEditorProps {
  sedeId: string;
  /** null = horario de atención de la sede; id = horario de ese barbero. */
  barberoId: string | null;
  initial: HourBlock[];
  /** Si el barbero no tiene horario propio se usa el de la sede. */
  hint?: string;
}

export function HoursEditor({ sedeId, barberoId, initial, hint }: HoursEditorProps) {
  const [blocks, setBlocks] = React.useState<HourBlock[]>(initial);
  const [pending, startTransition] = React.useTransition();
  const [message, setMessage] = React.useState<{ type: "ok" | "error"; text: string } | null>(null);

  function update(index: number, patch: Partial<HourBlock>) {
    setBlocks((current) => current.map((b, i) => (i === index ? { ...b, ...patch } : b)));
    setMessage(null);
  }

  function add(weekday: number) {
    setBlocks((current) => [...current, { weekday, start: "09:00", end: "18:00" }]);
    setMessage(null);
  }

  function remove(index: number) {
    setBlocks((current) => current.filter((_, i) => i !== index));
    setMessage(null);
  }

  function save() {
    setMessage(null);
    startTransition(async () => {
      const result = await saveHours(sedeId, barberoId, JSON.stringify(blocks));
      setMessage(result?.error ? { type: "error", text: result.error } : { type: "ok", text: "Horario guardado." });
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {hint && <p className="text-sm text-brand-muted">{hint}</p>}
      <ul className="flex flex-col divide-y divide-brand-border">
        {WEEKDAYS.map((day) => {
          const dayBlocks = blocks.map((b, index) => ({ b, index })).filter(({ b }) => b.weekday === day.value);
          return (
            <li key={day.value} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start">
              <span className="w-28 shrink-0 text-sm font-medium text-brand-ink">{day.label}</span>
              <div className="flex flex-1 flex-col gap-2">
                {dayBlocks.length === 0 && <span className="text-sm text-brand-muted">Cerrado</span>}
                {dayBlocks
                  .sort((x, y) => x.b.start.localeCompare(y.b.start))
                  .map(({ b, index }) => (
                    <div key={index} className="flex items-center gap-2">
                      <input
                        type="time"
                        value={b.start}
                        onChange={(e) => update(index, { start: e.target.value })}
                        aria-label={`${day.label}: hora de inicio`}
                        className="h-9 rounded-[var(--radius-brand-sm)] border border-brand-border bg-white px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                      />
                      <span aria-hidden="true">–</span>
                      <input
                        type="time"
                        value={b.end}
                        onChange={(e) => update(index, { end: e.target.value })}
                        aria-label={`${day.label}: hora de fin`}
                        className="h-9 rounded-[var(--radius-brand-sm)] border border-brand-border bg-white px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                      />
                      <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)} aria-label={`Quitar bloque del ${day.label}`}>
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                  ))}
                <div>
                  <Button type="button" variant="outline" size="sm" onClick={() => add(day.value)}>
                    <Plus aria-hidden="true" />
                    Agregar bloque
                  </Button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {message && (
        <p
          role={message.type === "error" ? "alert" : "status"}
          className={message.type === "error" ? "text-sm text-brand-danger" : "text-sm text-brand-success"}
        >
          {message.text}
        </p>
      )}
      <div>
        <Button type="button" onClick={save} disabled={pending}>
          {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
          Guardar horario
        </Button>
      </div>
    </div>
  );
}
