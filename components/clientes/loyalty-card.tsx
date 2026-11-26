import { Gift, Scissors } from "lucide-react";

/** Tarjeta de sellos: círculos llenos según los sellos que lleva. */
export function LoyaltyCard({ stamps, required, reward }: { stamps: number; required: number; reward: string }) {
  const filled = Math.min(stamps, required);
  const ready = stamps >= required;

  return (
    <section
      aria-labelledby="sellos-title"
      className="relative overflow-hidden rounded-[18px] border border-[var(--accent)] p-5"
      style={{ background: "linear-gradient(135deg, color-mix(in srgb, var(--accent) 28%, var(--pub-card)) 0%, var(--pub-card) 75%)" }}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="sellos-title" className="font-display text-xl font-bold">Tu tarjeta de sellos</h2>
          <p className="pub-muted text-sm">
            Premio: <strong className="text-[var(--pub-text)]">{reward}</strong>
          </p>
        </div>
        <p className="pub-accent text-2xl font-bold" aria-label={`${filled} de ${required} sellos`}>
          {filled}/{required}
        </p>
      </div>

      <ol className="mt-4 grid grid-cols-5 gap-2 sm:grid-cols-10" aria-hidden="true">
        {Array.from({ length: required }, (_, i) => (
          <li
            key={i}
            className={`flex aspect-square items-center justify-center rounded-full border-2 ${
              i < filled ? "border-transparent bg-[var(--accent)] text-[var(--accent-ink)]" : "border-dashed border-[var(--pub-line)]"
            }`}
          >
            {i < filled ? <Scissors className="h-4 w-4" /> : i === required - 1 ? <Gift className="pub-muted h-4 w-4" /> : null}
          </li>
        ))}
      </ol>

      <p className="mt-4 text-sm font-semibold" role="status">
        {ready
          ? `¡Completaste tu tarjeta! Pide tu premio (${reward}) en tu próxima visita.`
          : `Te faltan ${required - filled} sello(s). Sumas uno por cada visita.`}
      </p>
    </section>
  );
}
