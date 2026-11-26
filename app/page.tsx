import Link from "next/link";

import { BrandFooter } from "@/components/brand-footer";
import { BrandLogo } from "@/components/brand-logo";

// La raíz solo presenta la marca: el perfil público de cada barbería vive en
// /<slug> (Fase 3 en adelante).
export default function HomePage() {
  return (
    <main className="login-bg flex min-h-screen flex-col items-center justify-center px-6 text-center text-white">
      <BrandLogo size={88} />
      <h1 className="font-display mt-6 text-4xl font-bold">CortApp</h1>
      <p className="mt-2 max-w-sm text-white/70">Agenda en línea y tarjeta digital para barberías.</p>
      <Link
        href="/login"
        className="mt-8 rounded-[var(--radius-brand-sm)] bg-brand px-6 py-3 text-sm font-semibold text-brand-ink hover:bg-brand-dark"
      >
        Ingresar al panel
      </Link>
      <div className="absolute inset-x-0 bottom-0">
        <BrandFooter className="text-white/50" />
      </div>
    </main>
  );
}
