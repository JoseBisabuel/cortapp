import { requireOwner } from "@/lib/permissions";
import { isPublicModuleEnabled } from "@/lib/public-modules";
import { createClient } from "@/lib/supabase/server";
import { GalleryGrid, GalleryUploadForm } from "@/components/pagina/gallery-manager";
import { PageNav } from "@/components/pagina/page-nav";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function GaleriaPage() {
  const owner = await requireOwner();
  const galleryOn = await isPublicModuleEnabled(owner.organization_id, "galeria");
  const supabase = await createClient();
  const { data: photos } = galleryOn
    ? await supabase.from("gallery_photos").select("id, url, caption, category").eq("organization_id", owner.organization_id).order("sort_order").order("created_at", { ascending: false })
    : { data: [] };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-brand-ink">Mi página</h1>
        <p className="text-sm text-brand-muted">Fotos del local, de tus trabajos y de tus productos. Hasta 60.</p>
      </div>
      <PageNav active="galeria" />

      {!galleryOn ? (
        <p className="rounded-[var(--radius-brand-md)] border border-dashed border-brand-border bg-white p-6 text-center text-sm text-brand-muted">
          La galería es un módulo adicional. Pídele a NovaStudio que la active.
        </p>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Agregar fotos</CardTitle>
            </CardHeader>
            <CardContent>
              <GalleryUploadForm organizationId={owner.organization_id} />
            </CardContent>
          </Card>
          {(photos ?? []).length > 0 ? (
            <GalleryGrid photos={photos ?? []} />
          ) : (
            <p className="text-center text-sm text-brand-muted">Aún no hay fotos en la galería.</p>
          )}
        </>
      )}
    </div>
  );
}
