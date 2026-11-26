"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { cancelBooking } from "@/lib/actions/public-booking";

export function CancelAppointment({ slug, token }: { slug: string; token: string }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);

  function cancel() {
    if (!window.confirm("¿Seguro que quieres cancelar tu cita? El cupo quedará libre para otra persona.")) return;
    setError(null);
    startTransition(async () => {
      const result = await cancelBooking({ slug, token });
      if (result.ok) router.refresh();
      else setError(result.error ?? "No se pudo cancelar");
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={cancel} disabled={pending} className="pub-btn !border-red-400/50 text-red-300">
        {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        Cancelar mi cita
      </button>
      {error && (
        <p role="alert" className="text-sm text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
