/**
 * Cambia el primer tramo de una dirección ("/mi-barberia/agendar?x=1") por otro
 * ("/matimedinaestilista/agendar?x=1"), conservando el resto. Pura: se puede
 * probar.
 */
export function replaceSlugInPath(path: string, from: string, to: string): string {
  const match = /^\/([^/?#]+)([\s\S]*)$/.exec(path);
  if (!match || match[1].toLowerCase() !== from.toLowerCase()) return `/${to}`;
  return `/${to}${match[2]}`;
}
