"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface NavLink {
  href: string;
  label: string;
}

/** La sección activa es la de prefijo más largo ("/dashboard" solo si es exacto). */
function activeHref(pathname: string, links: NavLink[]): string | null {
  let best: string | null = null;
  for (const link of links) {
    const match =
      link.href === "/dashboard" ? pathname === "/dashboard" : pathname === link.href || pathname.startsWith(`${link.href}/`);
    if (match && (!best || link.href.length > best.length)) best = link.href;
  }
  return best;
}

/**
 * Menú del panel. Un indicador se desliza hasta la sección donde estás y en
 * el celular el menú se desplaza solo para que se vea.
 */
export function DashboardNav({ links }: { links: NavLink[] }) {
  const pathname = usePathname();
  const current = activeHref(pathname, links);
  const navRef = React.useRef<HTMLElement>(null);
  const itemRefs = React.useRef(new Map<string, HTMLAnchorElement>());
  const [indicator, setIndicator] = React.useState<{ left: number; width: number } | null>(null);

  React.useLayoutEffect(() => {
    function place() {
      const el = current ? itemRefs.current.get(current) : null;
      if (!el) {
        setIndicator(null);
        return;
      }
      setIndicator({ left: el.offsetLeft, width: el.offsetWidth });
      el.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
    }
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [current]);

  return (
    <nav
      ref={navRef}
      aria-label="Principal"
      className="relative mx-auto flex max-w-5xl gap-1 overflow-x-auto px-4 pb-2 text-sm [scrollbar-width:none] md:px-8"
    >
      {indicator && (
        <span
          aria-hidden="true"
          className="nav-indicator pointer-events-none absolute bottom-2 top-0 rounded-md bg-white/12"
          style={{ left: indicator.left, width: indicator.width }}
        >
          <span className="absolute inset-x-3 -bottom-[3px] h-[3px] rounded-full bg-brand" />
        </span>
      )}
      {links.map((link) => {
        const isActive = link.href === current;
        return (
          <Link
            key={link.href}
            href={link.href}
            ref={(el) => {
              if (el) itemRefs.current.set(link.href, el);
              else itemRefs.current.delete(link.href);
            }}
            aria-current={isActive ? "page" : undefined}
            className={`relative z-10 whitespace-nowrap rounded-md px-3 py-1.5 transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
              isActive ? "font-semibold text-white" : "text-white/70 hover:text-white"
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
