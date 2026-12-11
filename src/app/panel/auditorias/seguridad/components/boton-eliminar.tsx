"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FiTrash2 } from "react-icons/fi";
import { ModalConfirmacion } from "@/components/modal-confirmacion";
import { useToast } from "@/components/toast";
import { eliminarAuditoriaSeguridad } from "../actions";

export function BotonEliminarAuditoriaSeguridad({
  id,
  numero,
  laboratorio,
}: {
  id: string;
  numero: string;
  laboratorio: string;
}) {
  const router = useRouter();
  const { success, error: toastError } = useToast();
  const [confirmando, setConfirmando] = useState(false);
  const [pendiente, startTransition] = useTransition();
  const [error, setError] = useState("");

  function eliminar() {
    setError("");

    startTransition(async () => {
      const resultado = await eliminarAuditoriaSeguridad(id);

      if (!resultado.ok) {
        const mensaje =
          resultado.error ?? "No se pudo eliminar la auditoría.";
        setError(mensaje);
        toastError(mensaje);
        return;
      }

      success(resultado.mensaje ?? "Auditoría de seguridad eliminada.");
      setConfirmando(false);
      router.push("/panel/auditorias/seguridad");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={() => {
          setError("");
          setConfirmando(true);
        }}
        className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700 transition hover:bg-red-100"
      >
        <FiTrash2 className="size-4" />
        Eliminar
      </button>
      {error && <p className="text-[11px] text-red-600">{error}</p>}

      <ModalConfirmacion
        abierto={confirmando}
        titulo="Eliminar auditoría de seguridad"
        descripcion="Esta acción no se puede deshacer. Se borrarán las evaluaciones, hallazgos y observaciones registradas."
        detalle={`${numero} · ${laboratorio}`}
        etiqueta="Auditorías / Seguridad"
        confirmarTexto="Sí, eliminar"
        variante="peligro"
        pendiente={pendiente}
        onConfirmar={eliminar}
        onCancelar={() => setConfirmando(false)}
      />
    </div>
  );
}
