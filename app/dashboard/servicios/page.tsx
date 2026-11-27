import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";

import { getCurrentOrganization } from "@/lib/auth";
import { formatMoney } from "@/lib/dates";
import { manageableSedes, requireManager } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { ServiceSedeToggles } from "@/components/config/service-sede-toggles";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default async function ServiciosPage() {
  const profile = await requireManager();
  const supabase = await createClient();

  const [org, sedes, { data: services }, { data: off }] = await Promise.all([
    getCurrentOrganization(profile.organization_id),
    manageableSedes(profile),
    supabase.from("services").select("*").order("sort_order").order("name"),
    supabase.from("service_sede_off").select("service_id, sede_id"),
  ]);
  const offSet = new Set((off ?? []).map((o) => `${o.service_id}:${o.sede_id}`));
  const isOwner = profile.role === "owner";
  const maxServicios = org?.max_servicios ?? null;
  const canCreate = maxServicios === null || (services ?? []).length < maxServicios;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">Servicios</h1>
          <p className="text-sm text-brand-muted">
            {isOwner
              ? "Crea tus servicios con precio y duración, y apaga los que no ofreces por ahora."
              : "Elige qué servicios se prestan en tu sede."}
          </p>
          {maxServicios !== null && (
            <p className="text-sm text-brand-muted">Tu plan permite {maxServicios} servicio(s).</p>
          )}
        </div>
        {isOwner && canCreate && (
          <Button asChild>
            <Link href="/dashboard/servicios/nuevo">
              <Plus aria-hidden="true" />
              Nuevo servicio
            </Link>
          </Button>
        )}
      </div>

      {(services ?? []).length === 0 ? (
        <div className="rounded-[var(--radius-brand-md)] border border-dashed border-brand-border bg-white p-10 text-center text-brand-muted">
          {isOwner ? "Aún no tienes servicios. Crea el primero con «Nuevo servicio»." : "El dueño aún no ha creado servicios."}
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {(services ?? []).map((service) => (
            <li key={service.id}>
              <Card>
                <CardContent className="flex flex-col gap-3 p-4">
                  <div className="flex items-center gap-3">
                    {[service.photo_url, service.photo_url_2].filter((u): u is string => Boolean(u)).map((url) => (
                      <Image key={url} src={url} alt="" width={56} height={56} className="h-14 w-14 rounded-[var(--radius-brand-sm)] object-cover" />
                    ))}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-brand-ink">{service.name}</p>
                      <p className="text-sm text-brand-muted">
                        {formatMoney(service.price)} · {service.duration_min} min
                      </p>
                    </div>
                    {!service.is_active && <Badge variant="muted">Inactivo</Badge>}
                    {isOwner && (
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/dashboard/servicios/${service.id}`}>Editar</Link>
                      </Button>
                    )}
                  </div>
                  <ServiceSedeToggles
                    serviceId={service.id}
                    sedes={sedes.map((s) => ({ id: s.id, name: s.name, enabled: !offSet.has(`${service.id}:${s.id}`) }))}
                  />
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
