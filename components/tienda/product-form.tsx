"use client";

import * as React from "react";
import { useActionState } from "react";
import { Loader2 } from "lucide-react";

import { deleteProduct, saveProduct } from "@/lib/actions/tienda";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox, Field, FormMessage, SubmitButton, TextArea, selectClass } from "@/components/form-bits";
import { MultiImageUploader } from "@/components/multi-image-uploader";

interface ProductFormProps {
  organizationId: string;
  categories: { id: string; name: string }[];
  product?: {
    id: string;
    name: string;
    description: string | null;
    price: number;
    category_id: string | null;
    photos: string[];
    is_available: boolean;
    is_featured: boolean;
    track_stock: boolean;
    stock: number | null;
    sort_order: number;
  };
}

export function ProductForm({ organizationId, categories, product }: ProductFormProps) {
  const [state, action, pending] = useActionState(saveProduct.bind(null, product?.id ?? null), undefined);
  const [trackStock, setTrackStock] = React.useState(product?.track_stock ?? false);
  const [deleting, startTransition] = React.useTransition();
  const [deleteError, setDeleteError] = React.useState<string | null>(null);

  function remove() {
    if (!product) return;
    if (!window.confirm(`¿Eliminar «${product.name}»? Sale de la tienda; los pedidos anteriores lo conservan.`)) return;
    setDeleteError(null);
    startTransition(async () => {
      const result = await deleteProduct(product.id);
      if (result?.error) setDeleteError(result.error);
    });
  }

  return (
    <form action={action} className="flex flex-col gap-5">
      <Field
        id="name"
        label="Nombre del producto"
        defaultValue={product?.name ?? ""}
        required
        maxLength={100}
        placeholder="Máquina de corte inalámbrica"
      />
      <TextArea
        id="description"
        label="Descripción"
        defaultValue={product?.description ?? ""}
        maxLength={1000}
        rows={4}
        help="Marca, modelo, qué incluye, garantía... Máximo 1000 caracteres."
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          id="price"
          label="Precio (ARS)"
          type="number"
          min={0}
          step={1}
          defaultValue={product?.price ?? ""}
          required
          inputMode="numeric"
          help="En pesos, sin puntos ni decimales."
        />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="categoryId">Categoría</Label>
          <select id="categoryId" name="categoryId" defaultValue={product?.category_id ?? ""} className={selectClass}>
            <option value="">Sin categoría</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {categories.length === 0 && (
            <p className="text-xs text-brand-muted">Crea categorías en «Categorías» para ordenar tu tienda.</p>
          )}
        </div>
      </div>

      <MultiImageUploader
        name="photos"
        label="Fotos"
        max={2}
        help="Hasta 2. La primera es la principal; usa las flechas para cambiar el orden."
        organizationId={organizationId}
        folder="productos"
        initialUrls={product?.photos ?? []}
      />

      <fieldset className="flex flex-col gap-3 rounded-[var(--radius-brand-sm)] border border-brand-border p-4">
        <legend className="px-1 text-sm font-medium text-brand-ink">Disponibilidad</legend>
        <Checkbox id="isAvailable" name="isAvailable" label="Disponible para la venta" defaultChecked={product?.is_available ?? true} />
        <Checkbox
          id="isFeatured"
          name="isFeatured"
          label="Destacado (aparece en la portada de tu página)"
          defaultChecked={product?.is_featured ?? false}
        />
        <Checkbox
          id="trackStock"
          name="trackStock"
          label="Controlar unidades en stock"
          checked={trackStock}
          onChange={(event) => setTrackStock(event.target.checked)}
        />
        {trackStock && (
          <Field
            id="stock"
            label="Unidades disponibles"
            type="number"
            min={0}
            step={1}
            defaultValue={product?.stock ?? ""}
            required
            inputMode="numeric"
            help="Se descuentan solas con cada pedido. En 0, el producto aparece agotado."
          />
        )}
      </fieldset>

      <Field
        id="sortOrder"
        label="Orden"
        type="number"
        min={0}
        max={9999}
        defaultValue={product?.sort_order ?? 0}
        help="Los números más bajos aparecen primero."
        className="max-w-48"
      />

      <FormMessage state={state} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SubmitButton pending={pending}>{product ? "Guardar" : "Crear producto"}</SubmitButton>
        {product && (
          <Button type="button" variant="destructive" onClick={remove} disabled={deleting}>
            {deleting && <Loader2 className="animate-spin" aria-hidden="true" />}
            Eliminar producto
          </Button>
        )}
      </div>
      {deleteError && (
        <p role="alert" className="text-sm text-brand-danger">
          {deleteError}
        </p>
      )}
    </form>
  );
}
