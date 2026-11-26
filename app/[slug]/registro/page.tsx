import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { getClientSession } from "@/lib/client-session";
import { getPublicOrganization } from "@/lib/public-data";
import { PublicShell } from "@/components/publico/shell";
import { RegisterForm } from "@/components/clientes/register-form";
import { StoreHeader } from "@/components/tienda/store-header";

export const metadata: Metadata = { title: "Crear cuenta", robots: { index: false } };

export default async function RegistroClientePage({ params }: PageProps<"/[slug]/registro">) {
  const { slug } = await params;
  const org = await getPublicOrganization(slug.toLowerCase());
  if (!org || !org.is_active) notFound();
  if (await getClientSession(org.id)) redirect(`/${org.slug}/mi-cuenta`);

  return (
    <PublicShell themeColor={org.theme_color}>
      <StoreHeader slug={org.slug} name={org.name} logoUrl={org.logo_url} backHref={`/${org.slug}`} backLabel="Inicio" />
      <main className="mx-auto flex max-w-md flex-col gap-6 px-5 py-8">
        <div>
          <h1 className="font-display text-3xl font-bold">Crea tu cuenta</h1>
          <p className="pub-muted mt-1 text-sm">
            Reserva más rápido, mira tus citas y suma sellos para tus premios en {org.name}.
          </p>
        </div>
        <RegisterForm slug={org.slug} turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || null} />
      </main>
    </PublicShell>
  );
}
