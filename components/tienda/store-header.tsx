import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Scissors } from "lucide-react";

/** Encabezado compacto de las páginas de la tienda. */
export function StoreHeader({
  slug,
  name,
  logoUrl,
  backHref,
  backLabel,
}: {
  slug: string;
  name: string;
  logoUrl: string | null;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <header className="border-b border-[var(--pub-line)]">
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-5 py-3">
        <Link href={`/${slug}`} className="flex min-w-0 items-center gap-3">
          {logoUrl ? (
            <Image src={logoUrl} alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-full border border-[var(--accent)] object-cover" />
          ) : (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--accent)]">
              <Scissors className="pub-accent h-5 w-5" aria-hidden="true" />
            </span>
          )}
          <span className="truncate font-display text-lg font-bold">{name}</span>
        </Link>
        {backHref && (
          <Link href={backHref} className="pub-muted inline-flex shrink-0 items-center gap-1 text-sm hover:text-[var(--pub-text)]">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {backLabel}
          </Link>
        )}
      </div>
    </header>
  );
}
