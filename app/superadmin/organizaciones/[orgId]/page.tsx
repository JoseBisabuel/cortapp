import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { createAdminClient } from "@/lib/supabase/admin";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChangeSlugForm } from "@/components/superadmin/change-slug-form";
import { ModuleToggleList } from "@/components/superadmin/module-toggle-list";
import { PlanForm } from "@/components/superadmin/plan-form";
import { OrganizationDangerZone } from "@/components/superadmin/organization-danger-zone";
import { ResetOwnerPasswordForm } from "@/components/superadmin/reset-owner-password-form";

export default async function OrganizationDetailPage({
  params,
}: PageProps<"/superadmin/organizaciones/[orgId]">) {
  const { orgId } = await params;
  const admin = createAdminClient();

  const [{ data: org }, { data: modules }, { data: orgModules }, { data: owners }, { data: aliasRows }] =
    await Promise.all([
      admin.from("organizations").select("*").eq("id", orgId).maybeSingle(),
      admin.from("modules").select("*").order("name"),
      admin.from("organization_modules").select("*").eq("organization_id", orgId),
      admin
        .from("profiles")
        .select("id, username, full_name")
        .eq("organization_id", orgId)
        .eq("role", "owner"),
      admin.from("slug_aliases").select("alias").eq("organization_id", orgId).order("alias"),
    ]);

  if (!org) notFound();

  const enabledById = new Map((orgModules ?? []).map((m) => [m.module_id, m.enabled]));
  const moduleItems = (modules ?? []).map((m) => ({
    id: m.id,
    name: m.name,
    description: m.description,
    enabled: enabledById.get(m.id) ?? false,
  }));

  return (
    <div className="flex flex-col gap-6">
      <Link href="/superadmin" className="inline-flex items-center gap-1 text-sm text-brand-muted hover:text-brand-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Volver a barberías
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">{org.name}</h1>
          <p className="text-sm text-brand-muted">
            /{org.slug} · 1 sede
          </p>
        </div>
        <Badge variant={org.is_active ? "success" : "danger"}>
          {org.is_active ? "Activa" : "Suspendida"}
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Módulos</CardTitle>
        </CardHeader>
        <CardContent>
          <ModuleToggleList organizationId={org.id} modules={moduleItems} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Enlace público</CardTitle>
        </CardHeader>
        <CardContent>
          <ChangeSlugForm organizationId={org.id} slug={org.slug} aliases={(aliasRows ?? []).map((a) => a.alias)} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Plan, límites y suscripción</CardTitle>
        </CardHeader>
        <CardContent>
          <PlanForm
            organizationId={org.id}
            plan={org.plan}
            maxBarberos={org.max_barberos}
            maxServicios={org.max_servicios ?? null}
            maxProductos={org.max_productos ?? null}
            paymentStatus={org.payment_status}
            subscriptionEndsAt={org.subscription_ends_at}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Dueño(s)</CardTitle>
        </CardHeader>
        <CardContent>
          <ResetOwnerPasswordForm organizationId={org.id} owners={owners ?? []} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Estado y eliminación</CardTitle>
        </CardHeader>
        <CardContent>
          <OrganizationDangerZone
            organizationId={org.id}
            slug={org.slug}
            isActive={org.is_active}
          />
        </CardContent>
      </Card>
    </div>
  );
}
