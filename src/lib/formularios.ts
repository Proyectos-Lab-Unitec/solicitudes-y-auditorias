/**
 * Lectura de campos de un `FormData` de server action.
 *
 * Los campos ausentes o que no son texto se tratan como cadena vacía para que
 * la validación de cada acción reciba siempre un `string`.
 */
export function leerTexto(formData: FormData, campo: string) {
  const valor = formData.get(campo);
  return typeof valor === "string" ? valor.trim() : "";
}
