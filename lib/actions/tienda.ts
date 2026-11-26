"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { logActivity } from "@/lib/activity";
import { friendlyDbError } from "@/lib/db-errors";
import { MODULE_KEYS, requireModule } from "@/lib/modules";
import { requireOwner } from "@/lib/permissions";
import { validImageUrl } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/actions/types";
import { orderCustomerSchema } from "@/lib/validations/fiscal";
import { categorySchema, orderStatusSchema, productSchema } from "@/lib/validations/tienda";

/**
 * Tienda virtual (panel del dueño). Cada acción comprueba el rol y que el
 * módulo esté contratado: ocultar el menú no basta.
 */
async function requireStoreOwner() {
  const profile = await requireOwner();
  await requireModule(profile.organization_id, MODULE_KEYS.TIENDA);
  return profile;
}

function revalidateStore() {
  revalidatePath("/dashboard/tienda");
  revalidatePath("/[slug]", "page");
  revalidatePath("/[slug]/tienda", "layout");
}

// ---------------------------------------------------------------- categorías

export async function createCategory(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const profile = await requireStoreOwner();
  const parsed = categorySchema.safeParse({ name: formData.get("name") ?? "" });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { count } = await supabase
    .from("product_categories")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", profile.organization_id);

  const { error } = await supabase.from("product_categories").insert({
    organization_id: profile.organization_id,
    name: parsed.data.name,
    sort_order: count ?? 0,
  });
  if (error) {
    return {
      error: friendlyDbError(error, "createCategory", "No se pudo crear la categoría", {
        "23505": "Ya tienes una categoría con ese nombre",
      }),
    };
  }

  await logActivity(profile, { action: "Creó una categoría de la tienda", entity: "categoria", details: parsed.data.name });
  revalidateStore();
  return { ok: true };
}

export async function renameCategory(categoryId: string, name: string): Promise<ActionResult> {
  const profile = await requireStoreOwner();
  const parsed = categorySchema.safeParse({ name });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { error } = await supabase
    .from("product_categories")
    .update({ name: parsed.data.name })
    .eq("id", categoryId)
    .eq("organization_id", profile.organization_id);
  if (error) {
    return {
      error: friendlyDbError(error, "renameCategory", "No se pudo cambiar el nombre", {
        "23505": "Ya tienes una categoría con ese nombre",
      }),
    };
  }

  await logActivity(profile, { action: "Renombró una categoría de la tienda", entity: "categoria", entityId: categoryId, details: parsed.data.name });
  revalidateStore();
  return { ok: true };
}

export async function moveCategory(categoryId: string, direction: "up" | "down"): Promise<ActionResult> {
  const profile = await requireStoreOwner();
  const supabase = await createClient();
  const { data: list } = await supabase
    .from("product_categories")
    .select("id, sort_order")
    .eq("organization_id", profile.organization_id)
    .order("sort_order")
    .order("name");
  const ids = (list ?? []).map((c) => c.id);
  const index = ids.indexOf(categoryId);
  const target = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || target < 0 || target >= ids.length) return { ok: true };

  [ids[index], ids[target]] = [ids[target], ids[index]];
  for (const [position, id] of ids.entries()) {
    await supabase.from("product_categories").update({ sort_order: position }).eq("id", id);
  }
  revalidateStore();
  return { ok: true };
}

export async function deleteCategory(categoryId: string): Promise<ActionResult> {
  const profile = await requireStoreOwner();
  const supabase = await createClient();
  const { data: category } = await supabase
    .from("product_categories")
    .select("name")
    .eq("id", categoryId)
    .eq("organization_id", profile.organization_id)
    .maybeSingle();
  if (!category) return { error: "Categoría no encontrada" };

  // Sus productos NO se borran: quedan sin categoría.
  const { error } = await supabase.from("product_categories").delete().eq("id", categoryId);
  if (error) return { error: friendlyDbError(error, "deleteCategory", "No se pudo eliminar la categoría") };

  await logActivity(profile, { action: "Eliminó una categoría de la tienda", entity: "categoria", entityId: categoryId, details: category.name });
  revalidateStore();
  return { ok: true };
}

// ----------------------------------------------------------------- productos

export async function saveProduct(
  productId: string | null,
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const profile = await requireStoreOwner();

  const parsed = productSchema.safeParse({
    name: formData.get("name") ?? "",
    description: formData.get("description") ?? "",
    price: formData.get("price") ?? "",
    categoryId: formData.get("categoryId") ?? "",
    isAvailable: formData.get("isAvailable") === "on",
    isFeatured: formData.get("isFeatured") === "on",
    trackStock: formData.get("trackStock") === "on",
    stock: String(formData.get("stock") ?? ""),
    sortOrder: formData.get("sortOrder") || 0,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const data = parsed.data;

  // Solo fotos de la carpeta de esta barbería, sin repetir, máximo 6.
  const photos = [
    ...new Set(
      formData
        .getAll("photos")
        .map((value) => validImageUrl(value, profile.organization_id))
        .filter((url): url is string => Boolean(url))
    ),
  ].slice(0, 6);

  const supabase = await createClient();

  if (data.categoryId) {
    const { data: category } = await supabase
      .from("product_categories")
      .select("id")
      .eq("id", data.categoryId)
      .eq("organization_id", profile.organization_id)
      .maybeSingle();
    if (!category) return { error: "Esa categoría no existe" };
  }

  const values = {
    name: data.name,
    description: data.description,
    price: data.price,
    category_id: data.categoryId,
    photos,
    is_available: data.isAvailable,
    is_featured: data.isFeatured,
    track_stock: data.trackStock,
    stock: data.trackStock ? data.stock : null,
    sort_order: data.sortOrder,
    updated_at: new Date().toISOString(),
  };

  let id = productId;
  if (productId) {
    const { error } = await supabase
      .from("products")
      .update(values)
      .eq("id", productId)
      .eq("organization_id", profile.organization_id);
    if (error) return { error: friendlyDbError(error, "saveProduct:update", "No se pudo guardar el producto") };
  } else {
    const { data: created, error } = await supabase
      .from("products")
      .insert({ ...values, organization_id: profile.organization_id })
      .select("id")
      .single();
    if (error || !created) return { error: friendlyDbError(error, "saveProduct:insert", "No se pudo crear el producto") };
    id = created.id;
  }

  await logActivity(profile, {
    action: productId ? "Actualizó un producto" : "Creó un producto",
    entity: "producto",
    entityId: id!,
    details: `${data.name} · $ ${data.price}`,
  });
  revalidateStore();
  if (!productId) redirect("/dashboard/tienda");
  return { ok: true };
}

export async function setProductAvailable(productId: string, available: boolean): Promise<ActionResult> {
  const profile = await requireStoreOwner();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .update({ is_available: available, updated_at: new Date().toISOString() })
    .eq("id", productId)
    .eq("organization_id", profile.organization_id)
    .select("name")
    .maybeSingle();
  if (error || !data) return { error: friendlyDbError(error, "setProductAvailable", "No se pudo actualizar el producto") };

  await logActivity(profile, {
    action: available ? "Marcó un producto como disponible" : "Marcó un producto como no disponible",
    entity: "producto",
    entityId: productId,
    details: data.name,
  });
  revalidateStore();
  return { ok: true };
}

export async function deleteProduct(productId: string): Promise<ActionResult> {
  const profile = await requireStoreOwner();
  const supabase = await createClient();
  const { data: product } = await supabase
    .from("products")
    .select("name")
    .eq("id", productId)
    .eq("organization_id", profile.organization_id)
    .maybeSingle();
  if (!product) return { error: "Producto no encontrado" };

  // Los pedidos anteriores conservan el nombre y el precio del producto.
  const { error } = await supabase.from("products").delete().eq("id", productId);
  if (error) return { error: friendlyDbError(error, "deleteProduct", "No se pudo eliminar el producto") };

  await logActivity(profile, { action: "Eliminó un producto", entity: "producto", entityId: productId, details: product.name });
  revalidateStore();
  redirect("/dashboard/tienda");
}

// ------------------------------------------------------------------- pedidos

export async function setOrderStatus(orderId: string, status: string): Promise<ActionResult> {
  const profile = await requireStoreOwner();
  const parsed = orderStatusSchema.safeParse(status);
  if (!parsed.success) return { error: "Estado inválido" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .update({ status: parsed.data, status_changed_by: profile.id, status_changed_at: new Date().toISOString() })
    .eq("id", orderId)
    .eq("organization_id", profile.organization_id)
    .select("number")
    .maybeSingle();
  if (error || !data) return { error: friendlyDbError(error, "setOrderStatus", "No se pudo cambiar el estado del pedido") };

  await logActivity(profile, {
    action: `Cambió un pedido a «${parsed.data}»`,
    entity: "pedido",
    entityId: orderId,
    details: `Pedido #${data.number}`,
  });
  revalidatePath("/dashboard/tienda/pedidos");
  revalidatePath(`/dashboard/tienda/pedidos/${orderId}`);
  revalidateStore();
  return { ok: true };
}

/** Datos del cliente para el comprobante (documento, IVA, domicilio). Opcionales. */
export async function updateOrderCustomer(
  orderId: string,
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const profile = await requireStoreOwner();
  const parsed = orderCustomerSchema.safeParse({
    docType: formData.get("docType") ?? "",
    doc: formData.get("doc") ?? "",
    ivaCondition: formData.get("ivaCondition") ?? "",
    address: formData.get("address") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .update({
      customer_doc_type: parsed.data.docType as "DNI" | "CUIT" | "CUIL" | null,
      customer_doc: parsed.data.doc,
      customer_iva_condition: parsed.data.ivaCondition,
      customer_address: parsed.data.address,
    })
    .eq("id", orderId)
    .eq("organization_id", profile.organization_id)
    .select("number")
    .maybeSingle();
  if (error || !data) return { error: friendlyDbError(error, "updateOrderCustomer", "No se pudieron guardar los datos del cliente") };

  await logActivity(profile, {
    action: "Completó datos del cliente para el comprobante",
    entity: "pedido",
    entityId: orderId,
    details: `Pedido #${data.number}`,
  });
  revalidatePath(`/dashboard/tienda/pedidos/${orderId}`);
  return { ok: true };
}
