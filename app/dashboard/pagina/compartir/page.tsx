import Link from "next/link";
import QRCode from "qrcode";
import { Download, MessageCircle, Printer } from "lucide-react";

import { getCurrentOrganization } from "@/lib/auth";
import { requireOwner } from "@/lib/permissions";
import { siteOrigin } from "@/lib/site-origin";
import { CopyLink } from "@/components/pagina/copy-link";
import { PageNav } from "@/components/pagina/page-nav";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function CompartirPage() {
  const owner = await requireOwner();
  const org = await getCurrentOrganization(owner.organization_id);
  const url = `${await siteOrigin()}/${org?.slug ?? ""}`;
  const qr = await QRCode.toDataURL(url, { width: 1024, margin: 2, errorCorrectionLevel: "M" });
  const shareText = `Reserva tu turno en ${org?.name ?? "la barbería"}: ${url}`;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-brand-ink">Mi página</h1>
        <p className="text-sm text-brand-muted">Comparte tu enlace para que te reserven sin llamarte.</p>
      </div>
      <PageNav active="compartir" />

      <Card>
        <CardHeader>
          <CardTitle>Tu enlace</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <p className="break-all rounded-[var(--radius-brand-sm)] bg-black/5 px-3 py-2 font-mono text-sm text-brand-ink">{url}</p>
          <div className="flex flex-wrap gap-2">
            <CopyLink url={url} />
            <Button asChild variant="outline">
              <a href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer">
                <MessageCircle aria-hidden="true" />
                Compartir por WhatsApp
              </a>
            </Button>
          </div>
          <p className="text-xs text-brand-muted">
            Ideas: ponlo en la biografía de Instagram y TikTok, en tu estado de WhatsApp y en Google Maps.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Código QR</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-start gap-4 sm:flex-row">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt={`Código QR de ${url}`} width={220} height={220} className="rounded-[var(--radius-brand-sm)] border border-brand-border" />
          <div className="flex flex-col gap-3">
            <p className="text-sm text-brand-muted">
              Al escanearlo con la cámara del celular se abre tu página para reservar. Pégalo en el espejo, la caja o la vidriera.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <a href={qr} download={`qr-${org?.slug ?? "barberia"}.png`}>
                  <Download aria-hidden="true" />
                  Descargar QR
                </a>
              </Button>
              <Button asChild variant="outline">
                <Link href="/dashboard/pagina/cartel">
                  <Printer aria-hidden="true" />
                  Cartel para imprimir
                </Link>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Así se ve al compartir el enlace</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/${org?.slug}/opengraph-image`} alt="Vista previa del enlace" className="w-full max-w-lg rounded-[var(--radius-brand-md)] border border-brand-border" />
          <p className="text-xs text-brand-muted">
            Usa el nombre, el eslogan y el color de tu barbería (se cambian en Mi barbería). WhatsApp puede tardar en mostrar la
            versión nueva.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
