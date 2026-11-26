import "server-only";
import { redirect } from "next/navigation";

import { requireOwner } from "@/lib/permissions";
import { isPublicModuleEnabled } from "@/lib/public-modules";

/** Páginas del negocio: solo el dueño y con el módulo contratado. */
export async function requireBusinessPage(moduleKey: "inventario_ventas" | "gastos_informes") {
  const owner = await requireOwner();
  if (!(await isPublicModuleEnabled(owner.organization_id, moduleKey))) redirect("/dashboard/modulos");
  return owner;
}
