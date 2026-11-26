import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { Profile } from "@/lib/supabase/types";

interface ActivityInput {
  action: string;
  /** Tipo de cosa afectada: "sede", "barbero", "cliente", "cita"... */
  entity?: string;
  entityId?: string;
  details?: string;
  /** Barbería afectada (el super admin no tiene una propia). */
  organizationId?: string | null;
  sedeId?: string | null;
}

/**
 * Registra quién hizo qué, cuándo y en qué sede. Se escribe con la service
 * role para poder anotar la barbería afectada incluso cuando quien actúa es
 * el super admin; por eso solo se llama desde el servidor, después de validar
 * permisos. Un fallo al registrar nunca debe romper la acción principal.
 */
export async function logActivity(actor: Profile, input: ActivityInput) {
  try {
    const admin = createAdminClient();
    const { error } = await admin.from("activity_log").insert({
      organization_id: input.organizationId ?? actor.organization_id,
      sede_id: input.sedeId ?? actor.sede_id,
      user_id: actor.id,
      username: actor.username,
      role: actor.role,
      action: input.action,
      entity: input.entity ?? null,
      entity_id: input.entityId ?? null,
      details: input.details ?? null,
    });
    if (error) console.error("[activity]", error);
  } catch (error) {
    console.error("[activity]", error);
  }
}
