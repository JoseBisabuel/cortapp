"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CalendarPlus, CalendarX, ShoppingBag, Volume2, VolumeX, X } from "lucide-react";

import { createClient } from "@/lib/supabase/client";

interface Alert {
  id: string;
  kind: "cita" | "cancelada" | "pedido";
  title: string;
  body: string;
  href: string;
}

const SOUND_KEY = "cortapp.sound";
const TIME_ZONE = "America/Argentina/Buenos_Aires";

function whenLabel(iso: string): string {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: TIME_ZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

function localDate(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date(iso));
}

/** Dos tonos cortos generados en el navegador (no hace falta archivo de audio). */
function playChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    [880, 1320].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = ctx.currentTime + i * 0.18;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.4);
    });
    window.setTimeout(() => ctx.close(), 1200);
  } catch {
    /* sin audio: queda el aviso visual */
  }
}

/**
 * Avisos en tiempo real dentro del panel (Supabase Realtime). La base aplica
 * las mismas reglas de RLS: el barbero solo recibe sus citas y solo el dueño
 * recibe los pedidos de la tienda.
 */
export function LiveAlerts({ organizationId, isOwner, hasStore }: { organizationId: string; isOwner: boolean; hasStore: boolean }) {
  const router = useRouter();
  const [alerts, setAlerts] = React.useState<Alert[]>([]);
  const [unread, setUnread] = React.useState(0);
  const [sound, setSound] = React.useState(true);
  const soundRef = React.useRef(true);

  React.useEffect(() => {
    try {
      const saved = localStorage.getItem(SOUND_KEY) !== "off";
      setSound(saved);
      soundRef.current = saved;
    } catch {
      /* sonido encendido por defecto */
    }
  }, []);

  React.useEffect(() => {
    const base = document.title.replace(/^\(\d+\) /, "");
    document.title = unread > 0 ? `(${unread}) ${base}` : base;
  }, [unread]);

  React.useEffect(() => {
    const supabase = createClient();
    let active = true;

    function push(alert: Alert) {
      if (!active) return;
      setAlerts((current) => [alert, ...current].slice(0, 4));
      setUnread((n) => n + 1);
      if (soundRef.current) playChime();
      // La agenda o los pedidos abiertos se actualizan solos.
      router.refresh();
      window.setTimeout(() => setAlerts((current) => current.filter((a) => a.id !== alert.id)), 12000);
    }

    async function start() {
      const { data } = await supabase.auth.getSession();
      if (data.session) supabase.realtime.setAuth(data.session.access_token);

      let channel = supabase
        .channel(`panel-${organizationId}`)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "appointments", filter: `organization_id=eq.${organizationId}` },
          (payload) => {
            const row = payload.new as { id: string; client_name: string; service_name: string; starts_at: string; source: string };
            // Las citas que carga el propio personal no necesitan aviso.
            if (row.source === "staff") return;
            push({
              id: `c-${row.id}`,
              kind: "cita",
              title: "Nueva cita",
              body: `${row.client_name} · ${row.service_name} · ${whenLabel(row.starts_at)}`,
              href: `/dashboard/agenda?fecha=${localDate(row.starts_at)}`,
            });
          }
        )
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "appointments", filter: `organization_id=eq.${organizationId}` },
          (payload) => {
            const row = payload.new as { id: string; client_name: string; starts_at: string; status: string; cancelled_by: string | null };
            if (row.status !== "cancelada_cliente") return;
            push({
              id: `x-${row.id}`,
              kind: "cancelada",
              title: "Cita cancelada por el cliente",
              body: `${row.client_name} · ${whenLabel(row.starts_at)}`,
              href: `/dashboard/agenda?fecha=${localDate(row.starts_at)}`,
            });
          }
        );

      if (isOwner && hasStore) {
        channel = channel.on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "orders", filter: `organization_id=eq.${organizationId}` },
          (payload) => {
            const row = payload.new as { id: string; number: number; customer_name: string };
            push({
              id: `p-${row.id}`,
              kind: "pedido",
              title: `Nuevo pedido N.º ${row.number}`,
              body: row.customer_name,
              href: `/dashboard/tienda/pedidos/${row.id}`,
            });
          }
        );
      }

      channel.subscribe();
      return channel;
    }

    const channelPromise = start();
    return () => {
      active = false;
      channelPromise.then((channel) => supabase.removeChannel(channel));
    };
  }, [organizationId, isOwner, hasStore, router]);

  function toggleSound() {
    const next = !sound;
    setSound(next);
    soundRef.current = next;
    try {
      localStorage.setItem(SOUND_KEY, next ? "on" : "off");
    } catch {
      /* no pasa nada */
    }
    if (next) playChime();
  }

  const Icon = { cita: CalendarPlus, cancelada: CalendarX, pedido: ShoppingBag };

  return (
    <>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={toggleSound}
          aria-pressed={sound}
          aria-label={sound ? "Silenciar avisos" : "Activar sonido de avisos"}
          title={sound ? "Silenciar avisos" : "Activar sonido de avisos"}
          className="rounded p-2 text-white/70 hover:bg-white/10 hover:text-white"
        >
          {sound ? <Volume2 className="h-4 w-4" aria-hidden="true" /> : <VolumeX className="h-4 w-4" aria-hidden="true" />}
        </button>
        <Link
          href="/dashboard/agenda"
          onClick={() => setUnread(0)}
          aria-label={unread > 0 ? `${unread} avisos nuevos` : "Agenda"}
          className="relative rounded p-2 text-white/70 hover:bg-white/10 hover:text-white"
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-brand-danger px-1 text-center text-[10px] font-bold leading-4 text-white">
              {unread}
            </span>
          )}
        </Link>
      </div>

      <div aria-live="polite" className="fixed right-4 top-4 z-50 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2">
        {alerts.map((alert) => {
          const AlertIcon = Icon[alert.kind];
          return (
            <div key={alert.id} role="status" className="animate-rise flex items-start gap-3 rounded-[var(--radius-brand-md)] border border-brand-border bg-white p-3 text-brand-ink shadow-xl">
              <AlertIcon className={`mt-0.5 h-5 w-5 shrink-0 ${alert.kind === "cancelada" ? "text-brand-danger" : "text-brand-dark"}`} aria-hidden="true" />
              <Link
                href={alert.href}
                onClick={() => {
                  setUnread(0);
                  setAlerts((current) => current.filter((a) => a.id !== alert.id));
                }}
                className="min-w-0 flex-1"
              >
                <p className="text-sm font-semibold">{alert.title}</p>
                <p className="truncate text-sm text-brand-muted">{alert.body}</p>
              </Link>
              <button
                type="button"
                onClick={() => setAlerts((current) => current.filter((a) => a.id !== alert.id))}
                aria-label="Cerrar aviso"
                className="shrink-0 rounded p-1 text-brand-muted hover:text-brand-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}
