"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { z } from "zod";

import { getClientSession } from "@/lib/client-session";
import { currentLegalVersions } from "@/lib/legal";
import { MOBILE_ERROR, normalizeMobile } from "@/lib/phone";
import { getPublicOrganization } from "@/lib/public-data";
import { notifyStaff } from "@/lib/push";
import { hitRateLimit } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { verifyTurnstile } from "@/lib/turnstile";
import { pickSuggestions, usernameCandidates } from "@/lib/username-suggest";
import { USERNAME_HELP, usernameSchema } from "@/lib/validations/auth";

/**
 * Cuentas de CLIENTES (públicas, sin sesión de personal). El usuario es
 * único dentro de la barbería y no puede repetir el de ningún miembro del
 * personal. La contraseña es el celular (10 dígitos) y solo el dueño la cambia.
 */

const TOO_MANY = "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.";

async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || "desconocida";
}

/** Usuarios tomados entre los candidatos: en la barbería o por el personal. */
async function takenAmong(organizationId: string, usernames: string[]): Promise<Set<string>> {
  if (usernames.length === 0) return new Set();
  const admin = createAdminClient();
  const [{ data: inOrg }, { data: staff }] = await Promise.all([
    admin.from("profiles").select("username").eq("organization_id", organizationId).in("username", usernames),
    admin.from("profiles").select("username").neq("role", "cliente").in("username", usernames),
  ]);
  return new Set([...(inOrg ?? []), ...(staff ?? [])].map((p) => p.username));
}

export type UsernameCheck = { available: true } | { available: false; message: string; suggestions: string[] };

export async function checkUsername(input: { slug: string; username: string; fullName: string }): Promise<UsernameCheck> {
  const parsed = usernameSchema.safeParse(input.username ?? "");
  if (!parsed.success) return { available: false, message: USERNAME_HELP, suggestions: [] };
  if ((await hitRateLimit(`ucheck:${await clientIp()}`, 60, 600)) > 0) {
    return { available: false, message: TOO_MANY, suggestions: [] };
  }

  const org = await getPublicOrganization(String(input.slug ?? "").toLowerCase());
  if (!org || !org.is_active) return { available: false, message: "Barbería no disponible", suggestions: [] };

  const wanted = parsed.data;
  const candidates = usernameCandidates(wanted, String(input.fullName ?? "").slice(0, 120));
  const taken = await takenAmong(org.id, [wanted, ...candidates]);
  if (!taken.has(wanted)) return { available: true };
  return {
    available: false,
    message: `«${wanted}» ya está en uso. Prueba con uno de estos o inventa otro:`,
    suggestions: pickSuggestions(candidates, taken),
  };
}

const registerSchema = z.object({
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,60}$/),
  fullName: z.string().trim().min(2, "Escribe tu nombre").max(120, "El nombre es muy largo"),
  username: usernameSchema,
  phone: z
    .string()
    .trim()
    .transform((v, ctx) => {
      const normalized = normalizeMobile(v);
      if (!normalized) {
        ctx.addIssue({ code: "custom", message: MOBILE_ERROR });
        return z.NEVER;
      }
      return normalized;
    }),
  acceptRules: z.literal(true, { error: "Debes aceptar las reglas de la barbería" }),
  acceptData: z.literal(true, { error: "Debes autorizar el tratamiento de tus datos personales" }),
  turnstileToken: z.string().max(4000).optional().default(""),
});

export type RegisterResult = { ok: true } | { ok: false; error: string; suggestions?: string[] };

/** La contraseña de un cliente: su celular en 10 dígitos (sin +54 9). */
function phonePassword(e164: string): string {
  return e164.replace(/\D/g, "").slice(-10);
}

export async function registerClient(input: unknown): Promise<RegisterResult> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Revisa los datos" };
  const data = parsed.data;

  const ip = await clientIp();
  if (!(await verifyTurnstile(data.turnstileToken, ip))) {
    return { ok: false, error: "No pudimos verificar que eres una persona. Recarga la página e inténtalo de nuevo." };
  }
  const waits = await Promise.all([
    hitRateLimit(`register:ip:${ip}`, 8, 3600),
    hitRateLimit(`register:phone:${data.phone}`, 4, 3600),
  ]);
  if (Math.max(...waits) > 0) return { ok: false, error: TOO_MANY };

  const org = await getPublicOrganization(data.slug);
  if (!org || !org.is_active) return { ok: false, error: "Esta barbería no está disponible" };

  const admin = createAdminClient();

  const candidates = usernameCandidates(data.username, data.fullName);
  const taken = await takenAmong(org.id, [data.username, ...candidates]);
  if (taken.has(data.username)) {
    return {
      ok: false,
      error: `«${data.username}» ya está en uso. Elige otro.`,
      suggestions: pickSuggestions(candidates, taken),
    };
  }

  // Un celular = una cuenta por barbería. Si ya reservó como invitado, se
  // usa su mismo registro y conserva el historial.
  const { data: existingClient } = await admin
    .from("clients")
    .select("id, profile_id")
    .eq("organization_id", org.id)
    .eq("phone", data.phone)
    .maybeSingle();
  if (existingClient?.profile_id) {
    return {
      ok: false,
      error: "Ese celular ya tiene una cuenta en esta barbería. Si olvidaste tu usuario, pídeselo a la barbería.",
    };
  }

  const authEmail = `${crypto.randomUUID()}@cortapp.internal`;
  const password = phonePassword(data.phone);
  const { data: created, error: authError } = await admin.auth.admin.createUser({
    email: authEmail,
    password,
    email_confirm: true,
  });
  if (authError || !created.user) {
    console.error("[registerClient:auth]", authError);
    return { ok: false, error: "No se pudo crear tu cuenta. Intenta de nuevo." };
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: created.user.id,
    organization_id: org.id,
    username: data.username,
    full_name: data.fullName,
    auth_email: authEmail,
    role: "cliente",
  });
  if (profileError) {
    await admin.auth.admin.deleteUser(created.user.id);
    if (profileError.code === "23505") return { ok: false, error: `«${data.username}» ya está en uso. Elige otro.` };
    console.error("[registerClient:profile]", profileError);
    return { ok: false, error: "No se pudo crear tu cuenta. Intenta de nuevo." };
  }

  const now = new Date().toISOString();
  const versions = await currentLegalVersions(org.id);
  const clientValues = {
    profile_id: created.user.id,
    rules_accepted_at: now,
    data_accepted_at: now,
    rules_version: versions.rules,
    privacy_version: versions.privacy,
    custom_password: false,
  };
  const { error: clientError } = existingClient
    ? await admin.from("clients").update(clientValues).eq("id", existingClient.id)
    : await admin.from("clients").insert({ organization_id: org.id, phone: data.phone, full_name: data.fullName, ...clientValues });
  if (clientError) {
    await admin.from("profiles").delete().eq("id", created.user.id);
    await admin.auth.admin.deleteUser(created.user.id);
    console.error("[registerClient:client]", clientError);
    return { ok: false, error: "No se pudo crear tu cuenta. Intenta de nuevo." };
  }

  await admin.from("activity_log").insert({
    organization_id: org.id,
    user_id: created.user.id,
    username: data.username,
    role: "cliente",
    action: "Se registró como cliente",
    entity: "cliente",
    details: data.fullName,
  });

  after(() =>
    notifyStaff(
      org.id,
      { title: "Nuevo cliente registrado", body: `${data.fullName} (@${data.username})`, url: "/dashboard/clientes", tag: "cliente-nuevo" },
      { ownersOnly: true }
    )
  );

  // Queda con la sesión iniciada.
  const supabase = await createClient();
  await supabase.auth.signInWithPassword({ email: authEmail, password });
  return { ok: true };
}

/** El cliente pide que el dueño le cambie la contraseña. */
export async function requestPasswordChange(slug: string): Promise<{ ok: boolean; error?: string }> {
  const org = await getPublicOrganization(String(slug ?? "").toLowerCase());
  if (!org) return { ok: false, error: "Barbería no encontrada" };
  const session = await getClientSession(org.id);
  if (!session) return { ok: false, error: "Inicia sesión primero" };
  if ((await hitRateLimit(`pwreq:${session.profileId}`, 3, 86400)) > 0) {
    return { ok: false, error: "Ya enviaste el pedido. La barbería te avisará cuando la cambie." };
  }

  const admin = createAdminClient();
  const { data: pending } = await admin
    .from("password_requests")
    .select("id")
    .eq("profile_id", session.profileId)
    .is("resolved_at", null)
    .maybeSingle();
  if (!pending) {
    await admin.from("password_requests").insert({ organization_id: org.id, profile_id: session.profileId });
    after(() =>
      notifyStaff(
        org.id,
        { title: "Pedido de cambio de contraseña", body: `${session.fullName} (@${session.username})`, url: "/dashboard/clientes", tag: "pwreq" },
        { ownersOnly: true }
      )
    );
  }
  return { ok: true };
}
