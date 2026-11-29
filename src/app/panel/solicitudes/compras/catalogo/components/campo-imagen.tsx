"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { FiImage, FiX } from "react-icons/fi";
import { comprimirImagen } from "./comprimir-imagen";

export function CampoImagen({
  imagenActual,
  onArchivo,
  quitar,
  onQuitar,
  disabled,
}: {
  imagenActual: string | null;
  onArchivo: (archivo: File | null) => void;
  quitar: boolean;
  onQuitar: (quitar: boolean) => void;
  disabled: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [procesando, setProcesando] = useState(false);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  async function alElegir(evento: React.ChangeEvent<HTMLInputElement>) {
    const archivo = evento.target.files?.[0];
    if (!archivo) return;

    setError("");
    setProcesando(true);

    try {
      const comprimido = await comprimirImagen(archivo);
      const url = URL.createObjectURL(comprimido);

      setPreview((anterior) => {
        if (anterior) URL.revokeObjectURL(anterior);
        return url;
      });
      onArchivo(comprimido);
      onQuitar(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo procesar la imagen."
      );
      onArchivo(null);
    } finally {
      setProcesando(false);
    }
  }

  function limpiar() {
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    onArchivo(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  const url = preview ?? (!quitar ? imagenActual : null);

  return (
    <div className="rounded-lg border border-borde bg-superficie-clara p-3">
      <div className="flex items-start gap-3">
        <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-borde bg-white">
          {url ? (
            <Image
              src={url}
              alt="Vista previa del ítem"
              width={160}
              height={160}
              unoptimized
              className="size-20 object-cover"
            />
          ) : (
            <FiImage className="size-6 text-tenue" />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-sm font-medium text-texto">Imagen (opcional)</p>
          <p className="text-xs text-tenue">
            Se reduce a 1200 px y se convierte a WebP antes de subirla.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/webp,image/jpeg,image/png"
              onChange={alElegir}
              disabled={disabled || procesando}
              className="block w-full max-w-xs text-xs text-tenue file:mr-3 file:rounded-lg file:border-0 file:bg-superficie-azul file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-acento disabled:opacity-60"
            />

            {url && (
              <button
                type="button"
                onClick={() => {
                  limpiar();
                  onQuitar(true);
                }}
                disabled={disabled || procesando}
                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-100 disabled:opacity-60"
              >
                <FiX className="size-3.5" />
                Quitar
              </button>
            )}
          </div>

          {procesando && (
            <p className="text-xs text-tenue">Optimizando imagen…</p>
          )}
          {quitar && !preview && (
            <p className="text-xs text-amber-700">
              La imagen se quitará al guardar el ítem.
            </p>
          )}
          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>
      </div>
    </div>
  );
}
