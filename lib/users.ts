import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { UserRole } from "@/lib/supabase/types";

interface NewUserInput {
  organizationId: string | null;
  sedeId?: string | null;
  username: string;
  fullName: string;
  password: string;
  role: UserRole;
}

type NewUserResult = { userId: string } | { error: string };

/**
 * Crea el usuario de Supabase Auth y su perfil. El correo de Auth es
 * sintético (nadie lo ve; el login es por usuario). Si algo falla a medias se
 * revierte para no dejar usuarios huérfanos. Solo para uso del servidor,
 * después de validar los permisos de quien lo pide.
 */
export async function createUserWithProfile(input: NewUserInput): Promise<NewUserResult> {
  const admin = createAdminClient();

  // Personal (super admin, dueño, barbero): el usuario es único en TODO el
  // sistema, porque entra solo con usuario y contraseña. Los clientes pueden
  // repetir usuario entre barberías (entran por el enlace de su barbería).
  // Se guarda siempre en minúsculas (lo exige la tabla): se compara igual.
  const existingQuery = admin.from("profiles").select("id").eq("username", input.username);
  let existing;
  if (input.role === "cliente" && input.organizationId) {
    ({ data: existing } = await existingQuery.eq("organization_id", input.organizationId).maybeSingle());
  } else {
    ({ data: existing } = await existingQuery.neq("role", "cliente").maybeSingle());
  }
  if (existing) return { error: "Ese usuario ya está en uso, elige otro" };

  const authEmail = `${crypto.randomUUID()}@cortapp.internal`;
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: authEmail,
    password: input.password,
    email_confirm: true,
  });
  if (createError || !created.user) {
    console.error("[createUserWithProfile:auth]", createError);
    return { error: "No se pudo crear el usuario" };
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: created.user.id,
    organization_id: input.organizationId,
    sede_id: input.sedeId ?? null,
    username: input.username,
    full_name: input.fullName,
    auth_email: authEmail,
    role: input.role,
  });

  if (profileError) {
    await admin.auth.admin.deleteUser(created.user.id);
    // P0001 = mensaje propio (p. ej. límite del plan); lo demás, genérico.
    if (profileError.code === "P0001") return { error: profileError.message };
    if (profileError.code === "23505") return { error: "Ese usuario ya está en uso, elige otro" };
    console.error("[createUserWithProfile:profile]", profileError);
    return { error: "No se pudo crear el perfil del usuario" };
  }

  return { userId: created.user.id };
}
