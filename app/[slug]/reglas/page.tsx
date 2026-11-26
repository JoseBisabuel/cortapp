import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { formatDate } from "@/lib/dates";
import { getLegalDocument } from "@/lib/legal";
import { parseRules } from "@/lib/legal-format";
import { getPublicOrganization } from "@/lib/public-data";
import { PublicShell } from "@/components/publico/shell";

export const metadata: Metadata = { title: "Reglas de la barbería" };

export default async function RulesPage({ params }: PageProps<"/[slug]/reglas">) {
  const { slug } = await params;
  const org = await getPublicOrganization(slug.toLowerCase());
  if (!org || !org.is_active) notFound();
  const doc = await getLegalDocument(org.id, org.name, "reglas");
  const rules = parseRules(doc.content);

  return (
    <PublicShell themeColor={org.theme_color}>
      <main className="mx-auto max-w-2xl px-5 py-12">
        <Link href={`/${org.slug}`} className="pub-accent text-sm underline">
          ← Volver a {org.name}
        </Link>
        <h1 className="font-display mt-4 text-3xl font-bold">Reglas de la barbería</h1>
        <ol className="mt-6 flex list-decimal flex-col gap-3 pl-5">
          {rules.map((rule, index) => (
            <li key={index}>{rule}</li>
          ))}
        </ol>
        {doc.updatedAt && <p className="pub-muted mt-8 text-xs">Versión {doc.version} · actualizada el {formatDate(doc.updatedAt)}</p>}
      </main>
    </PublicShell>
  );
}
