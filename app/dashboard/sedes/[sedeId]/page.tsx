import { notFound } from "next/navigation";

import { canManageSede, requireManager } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { BlocksManager } from "@/components/config/blocks-manager";
import { HoursEditor, type HourBlock } from "@/components/config/hours-editor";
import { SedeForm } from "@/components/config/sede-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const toBlock = (h: { weekday: number; start_time: string; end_time: string }): HourBlock => ({
  weekday: h.weekday,
  start: h.start_time.slice(0, 5),
  end: h.end_time.slice(0, 5),
});

export default async function SedeDetailPage({ params }: PageProps<"/dashboard/sedes/[sedeId]">) {
  const { sedeId } = await params;
  const profile = await requireManager();
  if (!(await canManageSede(profile, sedeId))) notFound();

  const supabase = await createClient();
  const [{ data: sede }, { data: hours }, { data: links }, { data: blocks }] = await Promise.all([
    supabase.from("sedes").select("*").eq("id", sedeId).maybeSingle(),
    supabase.from("weekly_hours").select("*").eq("sede_id", sedeId),
    supabase.from("barbero_sedes").select("barbero_id").eq("sede_id", sedeId),
    supabase
      .from("schedule_blocks")
      .select("*")
      // Solo bloqueos que aún no terminaron.
      .eq("sede_id", sedeId)
      .gte("ends_at", new Date().toISOString())
      .order("starts_at"),
  ]);
  if (!sede) notFound();

  const barberoIds = (links ?? []).map((l) => l.barbero_id);
  const { data: barberos } = barberoIds.length
    ? await supabase.from("profiles").select("id, full_name").in("id", barberoIds).order("full_name")
    : { data: [] };
  const barberoList = barberos ?? [];
  const nameById = new Map(barberoList.map((b) => [b.id, b.full_name]));

  const sedeHours = (hours ?? []).filter((h) => h.barbero_id === null).map(toBlock);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-2xl font-bold text-brand-ink">Mi sede</h1>

      <Card>
        <CardHeader>
          <CardTitle>Datos de la sede</CardTitle>
        </CardHeader>
        <CardContent>
          <SedeForm
            sedeId={sede.id}
            name={sede.name}
            address={sede.address}
            phone={sede.phone}
            whatsapp={sede.whatsapp}
            isActive={sede.is_active}
            canToggleActive={false}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Horario de atención</CardTitle>
        </CardHeader>
        <CardContent>
          <HoursEditor sedeId={sede.id} barberoId={null} initial={sedeHours} hint="Puedes poner varios bloques por día, por ejemplo 9:00–13:00 y 14:00–20:00." />
        </CardContent>
      </Card>

      {barberoList.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Horario de cada barbero</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <p className="text-sm text-brand-muted">
              Si un barbero no tiene horario propio, usa el de la sede. Con horario propio solo atiende en esas franjas.
            </p>
            {barberoList.map((barbero) => (
              <details key={barbero.id} className="rounded-[var(--radius-brand-sm)] border border-brand-border p-3">
                <summary className="cursor-pointer text-sm font-medium text-brand-ink">{barbero.full_name}</summary>
                <div className="pt-3">
                  <HoursEditor
                    sedeId={sede.id}
                    barberoId={barbero.id}
                    initial={(hours ?? []).filter((h) => h.barbero_id === barbero.id).map(toBlock)}
                  />
                </div>
              </details>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Días y horas bloqueados</CardTitle>
        </CardHeader>
        <CardContent>
          <BlocksManager
            sedeId={sede.id}
            barberos={barberoList}
            blocks={(blocks ?? []).map((b) => ({
              id: b.id,
              starts_at: b.starts_at,
              ends_at: b.ends_at,
              reason: b.reason,
              barberoName: b.barbero_id ? (nameById.get(b.barbero_id) ?? "Barbero") : null,
            }))}
          />
        </CardContent>
      </Card>
    </div>
  );
}
