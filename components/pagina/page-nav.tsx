import Link from "next/link";

const TABS = [
  { href: "/dashboard/pagina", label: "Avisos", key: "avisos" },
  { href: "/dashboard/pagina/galeria", label: "Galería", key: "galeria" },
  { href: "/dashboard/pagina/textos", label: "Reglas y datos", key: "textos" },
  { href: "/dashboard/pagina/compartir", label: "Compartir y QR", key: "compartir" },
] as const;

/** Pestañas de la sección "Mi página". */
export function PageNav({ active }: { active: (typeof TABS)[number]["key"] }) {
  return (
    <nav aria-label="Secciones de mi página" className="flex gap-1 overflow-x-auto border-b border-brand-border">
      {TABS.map((tab) => (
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
