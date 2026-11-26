"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Loader2, UserPlus } from "lucide-react";

import { checkUsername, registerClient, type UsernameCheck } from "@/lib/actions/client-account";
import { USERNAME_HELP } from "@/lib/validations/auth";
import { Turnstile } from "@/components/publico/turnstile";

export function RegisterForm({ slug, turnstileSiteKey }: { slug: string; turnstileSiteKey: string | null }) {
  const router = useRouter();
  const [fullName, setFullName] = React.useState("");
  const [username, setUsername] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [acceptRules, setAcceptRules] = React.useState(false);
  const [acceptData, setAcceptData] = React.useState(false);
  const [captcha, setCaptcha] = React.useState<string | null>(null);
  const [check, setCheck] = React.useState<UsernameCheck | null>(null);
  const [checking, setChecking] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // Revisa el usuario medio segundo después de dejar de escribir.
  React.useEffect(() => {
    const value = username.trim().toLowerCase();
    if (value.length < 4) {
      setCheck(null);
      return;
    }
    setChecking(true);
    const timer = window.setTimeout(async () => {
      try {
        setCheck(await checkUsername({ slug, username: value, fullName }));
      } finally {
        setChecking(false);
      }
    }, 500);
    return () => window.clearTimeout(timer);
    // El nombre solo afina las sugerencias; no hace falta revisar al cambiarlo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username, slug]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = await registerClient({
        slug,
        fullName,
        username: username.trim().toLowerCase(),
        phone,
        acceptRules,
        acceptData,
        turnstileToken: captcha ?? "",
      });
      if (!result.ok) {
        setError(result.error);
        if (result.suggestions?.length) {
          setCheck({ available: false, message: result.error, suggestions: result.suggestions });
        }
        return;
      }
      router.replace(`/${slug}/mi-cuenta`);
      router.refresh();
    } catch {
      setError("No se pudo conectar. Revisa tu internet e inténtalo de nuevo.");
    } finally {
      setSubmitting(false);
    }
  }

  const captchaPending = Boolean(turnstileSiteKey) && !captcha;
  const usernameTaken = check !== null && !check.available;

  return (
    <form onSubmit={submit} className="pub-card flex flex-col gap-4 p-5 sm:p-6">
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Tu nombre
        <input className="pub-input" value={fullName} onChange={(e) => setFullName(e.target.value)} required minLength={2} maxLength={120} autoComplete="name" />
      </label>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="username" className="text-sm font-medium">
          Usuario
        </label>
        <div className="relative">
          <input
            id="username"
            className="pub-input pr-10"
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, ""))}
            required
            minLength={4}
            maxLength={20}
            autoCapitalize="none"
            autoComplete="username"
            aria-describedby="username-help username-status"
            aria-invalid={usernameTaken}
          />
          <span className="absolute inset-y-0 right-3 flex items-center" aria-hidden="true">
            {checking ? (
              <Loader2 className="pub-muted h-4 w-4 animate-spin" />
            ) : check?.available ? (
              <Check className="h-4 w-4 text-green-400" />
            ) : null}
          </span>
        </div>
        <p id="username-help" className="pub-muted text-xs">
          {USERNAME_HELP}
        </p>
        <div id="username-status" aria-live="polite">
          {check?.available && <p className="text-xs text-green-400">¡Disponible!</p>}
          {usernameTaken && (
            <div className="flex flex-col gap-2">
              <p className="text-xs text-amber-300">{check.message}</p>
              {check.suggestions.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {check.suggestions.map((s) => (
                    <button key={s} type="button" className="pub-chip min-h-9 px-3 text-sm" onClick={() => setUsername(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Celular (WhatsApp)
        <input
          className="pub-input"
          type="tel"
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          required
          autoComplete="tel"
          placeholder="3456 54-4511"
          aria-describedby="phone-help"
        />
        <span id="phone-help" className="pub-muted text-xs font-normal">
          Con código de área, sin el 0 ni el 15. <strong>Tu celular será tu contraseña</strong>: no la puedes cambiar
          tú; si lo necesitas, se la pides a la barbería.
        </span>
      </label>

      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" checked={acceptRules} onChange={(e) => setAcceptRules(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[var(--accent)]" required />
        <span>
          Acepto las{" "}
          <a href={`/${slug}/reglas`} target="_blank" rel="noopener noreferrer" className="pub-accent underline">
            reglas de la barbería
          </a>
          .
        </span>
      </label>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" checked={acceptData} onChange={(e) => setAcceptData(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[var(--accent)]" required />
        <span>
          Autorizo el tratamiento de mis datos según la{" "}
          <a href={`/${slug}/privacidad`} target="_blank" rel="noopener noreferrer" className="pub-accent underline">
            política de tratamiento de datos
          </a>
          .
        </span>
      </label>
      <Turnstile siteKey={turnstileSiteKey} onToken={setCaptcha} />

      {error && (
        <p role="alert" className="rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}

      <button
        type="submit"
        className="pub-btn pub-btn-primary text-base"
        disabled={submitting || usernameTaken || !acceptRules || !acceptData || captchaPending}
      >
        {submitting ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <UserPlus className="h-5 w-5" aria-hidden="true" />}
        Crear mi cuenta
      </button>
      <p className="pub-muted text-center text-sm">
        ¿Ya tienes cuenta?{" "}
        <Link href={`/login?barberia=${slug}`} className="pub-accent underline">
          Ingresa aquí
        </Link>
      </p>
    </form>
  );
}
