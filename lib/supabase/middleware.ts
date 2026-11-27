import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Rutas del panel que exigen sesión. El resto (perfil público de cada
// barbería, login, API pública) se sirve sin sesión.
const PROTECTED_PREFIXES = ["/dashboard", "/superadmin"];

export async function updateSession(request: NextRequest) {
  // Dirección completa para que las páginas puedan redirigir de un enlace
  // anterior de una barbería al oficial, conservando el resto.
  try {
    request.headers.set("x-cortapp-path", request.nextUrl.pathname + request.nextUrl.search);
  } catch {
    /* sin ese dato, la redirección lleva a la portada */
  }
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // getClaims() verifica la firma del token aquí mismo, sin viajar a Supabase.
  const { data: claimsData } = await supabase.auth.getClaims();
  const user = claimsData?.claims?.sub ? { id: claimsData.claims.sub } : null;

  const { pathname } = request.nextUrl;
  const isProtected = PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  if (!user && isProtected) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (user && pathname === "/login") {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  if (user && isProtected) {
    // Una sola consulta: rol, si el usuario está activo y si su barbería sigue
    // activa (RLS deja leer la propia organización).
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, is_active, organizations(is_active)")
      .eq("id", user.id)
      .maybeSingle();

    const closeSession = async () => {
      await supabase.auth.signOut();
      const redirect = NextResponse.redirect(new URL("/login", request.url));
      response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
      return redirect;
    };

    // Usuario eliminado: su token firmado sigue siendo válido hasta expirar,
    // así que sin perfil se le cierra la sesión.
    if (!profile && !profileError) return closeSession();

    const org = profile?.organizations as unknown as
      | { is_active: boolean }
      | { is_active: boolean }[]
      | null
      | undefined;
    const orgActive = Array.isArray(org) ? org[0]?.is_active : org?.is_active;

    // Barbería desactivada o usuario desactivado: se cierra la sesión abierta.
    if (profile && profile.role !== "super_admin" && (orgActive === false || !profile.is_active)) {
      return closeSession();
    }

    if (pathname.startsWith("/superadmin") && profile?.role !== "super_admin") {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  return response;
}
