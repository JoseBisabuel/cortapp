import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Límite de intentos PERSISTENTE (tabla rate_limits en la base de datos), así
 * funciona igual con muchas instancias serverless. Si la base falla, se deja
 * pasar el intento (mejor que bloquear a todos), pero se registra el error.
 *
 * Devuelve los segundos que faltan para reintentar, o 0 si está permitido.
 */
export async function hitRateLimit(
  key: string,
  max: number,
  windowSeconds: number
): Promise<number> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("rate_limit_hit", {
    p_key: key,
    p_max: max,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error("[rate-limit]", error);
    return 0;
  }
  return data ?? 0;
}

/** Segundos de bloqueo vigentes para la clave, SIN contar un intento nuevo. */
export async function rateLimitRetryAfter(
  key: string,
  max: number,
  windowSeconds: number
): Promise<number> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("rate_limit_check", {
    p_key: key,
    p_max: max,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error("[rate-limit-check]", error);
    return 0;
  }
  return data ?? 0;
}

export async function resetRateLimit(key: string): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin.rpc("rate_limit_reset", { p_key: key });
  if (error) console.error("[rate-limit-reset]", error);
}

/** IP del visitante según los encabezados del proxy (Vercel). */
export function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "desconocida";
}
