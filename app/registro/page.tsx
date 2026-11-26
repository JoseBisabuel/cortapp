import Link from "next/link";

import { BrandFooter } from "@/components/brand-footer";
import { BrandLogo } from "@/components/brand-logo";

// Marcador de posición: el registro de clientes (usuario + celular como
// contraseña, consentimiento de datos, aviso al admin) se construye en la
// Fase 5 junto con la fidelización.
export default function RegistroPage() {
  return (
    <main className="login-bg flex min-h-screen flex-col items-center justify-center px-6 text-center text-white">
      <BrandLogo size={64} />
      <h1 className="font-display mt-6 text-2xl font-bold">Registro de clientes</h1>
      <p className="mt-2 max-w-sm text-white/70">
        El registro estará disponible muy pronto. Mientras tanto, pide tu cita sin registrarte o
        escríbele a la barbería.
      </p>
      <Link href="/login" className="mt-6 text-sm text-brand underline">
        Volver a ingresar
      </Link>
      <div className="absolute inset-x-0 bottom-0">
        <BrandFooter className="text-white/50 [&_a]:text-white/80" />
      </div>
    </main>
  );
}
