import Link from "next/link";
import QRCode from "qrcode";
import { ArrowLeft } from "lucide-react";

import { getCurrentOrganization } from "@/lib/auth";
import { requireOwner } from "@/lib/permissions";
import { siteOrigin } from "@/lib/site-origin";
import { DEFAULT_THEME_COLOR, isHexColor } from "@/lib/theme";
import { PrintButton } from "@/components/pagina/print-button";

/** Cartel A4 con el QR para imprimir y pegar en el local. */
export default async function CartelPage() {
  const owner = await requireOwner();
  const org = await getCurrentOrganization(owner.organization_id);
  const url = `${await siteOrigin()}/${org?.slug ?? ""}`;
  const qr = await QRCode.toDataURL(url, { width: 1200, margin: 1, errorCorrectionLevel: "M" });
  const accent = isHexColor(org?.theme_color) ? org.theme_color : DEFAULT_THEME_COLOR;

  return (
    <div className="flex flex-col gap-4">
      <style>{`
        @page { size: A4 portrait; margin: 0; }
        @media print {
          html, body { background: #fff !important; }
          body * { visibility: hidden; }
          .poster, .poster * { visibility: visible; }
          .poster { position: absolute; inset: 0; width: 210mm; height: 297mm; margin: 0 !important; border: none !important; box-shadow: none !important; }
          .no-print { display: none !important; }
          * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link href="/dashboard/pagina/compartir" className="inline-flex items-center gap-1 text-sm text-brand-muted hover:text-brand-ink">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Volver
        </Link>
        <PrintButton />
      </div>
      <p className="no-print text-sm text-brand-muted">Se imprime en hoja A4. También puedes elegir «Guardar como PDF» al imprimir.</p>

      <div
        className="poster mx-auto flex aspect-[210/297] w-full max-w-[560px] flex-col items-center justify-between overflow-hidden rounded-[var(--radius-brand-md)] border border-brand-border bg-white p-[6%] text-center shadow-lg"
        style={{ borderTop: `14px solid ${accent}` }}
      >
        <div className="flex flex-col items-center gap-3">
          {org?.logo_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={org.logo_url} alt="" className="h-[16%] max-h-28 w-auto rounded-full object-cover" />
          )}
          <h1 className="font-display text-[clamp(1.6rem,5vw,2.6rem)] font-bold leading-tight text-[#14110f]">{org?.name}</h1>
          {org?.tagline && <p className="text-base text-[#6f655b]">{org.tagline}</p>}
        </div>
        <div className="flex flex-col items-center gap-3">
          <p className="font-display text-[clamp(1.4rem,4.5vw,2.2rem)] font-bold text-[#14110f]">Escanea y agenda tu corte</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt={`Código QR de ${url}`} className="aspect-square w-[62%] max-w-[300px]" />
          <p className="text-sm text-[#6f655b]">Apunta la cámara de tu celular al código</p>
        </div>
        <div className="flex flex-col items-center gap-1">
          <p className="break-all font-mono text-sm text-[#14110f]">{url.replace(/^https?:\/\//, "")}</p>
          <p className="text-xs text-[#6f655b]">Reserva en línea · sin esperar respuesta</p>
        </div>
      </div>
    </div>
  );
}
