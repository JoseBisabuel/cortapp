import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { requireOwner } from "@/lib/permissions";
import { isPublicModuleEnabled } from "@/lib/public-modules";
import { createClient } from "@/lib/supabase/server";
import { LoyaltyProgramForm } from "@/components/clientes/loyalty-program-form";
import { Card, CardContent } from "@/components/ui/card";

export default async function FidelizacionPage() {
  const owner = await requireOwner();
  const loyaltyOn = await isPublicModuleEnabled(owner.organization_id, "fidelizacion");
  const supabase = await createClient();
  const { data: program } = await supabase
    .from("loyalty_programs")
    .select("stamps_required, reward")
    .eq("organization_id", owner.organization_id)
    .maybeSingle();

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <Link href="/dashboard/clientes" className="inline-flex items-center gap-1 text-sm text-brand-muted hover:text-brand-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Volver a clientes
      </Link>
      <div>
        <h1 className="font-display text-2xl font-bold text-brand-ink">Tarjeta de sellos</h1>
        <p className="text-sm text-brand-muted">
          Cada cita «Atendida» suma un sello. Al completar la tarjeta, el cliente gana el premio y tú lo canjeas desde su ficha.
        </p>
      </div>
      <Card>
        <CardContent className="p-5">
          {loyaltyOn ? (
            <LoyaltyProgramForm stampsRequired={program?.stamps_required ?? 10} reward={program?.reward ?? "Corte gratis"} />
          ) : (
            <p className="text-sm text-brand-muted">La fidelización no está activa. Pídele a NovaStudio que active el módulo.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
