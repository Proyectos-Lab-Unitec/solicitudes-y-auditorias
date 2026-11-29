"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ModalConfirmacion } from "@/components/modal-confirmacion";
import { ModalEdicion } from "@/components/modal-edicion";
import { CLASE_INPUT } from "@/lib/estilos";
import type { EstadoAccion } from "@/lib/types";
import type { LaboratorioConUso } from "@/lib/tipos-compra";
import {
  cambiarActivoLaboratorio,
  eliminarLaboratorio,
  guardarLaboratorio,
} from "../actions";

const INICIAL: EstadoAccion = { ok: false };

export function AccionesLaboratorio({
  laboratorio,
}: {
  laboratorio: LaboratorioConUso;
}) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [pendiente, startTransition] = useTransition();
  const [error, setError] = useState("");

  function alternarActivo() {
    setError("");

    startTransition(async () => {
      const resultado = await cambiarActivoLaboratorio(
        laboratorio.id,
        !laboratorio.activo
      );

      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo cambiar el estado.");
        return;
      }

      router.refresh();
    });
  }

  function eliminar() {
    setError("");

    startTransition(async () => {
      const resultado = await eliminarLaboratorio(laboratorio.id);

      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo eliminar.");
        return;
      }

      setConfirmando(false);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <button
        type="button"
        onClick={() => {
          setError("");
          setEditando(true);
        }}
        className="rounded-lg border border-borde bg-white px-2.5 py-1.5 text-xs font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto"
      >
        Editar
      </button>

      <button
        type="button"
        onClick={alternarActivo}
        disabled={pendiente}
        className="rounded-lg border border-borde bg-white px-2.5 py-1.5 text-xs font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto disabled:opacity-60"
      >
        {laboratorio.activo ? "Desactivar" : "Activar"}
      </button>

      <button
        type="button"
        onClick={() => {
          setError("");
          setConfirmando(true);
        }}
        className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-100"
      >
        Eliminar
      </button>

      {error && <p className="w-full text-right text-[11px] text-red-600">{error}</p>}

      {editando && (
        <ModalEditarLaboratorio
          laboratorio={laboratorio}
          onClose={() => setEditando(false)}
          onGuardado={() => {
            setEditando(false);
            router.refresh();
          }}
        />
      )}

      <ModalConfirmacion
        abierto={confirmando}
        titulo="Eliminar laboratorio"
        descripcion="Esta acción no se puede deshacer."
        detalle={
          laboratorio.solicitudes > 0
            ? `El laboratorio tiene ${laboratorio.solicitudes} solicitud(es). Se conservará su nombre en el historial.`
            : "El laboratorio se eliminará del catálogo global."
        }
        etiqueta="Configuración / Laboratorios"
        confirmarTexto="Sí, eliminar"
        variante="peligro"
        pendiente={pendiente}
        onConfirmar={eliminar}
        onCancelar={() => setConfirmando(false)}
      />
    </div>
  );
}

function ModalEditarLaboratorio({
  laboratorio,
  onClose,
  onGuardado,
}: {
  laboratorio: LaboratorioConUso;
  onClose: () => void;
  onGuardado: () => void;
}) {
  const [estado, formAction, pendiente] = useActionState(
    guardarLaboratorio,
    INICIAL
  );

  useEffect(() => {
    if (estado.ok) onGuardado();
  }, [estado, onGuardado]);

  return (
    <ModalEdicion
      titulo="Editar laboratorio"
      etiqueta="Configuración / Laboratorios"
      descripcion="Actualiza los datos del catálogo global."
      guardando={pendiente}
      error={estado.error ?? ""}
      idTitulo={`titulo-editar-laboratorio-${laboratorio.id}`}
      accion={formAction}
      onClose={onClose}
    >
      <input type="hidden" name="id" value={laboratorio.id} />

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-texto">
          Código
        </span>
        <input
          name="codigo"
          type="text"
          required
          maxLength={20}
          defaultValue={laboratorio.codigo}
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
          defaultValue={laboratorio.nombre}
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
          defaultValue={laboratorio.ubicacion ?? ""}
          disabled={pendiente}
          className={CLASE_INPUT}
        />
      </label>
    </ModalEdicion>
  );
}
