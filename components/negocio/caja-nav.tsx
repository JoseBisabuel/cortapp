import Link from "next/link";

/** Pestañas de la sección Caja. */
export function CajaNav({ active, showExpenses }: { active: "ventas" | "cierre" | "gastos"; showExpenses: boolean }) {
  const tabs = [
    { href: "/dashboard/caja", label: "Ventas", key: "ventas" },
    { href: "/dashboard/caja/cierre", label: "Cierre de caja", key: "cierre" },
    ...(showExpenses ? [{ href: "/dashboard/caja/gastos", label: "Gastos", key: "gastos" }] : []),
  ];
  return (
    <nav aria-label="Secciones de la caja" className="flex gap-1 overflow-x-auto border-b border-brand-border">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.key === active ? "page" : undefined}
          className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium ${
            tab.key === active ? "border-brand text-brand-ink" : "border-transparent text-brand-muted hover:text-brand-ink"
          }`}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
