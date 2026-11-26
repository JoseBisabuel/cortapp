import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { formatDate } from "@/lib/dates";
import { getLegalDocument } from "@/lib/legal";
import { parsePolicy } from "@/lib/legal-format";
import { getPublicOrganization } from "@/lib/public-data";
import { PublicShell } from "@/components/publico/shell";

export const metadata: Metadata = { title: "Política de tratamiento de datos" };

export default async function PrivacyPage({ params }: PageProps<"/[slug]/privacidad">) {
  const { slug } = await params;
  const org = await getPublicOrganization(slug.toLowerCase());
  if (!org || !org.is_active) notFound();
  const doc = await getLegalDocument(org.id, org.name, "privacidad");
  const blocks = parsePolicy(doc.content);

  return (
    <PublicShell themeColor={org.theme_color}>
      <main className="mx-auto max-w-2xl px-5 py-12">
        <Link href={`/${org.slug}`} className="pub-accent text-sm underline">
          ← Volver a {org.name}
        </Link>
        <h1 className="font-display mt-4 text-3xl font-bold">Política de tratamiento de datos personales</h1>
        <div className="mt-6 flex flex-col gap-2">
          {blocks.map((block, index) =>
            block.type === "heading" ? (
              <h2 key={index} className="font-display mt-4 text-xl font-bold">
                {block.text}
              </h2>
            ) : (
              <p key={index} className="pub-muted">
                {block.text}
              </p>
            )
          )}
        </div>
        {doc.updatedAt && <p className="pub-muted mt-8 text-xs">Versión {doc.version} · actualizada el {formatDate(doc.updatedAt)}</p>}
      </main>
    </PublicShell>
  );
}
