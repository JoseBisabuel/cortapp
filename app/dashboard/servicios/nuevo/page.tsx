import { getCurrentOrganization } from "@/lib/auth";
import { requireOwner } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { ServiceForm } from "@/components/config/service-form";
import { Card, CardContent } from "@/components/ui/card";
import { PROVIDER_FILTER } from "@/lib/providers";

export default async function NewServicePage() {
  const profile = await requireOwner();
  const supabase = await createClient();
  const [org, { count }] = await Promise.all([
    getCurrentOrganization(profile.organization_id),
    supabase.from("services").select("id", { count: "exact", head: true }).eq("organization_id", profile.organization_id),
  ]);
  const full = org?.max_servicios != null && (count ?? 0) >= org.max_servicios;
  const { data: barberos } = await supabase
    .from("profiles")
    .select("id, full_name")
    .eq("organization_id", profile.organization_id)
    .or(PROVIDER_FILTER)
    .order("full_name");

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <h1 className="font-display text-2xl font-bold text-brand-ink">Nuevo servicio</h1>
      {full ? (
        <p role="alert" className="rounded-[var(--radius-brand-md)] bg-brand-danger/10 p-4 text-sm text-brand-danger">
          Alcanzaste el máximo de servicios de tu plan. Contacta a NovaStudio para ampliarlo.
        </p>
      ) : (
        <Card>
          <CardContent className="p-5">
            <ServiceForm organizationId={profile.organization_id} barberos={barberos ?? []} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
