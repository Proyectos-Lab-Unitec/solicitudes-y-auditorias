const LADO_MAXIMO = 1200;

function convertir(
  canvas: HTMLCanvasElement,
  tipo: string,
  calidad: number
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, tipo, calidad));
}

/**
 * Reduce la imagen antes de subirla para no llenar el almacenamiento.
 *
 * Mantiene el lado mayor en 1200 px y prueba WebP; si el navegador no lo
 * soporta, usa JPEG. Si el resultado pesa más que el original, conserva el
 * original.
 */
export async function comprimirImagen(archivo: File) {
  if (!archivo.type.startsWith("image/")) {
    throw new Error("Selecciona una imagen.");
  }

  const bitmap = await createImageBitmap(archivo);
  const escala = Math.min(
    1,
    LADO_MAXIMO / Math.max(bitmap.width, bitmap.height)
  );

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * escala));
  canvas.height = Math.max(1, Math.round(bitmap.height * escala));

  const contexto = canvas.getContext("2d");
  if (!contexto) {
    bitmap.close();
    return archivo;
  }

  contexto.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const webp = await convertir(canvas, "image/webp", 0.8);
  const blob = webp ?? (await convertir(canvas, "image/jpeg", 0.85));

  if (!blob) return archivo;

  const nombre = archivo.name.replace(/\.[^.]+$/, "") || "imagen";
  const comprimido = new File([blob], `${nombre}.webp`, {
    type: blob.type,
  });

  return comprimido.size < archivo.size ? comprimido : archivo;
}
