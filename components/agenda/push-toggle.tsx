"use client";

import * as React from "react";
import { Bell, BellOff, Loader2 } from "lucide-react";

import { deletePushSubscription, savePushSubscription } from "@/lib/actions/push";
import { Button } from "@/components/ui/button";

type State = "cargando" | "no-soportado" | "bloqueado" | "apagado" | "activo";

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

/**
 * Activa o desactiva los avisos push EN ESTE DISPOSITIVO. En iPhone solo
 * funciona si CortApp se agregó a la pantalla de inicio y se abre desde ahí.
 */
export function PushToggle() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const [state, setState] = React.useState<State>("cargando");
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    async function check() {
      if (!publicKey || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        setState("no-soportado");
        return;
      }
      if (Notification.permission === "denied") {
        setState("bloqueado");
        return;
      }
      const registration = await navigator.serviceWorker.register("/sw.js");
      const existing = await registration.pushManager.getSubscription();
      setState(existing ? "activo" : "apagado");
    }
    check().catch(() => setState("no-soportado"));
  }, [publicKey]);

  async function enable() {
    if (!publicKey) return;
    setBusy(true);
    setMessage(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "bloqueado" : "apagado");
        return;
      }
      const registration = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const subscription =
        (await registration.pushManager.getSubscription()) ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        }));
      const result = await savePushSubscription(subscription.toJSON(), navigator.userAgent);
      if (result?.error) {
        setMessage(result.error);
        return;
      }
      setState("activo");
      setMessage("Listo: te avisaremos de citas y pedidos nuevos en este dispositivo.");
    } catch {
      setMessage("No se pudo activar. En iPhone, primero agrega CortApp a la pantalla de inicio y ábrela desde ese ícono.");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    setMessage(null);
    try {
      const registration = await navigator.serviceWorker.getRegistration("/sw.js");
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await deletePushSubscription(subscription.endpoint);
        await subscription.unsubscribe();
      }
      setState("apagado");
    } finally {
      setBusy(false);
    }
  }

  if (state === "cargando") return null;

  return (
    <div className="flex flex-col gap-2">
      {state === "no-soportado" && (
        <p className="text-sm text-brand-muted">
          Este navegador no permite avisos. En iPhone, agrega CortApp a la pantalla de inicio (Compartir → Agregar a
          pantalla de inicio) y ábrela desde ese ícono.
        </p>
      )}
      {state === "bloqueado" && (
        <p className="text-sm text-brand-muted">
          Los avisos están bloqueados para CortApp. Actívalos en los ajustes del navegador o del teléfono (permiso de
          notificaciones) y recarga la página.
        </p>
      )}
      {state === "apagado" && (
        <Button type="button" onClick={enable} disabled={busy} className="self-start">
          {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Bell aria-hidden="true" />}
          Activar avisos en este dispositivo
        </Button>
      )}
      {state === "activo" && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-2 text-sm font-medium text-brand-success">
            <Bell className="h-4 w-4" aria-hidden="true" />
            Avisos activados en este dispositivo
          </span>
          <Button type="button" variant="ghost" size="sm" onClick={disable} disabled={busy}>
            <BellOff aria-hidden="true" />
            Desactivar
          </Button>
        </div>
      )}
      {message && (
        <p role="status" className="text-sm text-brand-muted">
          {message}
        </p>
      )}
    </div>
  );
}
