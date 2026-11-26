import { z } from "zod";

/** Reglas del usuario; el mismo texto se muestra bajo el campo al registrarse. */
export const USERNAME_HELP =
  "De 4 a 20 caracteres: solo letras minúsculas, números, punto (.) o guion bajo (_). Sin espacios ni tildes.";

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._]{4,20}$/, USERNAME_HELP);

export const passwordSchema = z
  .string()
  .min(8, "La contraseña debe tener al menos 8 caracteres")
  .max(72, "La contraseña es demasiado larga");

export const loginSchema = z.object({
  // Enlace (slug) de la barbería. Vacío = acceso del super admin de NovaStudio.
  barberia: z
    .string()
    .trim()
    .toLowerCase()
    .max(60)
    .regex(/^[a-z0-9-]*$/, "Barbería inválida")
    .default(""),
  username: z.string().trim().min(1, "El usuario es obligatorio").max(40),
  password: z.string().min(1, "La contraseña es obligatoria").max(72),
});
