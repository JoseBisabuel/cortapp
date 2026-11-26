import { notFound } from "next/navigation";

import { requireOwner } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { ServiceForm } from "@/components/config/service-form";
import { Card, CardContent } from "@/components/ui/card";
import { PROVIDER_FILTER } from "@/lib/providers";

export default async function EditServicePage({ params }: PageProps<"/dashboard/servicios/[serviceId]">) {
  const { serviceId } = await params;
  const profile = await requireOwner();
  const supabase = await createClient();

  const [{ data: service }, { data: barberos }, { data: links }] = await Promise.all([
    supabase.from("services").select("*").eq("id", serviceId).eq("organization_id", profile.organization_id).maybeSingle(),
    supabase.from("profiles").select("id, full_name").eq("organization_id", profile.organization_id).or(PROVIDER_FILTER).order("full_name"),
    supabase.from("barbero_services").select("barbero_id").eq("service_id", serviceId),
  ]);
  if (!service) notFound();

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <h1 className="font-display text-2xl font-bold text-brand-ink">Editar servicio</h1>
      <Card>
        <CardContent className="p-5">
          <ServiceForm
            organizationId={profile.organization_id}
            barberos={barberos ?? []}
            service={{ ...service, barberoIds: (links ?? []).map((l) => l.barbero_id) }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
