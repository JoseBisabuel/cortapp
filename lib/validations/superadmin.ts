import { z } from "zod";

import { passwordSchema, usernameSchema } from "@/lib/validations/auth";

// Rutas propias de CortApp: una barbería no puede usar estos enlaces.
const RESERVED_SLUGS = new Set([
  "login", "registro", "dashboard", "superadmin", "api", "icons", "brand",
  "manifest", "admin", "cortapp", "novastudio", "_next", "static",
]);

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9-]{2,60}$/, "El enlace solo puede tener minúsculas, números y guiones (2 a 60)")
  .refine((v) => !RESERVED_SLUGS.has(v), "Ese enlace está reservado, elige otro");

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(1, "El nombre de la barbería es obligatorio").max(120),
  slug: slugSchema,
  ownerFullName: z.string().trim().min(1, "El nombre del dueño es obligatorio").max(120),
  ownerUsername: usernameSchema,
  ownerPassword: passwordSchema,
  maxBarberos: z.coerce.number().int().min(0).max(100).default(1),
});

export const planSchema = z.object({
  plan: z.string().trim().min(1, "El plan es obligatorio").max(40),
  maxBarberos: z.coerce.number().int().min(0).max(100),
  maxServicios: z
    .string()
    .trim()
    .regex(/^\d{1,4}$/, "Máx. servicios: número entero o vacío")
    .or(z.literal(""))
    .transform((v) => (v === "" ? null : Number(v))),
  maxProductos: z
    .string()
    .trim()
    .regex(/^\d{1,5}$/, "Máx. productos: número entero o vacío")
    .or(z.literal(""))
    .transform((v) => (v === "" ? null : Number(v))),
  paymentStatus: z.enum(["al_dia", "pendiente", "vencido"]),
  subscriptionEndsAt: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida")
    .or(z.literal(""))
    .transform((v) => (v === "" ? null : v)),
});

export const resetPasswordSchema = z.object({
  userId: z.string().uuid(),
  password: passwordSchema,
});

/** Cambio de enlace de una barbería: el nuevo y, opcionalmente, variantes que también deben funcionar. */
export const changeSlugSchema = z
  .object({
    slug: slugSchema,
    aliases: z.string().max(400).default(""),
  })
  .transform((v, ctx) => {
    const extra = v.aliases
      .split(/[\s,;]+/)
      .map((a) => a.trim().toLowerCase())
      .filter(Boolean);
    const parsed: string[] = [];
    for (const alias of new Set(extra)) {
      const result = slugSchema.safeParse(alias);
      if (!result.success) {
        ctx.addIssue({ code: "custom", message: `La variante «${alias}»: ${result.error.issues[0]?.message ?? "no es válida"}`, path: ["aliases"] });
        return z.NEVER;
      }
      if (result.data !== v.slug) parsed.push(result.data);
    }
    if (parsed.length > 8) {
      ctx.addIssue({ code: "custom", message: "Máximo 8 variantes", path: ["aliases"] });
      return z.NEVER;
    }
    return { slug: v.slug, aliases: parsed };
  });
