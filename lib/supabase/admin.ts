import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/types";

/**
 * Cliente con la service role key: se salta RLS por completo. Solo se usa en
 * el servidor, siempre DESPUÉS de comprobar el rol de quien llama (crear
 * barberías, crear usuarios, cambiar contraseñas, límites de intentos).
 * Nunca importar desde código de cliente.
 */
export function createAdminClient() {
  return createSupabaseClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}
