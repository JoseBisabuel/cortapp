import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { manageableSedes, requireManager } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { BarberoPasswordForm, BarberoSedesForm, EditBarberoForm } from "@/components/config/barbero-forms";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CommissionForm } from "@/components/negocio/commission-form";
import { isPublicModuleEnabled } from "@/lib/public-modules";

export default async function BarberoDetailPage({ params }: PageProps<"/dashboard/barberos/[barberoId]">) {
  const { barberoId } = await params;
  const profile = await requireManager();
  const supabase = await createClient();

  // RLS ya oculta a los barberos que no son de la sede del administrador.
  const [{ data: barbero }, { data: links }, sedes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", barberoId).eq("role", "barbero").maybeSingle(),
    supabase.from("barbero_sedes").select("sede_id").eq("barbero_id", barberoId),
    manageableSedes(profile),
  ]);
  if (!barbero) notFound();
  const salesOn = profile.role === "owner" && (await isPublicModuleEnabled(profile.organization_id, "inventario_ventas"));
  const { data: commission } = salesOn
    ? await supabase.from("barbero_commissions").select("*").eq("profile_id", barbero.id).maybeSingle()
    : { data: null };

  return (
    <div className="flex flex-col gap-6">
      <Link href="/dashboard/barberos" className="inline-flex items-center gap-1 text-sm text-brand-muted hover:text-brand-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Volver a barberos
      </Link>
      <div>
        <h1 className="font-display text-2xl font-bold text-brand-ink">{barbero.full_name}</h1>
        <p className="text-sm text-brand-muted">Usuario: {barbero.username}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Datos</CardTitle>
        </CardHeader>
        <CardContent>
          <EditBarberoForm
            barberoId={barbero.id}
            organizationId={profile.organization_id}
            fullName={barbero.full_name}
            bio={barbero.bio}
            specialties={barbero.specialties}
            avatarUrl={barbero.avatar_url}
            isActive={barbero.is_active}
          />
        </CardContent>
      </Card>

      {sedes.length > 1 && (
      <Card>
        <CardHeader>
          <CardTitle>Sedes donde trabaja</CardTitle>
        </CardHeader>
        <CardContent>
          <BarberoSedesForm
            barberoId={barbero.id}
            sedes={sedes.map((s) => ({ id: s.id, name: s.name }))}
            selected={(links ?? []).map((l) => l.sede_id)}
          />
          <p className="mt-3 text-xs text-brand-muted">El horario de cada barbero se define dentro de cada sede.</p>
        </CardContent>
      </Card>
      )}

      {salesOn && (
        <Card>
          <CardHeader>
            <CardTitle>Comisión</CardTitle>
          </CardHeader>
          <CardContent>
            <CommissionForm
              barberoId={barbero.id}
              serviceMode={commission?.service_mode ?? "porcentaje"}
              serviceValue={Number(commission?.service_value ?? 0)}
              productMode={commission?.product_mode ?? "porcentaje"}
              productValue={Number(commission?.product_value ?? 0)}
            />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Contraseña</CardTitle>
        </CardHeader>
        <CardContent>
          <BarberoPasswordForm barberoId={barbero.id} />
        </CardContent>
      </Card>
    </div>
  );
}
