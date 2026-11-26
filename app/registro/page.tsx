import { redirect } from "next/navigation";

// El registro de clientes vive en la página de cada barbería: /<enlace>/registro.
export default async function RegistroPage({ searchParams }: PageProps<"/registro">) {
  const params = await searchParams;
  const slug = Array.isArray(params.barberia) ? params.barberia[0] : params.barberia;
  redirect(slug && /^[a-z0-9-]{2,60}$/.test(slug) ? `/${slug}/registro` : "/login");
}
