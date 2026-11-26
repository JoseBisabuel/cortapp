import Link from "next/link";

import { getCurrentOrganization } from "@/lib/auth";
import { formatDateTime } from "@/lib/dates";
import { getLegalDocument } from "@/lib/legal";
import { requireOwner } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { LegalEditor } from "@/components/pagina/legal-editor";
import { PageNav } from "@/components/pagina/page-nav";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function TextosLegalesPage() {
  const owner = await requireOwner();
  const org = await getCurrentOrganization(owner.organization_id);
  const supabase = await createClient();
  const [rules, privacy, { data: history }] = await Promise.all([
    getLegalDocument(owner.organization_id, org?.name ?? "", "reglas"),
    getLegalDocument(owner.organization_id, org?.name ?? "", "privacidad"),
    supabase.from("legal_documents").select("id, kind, version, created_at").eq("organization_id", owner.organization_id).order("created_at", { ascending: false }).limit(20),
  ]);

  const docs = [
    { kind: "reglas" as const, title: "Reglas de la barbería", doc: rules, href: `/${org?.slug}/reglas` },
    { kind: "privacidad" as const, title: "Política de tratamiento de datos", doc: privacy, href: `/${org?.slug}/privacidad` },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-brand-ink">Mi página</h1>
        <p className="text-sm text-brand-muted">
          Los clientes aceptan estos textos al reservar y al registrarse. Se guarda qué versión aceptó cada uno. Te recomendamos
          revisarlos con un asesor legal.
        </p>
      </div>
      <PageNav active="textos" />

      {docs.map(({ kind, title, doc, href }) => (
        <Card key={kind}>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle>{title}</CardTitle>
            <span className="text-xs text-brand-muted">
              {doc.version === 0 ? "Plantilla (sin cambios)" : `Versión ${doc.version} · ${formatDateTime(doc.updatedAt!)}`} ·{" "}
              <Link href={href} target="_blank" className="underline">
                ver publicada
              </Link>
            </span>
          </CardHeader>
          <CardContent>
            <LegalEditor kind={kind} content={doc.content} version={doc.version} />
          </CardContent>
        </Card>
      ))}

      {(history ?? []).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Historial de versiones</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col divide-y divide-brand-border text-sm">
              {(history ?? []).map((h) => (
                <li key={h.id} className="flex justify-between gap-3 py-2">
                  <span className="text-brand-ink">
                    {h.kind === "reglas" ? "Reglas" : "Política de datos"} · versión {h.version}
                  </span>
                  <span className="text-brand-muted">{formatDateTime(h.created_at)}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
