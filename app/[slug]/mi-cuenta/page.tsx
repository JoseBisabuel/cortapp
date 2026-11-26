import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CalendarPlus, ChevronRight, ShoppingBag } from "lucide-react";

import { getClientSession } from "@/lib/client-session";
import { nowMs } from "@/lib/clock";
import { formatLongDate, formatMoney, formatTime } from "@/lib/dates";
import { formatMobile } from "@/lib/phone";
import { getPublicOrganization } from "@/lib/public-data";
import { isPublicModuleEnabled } from "@/lib/public-modules";
import { isStoreEnabled } from "@/lib/store-data";
import { createAdminClient } from "@/lib/supabase/admin";
import { LogoutButton } from "@/components/logout-button";
import { PublicShell } from "@/components/publico/shell";
import { LoyaltyCard } from "@/components/clientes/loyalty-card";
import { PasswordRequestButton } from "@/components/clientes/password-request-button";
import { StoreHeader } from "@/components/tienda/store-header";

export const metadata: Metadata = { title: "Mi cuenta", robots: { index: false } };

const STATUS_LABEL: Record<string, string> = {
  agendada: "Agendada",
  atendida: "Atendida",
  no_asistio: "No asististe",
  cancelada_cliente: "Cancelada por ti",
  cancelada_barberia: "Cancelada por la barbería",
};

export default async function MiCuentaPage({ params }: PageProps<"/[slug]/mi-cuenta">) {
  const { slug } = await params;
  const org = await getPublicOrganization(slug.toLowerCase());
  if (!org || !org.is_active) notFound();
  const session = await getClientSession(org.id);
  if (!session) redirect(`/login?barberia=${org.slug}`);

  const admin = createAdminClient();
  const [loyaltyOn, storeOn, { data: program }, { data: appointments }, { data: pendingRequest }] = await Promise.all([
    isPublicModuleEnabled(org.id, "fidelizacion"),
    isStoreEnabled(org.id),
    admin.from("loyalty_programs").select("stamps_required, reward").eq("organization_id", org.id).maybeSingle(),
    session.clientId
      ? admin
          .from("appointments")
          .select("id, token, starts_at, service_name, price, status, barbero_id")
          .eq("organization_id", org.id)
          .eq("client_id", session.clientId)
          .order("starts_at", { ascending: false })
          .limit(30)
      : Promise.resolve({ data: [] }),
    admin.from("password_requests").select("id").eq("profile_id", session.profileId).is("resolved_at", null).maybeSingle(),
  ]);

  const barberoIds = [...new Set((appointments ?? []).map((a) => a.barbero_id))];
  const { data: barberos } = barberoIds.length
    ? await admin.from("profiles").select("id, full_name").in("id", barberoIds)
    : { data: [] as { id: string; full_name: string }[] };
  const barberoName = new Map((barberos ?? []).map((b) => [b.id, b.full_name]));

  const now = nowMs();
  const upcoming = (appointments ?? [])
    .filter((a) => a.status === "agendada" && new Date(a.starts_at).getTime() > now - 60 * 60 * 1000)
    .reverse();
  const past = (appointments ?? []).filter((a) => !upcoming.includes(a));

  return (
    <PublicShell themeColor={org.theme_color}>
      <StoreHeader slug={org.slug} name={org.name} logoUrl={org.logo_url} backHref={`/${org.slug}`} backLabel="Inicio" />
      <main className="mx-auto flex max-w-2xl flex-col gap-6 px-5 py-6">
        <section className="pub-card flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="min-w-0">
            <p className="pub-muted text-sm">Hola,</p>
            <h1 className="font-display truncate text-3xl font-bold">{session.fullName}</h1>
            <p className="pub-muted mt-1 text-sm">
              @{session.username}
              {session.phone && ` · ${formatMobile(session.phone)}`}
            </p>
          </div>
          <LogoutButton redirectTo={`/login?barberia=${org.slug}`} className="pub-btn" />
        </section>

        <div className="flex flex-wrap gap-2">
          <Link href={`/${org.slug}#agendar`} className="pub-btn pub-btn-primary">
            <CalendarPlus className="h-4 w-4" aria-hidden="true" />
            Reservar una cita
          </Link>
          {storeOn && (
            <Link href={`/${org.slug}/tienda`} className="pub-btn">
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              Tienda
            </Link>
          )}
        </div>

        {loyaltyOn && (
          <LoyaltyCard stamps={session.stamps} required={program?.stamps_required ?? 10} reward={program?.reward ?? "Corte gratis"} />
        )}

        <section aria-labelledby="proximas-title" className="pub-card p-5">
          <h2 id="proximas-title" className="font-display text-xl font-bold">Próximas citas</h2>
          {upcoming.length === 0 ? (
            <p className="pub-muted mt-2 text-sm">No tienes citas agendadas.</p>
          ) : (
            <ul className="mt-3 flex flex-col divide-y divide-[var(--pub-line)]">
              {upcoming.map((a) => (
                <li key={a.id}>
                  <Link href={`/${org.slug}/cita/${a.token}`} className="flex items-center gap-3 py-3">
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold capitalize">
                        {formatLongDate(a.starts_at)} · {formatTime(a.starts_at)}
                      </span>
                      <span className="pub-muted block text-sm">
                        {a.service_name} con {barberoName.get(a.barbero_id) ?? "tu barbero"}
                      </span>
                    </span>
                    <ChevronRight className="pub-accent h-5 w-5 shrink-0" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <p className="pub-muted mt-2 text-xs">Toca una cita para verla, reprogramarla o cancelarla.</p>
        </section>

        {past.length > 0 && (
          <section aria-labelledby="historial-title" className="pub-card p-5">
            <h2 id="historial-title" className="font-display text-xl font-bold">Historial</h2>
            <ul className="mt-3 flex flex-col divide-y divide-[var(--pub-line)] text-sm">
              {past.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0">
                    <span className="block capitalize">{formatLongDate(a.starts_at)}</span>
                    <span className="pub-muted block">
                      {a.service_name} · {formatMoney(a.price)}
                    </span>
                  </span>
                  <span className="pub-muted shrink-0 text-xs">{STATUS_LABEL[a.status] ?? a.status}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="clave-title" className="pub-card flex flex-col gap-3 p-5">
          <h2 id="clave-title" className="font-display text-xl font-bold">Tu contraseña</h2>
          <p className="pub-muted text-sm">
            Tu contraseña es tu celular. Si necesitas otra, pídesela a la barbería.
          </p>
          <PasswordRequestButton slug={org.slug} pending={Boolean(pendingRequest)} />
        </section>
      </main>
    </PublicShell>
  );
}
