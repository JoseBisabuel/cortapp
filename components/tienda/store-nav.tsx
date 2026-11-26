import Link from "next/link";

const TABS = [
  { href: "/dashboard/tienda", label: "Productos", key: "productos" },
  { href: "/dashboard/tienda/categorias", label: "Categorías", key: "categorias" },
  { href: "/dashboard/tienda/pedidos", label: "Pedidos", key: "pedidos" },
] as const;

/** Pestañas de la sección Tienda del panel. */
export function StoreNav({ active, newOrders = 0 }: { active: (typeof TABS)[number]["key"]; newOrders?: number }) {
  return (
    <nav aria-label="Secciones de la tienda" className="flex gap-1 border-b border-brand-border">
      {TABS.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.key === active ? "page" : undefined}
          className={`-mb-px inline-flex items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium ${
            tab.key === active
              ? "border-brand text-brand-ink"
              : "border-transparent text-brand-muted hover:text-brand-ink"
          }`}
        >
          {tab.label}
          {tab.key === "pedidos" && newOrders > 0 && (
            <span className="rounded-full bg-brand-danger px-1.5 text-xs font-semibold text-white">{newOrders}</span>
          )}
        </Link>
      ))}
    </nav>
  );
}
