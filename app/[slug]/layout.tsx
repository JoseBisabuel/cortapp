import { CartProvider } from "@/components/tienda/cart";

/** Todas las páginas públicas de una barbería comparten su carrito. */
export default async function PublicBarberiaLayout({ children, params }: LayoutProps<"/[slug]">) {
  const { slug } = await params;
  return <CartProvider slug={slug.toLowerCase()}>{children}</CartProvider>;
}
