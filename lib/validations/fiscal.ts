import { z } from "zod";

import {
  DOC_TYPES,
  IVA_CONDITIONS_CLIENTE,
  IVA_CONDITIONS_EMISOR,
  cuitDigits,
  formatCuit,
  isValidCuit,
} from "@/lib/fiscal-ar";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres`)
    .transform((v) => (v === "" ? null : v));

const optionalChoice = <T extends readonly string[]>(options: T, message: string) =>
  z
    .string()
    .trim()
    .refine((v) => v === "" || (options as readonly string[]).includes(v), message)
    .transform((v) => (v === "" ? null : v));

const CUIT_ERROR = "El CUIT no es válido: revisa los 11 dígitos (el último es el verificador)";

/** Datos del emisor para los comprobantes. Todos opcionales. */
export const fiscalSchema = z.object({
  legalName: optionalText(120),
  taxId: z
    .string()
    .trim()
    .refine((v) => v === "" || isValidCuit(v), CUIT_ERROR)
    .transform((v) => (v === "" ? null : formatCuit(v))),
  iibb: optionalText(30),
  ivaCondition: optionalChoice(IVA_CONDITIONS_EMISOR, "Elige una condición frente al IVA de la lista"),
  billingAddress: optionalText(200),
  activityStart: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Fecha inválida")
    .transform((v) => (v === "" ? null : v)),
  pointOfSale: z.coerce
    .number({ error: "El punto de venta es un número" })
    .int("El punto de venta es un número entero")
    .min(1, "El punto de venta va de 1 a 99999")
    .max(99999, "El punto de venta va de 1 a 99999"),
  invoiceFooter: optionalText(300),
});

/** Datos del cliente para el comprobante de un pedido. Todos opcionales. */
export const orderCustomerSchema = z
  .object({
    docType: optionalChoice(DOC_TYPES, "Tipo de documento inválido"),
    doc: z.string().trim().max(20),
    ivaCondition: optionalChoice(IVA_CONDITIONS_CLIENTE, "Elige una condición frente al IVA de la lista"),
    address: optionalText(200),
  })
  .transform((v, ctx) => {
    // Sin número no se guarda el tipo de documento solo.
    if (v.doc === "") return { ...v, docType: null, doc: null };
    if (!v.docType) {
      ctx.addIssue({ code: "custom", message: "Elige el tipo de documento (DNI, CUIT o CUIL)", path: ["docType"] });
      return z.NEVER;
    }
    if (v.docType === "DNI") {
      const digits = v.doc.replace(/\D/g, "");
      if (!/^\d{7,8}$/.test(digits)) {
        ctx.addIssue({ code: "custom", message: "El DNI tiene 7 u 8 dígitos", path: ["doc"] });
        return z.NEVER;
      }
      return { ...v, doc: digits };
    }
    if (!isValidCuit(v.doc)) {
      ctx.addIssue({ code: "custom", message: `El ${v.docType} no es válido: revisa los 11 dígitos`, path: ["doc"] });
      return z.NEVER;
    }
    return { ...v, doc: formatCuit(cuitDigits(v.doc)) };
  });
