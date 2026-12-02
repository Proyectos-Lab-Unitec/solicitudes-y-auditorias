"use client";

import { FiChevronLeft, FiChevronRight } from "react-icons/fi";

/**
 * Controles de paginación para los listados de compras.
 *
 * Recibe la página ya normalizada por el padre (entre 1 y `totalPaginas`).
 */
export function Paginacion({
  pagina,
  totalPaginas,
  total,
  porPagina,
  onCambiar,
  etiqueta = "Paginación",
}: {
  pagina: number;
  totalPaginas: number;
  total: number;
  porPagina: number;
  onCambiar: (pagina: number) => void;
  etiqueta?: string;
}) {
  const desde = total === 0 ? 0 : (pagina - 1) * porPagina + 1;
  const hasta = Math.min(pagina * porPagina, total);

  return (
    <nav
      aria-label={etiqueta}
      className="mt-3 flex flex-wrap items-center justify-between gap-3"
    >
      <p className="text-xs text-tenue" aria-live="polite">
        Mostrando {desde}–{hasta} de {total}
      </p>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onCambiar(pagina - 1)}
          disabled={pagina <= 1}
          aria-label="Página anterior"
          className="inline-flex items-center gap-1 rounded-lg border border-borde bg-white px-3 py-1.5 text-xs font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto disabled:cursor-not-allowed disabled:opacity-50"
        >
          <FiChevronLeft className="size-3.5" />
          <span className="hidden sm:inline">Anterior</span>
        </button>

        <span className="whitespace-nowrap text-xs font-medium text-tenue">
          Página {pagina} de {totalPaginas}
        </span>

        <button
          type="button"
          onClick={() => onCambiar(pagina + 1)}
          disabled={pagina >= totalPaginas}
          aria-label="Página siguiente"
          className="inline-flex items-center gap-1 rounded-lg border border-borde bg-white px-3 py-1.5 text-xs font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span className="hidden sm:inline">Siguiente</span>
          <FiChevronRight className="size-3.5" />
        </button>
      </div>
    </nav>
  );
}
