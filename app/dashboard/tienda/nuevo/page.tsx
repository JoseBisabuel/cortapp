import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { getCurrentOrganization } from "@/lib/auth";
import { requireStorePage } from "@/lib/store-admin";
import { createClient } from "@/lib/supabase/server";
import { ProductForm } from "@/components/tienda/product-form";
import { Card, CardContent } from "@/components/ui/card";

export default async function NuevoProductoPage() {
  const profile = await requireStorePage();
  const supabase = await createClient();
  const [org, { count }, { data: categories }] = await Promise.all([
    getCurrentOrganization(profile.organization_id),
    supabase.from("products").select("id", { count: "exact", head: true }).eq("organization_id", profile.organization_id),
    supabase.from("product_categories").select("id, name").order("sort_order").order("name"),
  ]);
  const full = org?.max_productos != null && (count ?? 0) >= org.max_productos;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <Link href="/dashboard/tienda" className="inline-flex items-center gap-1 text-sm text-brand-muted hover:text-brand-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Volver a la tienda
      </Link>
      <h1 className="font-display text-2xl font-bold text-brand-ink">Nuevo producto</h1>
      {full ? (
        <p role="alert" className="rounded-[var(--radius-brand-md)] bg-brand-danger/10 p-4 text-sm text-brand-danger">
          Alcanzaste el máximo de productos de tu plan. Contacta a NovaStudio para ampliarlo.
        </p>
      ) : (
        <Card>
          <CardContent className="p-5">
            <ProductForm organizationId={profile.organization_id} categories={categories ?? []} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
