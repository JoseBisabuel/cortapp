import { NextResponse } from "next/server";

import {
  clientIp,
  hitRateLimit,
  rateLimitRetryAfter,
  resetRateLimit,
} from "@/lib/rate-limit";
import { resolveSlugAlias } from "@/lib/slug-alias";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { normalizeMobile } from "@/lib/phone";
import { loginSchema } from "@/lib/validations/auth";

const INVALID_CREDENTIALS = "Usuario o contraseña incorrectos";
const MAX_FAILURES = 5;
const WINDOW_SECONDS = 15 * 60;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  }

  const username = parsed.data.username.toLowerCase();
  const slug = parsed.data.barberia;
  const { password } = parsed.data;

  // Se limita por barbería+usuario y también por usuario+IP: frena tanto a
  // quien prueba muchas claves desde un sitio como a quien rota de IP. El
  // contador vive en la base de datos, así que vale para todas las instancias.
  const userKey = `login:u:${slug}:${username}`;
  const ipKey = `login:ip:${clientIp(request)}:${slug}:${username}`;

  const tooMany = (wait: number) =>
    NextResponse.json(
      { error: `Demasiados intentos fallidos. Intenta de nuevo en ${Math.ceil(wait / 60)} minuto(s).` },
      { status: 429, headers: { "Retry-After": String(wait) } }
    );

  // Si ya está bloqueado, ni siquiera se prueba la contraseña.
  const locked = Math.max(
    ...(await Promise.all([
      rateLimitRetryAfter(userKey, MAX_FAILURES, WINDOW_SECONDS),
      rateLimitRetryAfter(ipKey, MAX_FAILURES, WINDOW_SECONDS),
    ]))
  );
  if (locked > 0) return tooMany(locked);

  const fail = async (extra?: { notRegistered?: boolean }) => {
    const waits = await Promise.all([
      hitRateLimit(userKey, MAX_FAILURES, WINDOW_SECONDS),
      hitRateLimit(ipKey, MAX_FAILURES, WINDOW_SECONDS),
    ]);
    const wait = Math.max(...waits);
    if (wait > 0) return tooMany(wait);
    if (extra?.notRegistered) {
      // El cliente que intenta entrar a una barbería donde aún no tiene
      // cuenta es invitado a registrarse allí (así puede estar en varias).
      return NextResponse.json(
        { error: "No encontramos ese usuario en esta barbería.", notRegistered: true },
        { status: 401 }
      );
    }
    return NextResponse.json({ error: INVALID_CREDENTIALS }, { status: 401 });
  };

  const admin = createAdminClient();

  // Barbería del enlace (opcional): sirve para ubicar a los clientes, cuyo
  // usuario puede repetirse entre barberías.
  let linkOrg: { id: string; is_active: boolean } | null = null;
  if (slug) {
    let { data: org } = await admin.from("organizations").select("id, is_active").eq("slug", slug).maybeSingle();
    if (!org) {
      // Enlace anterior de una barbería que cambió el suyo.
      const canonical = await resolveSlugAlias(slug);
      if (canonical) ({ data: org } = await admin.from("organizations").select("id, is_active").eq("slug", canonical).maybeSingle());
    }
    if (!org) {
      return NextResponse.json({ error: "No encontramos esa barbería." }, { status: 404 });
    }
    linkOrg = org;
  }

  // 1) Personal (super admin, dueño, barbero): su usuario es único en todo el
  //    sistema, así que basta con usuario y contraseña. Los usuarios se guardan
  //    en minúsculas (lo exige la tabla): comparación exacta.
  const { data: staff } = await admin
    .from("profiles")
    .select("auth_email, is_active, role, organization_id")
    .eq("username", username)
    .neq("role", "cliente")
    .maybeSingle();

  type LoginProfile = { auth_email: string; is_active: boolean; role: string; organization_id: string | null };
  let profile: LoginProfile | null = null;
  // Si el enlace es de otra barbería, ese personal no es el que busca el cliente.
  if (staff && (!linkOrg || staff.role === "super_admin" || staff.organization_id === linkOrg.id)) {
    profile = staff;
  }

  // 2) Cliente: solo con el enlace de su barbería.
  if (!profile && linkOrg) {
    const { data: client } = await admin
      .from("profiles")
      .select("auth_email, is_active, role, organization_id")
      .eq("username", username)
      .eq("organization_id", linkOrg.id)
      .maybeSingle();
    profile = client;
  }

  if (!profile) return fail({ notRegistered: Boolean(linkOrg) });

  // Estado de la barbería a la que pertenece quien entra.
  let organizationActive = true;
  if (profile.organization_id) {
    if (linkOrg && linkOrg.id === profile.organization_id) {
      organizationActive = linkOrg.is_active;
    } else {
      const { data: org } = await admin
        .from("organizations")
        .select("is_active")
        .eq("id", profile.organization_id)
        .maybeSingle();
      organizationActive = org?.is_active ?? true;
    }
  }

  const supabase = await createClient();
  // La contraseña de un cliente es su celular: se acepta como lo escriba
  // (con espacios, guiones, 0, 15 o +54 9). Si el dueño le puso otra, se usa tal cual.
  const attempts = [password];
  if (profile.role === "cliente") {
    const mobile = normalizeMobile(password);
    if (mobile) attempts.unshift(mobile.replace(/\D/g, "").slice(-10));
  }
  let error: unknown = true;
  for (const attempt of [...new Set(attempts)]) {
    ({ error } = await supabase.auth.signInWithPassword({ email: profile.auth_email, password: attempt }));
    if (!error) break;
  }
  if (error) return fail();

  // El estado de la cuenta se revela solo a quien ya acertó la contraseña.
  let blocked: string | null = null;
  if (!profile.is_active) {
    blocked = "Tu usuario está desactivado. Contacta al administrador.";
  } else if (!organizationActive) {
    blocked = "Esta barbería no tiene acceso activo. Contacta a NovaStudio.";
  }
  if (blocked) {
    await supabase.auth.signOut();
    return NextResponse.json({ error: blocked }, { status: 403 });
  }

  await Promise.all([resetRateLimit(userKey), resetRateLimit(ipKey)]);
  return NextResponse.json({ ok: true, role: profile.role });
}
