"use client";

import * as React from "react";
import { Check, Share2 } from "lucide-react";

/** Compartir con la Web Share API; si el navegador no la tiene, copia el enlace. */
export function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = React.useState(false);

  async function share() {
    const url = window.location.origin + window.location.pathname;
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // El usuario canceló el diálogo de compartir: no es un error.
    }
  }

  return (
    <button type="button" onClick={share} className="pub-btn">
      {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Share2 className="h-4 w-4" aria-hidden="true" />}
      <span aria-live="polite">{copied ? "Enlace copiado" : "Compartir"}</span>
    </button>
  );
}
