/**
 * Sugerencias de usuario cuando el elegido ya existe. Pura (sin base de
 * datos) para poder probarla. Respeta las reglas: 4 a 20 caracteres,
 * minúsculas, números, punto o guion bajo.
 */

const VALID = /^[a-z0-9._]{4,20}$/;

/** Quita tildes, espacios y símbolos: "José Pérez" → "jose.perez". */
export function slugifyName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "")
    .replace(/\.{2,}/g, ".");
}

const WORDS = ["corte", "fade", "style", "barber", "flow", "top"];

/**
 * Candidatos a partir del usuario pedido y del nombre de la persona.
 * `seed` cambia los números para no sugerir siempre lo mismo.
 */
export function usernameCandidates(wanted: string, fullName: string, seed = Date.now()): string[] {
  const base = (slugifyName(wanted).replace(/\./g, "") || slugifyName(fullName).replace(/\./g, "") || "cliente").slice(0, 14);
  const parts = slugifyName(fullName).split(".").filter(Boolean);
  const first = parts[0] ?? base;
  const last = parts[1] ?? "";
  const n = (offset: number) => String(((seed + offset * 37) % 89) + 10);

  const raw = [
    `${base}${n(1)}`,
    `${base}.${n(2)}`,
    last ? `${first}.${last}` : `${base}_${n(3)}`,
    last ? `${first}_${last.slice(0, 1)}${n(4)}` : `${base}${n(4)}${n(5)}`.slice(0, 20),
    `${base}.${WORDS[seed % WORDS.length]}`,
    `${WORDS[(seed + 1) % WORDS.length]}.${base}`,
    `${base}_${n(6)}`,
  ];
  return [...new Set(raw.map((u) => u.slice(0, 20)).filter((u) => VALID.test(u) && u !== wanted))];
}

/** Hasta `max` sugerencias que no estén tomadas. */
export function pickSuggestions(candidates: string[], taken: Set<string>, max = 3): string[] {
  return candidates.filter((c) => !taken.has(c)).slice(0, max);
}
