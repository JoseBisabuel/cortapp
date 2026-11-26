import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarPlus, MessageCircle } from "lucide-react";

import { CancelAppointment } from "@/components/publico/cancel-appointment";
import { RescheduleAppointment } from "@/components/publico/reschedule-appointment";
import { PublicShell } from "@/components/publico/shell";
import { nowMs } from "@/lib/clock";
import { formatMoney, formatLongDate, formatTime } from "@/lib/dates";
import { googleCalendarUrl } from "@/lib/ics";
import { getAgendaSettings, getPublicOrganization } from "@/lib/public-data";
import { createAdminClient } from "@/lib/supabase/admin";
import { whatsappLink } from "@/lib/whatsapp";

// Enlace privado: no debe aparecer en buscadores.
export const metadata: Metadata = { title: "Mi cita", robots: { index: false, follow: false } };

const STATUS_LABEL: Record<string, string> = {
  agendada: "Agendada",
  atendida: "Atendida",
  cancelada_cliente: "Cancelada por ti",
  cancelada_barberia: "Cancelada por la barbería",
  no_asistio: "No asististe",
};

export default async function AppointmentPage({ params }: PageProps<"/[slug]/cita/[token]">) {
  const { slug, token } = await params;
  const org = await getPublicOrganization(slug.toLowerCase());
  if (!org || !/^[a-f0-9]{64}$/.test(token)) notFound();

  const admin = createAdminClient();
  const { data: appt } = await admin
    .from("appointments")
    .select("id, status, service_name, price, starts_at, ends_at, client_name, barbero_id, sede_id, service_id")
    .eq("organization_id", org.id)
    .eq("token", token)
    .maybeSingle();
  if (!appt) notFound();

  const [{ data: barbero }, { data: sede }, settings] = await Promise.all([
    admin.from("profiles").select("full_name").eq("id", appt.barbero_id).single(),
    admin.from("sedes").select("name, address, whatsapp").eq("id", appt.sede_id).single(),
    getAgendaSettings(org.id),
  ]);

  const now = nowMs();
  const isFuture = new Date(appt.starts_at).getTime() > now;
  const cancelDeadline = new Date(appt.starts_at).getTime() - settings.cancel_limit_min * 60_000;
  const canCancel = appt.status === "agendada" && now < cancelDeadline;

  const event = {
    uid: appt.id,
    title: `${appt.service_name} · ${org.name}`,
    description: `Barbero: ${barbero?.full_name ?? ""}`,
    location: sede?.address ?? sede?.name ?? org.name,
    startsAt: appt.starts_at,
    endsAt: appt.ends_at,
  };

  return (
    <PublicShell themeColor={org.theme_color}>
      <main className="mx-auto max-w-md px-5 py-12">
        <Link href={`/${org.slug}`} className="pub-accent text-sm underline">← {org.name}</Link>
        <h1 className="font-display mt-4 text-3xl font-bold">Tu cita</h1>

        <div className="pub-card mt-6 flex flex-col gap-4 p-5">
          <p
            role="status"
            className={`self-start rounded-full px-3 py-1 text-sm font-semibold ${
              appt.status === "agendada" ? "bg-green-500/15 text-green-300" : "bg-red-500/15 text-red-300"
            }`}
          >
            {STATUS_LABEL[appt.status] ?? appt.status}
          </p>
          <dl className="flex flex-col gap-2 text-sm">
            <div className="flex justify-between gap-3"><dt className="pub-muted">Nombre</dt><dd>{appt.client_name}</dd></div>
            <div className="flex justify-between gap-3"><dt className="pub-muted">Servicio</dt><dd>{appt.service_name} · {formatMoney(appt.price)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="pub-muted">Día</dt><dd className="capitalize">{formatLongDate(appt.starts_at)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="pub-muted">Hora</dt><dd>{formatTime(appt.starts_at)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="pub-muted">Barbero</dt><dd>{barbero?.full_name}</dd></div>
            <div className="flex justify-between gap-3"><dt className="pub-muted">Sede</dt><dd className="text-right">{sede?.name}{sede?.address ? ` · ${sede.address}` : ""}</dd></div>
          </dl>
        </div>

        {appt.status === "agendada" && isFuture && (
          <div className="mt-5 flex flex-col gap-2">
            <a href={`/${org.slug}/cita/${token}/calendario`} className="pub-btn">
              <CalendarPlus className="h-4 w-4" aria-hidden="true" /> Agregar a mi calendario
            </a>
            <a href={googleCalendarUrl(event)} target="_blank" rel="noopener noreferrer" className="pub-btn">
              Agregar a Google Calendar
            </a>
            {sede?.whatsapp && (
              <a
                href={whatsappLink(sede.whatsapp, `Hola, escribo por mi cita de ${appt.service_name} el ${formatLongDate(appt.starts_at)} a las ${formatTime(appt.starts_at)}.`)}
                target="_blank"
                rel="noopener noreferrer"
                className="pub-btn"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" /> Escribir a la barbería
              </a>
            )}
            {canCancel ? (
              <>
                <RescheduleAppointment
                  slug={org.slug}
                  token={token}
                  sedeId={appt.sede_id}
                  serviceId={appt.service_id}
                  barberoId={appt.barbero_id}
                  barberoName={barbero?.full_name ?? ""}
                  maxDaysAhead={settings.max_days_ahead}
                />
                <CancelAppointment slug={org.slug} token={token} />
              </>
            ) : (
              <p className="pub-muted text-sm">
                Ya pasó el tiempo para cancelar o reprogramar en línea (hasta {settings.cancel_limit_min} minutos antes). Escríbele a la barbería.
              </p>
            )}
          </div>
        )}

        {appt.status !== "agendada" && (
          <Link href={`/${org.slug}#agendar`} className="pub-btn pub-btn-primary mt-5">
            Agendar una nueva cita
          </Link>
        )}
      </main>
    </PublicShell>
  );
}
