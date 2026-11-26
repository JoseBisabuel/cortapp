import Link from "next/link";
import { ExternalLink, Megaphone } from "lucide-react";

import { getCurrentOrganization } from "@/lib/auth";
import { getClosedToday } from "@/lib/content-data";
import { formatDateTime, isoToLocalInput } from "@/lib/dates";
import { nowMs } from "@/lib/clock";
import { requireOwner } from "@/lib/permissions";
import { isPublicModuleEnabled } from "@/lib/public-modules";
import { createClient } from "@/lib/supabase/server";
import { AnnouncementForm } from "@/components/pagina/announcement-form";
import { CloseToday } from "@/components/pagina/close-today";
import { PageNav } from "@/components/pagina/page-nav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const KIND_LABEL = { aviso: "Aviso", promo: "Promoción", importante: "Importante" } as const;

export default async function MiPaginaAvisosPage() {
  const owner = await requireOwner();
  const supabase = await createClient();
  const [org, newsOn, closedReason, { data: announcements }] = await Promise.all([
    getCurrentOrganization(owner.organization_id),
    isPublicModuleEnabled(owner.organization_id, "noticias"),
    getClosedToday(owner.organization_id),
    supabase.from("announcements").select("*").eq("organization_id", owner.organization_id).order("starts_at", { ascending: false }),
  ]);
  const now = new Date(nowMs()).toISOString();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">Mi página</h1>
          <p className="text-sm text-brand-muted">Lo que ven tus clientes en tu página pública.</p>
        </div>
        {org && (
          <Button asChild variant="outline">
            <Link href={`/${org.slug}`} target="_blank">
              <ExternalLink aria-hidden="true" />
              Ver mi página
            </Link>
          </Button>
        )}
      </div>
      <PageNav active="avisos" />

      <Card>
        <CardHeader>
          <CardTitle>¿Hoy no abres?</CardTitle>
        </CardHeader>
        <CardContent>
          <CloseToday closed={Boolean(closedReason)} />
        </CardContent>
      </Card>

      {!newsOn ? (
        <p className="rounded-[var(--radius-brand-md)] border border-dashed border-brand-border bg-white p-6 text-center text-sm text-brand-muted">
          Los avisos y promociones son un módulo adicional. Pídele a NovaStudio que active «Noticias y avisos».
        </p>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Nuevo aviso o promoción</CardTitle>
            </CardHeader>
            <CardContent>
              <AnnouncementForm organizationId={owner.organization_id} />
            </CardContent>
          </Card>

          {(announcements ?? []).length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-[var(--radius-brand-md)] border border-dashed border-brand-border bg-white p-8 text-center text-sm text-brand-muted">
              <Megaphone className="h-8 w-8" aria-hidden="true" />
              Aún no publicaste avisos.
            </div>
          ) : (
            <ul className="flex flex-col gap-3">
              {(announcements ?? []).map((a) => {
                const live = a.is_active && a.starts_at <= now && (!a.ends_at || a.ends_at > now);
                return (
                  <li key={a.id}>
                    <Card>
                      <CardContent className="p-4">
                        <details>
                          <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2">
                            <span className="min-w-0">
                              <span className="block truncate font-medium text-brand-ink">{a.title}</span>
                              <span className="block text-xs text-brand-muted">
                                Desde {formatDateTime(a.starts_at)}
                                {a.ends_at ? ` hasta ${formatDateTime(a.ends_at)}` : ""}
                              </span>
                            </span>
                            <span className="flex gap-1">
                              <Badge variant="outline">{KIND_LABEL[a.kind]}</Badge>
                              <Badge variant={live ? "success" : "muted"}>{live ? "Visible" : "Oculto"}</Badge>
                            </span>
                          </summary>
                          <div className="mt-4 border-t border-brand-border pt-4">
                            <AnnouncementForm
                              organizationId={owner.organization_id}
                              announcement={{
                                id: a.id,
                                title: a.title,
                                body: a.body,
                                kind: a.kind,
                                imageUrl: a.image_url,
                                startsAt: isoToLocalInput(a.starts_at),
                                endsAt: a.ends_at ? isoToLocalInput(a.ends_at) : "",
                                isActive: a.is_active,
                              }}
                            />
                          </div>
                        </details>
                      </CardContent>
                    </Card>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
