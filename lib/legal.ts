import "server-only";
import { cache } from "react";

import { policyToText, rulesToText } from "@/lib/legal-format";
import { defaultPrivacy, defaultRules } from "@/lib/legal-templates";
import { getAgendaSettings, getPublicSedes } from "@/lib/public-data";
import { createAdminClient } from "@/lib/supabase/admin";

export type LegalKind = "reglas" | "privacidad";

export interface LegalDocument {
  /** 0 = plantilla por defecto (aún no la editó). */
  version: number;
  content: string;
  updatedAt: string | null;
}

/** Plantilla con los datos reales de la barbería (parámetros y contacto). */
export async function legalTemplate(organizationId: string, organizationName: string, kind: LegalKind): Promise<string> {
  const [settings, sedes] = await Promise.all([getAgendaSettings(organizationId), getPublicSedes(organizationId)]);
  const first = sedes[0];
  const ctx = {
    organizationName,
    toleranceMin: settings.tolerance_min,
    cancelLimitMin: settings.cancel_limit_min,
    contact: first?.whatsapp ?? first?.phone ?? "el WhatsApp de la barbería",
  };
  return kind === "reglas" ? rulesToText(defaultRules(ctx)) : policyToText(defaultPrivacy(ctx));
}

/** Versión vigente del texto: la última guardada o la plantilla. */
export const getLegalDocument = cache(
  async (organizationId: string, organizationName: string, kind: LegalKind): Promise<LegalDocument> => {
    const admin = createAdminClient();
    const { data } = await admin
      .from("legal_documents")
      .select("version, content, created_at")
      .eq("organization_id", organizationId)
      .eq("kind", kind)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (data) return { version: data.version, content: data.content, updatedAt: data.created_at };
    return { version: 0, content: await legalTemplate(organizationId, organizationName, kind), updatedAt: null };
  }
);

/** Versiones vigentes de reglas y política (para guardar qué aceptó el cliente). */
export async function currentLegalVersions(organizationId: string): Promise<{ rules: number; privacy: number }> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("legal_documents")
    .select("kind, version")
    .eq("organization_id", organizationId)
    .order("version", { ascending: false });
  const latest = (kind: LegalKind) => (data ?? []).find((d) => d.kind === kind)?.version ?? 0;
  return { rules: latest("reglas"), privacy: latest("privacidad") };
}
