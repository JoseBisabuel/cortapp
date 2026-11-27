import { NextResponse, type NextRequest } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";

// Evita que Supabase (plan gratis) pause el proyecto por inactividad: Vercel
// llama a esta ruta cada 5 días (ver vercel.json). Si en ese tiempo ya hubo
// movimiento (citas o actividad del panel) no hace nada; si no, hace una
// consulta mínima, que cuenta como actividad.
export const dynamic = "force-dynamic";

const DAYS = 5;

export async function GET(request: NextRequest) {
  // Vercel envía "Authorization: Bearer <CRON_SECRET>" si la variable existe.
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const admin = createAdminClient();
  const since = new Date(Date.now() - DAYS * 24 * 60 * 60 * 1000).toISOString();

  const [activity, appointments] = await Promise.all([
    admin.from("activity_log").select("id", { count: "exact", head: true }).gte("created_at", since),
    admin.from("appointments").select("id", { count: "exact", head: true }).gte("created_at", since),
  ]);

  if (activity.error || appointments.error) {
    console.error("[keepalive]", activity.error ?? appointments.error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  const moved = (activity.count ?? 0) + (appointments.count ?? 0) > 0;
  return NextResponse.json({ ok: true, hadActivity: moved });
}
