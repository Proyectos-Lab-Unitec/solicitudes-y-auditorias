"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import type { ReactNode } from "react";
import { FiX } from "react-icons/fi";

const ANCHOS = {
  sm: "max-w-sm",
  md: "max-w-lg",
  lg: "max-w-2xl",
} as const;

/**
 * Diálogo compartido por los modales nuevos de compras.
 *
 * Se monta solo cuando el padre lo decide, así que captura el foco actual al
 * abrir y lo devuelve al cerrar. Incluye cierre con Escape, clic en el fondo,
 * bloqueo del scroll y trampa de foco.
 */
export function ModalBase({
  etiqueta,
  titulo,
  descripcion,
  onClose,
  children,
  footer,
  ancho = "md",
  capa = "base",
  bloquearCierre = false,
}: {
  etiqueta?: string;
  titulo: string;
  descripcion?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  ancho?: keyof typeof ANCHOS;
  /** `superior` deja el diálogo por encima de otros modales. */
  capa?: "base" | "superior";
  bloquearCierre?: boolean;
}) {
  const tituloId = useId();
  const descripcionId = useId();
  const dialogoRef = useRef<HTMLDivElement>(null);
  const cerrarRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const focoAnterior =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    function alPresionar(event: KeyboardEvent) {
      if (event.key === "Escape" && !bloquearCierre) {
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab" || !dialogoRef.current) return;

      const enfocables = dialogoRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );

      if (enfocables.length === 0) return;

      const primero = enfocables[0];
      const ultimo = enfocables[enfocables.length - 1];
      const activo = document.activeElement;

      if (event.shiftKey && activo === primero) {
        event.preventDefault();
        ultimo.focus();
      } else if (!event.shiftKey && activo === ultimo) {
        event.preventDefault();
        primero.focus();
      }
    }

    document.addEventListener("keydown", alPresionar);

    const overflowOriginal = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    cerrarRef.current?.focus();

    return () => {
      document.removeEventListener("keydown", alPresionar);
      document.body.style.overflow = overflowOriginal;

      if (focoAnterior?.isConnected) {
        focoAnterior.focus();
      }
    };
  }, [bloquearCierre]);

  return createPortal(
    <div
      className={`fixed inset-0 flex items-center justify-center bg-fondo-profundo/70 p-4 backdrop-blur-sm ${
        capa === "superior" ? "z-[70]" : "z-50"
      }`}
      role="presentation"
      onMouseDown={(event) => {
        if (
          event.target === event.currentTarget &&
          !bloquearCierre
        ) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogoRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        aria-describedby={descripcion ? descripcionId : undefined}
        className={`flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-xl bg-tarjeta shadow-2xl ring-1 ring-borde ${ANCHOS[ancho]}`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-borde px-5 py-4">
          <div>
            {etiqueta && (
              <p className="etiqueta-tecnica text-[9px] text-acento">
                {etiqueta}
              </p>
            )}
            <h2
              id={tituloId}
              className="mt-1 text-lg font-semibold text-texto"
            >
              {titulo}
            </h2>
            {descripcion && (
              <p id={descripcionId} className="mt-1 text-sm leading-6 text-tenue">
                {descripcion}
              </p>
            )}
          </div>

          <button
            ref={cerrarRef}
            type="button"
            onClick={onClose}
            disabled={bloquearCierre}
            aria-label="Cerrar"
            className="shrink-0 rounded-lg p-1.5 text-tenue transition hover:bg-superficie-clara hover:text-texto disabled:opacity-50"
          >
            <FiX className="size-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {children}
        </div>

        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-borde bg-superficie-clara/60 px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
