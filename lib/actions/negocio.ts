"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { logActivity } from "@/lib/activity";
import { todayLocal } from "@/lib/agenda-data";
import { expectedCash } from "@/lib/business";
import { getDaySummary } from "@/lib/business-data";
import { friendlyDbError } from "@/lib/db-errors";
import { formatMoney } from "@/lib/dates";
import { requireOwner } from "@/lib/permissions";
import { isPublicModuleEnabled } from "@/lib/public-modules";
import { validImageUrl } from "@/lib/storage";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/actions/types";

/** Negocio: solo el dueño (admin) cobra, registra gastos y cierra la caja. */

const uuid = z.string().uuid();
const method = z.enum(["efectivo", "transferencia", "tarjeta", "mercadopago"]);

async function ownerWith(moduleKey: "inventario_ventas" | "gastos_informes") {
  const owner = await requireOwner();
  const on = await isPublicModuleEnabled(owner.organization_id, moduleKey);
  return {
    owner,
    blocked: on
      ? null
      : moduleKey === "inventario_ventas"
        ? "Las ventas no están activas. Pídele a NovaStudio que active «Inventario y ventas»."
        : "Gastos e informes no están activos. Pídele a NovaStudio que active el módulo.",
  };
}

// ------------------------------------------------------------------- ventas

const saleSchema = z.object({
  clientId: uuid.nullable().optional(),
  customerName: z.string().trim().max(120).optional().default(""),
  barberoId: uuid.nullable().optional(),
  appointmentId: uuid.nullable().optional(),
  orderId: uuid.nullable().optional(),
  discount: z.number().int().min(0).max(100_000_000).default(0),
  discountReason: z.string().trim().max(120).optional().default(""),
  redeemReward: z.boolean().default(false),
  notes: z.string().trim().max(300).optional().default(""),
  items: z
    .array(
      z.object({
        kind: z.enum(["servicio", "producto"]),
        id: uuid,
        quantity: z.number().int().min(1).max(999),
        barberoId: uuid.nullable().optional(),
      })
    )
    .min(1, "Agrega al menos un servicio o producto")
    .max(50),
  payments: z.array(z.object({ method, amount: z.number().int().min(0).max(100_000_000) })).max(4),
});

export type SaleResult = { ok: true; saleId: string; number: number } | { ok: false; error: string };

export async function createSale(input: unknown): Promise<SaleResult> {
  const { owner, blocked } = await ownerWith("inventario_ventas");
  if (blocked) return { ok: false, error: blocked };
  const parsed = saleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Revisa los datos" };
  const d = parsed.data;

  const admin = createAdminClient();
  const { data: rows, error } = await admin.rpc("create_sale", {
    p_org: owner.organization_id,
    p_actor: owner.id,
    p_data: {
      client_id: d.clientId ?? null,
      customer_name: d.customerName,
      barbero_id: d.barberoId ?? null,
      appointment_id: d.appointmentId ?? null,
      order_id: d.orderId ?? null,
      discount: d.discount,
      discount_reason: d.discountReason,
      redeem_reward: d.redeemReward,
      notes: d.notes,
      items: d.items.map((i) => ({ kind: i.kind, id: i.id, quantity: i.quantity, barbero_id: i.barberoId ?? null })),
      payments: d.payments.filter((p) => p.amount > 0),
    },
  });
  const sale = rows?.[0];
  if (error || !sale) return { ok: false, error: friendlyDbError(error, "createSale", "No se pudo registrar la venta") };

  await logActivity(owner, {
    action: "Registró una venta",
    entity: "venta",
    entityId: sale.out_id,
    details: `Venta N.º ${sale.out_number} · ${formatMoney(sale.out_total)}`,
  });
  revalidatePath("/dashboard/caja", "layout");
  revalidatePath("/dashboard/agenda");
  revalidatePath("/dashboard/tienda", "layout");
  return { ok: true, saleId: sale.out_id, number: sale.out_number };
}

export async function voidSale(saleId: string, reason: string): Promise<ActionResult> {
  const { owner, blocked } = await ownerWith("inventario_ventas");
  if (blocked) return { error: blocked };
  if (!uuid.safeParse(saleId).success) return { error: "Venta inválida" };
  const admin = createAdminClient();
  const { error } = await admin.rpc("void_sale", {
    p_org: owner.organization_id,
    p_sale: saleId,
    p_actor: owner.id,
    p_reason: reason.slice(0, 200),
  });
  if (error) return { error: friendlyDbError(error, "voidSale", "No se pudo anular la venta") };
  await logActivity(owner, { action: "Anuló una venta", entity: "venta", entityId: saleId, details: reason.slice(0, 200) || undefined });
  revalidatePath("/dashboard/caja", "layout");
  return { ok: true };
}

/** Buscador de clientes para la venta (nombre o celular). */
export async function searchClientsForSale(q: string) {
  const owner = await requireOwner();
  const term = q.replace(/[^\p{L}\p{N} ]/gu, "").trim().slice(0, 40);
  if (term.length < 2) return [];
  const digits = term.replace(/\D/g, "");
  const supabase = await createClient();
  const { data } = await supabase
    .from("clients")
    .select("id, full_name, phone, stamps")
    .eq("organization_id", owner.organization_id)
    .or([`full_name.ilike.%${term}%`, ...(digits.length >= 3 ? [`phone.ilike.%${digits}%`] : [])].join(","))
    .order("full_name")
    .limit(8);
  return data ?? [];
}

// ---------------------------------------------------------------- comisiones

const commissionSchema = z.object({
  serviceMode: z.enum(["porcentaje", "fijo"]),
  serviceValue: z.coerce.number().min(0, "No puede ser negativo").max(100_000_000),
  productMode: z.enum(["porcentaje", "fijo"]),
  productValue: z.coerce.number().min(0, "No puede ser negativo").max(100_000_000),
});

export async function saveCommission(profileId: string, _prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const owner = await requireOwner();
  const parsed = commissionSchema.safeParse({
    serviceMode: formData.get("serviceMode"),
    serviceValue: formData.get("serviceValue") || 0,
    productMode: formData.get("productMode"),
    productValue: formData.get("productValue") || 0,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const d = parsed.data;
  if ((d.serviceMode === "porcentaje" && d.serviceValue > 100) || (d.productMode === "porcentaje" && d.productValue > 100)) {
    return { error: "El porcentaje va de 0 a 100" };
  }

  const admin = createAdminClient();
  const { data: barbero } = await admin
    .from("profiles")
    .select("full_name")
    .eq("id", profileId)
    .eq("organization_id", owner.organization_id)
    .eq("role", "barbero")
    .maybeSingle();
  if (!barbero) return { error: "Barbero no encontrado" };

  const { error } = await admin.from("barbero_commissions").upsert({
    profile_id: profileId,
    organization_id: owner.organization_id,
    service_mode: d.serviceMode,
    service_value: d.serviceValue,
    product_mode: d.productMode,
    product_value: d.productValue,
    updated_at: new Date().toISOString(),
  });
  if (error) return { error: friendlyDbError(error, "saveCommission", "No se pudo guardar la comisión") };

  const label = (mode: string, value: number) => (mode === "fijo" ? formatMoney(value) : `${value} %`);
  await logActivity(owner, {
    action: "Cambió la comisión de un barbero",
    entity: "barbero",
    entityId: profileId,
    details: `${barbero.full_name}: servicios ${label(d.serviceMode, d.serviceValue)}, productos ${label(d.productMode, d.productValue)}`,
  });
  revalidatePath(`/dashboard/barberos/${profileId}`);
  return { ok: true };
}

// -------------------------------------------------------------------- gastos

const expenseSchema = z.object({
  spentOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Elige la fecha"),
  category: z.string().trim().min(1, "Elige la categoría").max(40),
  description: z.string().trim().max(200).transform((v) => (v === "" ? null : v)),
  amount: z.coerce.number().int("Sin decimales").min(1, "Escribe el monto").max(100_000_000),
  method,
});

export async function createExpense(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { owner, blocked } = await ownerWith("gastos_informes");
  if (blocked) return { error: blocked };
  const parsed = expenseSchema.safeParse({
    spentOn: formData.get("spentOn") ?? "",
    category: formData.get("category") ?? "",
    description: formData.get("description") ?? "",
    amount: formData.get("amount") ?? "",
    method: formData.get("method") ?? "efectivo",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { error } = await supabase.from("expenses").insert({
    organization_id: owner.organization_id,
    spent_on: parsed.data.spentOn,
    category: parsed.data.category,
    description: parsed.data.description,
    amount: parsed.data.amount,
    method: parsed.data.method,
    receipt_url: validImageUrl(formData.get("receiptUrl"), owner.organization_id),
    created_by: owner.id,
  });
  if (error) return { error: friendlyDbError(error, "createExpense", "No se pudo registrar el gasto") };

  await logActivity(owner, {
    action: "Registró un gasto",
    entity: "gasto",
    details: `${parsed.data.category} · ${formatMoney(parsed.data.amount)}`,
  });
  revalidatePath("/dashboard/caja", "layout");
  return { ok: true };
}

export async function deleteExpense(expenseId: string): Promise<ActionResult> {
  const owner = await requireOwner();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("expenses")
    .delete()
    .eq("id", expenseId)
    .eq("organization_id", owner.organization_id)
    .select("category, amount")
    .maybeSingle();
  if (error || !data) return { error: friendlyDbError(error, "deleteExpense", "No se pudo eliminar el gasto") };
  await logActivity(owner, { action: "Eliminó un gasto", entity: "gasto", details: `${data.category} · ${formatMoney(data.amount)}` });
  revalidatePath("/dashboard/caja", "layout");
  return { ok: true };
}

// ------------------------------------------------------------ cierre de caja

const closingSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  openingCash: z.coerce.number().int().min(0).max(100_000_000),
  countedCash: z.coerce.number().int().min(0, "Escribe cuánto efectivo contaste").max(100_000_000),
  notes: z.string().trim().max(300).transform((v) => (v === "" ? null : v)),
});

export async function saveCashClosing(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { owner, blocked } = await ownerWith("inventario_ventas");
  if (blocked) return { error: blocked };
  const parsed = closingSchema.safeParse({
    date: formData.get("date") ?? todayLocal(),
    openingCash: formData.get("openingCash") || 0,
    countedCash: formData.get("countedCash") ?? "",
    notes: formData.get("notes") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const d = parsed.data;

  // Los totales se recalculan en el servidor: no se confía en lo que llega del navegador.
  const summary = await getDaySummary(owner.organization_id, d.date);
  const expected = expectedCash(d.openingCash, summary.byMethod.efectivo ?? 0, summary.expensesByMethod.efectivo ?? 0);

  const supabase = await createClient();
  const { error } = await supabase.from("cash_closings").upsert(
    {
      organization_id: owner.organization_id,
      closed_on: d.date,
      opening_cash: d.openingCash,
      cash_sales: summary.byMethod.efectivo ?? 0,
      cash_expenses: summary.expensesByMethod.efectivo ?? 0,
      expected_cash: expected,
      counted_cash: d.countedCash,
      difference: d.countedCash - expected,
      by_method: summary.byMethod,
      notes: d.notes,
      closed_by: owner.id,
    },
    { onConflict: "organization_id,closed_on" }
  );
  if (error) return { error: friendlyDbError(error, "saveCashClosing", "No se pudo guardar el cierre") };

  await logActivity(owner, {
    action: "Cerró la caja",
    entity: "caja",
    details: `${d.date}: contado ${formatMoney(d.countedCash)}, diferencia ${formatMoney(d.countedCash - expected)}`,
  });
  revalidatePath("/dashboard/caja", "layout");
  return { ok: true };
}
