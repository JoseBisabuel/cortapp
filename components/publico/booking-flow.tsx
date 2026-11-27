"use client";

import * as React from "react";
import Image from "next/image";
import { CalendarPlus, Check, Loader2, MessageCircle, Scissors } from "lucide-react";

import { createBooking, type BookingSuccess } from "@/lib/actions/public-booking";
import { formatMoney, formatLongDate, formatTime } from "@/lib/dates";
import type { PublicBarbero, PublicService } from "@/lib/public-data";
import { SlotPicker, type PickedSlot } from "@/components/publico/slot-picker";
import { Turnstile } from "@/components/publico/turnstile";

interface BookingFlowProps {
  slug: string;
  sedeId: string;
  sedeName: string;
  services: PublicService[];
  barberos: PublicBarbero[];
  maxDaysAhead: number;
  /** Llave pública de Cloudflare Turnstile (null = sin captcha). */
  turnstileSiteKey: string | null;
  /** La sede tiene horario de atención cargado. */
  hasHours: boolean;
  /** Enlace de WhatsApp de la barbería, para cuando aún no se puede reservar. */
  whatsappUrl: string | null;
  /** Cliente con sesión: sus datos van precargados. */
  client?: { name: string; phone: string } | null;
}

type Step = "service" | "barbero" | "datetime" | "data" | "done";

export function BookingFlow({
  slug,
  sedeId,
  services,
  barberos,
  maxDaysAhead,
  turnstileSiteKey,
  hasHours,
  whatsappUrl,
  client = null,
}: BookingFlowProps) {
  const [step, setStep] = React.useState<Step>("service");
  const [service, setService] = React.useState<PublicService | null>(null);
  // null = "cualquier barbero disponible".
  const [barberoId, setBarberoId] = React.useState<string | null>(null);
  const [slot, setSlot] = React.useState<PickedSlot | null>(null);
  const [refreshKey, setRefreshKey] = React.useState(0);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const [name, setName] = React.useState(client?.name ?? "");
  const [phone, setPhone] = React.useState(client?.phone ?? "");
  const [acceptRules, setAcceptRules] = React.useState(false);
  const [acceptData, setAcceptData] = React.useState(false);
  const [captcha, setCaptcha] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [result, setResult] = React.useState<BookingSuccess | null>(null);

  const eligible = React.useMemo(
    () => (service ? (service.barberoIds.length ? barberos.filter((b) => service.barberoIds.includes(b.id)) : barberos) : []),
    [service, barberos]
  );

  // Si cambia la sede, el flujo empieza de cero.
  React.useEffect(() => {
    setStep("service");
    setService(null);
    setBarberoId(null);
    setSlot(null);
  }, [sedeId]);

  function chooseService(s: PublicService) {
    setService(s);
    setError(null);
    setNotice(null);
    setSlot(null);
    const list = s.barberoIds.length ? barberos.filter((b) => s.barberoIds.includes(b.id)) : barberos;
    if (list.length <= 1) {
      setBarberoId(list[0]?.id ?? null);
      setStep("datetime");
    } else {
      setBarberoId(null);
      setStep("barbero");
    }
  }

  function chooseBarbero(id: string | null) {
    setBarberoId(id);
    setSlot(null);
    setStep("datetime");
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!service || !slot) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await createBooking({
        slug,
        sedeId,
        serviceId: service.id,
        barberoIds: barberoId ? [barberoId] : slot.barberoIds,
        startsAt: slot.startsAt,
        name,
        phone,
        acceptRules,
        acceptData,
        turnstileToken: captcha ?? undefined,
      });
      if (res.ok) {
        setResult(res.data);
        setStep("done");
        return;
      }
      if (res.taken) {
        // Otra persona se llevó el cupo: se vuelve a elegir hora con la lista actualizada.
        setNotice("Ese horario acaba de ser tomado, elige otro.");
        setSlot(null);
        setStep("datetime");
        setRefreshKey((k) => k + 1);
        return;
      }
      setError(res.error);
    } catch {
      setError("No se pudo conectar. Revisa tu internet e inténtalo de nuevo.");
    } finally {
      setSubmitting(false);
    }
  }

  function reset() {
    setStep("service");
    setService(null);
    setBarberoId(null);
    setSlot(null);
    setResult(null);
    setNotice(null);
    setError(null);
    setAcceptRules(false);
    setAcceptData(false);
  }

  const barberoName = barberoId ? barberos.find((b) => b.id === barberoId)?.full_name : "Cualquier barbero disponible";

  const stepLabels: { key: Step; label: string }[] = [
    { key: "service", label: "Servicio" },
    { key: "barbero", label: "Barbero" },
    { key: "datetime", label: "Día y hora" },
    { key: "data", label: "Tus datos" },
  ];

  const captchaPending = Boolean(turnstileSiteKey) && !captcha;

  return (
    <section id="agendar" aria-labelledby="agendar-title" className="pub-card scroll-mt-6 p-5 sm:p-6">
      <h2 id="agendar-title" className="font-display text-2xl font-bold">
        Agenda tu cita
      </h2>
      <p className="pub-muted mt-1 text-sm">Tu cupo queda separado al instante, sin esperar confirmación.</p>

      {(barberos.length === 0 || !hasHours || services.length === 0) && (
        <div className="mt-5 flex flex-col gap-3 rounded-xl border border-[var(--pub-line)] bg-[var(--pub-card-2)] p-4 text-sm">
          <p>La reserva en línea abrirá muy pronto.</p>
          {whatsappUrl && (
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="pub-btn pub-btn-primary self-start">
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              Pide tu turno por WhatsApp
            </a>
          )}
        </div>
      )}

      {step !== "done" && barberos.length > 0 && hasHours && services.length > 0 && (
        <ol className="mt-4 flex flex-wrap gap-2 text-xs" aria-label="Pasos">
          {stepLabels.map((s, i) => (
            <li
              key={s.key}
              aria-current={step === s.key ? "step" : undefined}
              className={`rounded-full border px-3 py-1 ${step === s.key ? "border-[var(--accent)] pub-accent" : "pub-muted border-[var(--pub-line)]"}`}
            >
              {i + 1}. {s.label}
            </li>
          ))}
        </ol>
      )}

      <div className="mt-5" aria-live="polite">
        {notice && <p role="status" className="mb-4 rounded-xl bg-amber-500/15 px-3 py-2 text-sm text-amber-300">{notice}</p>}
        {error && <p role="alert" className="mb-4 rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-300">{error}</p>}

        {step === "service" && barberos.length > 0 && hasHours && (
          <ul className="flex flex-col gap-3">
            {services.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => chooseService(s)}
                  className="pub-chip flex w-full items-center gap-4 p-3 text-left"
                >
                  {s.photo_url || s.photo_url_2 ? (
                    <span className="flex shrink-0 gap-1">
                      {[s.photo_url, s.photo_url_2].filter((u): u is string => Boolean(u)).map((url) => (
                        <Image key={url} src={url} alt="" width={64} height={64} className="h-16 w-16 rounded-xl object-cover" />
                      ))}
                    </span>
                  ) : (
                    <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-black/30">
                      <Scissors className="pub-accent h-6 w-6" aria-hidden="true" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block text-base">{s.name}</span>
                    {s.description && <span className="pub-muted block text-sm font-normal">{s.description}</span>}
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="pub-accent block text-base">{formatMoney(s.price)}</span>
                    <span className="pub-muted block text-xs font-normal">{s.duration_min} min</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {step === "barbero" && service && (
          <div className="flex flex-col gap-3">
            <p className="text-sm">¿Con quién quieres tu {service.name.toLowerCase()}?</p>
            <button type="button" className="pub-chip py-3 text-left" onClick={() => chooseBarbero(null)}>
              Cualquier barbero disponible
              <span className="pub-muted block text-xs font-normal">Tienes más horas para elegir.</span>
            </button>
            {eligible.map((b) => (
              <button key={b.id} type="button" className="pub-chip py-3 text-left" onClick={() => chooseBarbero(b.id)}>
                {b.full_name}
                {b.specialties && <span className="pub-muted block text-xs font-normal">{b.specialties}</span>}
              </button>
            ))}
            <button type="button" className="pub-muted self-start text-sm underline" onClick={() => setStep("service")}>
              ← Cambiar servicio
            </button>
          </div>
        )}

        {step === "datetime" && service && (
          <div className="flex flex-col gap-5">
            <p className="text-sm">
              <strong>{service.name}</strong> · {barberoName}{" "}
              <button type="button" className="pub-accent underline" onClick={() => setStep(eligible.length > 1 ? "barbero" : "service")}>
                cambiar
              </button>
            </p>
            <SlotPicker
              slug={slug}
              sedeId={sedeId}
              serviceId={service.id}
              barberoId={barberoId}
              maxDaysAhead={maxDaysAhead}
              refreshKey={refreshKey}
              selectedStartsAt={slot?.startsAt ?? null}
              onPick={(picked) => {
                setSlot(picked);
                setNotice(null);
                setStep("data");
              }}
            />
          </div>
        )}

        {step === "data" && service && slot && (
          <form onSubmit={submit} className="flex flex-col gap-4">
            <div className="pub-card !rounded-xl p-4 text-sm">
              <p className="font-semibold">{service.name} · {formatMoney(service.price)}</p>
              <p className="pub-muted capitalize">
                {formatLongDate(slot.startsAt)} · {formatTime(slot.startsAt)}
              </p>
              <button type="button" className="pub-accent mt-1 underline" onClick={() => setStep("datetime")}>
                Cambiar hora
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="bk-name" className="text-sm font-medium">Nombre</label>
              <input id="bk-name" className="pub-input" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={120} autoComplete="name" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="bk-phone" className="text-sm font-medium">Celular</label>
              <input id="bk-phone" className="pub-input" value={phone} onChange={(e) => setPhone(e.target.value)} readOnly={Boolean(client)} required inputMode="tel" autoComplete="tel" placeholder="3456 54-4511" aria-describedby="bk-phone-help" />
              <p id="bk-phone-help" className="pub-muted text-xs">
                Es obligatorio: con tu celular confirmamos que la cita es tuya, te avisamos si hay cambios y contamos tus asistencias para tus beneficios.
              </p>
            </div>

            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" checked={acceptRules} onChange={(e) => setAcceptRules(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[var(--accent)]" required />
              <span>
                He leído y acepto las{" "}
                <a href={`/${slug}/reglas`} target="_blank" rel="noopener noreferrer" className="pub-accent underline">reglas de la barbería</a>.
              </span>
            </label>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" checked={acceptData} onChange={(e) => setAcceptData(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[var(--accent)]" required />
              <span>
                Autorizo el tratamiento de mis datos personales conforme a la{" "}
                <a href={`/${slug}/privacidad`} target="_blank" rel="noopener noreferrer" className="pub-accent underline">política de tratamiento de datos</a>.
              </span>
            </label>

            <Turnstile siteKey={turnstileSiteKey} onToken={setCaptcha} />

            <button type="submit" className="pub-btn pub-btn-primary" disabled={submitting || !acceptRules || !acceptData || captchaPending}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Confirmar cita
            </button>
          </form>
        )}

        {step === "done" && result && (
          <div className="flex flex-col gap-4 text-center">
            <span className="pub-btn-primary mx-auto flex h-14 w-14 items-center justify-center rounded-full">
              <Check className="h-7 w-7" aria-hidden="true" />
            </span>
            <div>
              <h3 className="font-display text-2xl font-bold">¡Cita agendada!</h3>
              <p className="pub-muted mt-1 text-sm">Tu cupo ya está separado.</p>
            </div>
            <dl className="pub-card !rounded-xl p-4 text-left text-sm">
              <div className="flex justify-between gap-3"><dt className="pub-muted">Servicio</dt><dd>{result.summary.serviceName} · {formatMoney(result.summary.price)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="pub-muted">Día</dt><dd className="capitalize">{formatLongDate(result.summary.startsAt)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="pub-muted">Hora</dt><dd>{formatTime(result.summary.startsAt)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="pub-muted">Barbero</dt><dd>{result.summary.barberoName}</dd></div>
            </dl>

            <div className="flex flex-col gap-2">
              {result.whatsappUrl && (
                <a href={result.whatsappUrl} target="_blank" rel="noopener noreferrer" className="pub-btn pub-btn-primary">
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  Enviar confirmación por WhatsApp
                </a>
              )}
              <a href={result.icsUrl} className="pub-btn">
                <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                Agregar a mi calendario (.ics)
              </a>
              <a href={result.googleCalendarUrl} target="_blank" rel="noopener noreferrer" className="pub-btn">
                Agregar a Google Calendar
              </a>
              <a href={result.appointmentUrl} className="pub-btn">
                Ver, reprogramar o cancelar mi cita
              </a>
            </div>
            <p className="pub-muted text-xs">Guarda el enlace de tu cita: es la forma de verla, cambiarla o cancelarla.</p>
            <button type="button" className="pub-muted text-sm underline" onClick={reset}>
              Agendar otra cita
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
