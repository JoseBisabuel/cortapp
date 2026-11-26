import Link from "next/link";

import { requireRole } from "@/lib/auth";
import { BrandFooter } from "@/components/brand-footer";
import { BrandLogo } from "@/components/brand-logo";
import { LogoutButton } from "@/components/logout-button";

export default async function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireRole("super_admin");

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center justify-between bg-brand-ink px-4 py-3 text-white md:px-8">
        <Link href="/superadmin" className="flex items-center gap-3">
          <BrandLogo size={36} />
          <div>
            <p className="text-sm font-semibold">CortApp — NovaStudio</p>
            <p className="text-xs text-white/60">{profile.full_name}</p>
          </div>
        </Link>
        <LogoutButton className="text-white/80 hover:text-white" />
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 md:px-8">{children}</main>
      <BrandFooter />
    </div>
  );
}
