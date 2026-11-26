import { z } from "zod";

import { MOBILE_ERROR, normalizeMobile } from "@/lib/phone";

const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,60}$/);
const uuid = z.string().uuid();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const daysQuerySchema = z.object({
  slug,
  sedeId: uuid,
  serviceId: uuid,
  barberoId: uuid.nullable(),
  month: z.string().regex(/^\d{4}-\d{2}$/),
});

export const slotsQuerySchema = z.object({
  slug,
  sedeId: uuid,
  serviceId: uuid,
  barberoId: uuid.nullable(),
  date,
});

export const bookingSchema = z.object({
  slug,
  sedeId: uuid,
  serviceId: uuid,
  /** Barberos libres a esa hora, en orden de preferencia ("cualquier barbero" manda varios). */
  barberoIds: z.array(uuid).min(1).max(20),
  startsAt: z.string().datetime(),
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
  acceptRules: z.literal(true, { error: "Debes aceptar las reglas de la barbería" }),
  acceptData: z.literal(true, { error: "Debes autorizar el tratamiento de tus datos personales" }),
  // Token del captcha (solo si está configurado Cloudflare Turnstile).
  turnstileToken: z.string().max(2048).optional(),
});

export const cancelSchema = z.object({
  slug,
  token: z.string().regex(/^[a-f0-9]{64}$/, "Enlace inválido"),
});

export const rescheduleSchema = z.object({
  slug,
  token: z.string().regex(/^[a-f0-9]{64}$/, "Enlace inválido"),
  barberoIds: z.array(uuid).min(1).max(20),
  startsAt: z.string().datetime(),
});
