"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { selectClass } from "@/components/form-bits";

/** Fecha y barbero de la agenda: al cambiarlos se actualiza la dirección. */
export function AgendaFilters({
  date,
  barberos,
  barberoId,
}: {
  date: string;
  barberos: { id: string; full_name: string }[] | null;
  barberoId: string | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  function update(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    router.push(`${pathname}?${next.toString()}`);
  }

  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1.5 text-sm font-medium text-brand-ink">
        Ir a la fecha
        <input
          type="date"
          value={date}
          onChange={(event) => event.target.value && update("fecha", event.target.value)}
          className={`${selectClass} w-auto`}
        />
      </label>
      {barberos && barberos.length > 1 && (
        <label className="flex flex-col gap-1.5 text-sm font-medium text-brand-ink">
          Barbero
          <select value={barberoId ?? ""} onChange={(event) => update("barbero", event.target.value)} className={`${selectClass} w-auto min-w-44`}>
            <option value="">Todos</option>
            {barberos.map((b) => (
              <option key={b.id} value={b.id}>
                {b.full_name}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
