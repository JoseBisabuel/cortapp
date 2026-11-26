import Link from "next/link";
import { Plus } from "lucide-react";

import { createAdminClient } from "@/lib/supabase/admin";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

export default async function SuperAdminHomePage() {
  // El layout ya exigió ser super_admin; se usa la service role para poder
  // contar clientes y citas de todas las barberías en una sola vista.
  const admin = createAdminClient();
  const [{ data: organizations }, { data: sedes }, { count: clientes }] = await Promise.all([
    admin.from("organizations").select("*").order("created_at", { ascending: false }),
    admin.from("sedes").select("organization_id"),
    admin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "cliente"),
  ]);

  const list = organizations ?? [];
  const sedesPorOrg = new Map<string, number>();
  for (const s of sedes ?? []) {
    sedesPorOrg.set(s.organization_id, (sedesPorOrg.get(s.organization_id) ?? 0) + 1);
  }
  const activas = list.filter((o) => o.is_active).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">Barberías</h1>
          <p className="text-sm text-brand-muted">Cada barbería que compra CortApp aparece aquí.</p>
        </div>
        <Button asChild>
          <Link href="/superadmin/organizaciones/nueva">
            <Plus aria-hidden="true" />
            Nueva barbería
          </Link>
        </Button>
      </div>

      <dl className="grid grid-cols-3 gap-3">
        {[
          ["Barberías activas", activas],
          ["Barberías totales", list.length],
          ["Clientes registrados", clientes ?? 0],
        ].map(([label, value]) => (
          <Card key={label as string}>
            <CardContent className="p-4">
              <dt className="text-xs text-brand-muted">{label}</dt>
              <dd className="text-2xl font-semibold text-brand-ink">{value}</dd>
            </CardContent>
          </Card>
        ))}
      </dl>

      {list.length === 0 ? (
        <div className="rounded-[var(--radius-brand-md)] border border-dashed border-brand-border bg-white p-10 text-center text-brand-muted">
          Aún no has creado ninguna barbería. Empieza con «Nueva barbería».
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((org) => (
            <li key={org.id}>
              <Link href={`/superadmin/organizaciones/${org.id}`} className="block">
                <Card className="transition-shadow hover:shadow-md">
                  <CardContent className="flex items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-brand-ink">{org.name}</p>
                      <p className="text-sm text-brand-muted">
                        /{org.slug} · 1 sede
                      </p>
                    </div>
                    <Badge variant={org.is_active ? "success" : "danger"}>
                      {org.is_active ? "Activa" : "Suspendida"}
                    </Badge>
                  </CardContent>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
