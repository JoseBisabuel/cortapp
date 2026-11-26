"use client";

import * as React from "react";
import { useActionState } from "react";
import { Gift, Loader2, Minus, Plus, RotateCcw, ShieldCheck } from "lucide-react";

import {
  addStampManual,
  redeemReward,
  removeStampManual,
  resetClientPassword,
  resetNoShows,
  setClientPassword,
} from "@/lib/actions/clientes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FormMessage, SubmitButton } from "@/components/form-bits";

function useRunner() {
  const [pending, startTransition] = React.useTransition();
  const [message, setMessage] = React.useState<{ type: "ok" | "error"; text: string } | null>(null);
  function run(task: () => Promise<{ error?: string; ok?: boolean } | void>, okText: string, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setMessage(null);
    startTransition(async () => {
      const result = await task();
      setMessage(result?.error ? { type: "error", text: result.error } : { type: "ok", text: okText });
    });
  }
  const view = message && (
    <p role={message.type === "error" ? "alert" : "status"} className={`text-sm ${message.type === "error" ? "text-brand-danger" : "text-brand-success"}`}>
      {message.text}
    </p>
  );
  return { pending, run, view };
}

/** Sumar o quitar sellos a mano y canjear el premio. */
export function StampControls({ clientId, stamps, required, reward }: { clientId: string; stamps: number; required: number; reward: string }) {
  const { pending, run, view } = useRunner();
  const [note, setNote] = React.useState("");
  const ready = stamps >= required;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex min-w-48 flex-1 flex-col gap-1.5 text-sm font-medium text-brand-ink">
          Motivo (opcional)
          <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="Ej.: corte sin cita" />
        </label>
        <Button type="button" onClick={() => run(() => addStampManual(clientId, note), "Sello sumado.")} disabled={pending}>
          {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Plus aria-hidden="true" />}
          Sumar sello
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => run(() => removeStampManual(clientId), "Sello quitado.", "¿Quitar un sello a este cliente?")}
          disabled={pending || stamps === 0}
        >
          <Minus aria-hidden="true" />
          Quitar uno
        </Button>
      </div>
      <Button
        type="button"
        variant={ready ? "default" : "outline"}
        className="self-start"
        onClick={() => run(() => redeemReward(clientId), "Premio canjeado.", `¿Entregar el premio «${reward}»? Se descuentan ${required} sellos.`)}
        disabled={pending || !ready}
      >
        <Gift aria-hidden="true" />
        {ready ? `Canjear premio: ${reward}` : `Premio al llegar a ${required} sellos`}
      </Button>
      {view}
    </div>
  );
}

/** Contraseña del cliente: restablecer al celular o poner una nueva. */
export function ClientPasswordControls({ clientId }: { clientId: string }) {
  const { pending, run, view } = useRunner();
  const [state, action, saving] = useActionState(setClientPassword.bind(null, clientId), undefined);
  const formRef = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  return (
    <div className="flex flex-col gap-4">
      <Button
        type="button"
        variant="outline"
        className="self-start"
        onClick={() => run(() => resetClientPassword(clientId), "Listo: su contraseña vuelve a ser su celular.", "¿Volver a dejar el celular como contraseña?")}
        disabled={pending}
      >
        <RotateCcw aria-hidden="true" />
        Restablecer a su celular
      </Button>
      {view}
      <form ref={formRef} action={action} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <Field id="password" label="O ponerle una contraseña nueva" type="text" minLength={8} required autoComplete="off" className="flex-1" help="Mínimo 8 caracteres. Anótala y entrégasela al cliente." />
        <SubmitButton pending={saving} variant="outline">
          Cambiar
        </SubmitButton>
      </form>
      <FormMessage state={state} />
    </div>
  );
}

export function ResetNoShowsButton({ clientId }: { clientId: string }) {
  const { pending, run, view } = useRunner();
  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="self-start"
        onClick={() => run(() => resetNoShows(clientId), "Inasistencias borradas: ya puede reservar en línea.", "¿Borrar las inasistencias de este cliente?")}
        disabled={pending}
      >
        <ShieldCheck aria-hidden="true" />
        Borrar inasistencias
      </Button>
      {view}
    </div>
  );
}
