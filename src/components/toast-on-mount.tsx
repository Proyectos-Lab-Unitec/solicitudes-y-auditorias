"use client";

import { useEffect, useRef } from "react";
import { useToast } from "./toast";

/**
 * Dispara un toast de éxito al montar la página.
 *
 * Se usa en Server Components que muestran un aviso por query param, por
 * ejemplo `?creada=1`. Evita repetir el mismo toast en re-renders.
 */
export function ToastOnMount({ mensaje }: { mensaje: string }) {
  const { success } = useToast();
  const mostrado = useRef<string | null>(null);

  useEffect(() => {
    if (mostrado.current === mensaje) return;

    mostrado.current = mensaje;
    success(mensaje);
  }, [mensaje, success]);

  return null;
}
