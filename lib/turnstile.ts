import "server-only";

/**
 * Cloudflare Turnstile (captcha casi invisible) para el formulario público de
 * reserva. Es OPCIONAL: si no hay TURNSTILE_SECRET_KEY configurada, no se
 * exige (los límites por IP y celular siguen protegiendo). Con la llave
 * puesta, una reserva sin token válido se rechaza.
 */
export const turnstileEnabled = () => Boolean(process.env.TURNSTILE_SECRET_KEY);

export async function verifyTurnstile(token: string | undefined, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (!token) return false;

  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip && ip !== "desconocida") body.set("remoteip", ip);
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      cache: "no-store",
    });
    const data = (await response.json()) as { success?: boolean };
    return data.success === true;
  } catch (error) {
    console.error("[turnstile]", error);
    // Si Cloudflare no responde no se bloquea a los clientes reales.
    return true;
  }
}
