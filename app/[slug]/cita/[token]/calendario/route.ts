import { buildIcs } from "@/lib/ics";
import { getPublicOrganization } from "@/lib/public-data";
import { createAdminClient } from "@/lib/supabase/admin";

// Descarga de la cita como archivo .ics (se abre en Apple/Google/Outlook).
export async function GET(_request: Request, ctx: RouteContext<"/[slug]/cita/[token]/calendario">) {
  const { slug, token } = await ctx.params;
  if (!/^[a-f0-9]{64}$/.test(token)) return new Response("No encontrado", { status: 404 });

  const org = await getPublicOrganization(slug.toLowerCase());
  if (!org) return new Response("No encontrado", { status: 404 });

  const admin = createAdminClient();
  const { data: appt } = await admin
    .from("appointments")
    .select("id, service_name, starts_at, ends_at, barbero_id, sede_id, status")
    .eq("organization_id", org.id)
    .eq("token", token)
    .maybeSingle();
  if (!appt) return new Response("No encontrado", { status: 404 });

  const [{ data: barbero }, { data: sede }] = await Promise.all([
    admin.from("profiles").select("full_name").eq("id", appt.barbero_id).single(),
    admin.from("sedes").select("name, address").eq("id", appt.sede_id).single(),
  ]);

  const ics = buildIcs({
    uid: appt.id,
    title: `${appt.service_name} · ${org.name}`,
    description: `Barbero: ${barbero?.full_name ?? ""}`,
    location: sede?.address ?? sede?.name ?? org.name,
    startsAt: appt.starts_at,
    endsAt: appt.ends_at,
  });

  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="cita.ics"',
      "Cache-Control": "private, no-store",
    },
  });
}
