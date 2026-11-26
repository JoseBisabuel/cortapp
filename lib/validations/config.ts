import { z } from "zod";

import { MOBILE_ERROR, normalizeMobile } from "@/lib/phone";
import { passwordSchema, usernameSchema } from "@/lib/validations/auth";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .default(null);

/** Enlaces a redes: solo https para evitar esquemas peligrosos (javascript:). */
const socialUrl = z
  .string()
  .trim()
  .max(200)
  .refine((v) => v === "" || /^https:\/\/[^\s]+$/i.test(v), "El enlace debe empezar por https://")
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .default(null);

const hexColor = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, "El color debe ser un código como #D4A24C");

/** Celular argentino → E.164, o null si se deja vacío. */
const optionalMobile = z
  .string()
  .trim()
  .transform((v, ctx) => {
    if (v === "") return null;
    const normalized = normalizeMobile(v);
    if (!normalized) {
      ctx.addIssue({ code: "custom", message: MOBILE_ERROR });
      return z.NEVER;
    }
    return normalized;
  });

export const brandSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio").max(120),
  tagline: optionalText(120),
  themeColor: hexColor,
  instagramUrl: socialUrl,
  tiktokUrl: socialUrl,
  facebookUrl: socialUrl,
  whatsappTemplate: optionalText(800),
});

export const sedeSchema = z.object({
  name: z.string().trim().min(1, "El nombre de la sede es obligatorio").max(120),
  address: optionalText(200),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[^\d+]/g, ""))
    .refine((v) => v === "" || /^\+?\d{7,12}$/.test(v), "Teléfono inválido")
    .transform((v) => (v === "" ? null : v)),
  whatsapp: optionalMobile,
});

export const serviceSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio").max(80),
  description: optionalText(300),
  price: z.coerce.number().int("El precio debe ser un número entero").min(0).max(10_000_000),
  durationMin: z.coerce.number().int().min(5, "Mínimo 5 minutos").max(480, "Máximo 8 horas"),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  isActive: z.boolean(),
  barberoIds: z.array(z.string().uuid()),
});

export const barberoCreateSchema = z.object({
  fullName: z.string().trim().min(1, "El nombre es obligatorio").max(120),
  username: usernameSchema,
  password: passwordSchema,
  bio: optionalText(300),
  specialties: optionalText(200),
  sedeIds: z.array(z.string().uuid()).min(1, "Elige al menos una sede"),
});

export const barberoUpdateSchema = z.object({
  fullName: z.string().trim().min(1, "El nombre es obligatorio").max(120),
  bio: optionalText(300),
  specialties: optionalText(200),
  isActive: z.boolean(),
});

export const agendaSettingsSchema = z.object({
  slotStepMin: z.coerce.number().int().refine((v) => [10, 15, 20, 30, 45, 60].includes(v), "Paso inválido"),
  bufferMin: z.coerce.number().int().min(0).max(120),
  minNoticeMin: z.coerce.number().int().min(0).max(10080),
  maxDaysAhead: z.coerce.number().int().min(1).max(365),
  maxActivePerPhone: z.coerce.number().int().min(1).max(20),
  cancelLimitMin: z.coerce.number().int().min(0).max(10080),
  toleranceMin: z.coerce.number().int().min(0).max(120),
  noShowBlockCount: z.coerce.number().int().min(0).max(50),
});

const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora inválida");

export const hoursSchema = z
  .array(
    z.object({
      weekday: z.number().int().min(1).max(7),
      start: timeSchema,
      end: timeSchema,
    })
  )
  .max(70)
  .superRefine((blocks, ctx) => {
    for (const b of blocks) {
      if (b.start >= b.end) {
        ctx.addIssue({ code: "custom", message: "La hora de inicio debe ser anterior a la de fin" });
        return;
      }
    }
    // Sin bloques que se pisen dentro del mismo día.
    const byDay = new Map<number, { start: string; end: string }[]>();
    for (const b of blocks) byDay.set(b.weekday, [...(byDay.get(b.weekday) ?? []), b]);
    for (const list of byDay.values()) {
      const sorted = [...list].sort((a, b) => a.start.localeCompare(b.start));
      for (let i = 1; i < sorted.length; i++) {
        if (sorted[i].start < sorted[i - 1].end) {
          ctx.addIssue({ code: "custom", message: "Hay bloques de horario que se cruzan en un mismo día" });
          return;
        }
      }
    }
  });

export const blockSchema = z.object({
  startsAt: z.string().min(1, "Elige la fecha y hora de inicio"),
  endsAt: z.string().min(1, "Elige la fecha y hora de fin"),
  reason: optionalText(120),
  barberoId: z
    .string()
    .transform((v) => (v === "" ? null : v))
    .pipe(z.string().uuid().nullable()),
});

export const passwordChangeSchema = z.object({
  password: passwordSchema,
});

export const adminSedeCreateSchema = z.object({
  fullName: z.string().trim().min(1, "El nombre es obligatorio").max(120),
  username: usernameSchema,
  password: passwordSchema,
  sedeId: z.string().uuid("Elige la sede que administrará"),
});

export const adminSedeUpdateSchema = z.object({
  fullName: z.string().trim().min(1, "El nombre es obligatorio").max(120),
  sedeId: z.string().uuid("Elige la sede que administrará"),
  isActive: z.boolean(),
});
