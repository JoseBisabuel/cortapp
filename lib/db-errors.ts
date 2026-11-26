import "server-only";

const FRIENDLY_MESSAGES: Record<string, string> = {
  "23505": "Ya existe un registro con ese valor (revisa si algo se repite, como un nombre o usuario).",
  "23503": "No se pudo completar: hay otro registro que depende de este.",
  "23502": "Falta un dato obligatorio.",
  "23514": "Uno de los valores no cumple una regla del sistema.",
};

// Código que Postgres asigna a un `raise exception 'mensaje'` propio. Esos
// mensajes SÍ están pensados para mostrarse. Cualquier otro código (incluida
// una violación de RLS) nunca se muestra tal cual: podría revelar nombres
// internos de tablas o políticas.
const CUSTOM_EXCEPTION_CODE = "P0001";

/**
 * Traduce un error de Postgres/PostgREST a un mensaje amigable en español y
 * registra el error real en el log del servidor para poder diagnosticarlo.
 */
export function friendlyDbError(
  error: { code?: string; message?: string } | null | undefined,
  context: string,
  fallback: string,
  overrides?: Record<string, string>
): string {
  if (!error) return fallback;

  console.error(`[${context}]`, error);

  if (error.code && overrides?.[error.code]) return overrides[error.code];
  if (error.code && FRIENDLY_MESSAGES[error.code]) return FRIENDLY_MESSAGES[error.code];
  if (error.code === CUSTOM_EXCEPTION_CODE && error.message) return error.message;
  return fallback;
}
