import { Scissors } from "lucide-react";

import { PublicShell } from "@/components/publico/shell";

/** Barbería desactivada o sin sede: solo un aviso. */
export function ProfileUnavailable({ name, themeColor, inactive }: { name: string; themeColor: string | null; inactive: boolean }) {
  return (
    <PublicShell themeColor={themeColor}>
      <main className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
        <Scissors className="pub-accent h-10 w-10" aria-hidden="true" />
        <h1 className="font-display text-3xl font-bold">{name}</h1>
        <p className="pub-muted">
          {inactive
            ? "Esta barbería está temporalmente no disponible. Vuelve a intentarlo más tarde."
            : "Muy pronto abriremos la agenda en línea."}
        </p>
      </main>
    </PublicShell>
  );
}
