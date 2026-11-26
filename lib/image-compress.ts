/**
 * Reduce una imagen en el navegador antes de subirla: se ajusta al tamaño
 * máximo y se convierte a WebP (JPEG si el navegador no sabe WebP). Una foto
 * de celular de varios MB queda en decenas de KB.
 */
export interface CompressOptions {
  /** Lado mayor máximo en píxeles. */
  maxSize: number;
  /** Recorte cuadrado al centro (logos, fotos de perfil). */
  square?: boolean;
  quality?: number;
}

export async function compressImage(file: File, options: CompressOptions): Promise<File> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Usa una imagen JPG, PNG o WebP");
  }

  const bitmap = await createImageBitmap(file);
  let sx = 0;
  let sy = 0;
  let sw = bitmap.width;
  let sh = bitmap.height;
  if (options.square) {
    const side = Math.min(bitmap.width, bitmap.height);
    sx = (bitmap.width - side) / 2;
    sy = (bitmap.height - side) / 2;
    sw = side;
    sh = side;
  }

  const scale = Math.min(1, options.maxSize / Math.max(sw, sh));
  const width = Math.round(sw * scale);
  const height = Math.round(sh * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Tu navegador no pudo procesar la imagen");
  context.drawImage(bitmap, sx, sy, sw, sh, 0, 0, width, height);
  bitmap.close();

  const quality = options.quality ?? 0.82;
  const toBlob = (type: string) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

  let blob = await toBlob("image/webp");
  if (!blob || blob.type !== "image/webp") blob = await toBlob("image/jpeg");
  if (!blob) throw new Error("No se pudo comprimir la imagen");

  const extension = blob.type === "image/webp" ? "webp" : "jpg";
  return new File([blob], `imagen.${extension}`, { type: blob.type });
}
