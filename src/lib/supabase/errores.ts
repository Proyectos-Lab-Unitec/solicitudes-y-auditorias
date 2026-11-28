type ErrorSupabase = { message: string } | null;

/**
 * Primer mensaje de error de un grupo de respuestas de Supabase.
 *
 * Las cargas hacen varias consultas en paralelo y solo se muestra el primer
 * fallo; si ninguna falló devuelve cadena vacía.
 */
export function primerError(errores: ErrorSupabase[]) {
  return errores.find((error) => error)?.message ?? "";
}
