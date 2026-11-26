import { getCurrentOrganization } from "@/lib/auth";
import { requireOwner } from "@/lib/permissions";
import { DEFAULT_THEME_COLOR } from "@/lib/theme";
import { BrandForm } from "@/components/config/brand-form";
import { FiscalForm } from "@/components/config/fiscal-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { notFound } from "next/navigation";

export default async function BarberiaPage() {
  const profile = await requireOwner();
  const org = await getCurrentOrganization(profile.organization_id);
  if (!org) notFound();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-brand-ink">Mi barbería</h1>
        <p className="text-sm text-brand-muted">Nombre, colores, logo y redes que verán tus clientes.</p>
      </div>
      <Card>
        <CardContent className="p-5">
          <BrandForm
            organizationId={org.id}
            name={org.name}
            tagline={org.tagline}
            themeColor={org.theme_color ?? DEFAULT_THEME_COLOR}
            logoUrl={org.logo_url}
            coverUrl={org.cover_url}
            instagramUrl={org.instagram_url}
            tiktokUrl={org.tiktok_url}
            facebookUrl={org.facebook_url}
            whatsappTemplate={org.whatsapp_template}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Datos para comprobantes</CardTitle>
        </CardHeader>
        <CardContent>
          <FiscalForm
            legalName={org.legal_name}
            taxId={org.tax_id}
            iibb={org.iibb}
            ivaCondition={org.iva_condition}
            billingAddress={org.billing_address}
            activityStart={org.activity_start}
            pointOfSale={org.point_of_sale ?? 1}
            invoiceFooter={org.invoice_footer}
          />
        </CardContent>
      </Card>
    </div>
  );
}
