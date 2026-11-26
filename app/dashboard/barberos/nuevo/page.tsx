import { getCurrentOrganization } from "@/lib/auth";
import { manageableSedes, requireManager } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { CreateBarberoForm } from "@/components/config/barbero-forms";
import { Card, CardContent } from "@/components/ui/card";

export default async function NewBarberoPage() {
  const profile = await requireManager();
  const sedes = await manageableSedes(profile);

  // Aviso claro si ya se alcanzó el máximo del plan (la base lo exige igual).
  const supabase = await createClient();
  const [org, { count }] = await Promise.all([
    getCurrentOrganization(profile.organization_id),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("organization_id", profile.organization_id).eq("role", "barbero"),
  ]);
  const full = (count ?? 0) >= (org?.max_barberos ?? 0);

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <h1 className="font-display text-2xl font-bold text-brand-ink">Nuevo barbero</h1>
      {full ? (
        <p role="alert" className="rounded-[var(--radius-brand-md)] bg-brand-danger/10 p-4 text-sm text-brand-danger">
          Alcanzaste el máximo de barberos de tu plan. Contacta a NovaStudio para ampliarlo.
        </p>
      ) : (
        <Card>
          <CardContent className="p-5">
            <CreateBarberoForm
              organizationId={profile.organization_id}
              sedes={sedes.map((s) => ({ id: s.id, name: s.name }))}
              fixedSede={profile.role === "admin_sede"}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
