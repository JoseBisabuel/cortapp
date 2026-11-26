import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import type { ModuleDef } from "@/lib/supabase/types";

export const MODULE_KEYS = {
  AGENDA: "agenda",
  FIDELIZACION: "fidelizacion",
  NOTICIAS: "noticias",
  GALERIA: "galeria",
  INVENTARIO_VENTAS: "inventario_ventas",
  GASTOS_INFORMES: "gastos_informes",
  TIENDA: "tienda",
} as const;

export type ModuleKey = (typeof MODULE_KEYS)[keyof typeof MODULE_KEYS];

export interface ModuleStatus extends ModuleDef {
  enabled: boolean;
}

export async function getModulesWithStatus(organizationId: string): Promise<ModuleStatus[]> {
  const supabase = await createClient();

  const [{ data: modules }, { data: orgModules }] = await Promise.all([
    supabase.from("modules").select("*").order("name"),
    supabase.from("organization_modules").select("*").eq("organization_id", organizationId),
  ]);

  const enabledByModuleId = new Map((orgModules ?? []).map((row) => [row.module_id, row.enabled]));

  return (modules ?? []).map((mod) => ({
    ...mod,
    enabled: enabledByModuleId.get(mod.id) ?? false,
  }));
}

type EnabledRow = { enabled: boolean; modules: { key: string } | { key: string }[] | null };

/**
 * Claves de los módulos habilitados de una barbería, en UNA consulta.
 * cache(): el layout y la página de una misma petición la comparten.
 */
export const getEnabledModuleKeys = cache(async function getEnabledModuleKeys(
  organizationId: string
): Promise<Set<string>> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("organization_modules")
    .select("enabled, modules(key)")
    .eq("organization_id", organizationId)
    .eq("enabled", true);

  const keys = new Set<string>();
  for (const row of (data as unknown as EnabledRow[] | null) ?? []) {
    const mod = Array.isArray(row.modules) ? row.modules[0] : row.modules;
    if (row.enabled && mod?.key) keys.add(mod.key);
  }
  return keys;
});

export async function isModuleEnabled(organizationId: string, key: ModuleKey): Promise<boolean> {
  return (await getEnabledModuleKeys(organizationId)).has(key);
}

/**
 * Corta la ejecución si el módulo no está habilitado. Debe llamarse en cada
 * página y en cada server action que toque datos del módulo: ocultar el
 * enlace del menú es solo cosmético.
 */
export async function requireModule(
  organizationId: string,
  key: ModuleKey,
  redirectTo = "/dashboard/modulos"
) {
  if (!(await isModuleEnabled(organizationId, key))) redirect(redirectTo);
}
