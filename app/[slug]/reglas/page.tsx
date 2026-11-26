import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PublicShell } from "@/components/publico/shell";
import { defaultRules } from "@/lib/legal-templates";
import { getAgendaSettings, getPublicOrganization } from "@/lib/public-data";

export const metadata: Metadata = { title: "Reglas de la barbería" };

export default async function RulesPage({ params }: PageProps<"/[slug]/reglas">) {
  const { slug } = await params;
  const org = await getPublicOrganization(slug.toLowerCase());
  if (!org || !org.is_active) notFound();
  const settings = await getAgendaSettings(org.id);

  const rules = defaultRules({
    organizationName: org.name,
    toleranceMin: settings.tolerance_min,
    cancelLimitMin: settings.cancel_limit_min,
    contact: "",
  });

  return (
    <PublicShell themeColor={org.theme_color}>
      <main className="mx-auto max-w-2xl px-5 py-12">
        <Link href={`/${org.slug}`} className="pub-accent text-sm underline">← Volver a {org.name}</Link>
        <h1 className="font-display mt-4 text-3xl font-bold">Reglas de la barbería</h1>
        <ol className="mt-6 flex list-decimal flex-col gap-3 pl-5">
          {rules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ol>
      </main>
    </PublicShell>
  );
}
