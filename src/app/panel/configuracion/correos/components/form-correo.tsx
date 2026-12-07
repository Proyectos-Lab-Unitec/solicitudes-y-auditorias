"use client";

import { useActionState, useEffect, useRef } from "react";
import { FiPlus } from "react-icons/fi";
import { useToast } from "@/components/toast";
import { CORREOS_MAXIMOS } from "@/lib/compras";
import { CLASE_INPUT_SM } from "@/lib/estilos";
import type { EstadoAccion } from "@/lib/types";
import { agregarCorreo } from "../actions";

const INICIAL: EstadoAccion = { ok: false };

export function FormCorreo() {
  const [estado, formAction, pendiente] = useActionState(
    agregarCorreo,
    INICIAL
  );
  const { success } = useToast();
  const formulario = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!estado.ok) return;

    formulario.current?.reset();

    if (estado.mensaje) success(estado.mensaje);
  }, [estado, success]);

  return (
    <section className="rounded-xl border border-borde bg-tarjeta p-4 sm:p-5">
      <p className="etiqueta-tecnica text-[9px] text-acento">
        Alta de destinatario
      </p>
      <h2 className="mt-1 text-base font-semibold text-texto">
        Agregar correo
      </h2>
      <p className="text-sm text-tenue">
        Se notificará a todos los correos activos. Máximo {CORREOS_MAXIMOS}.
      </p>

      <form
        ref={formulario}
        action={formAction}
        className="mt-3 flex flex-col gap-2 sm:flex-row"
      >
        <input
          name="correo"
          type="email"
          required
          maxLength={160}
          placeholder="compras@unitec.edu"
          autoComplete="off"
          disabled={pendiente}
          aria-label="Correo a agregar"
          className={`flex-1 ${CLASE_INPUT_SM}`}
        />
        <button
          type="submit"
          disabled={pendiente}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-superficie-azul px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-acento disabled:opacity-60"
        >
          <FiPlus className="size-4" />
          {pendiente ? "Agregando…" : "Agregar"}
        </button>
      </form>

      {estado.error && (
        <p className="mt-2 text-sm text-red-600">{estado.error}</p>
      )}
    </section>
  );
}
