import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Settings } from "lucide-react";

import { getCurrentOrganization, requireProfile } from "@/lib/auth";
import { APPOINTMENT_STATUS_LABEL, getAgenda, todayLocal, weekStart, type AgendaAppointment } from "@/lib/agenda-data";
import { addDaysToDate } from "@/lib/availability";
import { nowMs } from "@/lib/clock";
import { formatLongDate, formatMoney, formatTime, LOCAL_UTC_OFFSET } from "@/lib/dates";
import { formatMobile } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";
import { whatsappLink } from "@/lib/whatsapp";
import { AgendaFilters } from "@/components/agenda/agenda-filters";
import { AppointmentActions } from "@/components/agenda/appointment-actions";
import { PushToggle } from "@/components/agenda/push-toggle";
import { isPublicModuleEnabled } from "@/lib/public-modules";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PROVIDER_FILTER } from "@/lib/providers";

const STATUS_VARIANT = {
  agendada: "default",
  atendida: "success",
  no_asistio: "danger",
  cancelada_cliente: "muted",
  cancelada_barberia: "muted",
} as const;

const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function AgendaPage({ searchParams }: PageProps<"/dashboard/agenda">) {
  const profile = await requireProfile();
  if ((profile.role !== "owner" && profile.role !== "barbero") || !profile.organization_id) redirect("/dashboard");
  const isOwner = profile.role === "owner";

  const query = await searchParams;
  const today = todayLocal();
  const date = isDate(first(query.fecha)) ? first(query.fecha)! : today;
  const view = first(query.vista) === "semana" ? "semana" : "dia";
  const requestedBarbero = first(query.barbero);

  const supabase = await createClient();
  const [org, { data: barberos }] = await Promise.all([
    getCurrentOrganization(profile.organization_id),
    isOwner
      ? supabase.from("profiles").select("id, full_name").or(PROVIDER_FILTER).eq("is_active", true).order("full_name")
      : Promise.resolve({ data: null }),
  ]);
  const barberoId = isOwner && barberos?.some((b) => b.id === requestedBarbero) ? requestedBarbero! : null;

  const from = view === "semana" ? weekStart(date) : date;
  const to = view === "semana" ? addDaysToDate(from, 6) : date;
  const [appointments, salesOn] = await Promise.all([
    getAgenda({ from, to, barberoId }),
    isOwner ? isPublicModuleEnabled(profile.organization_id, "inventario_ventas") : Promise.resolve(false),
  ]);

  const step = view === "semana" ? 7 : 1;
  const link = (params: Record<string, string | null>) => {
    const next = new URLSearchParams();
    const merged = { fecha: date, vista: view === "semana" ? "semana" : null, barbero: barberoId, ...params };
    for (const [key, value] of Object.entries(merged)) if (value) next.set(key, value);
    return `/dashboard/agenda?${next.toString()}`;
  };

  const active = appointments.filter((a) => a.status === "agendada" || a.status === "atendida");
  const attended = appointments.filter((a) => a.status === "atendida");
  const pending = appointments.filter((a) => a.status === "agendada");
  const income = attended.reduce((sum, a) => sum + a.price, 0);

  const title =
    view === "semana"
      ? `Semana del ${formatLongDate(`${from}T12:00:00${LOCAL_UTC_OFFSET}`)}`
      : date === today
        ? "Hoy"
        : formatLongDate(`${date}T12:00:00${LOCAL_UTC_OFFSET}`);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold capitalize text-brand-ink">{title}</h1>
          <p className="text-sm capitalize text-brand-muted">
            {view === "dia" && date === today ? formatLongDate(`${date}T12:00:00${LOCAL_UTC_OFFSET}`) : isOwner ? "Agenda de la barbería" : "Tu agenda"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isOwner && (
          <Button asChild>
            <Link href="/dashboard/agenda/nueva">
              <Plus aria-hidden="true" />
              Nueva cita
            </Link>
          </Button>
          )}
          {isOwner && (
            <Button asChild variant="outline">
              <Link href="/dashboard/agenda/ajustes">
                <Settings aria-hidden="true" />
                Ajustes
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Navegación por fecha y vista */}
      <div className="flex flex-col gap-4 rounded-[var(--radius-brand-md)] border border-brand-border bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1">
            <Button asChild variant="outline" size="icon">
              <Link href={link({ fecha: addDaysToDate(date, -step) })} aria-label={view === "semana" ? "Semana anterior" : "Día anterior"}>
                <ChevronLeft aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant={date === today ? "default" : "outline"} size="sm">
              <Link href={link({ fecha: today })}>Hoy</Link>
            </Button>
            <Button asChild variant="outline" size="icon">
              <Link href={link({ fecha: addDaysToDate(date, step) })} aria-label={view === "semana" ? "Semana siguiente" : "Día siguiente"}>
                <ChevronRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
          <div className="flex gap-1 rounded-[var(--radius-brand-sm)] border border-brand-border p-1 text-sm" role="group" aria-label="Vista">
            {(
              [
                { key: "dia", label: "Día" },
                { key: "semana", label: "Semana" },
              ] as const
            ).map((v) => (
              <Link
                key={v.key}
                href={link({ vista: v.key === "semana" ? "semana" : null })}
                aria-current={view === v.key ? "page" : undefined}
                className={`rounded-[var(--radius-brand-sm)] px-3 py-1 transition-colors ${
                  view === v.key ? "bg-brand text-[var(--on-brand,var(--color-dark))]" : "text-brand-muted hover:text-brand-ink"
                }`}
              >
                {v.label}
              </Link>
            ))}
          </div>
        </div>
        <AgendaFilters date={date} barberos={barberos} barberoId={barberoId} />
      </div>

      {/* Resumen */}
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Citas", value: String(active.length) },
          { label: "Por atender", value: String(pending.length) },
          { label: "Atendidas", value: String(attended.length) },
          { label: "Ingresos atendidos", value: formatMoney(income) },
        ].map((item) => (
          <div key={item.label} className="rounded-[var(--radius-brand-md)] border border-brand-border bg-white p-3">
            <dt className="text-xs text-brand-muted">{item.label}</dt>
            <dd className="text-xl font-bold text-brand-ink">{item.value}</dd>
          </div>
        ))}
      </dl>

      {view === "dia" ? (
        <DayList appointments={appointments} orgName={org?.name ?? ""} showBarbero={isOwner && !barberoId} canManage={isOwner} canCharge={salesOn} />
      ) : (
        <div className="flex flex-col gap-6">
          {Array.from({ length: 7 }, (_, i) => addDaysToDate(from, i)).map((day) => {
            const list = appointments.filter((a) => a.date === day);
            return (
              <section key={day} aria-labelledby={`dia-${day}`} className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3 border-b border-brand-border pb-1">
                  <h2 id={`dia-${day}`} className={`text-sm font-semibold capitalize ${day === today ? "text-brand-dark" : "text-brand-ink"}`}>
                    {formatLongDate(`${day}T12:00:00${LOCAL_UTC_OFFSET}`)}
                    {day === today && " · hoy"}
                  </h2>
                  <Link href={link({ fecha: day, vista: null })} className="text-xs text-brand-muted underline">
                    Ver día
                  </Link>
                </div>
                {list.length === 0 ? (
                  <p className="text-sm text-brand-muted">Sin citas.</p>
                ) : (
                  <DayList appointments={list} orgName={org?.name ?? ""} showBarbero={isOwner && !barberoId} canManage={isOwner} canCharge={salesOn} compact />
                )}
              </section>
            );
          })}
        </div>
      )}

      <Card>
        <CardContent className="flex flex-col gap-3 p-5">
          <h2 className="font-semibold text-brand-ink">Avisos de citas nuevas</h2>
          <p className="text-sm text-brand-muted">
            Con el panel abierto suena un aviso cuando entra una cita. Para recibirlos también con CortApp cerrada,
            actívalos en cada celular o computador.
          </p>
          <PushToggle />
        </CardContent>
      </Card>
    </div>
  );
}

function DayList({
  appointments,
  orgName,
  showBarbero,
  canManage,
  canCharge = false,
  compact = false,
}: {
  appointments: AgendaAppointment[];
  orgName: string;
  showBarbero: boolean;
  /** Solo el admin cambia estados y cobra; el barbero solo ve. */
  canManage: boolean;
  canCharge?: boolean;
  compact?: boolean;
}) {
  if (appointments.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-[var(--radius-brand-md)] border border-dashed border-brand-border bg-white p-10 text-center text-brand-muted">
        <CalendarDays className="h-8 w-8" aria-hidden="true" />
        No hay citas este día.
      </div>
    );
  }

  const now = nowMs();
  return (
    <ul className="flex flex-col gap-3">
      {appointments.map((a) => {
        const cancelled = a.status === "cancelada_cliente" || a.status === "cancelada_barberia";
        const started = new Date(a.starts_at).getTime() <= now;
        const message = `Hola ${a.client_name}, te escribimos de ${orgName} por tu cita de ${a.service_name} el ${formatLongDate(a.starts_at)} a las ${formatTime(a.starts_at)}.`;
        return (
          <li key={a.id}>
            <Card className={cancelled ? "opacity-60" : undefined}>
              <CardContent className={`flex flex-col gap-3 ${compact ? "p-3" : "p-4"}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 gap-4">
                    <div className="shrink-0 text-center">
                      <p className="text-lg font-bold leading-tight text-brand-ink">{formatTime(a.starts_at)}</p>
                      <p className="text-xs text-brand-muted">a {formatTime(a.ends_at)}</p>
                    </div>
                    <div className="min-w-0">
                      <p className={`truncate font-semibold text-brand-ink ${cancelled ? "line-through" : ""}`}>{a.client_name}</p>
                      <p className="text-sm text-brand-muted">
                        {a.service_name} · {formatMoney(a.price)}
                        {showBarbero && ` · ${a.barberoName}`}
                      </p>
                      <p className="text-xs text-brand-muted">
                        {formatMobile(a.client_phone)}
                        {a.source === "staff" ? " · cargada en el panel" : " · reservó en línea"}
                      </p>
                    </div>
                  </div>
                  <Badge variant={STATUS_VARIANT[a.status]}>{APPOINTMENT_STATUS_LABEL[a.status]}</Badge>
                </div>
                <AppointmentActions
                  appointmentId={a.id}
                  status={a.status}
                  started={started}
                  whatsappUrl={whatsappLink(a.client_phone, message)}
                  canManage={canManage}
                  chargeHref={canCharge && !a.charged && (a.status === "agendada" || a.status === "atendida") ? `/dashboard/caja/nueva?cita=${a.id}` : null}
                  charged={a.charged}
                />
              </CardContent>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
