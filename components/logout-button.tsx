"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

export function LogoutButton({ className = "", redirectTo = "/login" }: { className?: string; redirectTo?: string }) {
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace(redirectTo);
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={logout}
      className={`inline-flex items-center gap-2 rounded-[var(--radius-brand-sm)] px-2 py-1 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${className}`}
    >
      <LogOut className="h-4 w-4" aria-hidden="true" />
      Salir
    </button>
  );
}
