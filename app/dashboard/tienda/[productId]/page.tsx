import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { requireStorePage } from "@/lib/store-admin";
import { createClient } from "@/lib/supabase/server";
import { ProductForm } from "@/components/tienda/product-form";
import { Card, CardContent } from "@/components/ui/card";

export default async function EditarProductoPage({ params }: PageProps<"/dashboard/tienda/[productId]">) {
  const { productId } = await params;
  const profile = await requireStorePage();
  if (!/^[0-9a-f-]{36}$/i.test(productId)) notFound();

  const supabase = await createClient();
  const [{ data: product }, { data: categories }] = await Promise.all([
    supabase.from("products").select("*").eq("id", productId).eq("organization_id", profile.organization_id).maybeSingle(),
    supabase.from("product_categories").select("id, name").order("sort_order").order("name"),
  ]);
  if (!product) notFound();

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <Link href="/dashboard/tienda" className="inline-flex items-center gap-1 text-sm text-brand-muted hover:text-brand-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Volver a la tienda
      </Link>
      <h1 className="font-display text-2xl font-bold text-brand-ink">Editar producto</h1>
      <Card>
        <CardContent className="p-5">
          <ProductForm organizationId={profile.organization_id} categories={categories ?? []} product={product} />
        </CardContent>
      </Card>
    </div>
  );
}
