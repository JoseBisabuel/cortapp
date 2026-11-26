import { NOVASTUDIO_CONTACT_URL } from "@/lib/whatsapp";

/** Pie de página obligatorio en todas las vistas (público y panel). */
export function BrandFooter({ className = "" }: { className?: string }) {
  return (
    <footer className={`py-4 text-center text-xs text-brand-muted ${className}`}>
      Desarrollado por{" "}
      <a
        href={NOVASTUDIO_CONTACT_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium underline-offset-2 hover:underline"
      >
        NovaStudio — Contáctanos
      </a>
    </footer>
  );
}
