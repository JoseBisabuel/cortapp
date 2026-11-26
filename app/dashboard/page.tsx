import Link from "next/link";
import { Check, Circle } from "lucide-react";

import { requireProfile } from "@/lib/auth";
import { getAgenda, todayLocal } from "@/lib/agenda-data";
import { nowMs } from "@/lib/clock";
import { formatTime } from "@/lib/dates";
import { getClosedToday } from "@/lib/content-data";
import { CloseToday } from "@/components/pagina/close-today";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PROVIDER_FILTER } from "@/lib/providers";

export default async function DashboardHomePage() {
  const profile = await requireProfile();
  const supabase = await createClient();
  const isManager = profile.role === "owner" || profile.role === "admin_sede";

  // Lista de pasos para dejar la barbería lista para recibir citas. RLS ya
  // limita todo a la propia barbería (o sede).
  const [{ count: services }, { count: hours }, { count: barberos }, { data: sedes }] = isManager
    ? await Promise.all([
        supabase.from("services").select("id", { count: "exact", head: true }).eq("is_active", true),
        supabase.from("weekly_hours").select("id", { count: "exact", head: true }).is("barbero_id", null),
        supabase.from("profiles").select("id", { count: "exact", head: true }).or(PROVIDER_FILTER),
        supabase.from("sedes").select("id, name, address").order("created_at"),
      ])
    : [{ count: 0 }, { count: 0 }, { count: 0 }, { data: [] }];

  // Próximas citas de hoy (el barbero ve solo las suyas por RLS).
  const canSeeAgenda = profile.role === "owner" || profile.role === "barbero";
  const today = canSeeAgenda ? await getAgenda({ from: todayLocal(), to: todayLocal() }) : [];
  const upcoming = today.filter((a) => a.status === "agendada" && new Date(a.ends_at).getTime() > nowMs()).slice(0, 5);

  const closedReason = profile.role === "owner" && profile.organization_id ? await getClosedToday(profile.organization_id) : null;

  const steps = [
    { done: (services ?? 0) > 0, label: "Crea tus servicios con precio y duración", href: "/dashboard/servicios", ownerOnly: true },
    { done: (barberos ?? 0) > 0, label: "Agrega a tus barberos", href: "/dashboard/barberos" },
    { done: (hours ?? 0) > 0, label: "Define el horario de atención de tu sede", href: "/dashboard/sedes" },
  ].filter((s) => !s.ownerOnly || profile.role === "owner");

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-brand-ink">Hola, {profile.full_name.split(" ")[0]}</h1>
        <p className="text-sm text-brand-muted">
          {isManager
            ? "Deja tu barbería lista para recibir citas."
            : "Estas son tus próximas citas de hoy."}
        </p>
      </div>

      {isManager && (
        <Card>
          <CardHeader>
            <CardTitle>Primeros pasos</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-2 text-sm">
              {steps.map((step) => (
                <li key={step.href}>
                  <Link href={step.href} className="flex items-center gap-2 text-brand-ink hover:underline">
                    {step.done ? (
                      <Check className="h-4 w-4 text-brand-success" aria-label="Listo" />
                    ) : (
                      <Circle className="h-4 w-4 text-brand-muted" aria-label="Pendiente" />
                    )}
                    {step.label}
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {profile.role === "owner" && (
        <Card>
          <CardHeader>
            <CardTitle>¿Hoy no abres?</CardTitle>
          </CardHeader>
          <CardContent>
            <CloseToday closed={Boolean(closedReason)} />
          </CardContent>
        </Card>
      )}

      {canSeeAgenda && (
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-3">
            <CardTitle>Próximas citas de hoy</CardTitle>
            <Link href="/dashboard/agenda" className="text-sm text-brand-dark underline">
              Ver agenda
            </Link>
          </CardHeader>
          <CardContent>
            {upcoming.length === 0 ? (
              <p className="text-sm text-brand-muted">No quedan citas por atender hoy.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-brand-border text-sm">
                {upcoming.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="font-semibold text-brand-ink">{formatTime(a.starts_at)}</span>
                    <span className="min-w-0 flex-1 truncate text-brand-ink">
                      {a.client_name} · {a.service_name}
                    </span>
                    {profile.role === "owner" && <span className="shrink-0 text-brand-muted">{a.barberoName}</span>}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Mi sede</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col gap-2 text-sm">
            {(sedes ?? []).map((sede) => (
              <li key={sede.id} className="flex justify-between gap-3">
                <span className="font-medium text-brand-ink">{sede.name}</span>
                <span className="text-brand-muted">{sede.address ?? "Sin dirección"}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
