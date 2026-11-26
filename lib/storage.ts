/**
 * Imágenes de vitrina en el bucket público "public-images". Las URLs que se
 * guardan en la base se validan para que apunten SOLO a la carpeta de la
 * propia barbería: así nadie puede meter enlaces externos (rastreadores,
 * contenido ajeno) en el perfil público.
 */
export const IMAGES_BUCKET = "public-images";

export function imagePrefix(organizationId: string): string {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${IMAGES_BUCKET}/${organizationId}/`;
}

/** Devuelve la URL si es válida y de la barbería; null si viene vacía o es ajena. */
export function validImageUrl(value: unknown, organizationId: string): string | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  const url = value.trim();
  if (url.length > 500 || !url.startsWith(imagePrefix(organizationId))) return null;
  return url;
}
