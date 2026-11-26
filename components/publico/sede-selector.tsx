"use client";

import { usePathname, useRouter } from "next/navigation";
import { MapPin } from "lucide-react";

interface SedeSelectorProps {
  sedes: { id: string; name: string; address: string | null }[];
  selectedId: string;
}

/** Lista desplegable de sedes: al elegir una, la página muestra su información. */
export function SedeSelector({ sedes, selectedId }: SedeSelectorProps) {
  const router = useRouter();
  const pathname = usePathname();
  const selected = sedes.find((s) => s.id === selectedId);

  return (
    <div className="pub-card flex flex-col gap-2 p-4">
      <label htmlFor="sede-select" className="flex items-center gap-2 text-sm font-semibold">
        <MapPin className="pub-accent h-4 w-4" aria-hidden="true" />
        Elige tu sede
      </label>
      <select
        id="sede-select"
        className="pub-input"
        value={selectedId}
        onChange={(event) => router.replace(`${pathname}?sede=${event.target.value}`, { scroll: false })}
      >
        {sedes.map((sede) => (
          <option key={sede.id} value={sede.id}>
            {sede.name}
          </option>
        ))}
      </select>
      {selected?.address && <p className="pub-muted text-xs">{selected.address}</p>}
    </div>
  );
}
