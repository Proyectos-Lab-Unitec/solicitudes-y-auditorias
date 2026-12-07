"use client";

import { useActionState, useEffect, useRef } from "react";
import { useToast } from "@/components/toast";
import { CATEGORIAS } from "@/lib/computo";
import { CLASE_BOTON_PRIMARIO, CLASE_INPUT_SM } from "@/lib/estilos";
import type { EstadoAccion } from "@/lib/types";
import { crearItem } from "../actions";

const INICIAL: EstadoAccion = { ok: false };

export function FormItem() {
  const { success } = useToast();
  const [estado, formAction, pendiente] = useActionState(crearItem, INICIAL);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!estado.ok) return;

    formRef.current?.reset();
    success(estado.mensaje ?? "Ítem agregado.");
  }, [estado, success]);

  return (
    <form
      ref={formRef}
      action={formAction}
      className="grid gap-3 rounded-xl border border-borde bg-superficie-clara p-4 sm:grid-cols-[1fr_180px_auto] sm:items-end"
    >
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-texto">
          Ítem que se revisa
        </span>
        <input
          name="nombre"
          type="text"
          required
          placeholder="Ej. Monitor encendido"
          className={CLASE_INPUT_SM}
        />
      </label>

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-texto">
          Categoría
        </span>
        <select
          name="categoria"
          defaultValue="Hardware"
          className={CLASE_INPUT_SM}
        >
          {CATEGORIAS.map((categoria) => (
            <option key={categoria} value={categoria}>
              {categoria}
            </option>
          ))}
        </select>
      </label>

      <button
        type="submit"
        disabled={pendiente}
        className={CLASE_BOTON_PRIMARIO}
      >
        {pendiente ? "Guardando…" : "Agregar"}
      </button>

      {estado.error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-3">
          {estado.error}
        </p>
      )}
    </form>
  );
}
