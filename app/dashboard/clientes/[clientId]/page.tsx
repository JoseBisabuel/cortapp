import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MessageCircle } from "lucide-react";

import { getCurrentOrganization } from "@/lib/auth";
import { formatDateTime, formatLongDate, formatMoney, formatTime } from "@/lib/dates";
import { requireOwner } from "@/lib/permissions";
import { formatMobile } from "@/lib/phone";
import { isPublicModuleEnabled } from "@/lib/public-modules";
import { createClient } from "@/lib/supabase/server";
import { whatsappLink } from "@/lib/whatsapp";
import { ClientPasswordControls, ResetNoShowsButton, StampControls } from "@/components/clientes/client-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const STATUS_LABEL: Record<string, string> = {
  agendada: "Agendada",
  atendida: "Atendida",
  no_asistio: "No asistió",
  cancelada_cliente: "Canceló el cliente",
  cancelada_barberia: "Cancelada por la barbería",
};

const EVENT_LABEL = { sello: "Sello", canje: "Premio canjeado", ajuste: "Sello quitado" } as const;

export default async function ClienteDetallePage({ params }: PageProps<"/dashboard/clientes/[clientId]">) {
  const { clientId } = await params;
  const owner = await requireOwner();
  if (!/^[0-9a-f-]{36}$/i.test(clientId)) notFound();

  const supabase = await createClient();
  const { data: client } = await supabase
    .from("clients")
    .select("*")
    .eq("id", clientId)
    .eq("organization_id", owner.organization_id)
    .maybeSingle();
  if (!client) notFound();

  const [org, loyaltyOn, { data: account }, { data: appointments }, { data: events }, { data: program }, { data: request }] =
    await Promise.all([
      getCurrentOrganization(owner.organization_id),
      isPublicModuleEnabled(owner.organization_id, "fidelizacion"),
      client.profile_id
        ? supabase.from("profiles").select("username, created_at").eq("id", client.profile_id).maybeSingle()
        : Promise.resolve({ data: null }),
      supabase
        .from("appointments")
        .select("id, starts_at, service_name, price, status")
        .eq("client_id", client.id)
        .order("starts_at", { ascending: false })
        .limit(30),
      supabase.from("stamp_events").select("id, kind, amount, note, created_at").eq("client_id", client.id).order("created_at", { ascending: false }).limit(15),
      supabase.from("loyalty_programs").select("stamps_required, reward").eq("organization_id", owner.organization_id).maybeSingle(),
      client.profile_id
        ? supabase.from("password_requests").select("created_at").eq("profile_id", client.profile_id).is("resolved_at", null).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

  const attended = (appointments ?? []).filter((a) => a.status === "atendida");
  const spent = attended.reduce((sum, a) => sum + a.price, 0);
  const phoneDigits = client.phone.replace(/\D/g, "").slice(-10);
  const required = program?.stamps_required ?? 10;
  const reward = program?.reward ?? "Corte gratis";

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <Link href="/dashboard/clientes" className="inline-flex items-center gap-1 text-sm text-brand-muted hover:text-brand-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Volver a clientes
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">{client.full_name}</h1>
          <p className="text-sm text-brand-muted">
            {formatMobile(client.phone)} · cliente desde {formatLongDate(client.created_at)}
          </p>
        </div>
        <Button asChild variant="outline">
          <a href={whatsappLink(client.phone, `Hola ${client.full_name}, te escribimos de ${org?.name ?? "la barbería"}.`)} target="_blank" rel="noopener noreferrer">
            <MessageCircle aria-hidden="true" />
            WhatsApp
          </a>
        </Button>
      </div>

      <dl className="grid grid-cols-3 gap-3">
        {[
          { label: "Visitas atendidas", value: String(attended.length) },
          { label: "Gastado", value: formatMoney(spent) },
          { label: "Inasistencias", value: String(client.no_show_count) },
        ].map((item) => (
          <div key={item.label} className="rounded-[var(--radius-brand-md)] border border-brand-border bg-white p-3">
            <dt className="text-xs text-brand-muted">{item.label}</dt>
            <dd className="text-xl font-bold text-brand-ink">{item.value}</dd>
          </div>
        ))}
      </dl>

      {client.no_show_count > 0 && (
        <Card>
          <CardContent className="flex flex-col gap-2 p-5">
            <p className="text-sm text-brand-muted">
              Con muchas inasistencias el cliente no puede reservar en línea (lo defines en Agenda → Ajustes).
            </p>
            <ResetNoShowsButton clientId={client.id} />
          </CardContent>
        </Card>
      )}

      {loyaltyOn && (
        <Card>
          <CardHeader>
            <CardTitle>
              Tarjeta de sellos: {Math.min(client.stamps, required)}/{required}
              {client.stamps >= required && <Badge variant="success" className="ml-2 align-middle">¡Premio listo!</Badge>}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <p className="text-sm text-brand-muted">
              Premio: <strong className="text-brand-ink">{reward}</strong>. Cada cita marcada como «Atendida» suma un sello sola; aquí
              puedes sumar uno a mano (por ejemplo, si vino sin cita).
            </p>
            <StampControls clientId={client.id} stamps={client.stamps} required={required} reward={reward} />
            {(events ?? []).length > 0 && (
              <ul className="flex flex-col divide-y divide-brand-border border-t border-brand-border text-sm">
                {(events ?? []).map((e) => (
                  <li key={e.id} className="flex justify-between gap-3 py-2">
                    <span className="text-brand-ink">
                      {EVENT_LABEL[e.kind]}
                      {e.note && <span className="text-brand-muted"> · {e.note}</span>}
                    </span>
                    <span className="shrink-0 text-brand-muted">
                      {e.amount > 0 ? `+${e.amount}` : e.amount} · {formatDateTime(e.created_at)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Cuenta</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {account ? (
            <>
              <dl className="grid gap-2 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-brand-muted">Usuario</dt>
                  <dd className="font-semibold text-brand-ink">@{account.username}</dd>
                </div>
                <div>
                  <dt className="text-brand-muted">Contraseña</dt>
                  <dd className="font-semibold text-brand-ink">
                    {client.custom_password ? "Una que le pusiste tú (no se puede ver)" : `Su celular: ${phoneDigits}`}
                  </dd>
                </div>
              </dl>
              {request && (
                <p role="status" className="rounded-[var(--radius-brand-sm)] bg-brand/15 px-3 py-2 text-sm text-brand-ink">
                  Pidió cambio de contraseña el {formatDateTime(request.created_at)}.
                </p>
              )}
              <p className="text-xs text-brand-muted">
                Entra por {`/login?barberia=${org?.slug ?? ""}`} con su usuario y contraseña.
              </p>
              <ClientPasswordControls clientId={client.id} />
            </>
          ) : (
            <p className="text-sm text-brand-muted">
              No tiene cuenta: reservó como invitado. Puede crearla en la página de la barbería con este mismo celular y conserva su
              historial.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Citas</CardTitle>
        </CardHeader>
        <CardContent>
          {(appointments ?? []).length === 0 ? (
            <p className="text-sm text-brand-muted">Sin citas.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-brand-border text-sm">
              {(appointments ?? []).map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0">
                    <span className="block capitalize text-brand-ink">
                      {formatLongDate(a.starts_at)} · {formatTime(a.starts_at)}
                    </span>
                    <span className="block text-brand-muted">
                      {a.service_name} · {formatMoney(a.price)}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs text-brand-muted">{STATUS_LABEL[a.status] ?? a.status}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
