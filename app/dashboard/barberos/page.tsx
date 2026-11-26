import Image from "next/image";
import Link from "next/link";
import { Plus, User } from "lucide-react";

import { getCurrentOrganization } from "@/lib/auth";
import { requireManager } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { OwnerAttendsCard } from "@/components/config/owner-attends-card";

export default async function BarberosPage() {
  const profile = await requireManager();
  const supabase = await createClient();

  // RLS: el dueño ve a todos; el administrador de sede, a los de su sede.
  const [{ data: barberos }, org] = await Promise.all([
    supabase.from("profiles").select("id, full_name, username, avatar_url, specialties, is_active").eq("role", "barbero").order("full_name"),
    getCurrentOrganization(profile.organization_id),
  ]);
  const list = barberos ?? [];

  // El límite del plan cuenta a todos los barberos de la barbería.
  const { count } = await supabase
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", profile.organization_id)
    .eq("role", "barbero");
  const total = profile.role === "owner" ? list.length : (count ?? list.length);
  const canCreate = total < (org?.max_barberos ?? 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">Barberos</h1>
          <p className="text-sm text-brand-muted">Tu plan permite {org?.max_barberos ?? 0} barbero(s).</p>
        </div>
        {canCreate && (
          <Button asChild>
            <Link href="/dashboard/barberos/nuevo">
              <Plus aria-hidden="true" />
              Nuevo barbero
            </Link>
          </Button>
        )}
      </div>

      {profile.role === "owner" && (
        <Card>
          <CardContent className="p-5">
            <OwnerAttendsCard
              organizationId={profile.organization_id}
              attends={profile.attends}
              avatarUrl={profile.avatar_url}
              bio={profile.bio}
              specialties={profile.specialties}
            />
          </CardContent>
        </Card>
      )}

      {list.length === 0 ? (
        <div className="rounded-[var(--radius-brand-md)] border border-dashed border-brand-border bg-white p-10 text-center text-brand-muted">
          Aún no hay barberos.
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((b) => (
            <li key={b.id}>
              <Link href={`/dashboard/barberos/${b.id}`} className="block">
                <Card className="transition-shadow hover:shadow-md">
                  <CardContent className="flex items-center gap-3 p-4">
                    {b.avatar_url ? (
                      <Image src={b.avatar_url} alt="" width={48} height={48} className="h-12 w-12 rounded-full object-cover" />
                    ) : (
                      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/5 text-brand-muted">
                        <User className="h-5 w-5" aria-hidden="true" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-brand-ink">{b.full_name}</p>
                      <p className="truncate text-sm text-brand-muted">
                        @{b.username}
                        {b.specialties ? ` · ${b.specialties}` : ""}
                      </p>
                    </div>
                    {!b.is_active && <Badge variant="muted">Inactivo</Badge>}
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
