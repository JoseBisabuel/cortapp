import Link from "next/link";
import { CalendarCheck, Scissors } from "lucide-react";

/** Banner grande y visible para agendar, presente en la portada y la tienda. */
export function AgendaBanner({ slug, onPage = false }: { slug: string; onPage?: boolean }) {
  return (
    <section
      aria-labelledby="agenda-banner-title"
      className="relative overflow-hidden rounded-[18px] border border-[var(--accent)] p-5 sm:p-6"
      style={{
        background:
          "linear-gradient(135deg, color-mix(in srgb, var(--accent) 32%, var(--pub-card)) 0%, var(--pub-card) 70%)",
      }}
    >
      <Scissors aria-hidden="true" className="pub-accent absolute -right-4 -top-4 h-28 w-28 rotate-12 opacity-15" />
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="agenda-banner-title" className="font-display text-2xl font-bold sm:text-3xl">
            Agenda tu corte
          </h2>
          <p className="pub-muted mt-1 text-sm">Elige servicio, barbero y hora en menos de un minuto.</p>
        </div>
        <Link href={onPage ? "#agendar" : `/${slug}#agendar`} className="pub-btn pub-btn-primary px-6 text-base">
          <CalendarCheck className="h-5 w-5" aria-hidden="true" />
          Reservar ahora
        </Link>
      </div>
    </section>
  );
}
