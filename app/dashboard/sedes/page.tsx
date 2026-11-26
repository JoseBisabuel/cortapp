import { redirect } from "next/navigation";

import { manageableSedes, requireManager } from "@/lib/permissions";

/** Cada barbería tiene una sola sede: se va directo a ella. */
export default async function SedesPage() {
  const profile = await requireManager();
  const sedes = await manageableSedes(profile);
  if (sedes[0]) redirect(`/dashboard/sedes/${sedes[0].id}`);
  redirect("/dashboard");
}
