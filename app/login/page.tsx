import { getPublicOrganization } from "@/lib/public-data";
import { LoginForm } from "@/components/login-form";

// El personal entra solo con usuario y contraseña (el sistema sabe de qué
// barbería es). El enlace /login?barberia=su-enlace solo pone la marca de la
// barbería y permite entrar a sus clientes. No se lista ninguna barbería.
export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

  const slug = (first(params.barberia) ?? "").toLowerCase();
  let barberia: { name: string; slug: string; logoUrl: string | null } | null = null;
  if (slug && /^[a-z0-9-]{2,60}$/.test(slug)) {
    // Entiende también los enlaces anteriores de una barbería que cambió el suyo.
    const data = await getPublicOrganization(slug);
    if (data && data.is_active) barberia = { name: data.name, slug: data.slug, logoUrl: data.logo_url };
  }

  return (
    <LoginForm barberia={barberia} />
  );
}
