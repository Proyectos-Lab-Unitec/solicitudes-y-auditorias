"use client";

import Image from "next/image";
import { useState } from "react";
import { FiImage, FiPackage } from "react-icons/fi";
import { ModalBase } from "./modal-base";

/**
 * Botón compacto para ver la imagen de un ítem sin ocupar espacio en la tabla.
 * Si el ítem no tiene imagen, muestra un icono tenue que no es interactivo.
 */
export function VistaPreviaImagen({
  src,
  alt,
}: {
  src: string | null;
  alt: string;
}) {
  const [abierta, setAbierta] = useState(false);

  if (!src) {
    return (
      <span
        aria-hidden
        title="Sin imagen"
        className="flex size-7 shrink-0 items-center justify-center rounded-md border border-borde bg-superficie-clara text-tenue"
      >
        <FiPackage className="size-3.5" />
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierta(true)}
        aria-label={`Ver imagen de ${alt}`}
        title={`Ver imagen de ${alt}`}
        className="flex size-7 shrink-0 items-center justify-center rounded-md border border-borde bg-white text-tenue transition hover:border-acento/40 hover:bg-superficie-clara hover:text-acento"
      >
        <FiImage className="size-3.5" />
      </button>

      {abierta && (
        <ModalBase
          titulo={alt}
          etiqueta="Vista previa"
          onClose={() => setAbierta(false)}
          ancho="sm"
          capa="superior"
          footer={
            <button
              type="button"
              onClick={() => setAbierta(false)}
              className="rounded-lg border border-borde bg-white px-4 py-2 text-sm font-medium text-tenue transition hover:bg-superficie-clara"
            >
              Cerrar
            </button>
          }
        >
          <Image
            src={src}
            alt={alt}
            width={640}
            height={640}
            unoptimized
            className="mx-auto max-h-[60dvh] w-auto max-w-full rounded-lg object-contain"
          />
        </ModalBase>
      )}
    </>
  );
}
