import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PublicShell } from "@/components/publico/shell";
import { defaultPrivacy } from "@/lib/legal-templates";
import { getAgendaSettings, getPublicOrganization, getPublicSedes } from "@/lib/public-data";

export const metadata: Metadata = { title: "Política de tratamiento de datos" };

export default async function PrivacyPage({ params }: PageProps<"/[slug]/privacidad">) {
  const { slug } = await params;
  const org = await getPublicOrganization(slug.toLowerCase());
  if (!org || !org.is_active) notFound();

  const [sedes, settings] = await Promise.all([getPublicSedes(org.id), getAgendaSettings(org.id)]);
  const first = sedes[0];
  // Canal de contacto: el WhatsApp o teléfono de la primera sede.
  const contact = first?.whatsapp ?? first?.phone ?? "el WhatsApp de la barbería";

  const sections = defaultPrivacy({
    organizationName: org.name,
    toleranceMin: settings.tolerance_min,
    cancelLimitMin: settings.cancel_limit_min,
    contact,
  });

  return (
    <PublicShell themeColor={org.theme_color}>
      <main className="mx-auto max-w-2xl px-5 py-12">
        <Link href={`/${org.slug}`} className="pub-accent text-sm underline">← Volver a {org.name}</Link>
        <h1 className="font-display mt-4 text-3xl font-bold">Política de tratamiento de datos personales</h1>
        <div className="mt-6 flex flex-col gap-6">
          {sections.map((section) => (
            <section key={section.title}>
              <h2 className="font-display text-xl font-bold">{section.title}</h2>
              {section.body.map((paragraph) => (
                <p key={paragraph} className="pub-muted mt-2">{paragraph}</p>
              ))}
            </section>
          ))}
        </div>
      </main>
    </PublicShell>
  );
}
