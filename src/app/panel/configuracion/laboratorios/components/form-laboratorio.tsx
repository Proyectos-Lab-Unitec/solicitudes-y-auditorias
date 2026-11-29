"use client";

import { useActionState, useCallback, useEffect, useState } from "react";
import { FiPlus } from "react-icons/fi";
import { ModalEdicion } from "@/components/modal-edicion";
import { CLASE_INPUT } from "@/lib/estilos";
import type { EstadoAccion } from "@/lib/types";
import { guardarLaboratorio } from "../actions";

const INICIAL: EstadoAccion = { ok: false };

export function FormLaboratorio() {
  const [abierto, setAbierto] = useState(false);
  const [mensaje, setMensaje] = useState("");

  const cerrar = useCallback(() => setAbierto(false), []);
  const alGuardar = useCallback((texto: string) => {
    setMensaje(texto);
    setAbierto(false);
  }, []);

  return (
    <>
      <section className="rounded-xl border border-borde bg-tarjeta">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
          <div>
            <p className="etiqueta-tecnica text-[9px] text-acento">
              Alta de laboratorio
            </p>
            <h2 className="mt-1 text-base font-semibold text-texto">
              Nuevo laboratorio
            </h2>
            <p className="text-sm text-tenue">
              Se usará en los módulos distintos a cómputo.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setMensaje("");
              setAbierto(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-superficie-azul px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-acento"
          >
            <FiPlus className="size-4" />
            Crear laboratorio
          </button>
        </div>

        {mensaje && (
          <p className="mx-4 mb-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800 sm:mx-5">
            {mensaje}
          </p>
        )}
      </section>

      {abierto && (
        <ModalNuevoLaboratorio onClose={cerrar} onGuardado={alGuardar} />
      )}
    </>
  );
}

function ModalNuevoLaboratorio({
  onClose,
  onGuardado,
}: {
  onClose: () => void;
  onGuardado: (mensaje: string) => void;
}) {
  const [estado, formAction, pendiente] = useActionState(
    guardarLaboratorio,
    INICIAL
  );

  useEffect(() => {
    if (estado.ok) onGuardado(estado.mensaje ?? "Laboratorio creado.");
  }, [estado, onGuardado]);

  return (
    <ModalEdicion
      titulo="Nuevo laboratorio"
      etiqueta="Configuración / Laboratorios"
      descripcion="Agrega un laboratorio al catálogo global."
      guardando={pendiente}
      error={estado.error ?? ""}
      idTitulo="titulo-nuevo-laboratorio"
      accion={formAction}
      onClose={onClose}
      textoGuardar="Crear laboratorio"
      textoGuardando="Creando…"
    >
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-texto">
          Código
        </span>
        <input
          name="codigo"
          type="text"
          required
          maxLength={20}
          placeholder="Ej. LAB-01"
          disabled={pendiente}
          className={CLASE_INPUT}
        />
      </label>

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-texto">
          Nombre
        </span>
        <input
          name="nombre"
          type="text"
          required
          maxLength={120}
          placeholder="Ej. Laboratorio de Redes"
          disabled={pendiente}
          className={CLASE_INPUT}
        />
      </label>

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-texto">
          Ubicación (opcional)
        </span>
        <input
          name="ubicacion"
          type="text"
          maxLength={120}
          placeholder="Edificio, piso o aula"
          disabled={pendiente}
          className={CLASE_INPUT}
        />
      </label>
    </ModalEdicion>
  );
}
