import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { requireProfile } from "@/lib/auth";
import { todayLocal } from "@/lib/agenda-data";
import { createClient } from "@/lib/supabase/server";
import { ManualAppointmentForm } from "@/components/agenda/manual-appointment-form";
import { Card, CardContent } from "@/components/ui/card";
import { PROVIDER_FILTER } from "@/lib/providers";

export default async function NuevaCitaPage({ searchParams }: PageProps<"/dashboard/agenda/nueva">) {
  const profile = await requireProfile();
  if ((profile.role !== "owner" && profile.role !== "barbero") || !profile.organization_id) redirect("/dashboard");
  const query = await searchParams;
  const fecha = typeof query.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(query.fecha) ? query.fecha : todayLocal();

  const supabase = await createClient();
  const [{ data: services }, { data: barberos }, { data: settings }] = await Promise.all([
    supabase.from("services").select("id, name, price, duration_min").eq("is_active", true).order("sort_order").order("name"),
    profile.role === "owner"
      ? supabase.from("profiles").select("id, full_name").or(PROVIDER_FILTER).eq("is_active", true).order("full_name")
      : Promise.resolve({ data: null }),
    supabase.from("agenda_settings").select("slot_step_min").eq("organization_id", profile.organization_id).maybeSingle(),
  ]);

  const missing =
    (services ?? []).length === 0
      ? "Primero crea al menos un servicio."
      : barberos && barberos.length === 0
        ? "Primero agrega al menos un barbero."
        : null;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <Link href={`/dashboard/agenda?fecha=${fecha}`} className="inline-flex items-center gap-1 text-sm text-brand-muted hover:text-brand-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Volver a la agenda
      </Link>
      <div>
        <h1 className="font-display text-2xl font-bold text-brand-ink">Nueva cita</h1>
        <p className="text-sm text-brand-muted">Para el cliente que llama o llega al local. Nunca se cruza con otra cita del mismo barbero.</p>
      </div>
      <Card>
        <CardContent className="p-5">
          {missing ? (
            <p className="text-sm text-brand-muted">{missing}</p>
          ) : (
            <ManualAppointmentForm
              barberos={barberos}
              services={services ?? []}
              defaultDate={fecha}
              stepMinutes={settings?.slot_step_min ?? 30}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
