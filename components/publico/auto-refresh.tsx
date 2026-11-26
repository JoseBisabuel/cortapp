"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

const EVERY_MS = 60_000;

/** ¿La persona está escribiendo? Entonces no se refresca para no molestarla. */
function isTyping(): boolean {
  const el = document.activeElement;
  return Boolean(el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT"));
}

/**
 * Mantiene al día las páginas públicas: trae los datos nuevos (precios,
 * horarios, avisos, productos) al volver a la pestaña y cada minuto mientras
 * está a la vista. Es un refresco suave: no recarga la página ni borra lo que
 * el cliente ya eligió.
 */
export function AutoRefresh() {
  const router = useRouter();

  React.useEffect(() => {
    let last = Date.now();
    const refresh = () => {
      if (document.visibilityState !== "visible" || isTyping()) return;
      last = Date.now();
      router.refresh();
    };
    const onVisible = () => {
      // Al volver a la pestaña, solo si pasó un rato.
      if (document.visibilityState === "visible" && Date.now() - last > 15_000) refresh();
    };
    const timer = window.setInterval(refresh, EVERY_MS);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [router]);

  return null;
}
