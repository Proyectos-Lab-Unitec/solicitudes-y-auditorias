/**
 * Clases Tailwind compartidas por formularios y botones.
 *
 * Son tokens visuales: si cambia el estilo de un campo o del botón primario,
 * se cambia aquí y no en cada pantalla.
 */

/** Campo de texto de formulario (ancho completo). */
export const CLASE_INPUT =
  "w-full rounded-lg border border-borde bg-white px-3 py-2.5 text-texto outline-none transition focus:border-superficie-azul focus:ring-2 focus:ring-superficie-azul/20 disabled:opacity-60";

/** Igual que `CLASE_INPUT`, con texto pequeño para formularios compactos. */
export const CLASE_INPUT_SM = `${CLASE_INPUT} text-sm`;

/** Botón de acción principal. */
export const CLASE_BOTON_PRIMARIO =
  "rounded-lg bg-superficie-azul px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-acento disabled:cursor-not-allowed disabled:opacity-60";
