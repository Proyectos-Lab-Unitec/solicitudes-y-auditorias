"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { FiCalendar } from "react-icons/fi";
import { useToast } from "@/components/toast";
import { CLASE_BOTON_PRIMARIO } from "@/lib/estilos";
import type { EstadoAccion } from "@/lib/types";
import { crearAnio } from "../actions";

const INICIAL: EstadoAccion = { ok: false };

export function CrearAnio({ anio }: { anio: number }) {
  const router = useRouter();
  const { success } = useToast();
  const [estado, formAction, pendiente] = useActionState(crearAnio, INICIAL);

  useEffect(() => {
    if (!estado.ok) return;

    if (estado.mensaje) success(estado.mensaje);
    router.refresh();
  }, [estado, router, success]);

  return (
    <form action={formAction} className="flex flex-col items-end gap-2">
      <input type="hidden" name="anio" value={anio} />
      <button
        type="submit"
        disabled={pendiente}
        className={`inline-flex items-center gap-2 ${CLASE_BOTON_PRIMARIO}`}
      >
        <FiCalendar className="size-4" />
        {pendiente ? "Creando…" : `Crear Q1–Q4 de ${anio}`}
      </button>

      {estado.error && (
        <p className="max-w-xs text-right text-xs text-red-600">
          {estado.error}
        </p>
      )}
    </form>
  );
}
