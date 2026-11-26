import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";

import { getCurrentOrganization, requireProfile } from "@/lib/auth";
import { BrandFooter } from "@/components/brand-footer";
import { BrandLogo } from "@/components/brand-logo";
import { LogoutButton } from "@/components/logout-button";
import { DashboardNav } from "@/components/dashboard-nav";
import { LiveAlerts } from "@/components/agenda/live-alerts";
import { getEnabledModuleKeys, MODULE_KEYS } from "@/lib/modules";
import { DEFAULT_THEME_COLOR, isHexColor, readableInk } from "@/lib/theme";

const ROLE_LABEL = {
  owner: "Dueño",
  admin_sede: "Administrador de sede",
  barbero: "Barbero",
} as const;

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile();
  if (profile.role === "super_admin") redirect("/superadmin");
  if (!profile.organization_id) redirect("/login");
  // Los clientes no usan el panel del personal: van a su cuenta.
  if (profile.role === "cliente") {
    const clientOrg = await getCurrentOrganization(profile.organization_id);
    redirect(clientOrg ? `/${clientOrg.slug}/mi-cuenta` : "/login");
  }

  const [org, modules] = await Promise.all([
    getCurrentOrganization(profile.organization_id),
    getEnabledModuleKeys(profile.organization_id),
  ]);
  const hasStore = modules.has(MODULE_KEYS.TIENDA);
  const hasSales = modules.has(MODULE_KEYS.INVENTARIO_VENTAS);
  const hasReports = modules.has(MODULE_KEYS.GASTOS_INFORMES);
  const canSeeActivity = profile.role === "owner" || profile.role === "admin_sede";
  const isOwner = profile.role === "owner";
  const isBarbero = profile.role === "barbero";
  // Menú según el rol: el barbero ve su inicio y su agenda.
  const links: { href: string; label: string }[] = [
    { href: "/dashboard", label: "Inicio" },
    ...(isOwner || isBarbero ? [{ href: "/dashboard/agenda", label: "Agenda" }] : []),
    ...(isOwner && hasSales ? [{ href: "/dashboard/caja", label: "Caja" }] : []),
    ...(isOwner ? [{ href: "/dashboard/clientes", label: "Clientes" }] : []),
    ...(isOwner && hasStore ? [{ href: "/dashboard/tienda", label: "Tienda" }] : []),
    ...(isOwner ? [{ href: "/dashboard/pagina", label: "Mi página" }] : []),
    ...(isOwner ? [{ href: "/dashboard/barberia", label: "Mi barbería" }] : []),
    ...(canSeeActivity
      ? [
          { href: "/dashboard/sedes", label: "Mi sede" },
          { href: "/dashboard/servicios", label: "Servicios" },
          { href: "/dashboard/barberos", label: "Barberos" },
        ]
      : []),
    ...(isOwner && hasReports ? [{ href: "/dashboard/informes", label: "Informes" }] : []),
    ...(isOwner ? [{ href: "/dashboard/modulos", label: "Módulos" }] : []),
    ...(canSeeActivity ? [{ href: "/dashboard/actividad", label: "Actividad" }] : []),
  ];

  // El dueño elige el color de su barbería: se aplica a todo el panel.
  const color = isHexColor(org?.theme_color) ? org.theme_color : DEFAULT_THEME_COLOR;
  const themeStyle = {
    "--color-primary": color,
    "--color-primary-dark": `color-mix(in srgb, ${color} 78%, black)`,
    "--on-brand": readableInk(color),
  } as React.CSSProperties;

  return (
    <div className="flex min-h-screen flex-col" style={themeStyle}>
      <header className="border-b-4 border-brand bg-brand-ink text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 md:px-8">
          <Link href="/dashboard" className="flex min-w-0 items-center gap-3">
            {org?.logo_url ? (
              <Image src={org.logo_url} alt={`Logo de ${org.name}`} width={40} height={40} className="h-10 w-10 shrink-0 rounded-full border border-white/20 object-cover" />
            ) : (
              <BrandLogo size={36} />
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{org?.name ?? "CortApp"}</p>
              <p className="truncate text-xs text-white/60">
                {profile.full_name} · {ROLE_LABEL[profile.role as keyof typeof ROLE_LABEL]}
              </p>
            </div>
          </Link>
          <div className="flex shrink-0 items-center gap-1">
            {(isOwner || isBarbero) && (
              <LiveAlerts organizationId={profile.organization_id} isOwner={isOwner} hasStore={hasStore} />
            )}
            <LogoutButton className="text-white/80 hover:text-white" />
          </div>
        </div>
        <DashboardNav links={links} />
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 md:px-8">{children}</main>
      <BrandFooter />
    </div>
  );
}
