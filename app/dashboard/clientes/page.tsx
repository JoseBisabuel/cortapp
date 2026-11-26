import Link from "next/link";
import { Gift, KeyRound, Search, Users } from "lucide-react";

import { formatMobile } from "@/lib/phone";
import { requireOwner } from "@/lib/permissions";
import { isPublicModuleEnabled } from "@/lib/public-modules";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default async function ClientesPage({ searchParams }: PageProps<"/dashboard/clientes">) {
  const owner = await requireOwner();
  const query = await searchParams;
  const raw = (Array.isArray(query.q) ? query.q[0] : query.q) ?? "";
  // Solo letras, números, espacios, punto y guion bajo: el texto va dentro de un filtro.
  const q = raw.replace(/[^\p{L}\p{N} ._]/gu, "").trim().slice(0, 60);

  const supabase = await createClient();
  const loyaltyOn = await isPublicModuleEnabled(owner.organization_id, "fidelizacion");

  // Coincidencia por usuario (cuentas) además de nombre y celular.
  let profileIds: string[] = [];
  if (q) {
    const { data: byUser } = await supabase.from("profiles").select("id").eq("role", "cliente").ilike("username", `%${q}%`).limit(50);
    profileIds = (byUser ?? []).map((p) => p.id);
  }
  const digits = q.replace(/\D/g, "");
  const filters = q
    ? [
        `full_name.ilike.%${q}%`,
        ...(digits.length >= 3 ? [`phone.ilike.%${digits}%`] : []),
        ...(profileIds.length ? [`profile_id.in.(${profileIds.join(",")})`] : []),
      ].join(",")
    : null;

  let clientsQuery = supabase
    .from("clients")
    .select("id, full_name, phone, profile_id, stamps, no_show_count, created_at")
    .eq("organization_id", owner.organization_id)
    .order("full_name")
    .limit(100);
  if (filters) clientsQuery = clientsQuery.or(filters);

  const [{ data: clients }, { data: requests }, { data: program }] = await Promise.all([
    clientsQuery,
    supabase.from("password_requests").select("profile_id").is("resolved_at", null),
    supabase.from("loyalty_programs").select("stamps_required").eq("organization_id", owner.organization_id).maybeSingle(),
  ]);

  const list = clients ?? [];
  const accountIds = list.map((c) => c.profile_id).filter((id): id is string => Boolean(id));
  const { data: accounts } = accountIds.length
    ? await supabase.from("profiles").select("id, username").in("id", accountIds)
    : { data: [] as { id: string; username: string }[] };
  const usernames = new Map((accounts ?? []).map((a) => [a.id, a.username]));
  const pendingIds = new Set((requests ?? []).map((r) => r.profile_id));
  const required = program?.stamps_required ?? 10;

  // Clientes con pedido de contraseña (aunque no salgan en la búsqueda).
  const { data: requestClients } = pendingIds.size
    ? await supabase.from("clients").select("id, full_name, profile_id").in("profile_id", [...pendingIds])
    : { data: [] as { id: string; full_name: string; profile_id: string | null }[] };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">Clientes</h1>
          <p className="text-sm text-brand-muted">Todos los que reservaron o se registraron, con su historial y sus sellos.</p>
        </div>
        {loyaltyOn && (
          <Button asChild variant="outline">
            <Link href="/dashboard/clientes/fidelizacion">
              <Gift aria-hidden="true" />
              Tarjeta de sellos
            </Link>
          </Button>
        )}
      </div>

      {(requestClients ?? []).length > 0 && (
        <div role="status" className="flex flex-col gap-2 rounded-[var(--radius-brand-md)] border border-brand bg-brand/10 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-brand-ink">
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            Pedidos de cambio de contraseña
          </p>
          <ul className="flex flex-wrap gap-2">
            {(requestClients ?? []).map((c) => (
              <li key={c.id}>
                <Link href={`/dashboard/clientes/${c.id}`} className="rounded-full border border-brand-border bg-white px-3 py-1 text-sm hover:border-brand">
                  {c.full_name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <form className="flex gap-2" role="search">
        <label className="sr-only" htmlFor="q">
          Buscar cliente
        </label>
        <Input id="q" name="q" defaultValue={q} placeholder="Buscar por nombre, usuario o celular" className="flex-1" />
        <Button type="submit" variant="outline">
          <Search aria-hidden="true" />
          Buscar
        </Button>
      </form>

      {list.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-[var(--radius-brand-md)] border border-dashed border-brand-border bg-white p-10 text-center text-brand-muted">
          <Users className="h-8 w-8" aria-hidden="true" />
          {q ? "No encontramos clientes con esa búsqueda." : "Aún no tienes clientes. Aparecen solos cuando reservan o se registran."}
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((c) => (
            <li key={c.id}>
              <Link href={`/dashboard/clientes/${c.id}`} className="block">
                <Card className="transition-shadow hover:shadow-md">
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-brand-ink">{c.full_name}</p>
                      <p className="text-sm text-brand-muted">
                        {formatMobile(c.phone)}
                        {c.profile_id && usernames.get(c.profile_id) ? ` · @${usernames.get(c.profile_id)}` : " · sin cuenta"}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {loyaltyOn && (
                        <Badge variant={c.stamps >= required ? "success" : "outline"}>
                          {c.stamps >= required ? "¡Premio listo!" : `${c.stamps}/${required} sellos`}
                        </Badge>
                      )}
                      {c.no_show_count > 0 && <Badge variant="danger">{c.no_show_count} inasistencia(s)</Badge>}
                      {c.profile_id && pendingIds.has(c.profile_id) && <Badge variant="default">Pide contraseña</Badge>}
                    </div>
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
