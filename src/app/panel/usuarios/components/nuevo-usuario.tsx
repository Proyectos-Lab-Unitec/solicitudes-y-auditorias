"use client";

import { useActionState, useCallback, useEffect, useState } from "react";
import { FiPlus } from "react-icons/fi";
import { ModalEdicion } from "@/components/modal-edicion";
import { CLASE_INPUT } from "@/lib/estilos";
import type { EstadoAccion } from "@/lib/types";
import { crearUsuario } from "../actions";

const ESTADO_INICIAL: EstadoAccion = { ok: false };

export function NuevoUsuario() {
  const [abierto, setAbierto] = useState(false);
  const [mensaje, setMensaje] = useState("");

  const cerrar = useCallback(() => setAbierto(false), []);
  const alCrear = useCallback((texto: string) => {
    setMensaje(texto);
    setAbierto(false);
  }, []);

  function abrir() {
    setMensaje("");
    setAbierto(true);
  }

  return (
    <>
      <section className="rounded-xl border border-borde bg-tarjeta">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
          <div>
            <p className="etiqueta-tecnica text-[9px] text-acento">
              Alta de usuario
            </p>
            <h2 className="mt-1 text-base font-semibold text-texto">
              Nuevo usuario
            </h2>
            <p className="text-sm text-tenue">
              Crea una cuenta activa con contraseña temporal.
            </p>
          </div>
          <button
            type="button"
            onClick={abrir}
            className="inline-flex items-center gap-2 rounded-lg bg-superficie-azul px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-acento"
          >
            <FiPlus className="size-4" />
            Crear usuario
          </button>
        </div>

        {mensaje && (
          <p className="mx-4 mb-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800 sm:mx-5">
            {mensaje}
          </p>
        )}
      </section>

      {abierto && (
        <ModalNuevoUsuario onClose={cerrar} onCreado={alCrear} />
      )}
    </>
  );
}

function ModalNuevoUsuario({
  onClose,
  onCreado,
}: {
  onClose: () => void;
  onCreado: (mensaje: string) => void;
}) {
  const [estado, formAction, pendiente] = useActionState(
    crearUsuario,
    ESTADO_INICIAL
  );

  useEffect(() => {
    if (estado.ok) onCreado(estado.mensaje ?? "Usuario creado.");
  }, [estado, onCreado]);

  return (
    <ModalEdicion
      titulo="Nuevo usuario"
      etiqueta="Alta de usuario"
      descripcion="Crea una cuenta activa con contraseña temporal."
      guardando={pendiente}
      error={estado.error ?? ""}
      idTitulo="titulo-nuevo-usuario"
      accion={formAction}
      onClose={onClose}
      textoGuardar="Crear usuario"
      textoGuardando="Creando…"
    >
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-texto">
          Nombre completo
        </span>
        <input
          name="nombre"
          type="text"
          required
          disabled={pendiente}
          className={CLASE_INPUT}
        />
      </label>

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-texto">
          Correo institucional
        </span>
        <input
          name="correo"
          type="email"
          required
          disabled={pendiente}
          placeholder="nombre@unitec.edu"
          className={CLASE_INPUT}
        />
      </label>

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-texto">
          Área (opcional)
        </span>
        <input
          name="area"
          type="text"
          disabled={pendiente}
          placeholder="Ej. Laboratorio de cómputo"
          className={CLASE_INPUT}
        />
      </label>

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-texto">
          Rol
        </span>
        <select
          name="rol"
          defaultValue="usuario"
          disabled={pendiente}
          className={CLASE_INPUT}
        >
          <option value="usuario">Usuario (Jefe de área / Instructor)</option>
          <option value="consultor">Consultor</option>
          <option value="checklist">Checklist</option>
          <option value="admin">Administrador</option>
        </select>
      </label>

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-texto">
          Contraseña temporal
        </span>
        <input
          name="password"
          type="text"
          required
          minLength={8}
          disabled={pendiente}
          placeholder="Mínimo 8 caracteres"
          className={CLASE_INPUT}
        />
        <span className="mt-1 block text-xs text-tenue">
          Compártela con la persona; puede cambiarla después.
        </span>
      </label>
    </ModalEdicion>
  );
}
