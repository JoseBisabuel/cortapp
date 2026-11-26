import { requireOwner } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { AgendaSettingsForm } from "@/components/config/agenda-settings-form";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";

// Parámetros del cálculo de disponibilidad y de las reglas de reserva.
export default async function AgendaConfigPage() {
  const profile = await requireOwner();
  const supabase = await createClient();

  // Si por algún motivo no existe la fila, se muestran los valores por defecto.
  const { data } = await supabase
    .from("agenda_settings")
    .select("*")
    .eq("organization_id", profile.organization_id)
    .maybeSingle();

  const settings = data ?? {
    organization_id: profile.organization_id,
    slot_step_min: 30,
    buffer_min: 0,
    min_notice_min: 60,
    max_days_ahead: 30,
    max_active_per_phone: 2,
    cancel_limit_min: 120,
    tolerance_min: 10,
    no_show_block_count: 3,
    updated_at: new Date().toISOString(),
  };

  return (
    <div className="flex flex-col gap-6">
      <Link href="/dashboard/agenda" className="inline-flex items-center gap-1 text-sm text-brand-muted hover:text-brand-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Volver a la agenda
      </Link>
      <div>
        <h1 className="font-display text-2xl font-bold text-brand-ink">Parámetros de la agenda</h1>
        <p className="text-sm text-brand-muted">Reglas para las reservas en línea: intervalos, anticipación, cancelaciones e inasistencias.</p>
      </div>
      <Card>
        <CardContent className="p-5">
          <AgendaSettingsForm settings={settings} />
        </CardContent>
      </Card>
    </div>
  );
}
