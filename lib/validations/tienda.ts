import { z } from "zod";

import { MOBILE_ERROR, normalizeMobile } from "@/lib/phone";

const uuid = z.string().uuid();

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .transform((v) => (v === "" ? null : v));

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Escribe el nombre de la categoría").max(60, "Máximo 60 caracteres"),
});

export const productSchema = z
  .object({
    name: z.string().trim().min(1, "Escribe el nombre del producto").max(100, "Máximo 100 caracteres"),
    description: optionalText(1000),
    price: z.coerce.number({ error: "Escribe el precio" }).int("El precio va sin decimales").min(0, "El precio no puede ser negativo").max(100_000_000),
    categoryId: z
      .string()
      .trim()
      .transform((v) => (v === "" ? null : v))
      .pipe(uuid.nullable()),
    isAvailable: z.boolean(),
    isFeatured: z.boolean(),
    trackStock: z.boolean(),
    stock: z
      .string()
      .trim()
      .transform((v) => (v === "" ? null : Number(v)))
      .pipe(z.number().int("El stock va sin decimales").min(0, "El stock no puede ser negativo").max(100_000).nullable()),
    sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  })
  .refine((v) => !v.trackStock || v.stock !== null, {
    message: "Si controlas stock, escribe cuántas unidades hay",
    path: ["stock"],
  });

export const orderStatusSchema = z.enum(["nuevo", "confirmado", "entregado", "cancelado"]);

/** Pedido que llega desde la tienda pública. */
export const publicOrderSchema = z.object({
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,60}$/),
  name: z.string().trim().min(2, "Escribe tu nombre").max(120, "El nombre es muy largo"),
  phone: z
    .string()
    .trim()
    .transform((v, ctx) => {
      const normalized = normalizeMobile(v);
      if (!normalized) {
        ctx.addIssue({ code: "custom", message: MOBILE_ERROR });
        return z.NEVER;
      }
      return normalized;
    }),
  notes: optionalText(500),
  items: z
    .array(z.object({ productId: uuid, quantity: z.number().int().min(1).max(99) }))
    .min(1, "Tu carrito está vacío")
    .max(30, "Demasiados productos en un solo pedido"),
  acceptData: z.literal(true, { error: "Debes autorizar el tratamiento de tus datos personales" }),
  turnstileToken: z.string().max(4000).optional().default(""),
});
