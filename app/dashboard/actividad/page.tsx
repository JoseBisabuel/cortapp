import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/dates";
import { Card, CardContent } from "@/components/ui/card";

const PAGE_SIZE = 50;

// Registro de quién hizo qué. RLS decide qué ve cada rol: el dueño todo, el
// administrador de sede solo lo de su sede.
export default async function ActivityPage({ searchParams }: PageProps<"/dashboard/actividad">) {
  await requireRole("owner", "admin_sede");
  const { page: rawPage } = await searchParams;
  const page = Math.max(1, Number(Array.isArray(rawPage) ? rawPage[0] : rawPage) || 1);

  const supabase = await createClient();
  const from = (page - 1) * PAGE_SIZE;
  const { data: rows } = await supabase
    .from("activity_log")
    .select("*")
    .order("created_at", { ascending: false })
    .range(from, from + PAGE_SIZE - 1);

  const list = rows ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-brand-ink">Actividad</h1>
        <p className="text-sm text-brand-muted">Quién hizo qué, y cuándo.</p>
      </div>

      {list.length === 0 ? (
        <div className="rounded-[var(--radius-brand-md)] border border-dashed border-brand-border bg-white p-10 text-center text-brand-muted">
          Todavía no hay actividad registrada.
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {list.map((row) => (
            <li key={row.id}>
              <Card>
                <CardContent className="flex flex-col gap-1 p-4 text-sm sm:flex-row sm:justify-between">
                  <span>
                    <strong className="text-brand-ink">{row.username}</strong> · {row.action}
                    {row.details ? <span className="text-brand-muted"> — {row.details}</span> : null}
                  </span>
                  <time dateTime={row.created_at} className="text-brand-muted">
                    {formatDateTime(row.created_at)}
                  </time>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <nav aria-label="Paginación" className="flex justify-between text-sm">
        {page > 1 ? (
          <a className="text-brand-dark hover:underline" href={`/dashboard/actividad?page=${page - 1}`}>
            ← Más recientes
          </a>
        ) : (
          <span />
        )}
        {list.length === PAGE_SIZE && (
          <a className="text-brand-dark hover:underline" href={`/dashboard/actividad?page=${page + 1}`}>
            Más antiguos →
          </a>
        )}
      </nav>
    </div>
  );
}
