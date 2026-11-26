"use server";

import { headers } from "next/headers";
import { after } from "next/server";

import { formatMoney } from "@/lib/dates";
import { friendlyDbError } from "@/lib/db-errors";
import { getPublicOrganization, getPublicSedes } from "@/lib/public-data";
import { notifyStaff } from "@/lib/push";
import { hitRateLimit } from "@/lib/rate-limit";
import { isStoreEnabled } from "@/lib/store-data";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyTurnstile } from "@/lib/turnstile";
import { publicOrderSchema } from "@/lib/validations/tienda";
import { whatsappLink } from "@/lib/whatsapp";

/**
 * Pedido de la tienda PÚBLICA (sin sesión). El precio, la disponibilidad y el
 * stock los decide place_order en la base con los datos reales: lo que manda
 * el navegador solo dice qué productos y cuántos.
 */

const TOO_MANY = "Demasiados pedidos seguidos. Espera unos minutos e inténtalo de nuevo.";

export interface OrderSuccess {
  number: number;
  total: number;
  whatsappUrl: string | null;
  items: { name: string; quantity: number; unitPrice: number }[];
}

export type OrderResult = { ok: true; data: OrderSuccess } | { ok: false; error: string };

export async function placePublicOrder(input: unknown): Promise<OrderResult> {
  const parsed = publicOrderSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Revisa los datos" };
  const data = parsed.data;

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || "desconocida";

  if (!(await verifyTurnstile(data.turnstileToken, ip))) {
    return { ok: false, error: "No pudimos verificar que eres una persona. Recarga la página e inténtalo de nuevo." };
  }
  const waits = await Promise.all([
    hitRateLimit(`order:phone:${data.phone}`, 5, 3600),
    hitRateLimit(`order:ip:${ip}`, 15, 3600),
  ]);
  if (Math.max(...waits) > 0) return { ok: false, error: TOO_MANY };

  const org = await getPublicOrganization(data.slug);
  if (!org || !org.is_active || !(await isStoreEnabled(org.id))) {
    return { ok: false, error: "La tienda de esta barbería no está disponible" };
  }

  const admin = createAdminClient();
  const { data: rows, error } = await admin.rpc("place_order", {
    p_org: org.id,
    p_name: data.name,
    p_phone: data.phone,
    p_items: data.items.map((i) => ({ product_id: i.productId, quantity: i.quantity })),
    p_notes: data.notes,
  });
  const placed = rows?.[0];
  if (error || !placed) {
    return { ok: false, error: friendlyDbError(error, "placePublicOrder", "No se pudo registrar el pedido. Intenta de nuevo.") };
  }

  const [{ data: items }, sedes] = await Promise.all([
    admin.from("order_items").select("product_name, unit_price, quantity").eq("order_id", placed.out_id),
    getPublicSedes(org.id),
  ]);
  const lines = (items ?? []).map((i) => ({ name: i.product_name, quantity: i.quantity, unitPrice: i.unit_price }));

  const message = [
    `Hola ${org.name}, quiero hacer este pedido (N.º ${placed.out_number}):`,
    "",
    ...lines.map((l) => `• ${l.quantity} x ${l.name} — ${formatMoney(l.unitPrice * l.quantity)}`),
    "",
    `Total: ${formatMoney(placed.out_total)}`,
    `A nombre de: ${data.name}`,
    ...(data.notes ? [`Nota: ${data.notes}`] : []),
  ].join("\n");

  after(() =>
    notifyStaff(
      org.id,
      {
        title: `Nuevo pedido N.º ${placed.out_number}`,
        body: `${data.name} · ${formatMoney(placed.out_total)}`,
        url: `/dashboard/tienda/pedidos/${placed.out_id}`,
        tag: `pedido-${placed.out_id}`,
      },
      { ownersOnly: true }
    )
  );

  const whatsapp = sedes[0]?.whatsapp;
  return {
    ok: true,
    data: {
      number: placed.out_number,
      total: placed.out_total,
      whatsappUrl: whatsapp ? whatsappLink(whatsapp, message) : null,
      items: lines,
    },
  };
}
