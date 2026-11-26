import { redirect } from "next/navigation";

// La tienda es la portada de la barbería: /<enlace>. Esta dirección vieja
// sigue funcionando y lleva allí (con la categoría, si venía).
export default async function TiendaRedirect({ params, searchParams }: PageProps<"/[slug]/tienda">) {
  const { slug } = await params;
  const query = await searchParams;
  const categoria = Array.isArray(query.categoria) ? query.categoria[0] : query.categoria;
  const valid = typeof categoria === "string" && /^[0-9a-z-]{2,40}$/i.test(categoria);
  redirect(valid ? `/${slug}?categoria=${categoria}#tienda` : `/${slug}#tienda`);
}
