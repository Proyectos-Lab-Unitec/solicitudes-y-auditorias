"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ModalConfirmacion } from "@/components/modal-confirmacion";
import { ModalEdicion } from "@/components/modal-edicion";
import { CLASE_INPUT } from "@/lib/estilos";
import type { EstadoCompra } from "@/lib/compras";
import {
  eliminarSolicitudCompra,
  revisarSolicitudCompra,
} from "../actions";

type Revision = "aprobada" | "devuelta" | "rechazada";

const CONFIG: Record<
  Revision,
  { titulo: string; etiqueta: string; descripcion: string; boton: string }
> = {
  aprobada: {
    titulo: "Aprobar solicitud",
    etiqueta: "Revisión / Aprobar",
    descripcion:
      "La solicitud quedará aprobada. Puedes dejar un comentario opcional.",
    boton: "Aprobar",
  },
  devuelta: {
    titulo: "Devolver solicitud",
    etiqueta: "Revisión / Devolver",
    descripcion:
      "El solicitante podrá corregirla y reenviarla. Explica qué debe cambiar.",
    boton: "Devolver",
  },
  rechazada: {
    titulo: "Rechazar solicitud",
    etiqueta: "Revisión / Rechazar",
    descripcion:
      "La solicitud quedará rechazada. Explica el motivo del rechazo.",
    boton: "Rechazar",
  },
};

export function RevisionSolicitud({
  id,
  estado,
}: {
  id: string;
  estado: EstadoCompra;
}) {
  const router = useRouter();
  const [modo, setModo] = useState<Revision | null>(null);
  const [confirmandoEliminar, setConfirmandoEliminar] = useState(false);
  const [comentario, setComentario] = useState("");
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [pendiente, startTransition] = useTransition();

  const pendienteRevision = estado === "pendiente";

  function abrir(revision: Revision) {
    setError("");
    setMensaje("");
    setComentario("");
    setModo(revision);
  }

  function guardar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!modo || pendiente) return;

    if (modo !== "aprobada" && comentario.trim().length < 5) {
      setError("Escribe un comentario de al menos 5 caracteres.");
      return;
    }

    setError("");

    startTransition(async () => {
      const resultado = await revisarSolicitudCompra(id, modo, comentario);

      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo revisar la solicitud.");
        return;
      }

      setModo(null);
      setMensaje(resultado.mensaje ?? "Solicitud revisada.");
      router.refresh();
    });
  }

  function eliminar() {
    setError("");

    startTransition(async () => {
      const resultado = await eliminarSolicitudCompra(id);

      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo eliminar la solicitud.");
        return;
      }

      router.push("/panel/solicitudes");
    });
  }

  const config = modo ? CONFIG[modo] : null;

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap justify-end gap-2">
        {pendienteRevision && (
          <>
            <button
              type="button"
              onClick={() => abrir("aprobada")}
              className="rounded-lg bg-green-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-green-700"
            >
              Aprobar
            </button>
            <button
              type="button"
              onClick={() => abrir("devuelta")}
              className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800 transition hover:bg-amber-100"
            >
              Devolver
            </button>
            <button
              type="button"
              onClick={() => abrir("rechazada")}
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-100"
            >
              Rechazar
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => {
            setError("");
            setConfirmandoEliminar(true);
          }}
          className="rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-700 transition hover:bg-red-50"
        >
          Eliminar
        </button>
      </div>

      {!pendienteRevision && (
        <p className="text-xs text-tenue">
          Esta solicitud ya fue revisada.
        </p>
      )}

      {mensaje && (
        <p className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-xs text-green-800">
          {mensaje}
        </p>
      )}

      {modo && config && (
        <ModalEdicion
          titulo={config.titulo}
          etiqueta={config.etiqueta}
          descripcion={config.descripcion}
          guardando={pendiente}
          error={error}
          idTitulo={`revision-${modo}`}
          onClose={() => setModo(null)}
          onGuardar={guardar}
          textoGuardar={config.boton}
          textoGuardando="Guardando…"
        >
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              Comentario {modo === "aprobada" ? "(opcional)" : ""}
            </span>
            <textarea
              value={comentario}
              onChange={(evento) => setComentario(evento.target.value)}
              rows={4}
              maxLength={1000}
              disabled={pendiente}
              placeholder={
                modo === "aprobada"
                  ? "Puedes dejar una nota para el solicitante."
                  : "Explica el motivo. El solicitante lo verá."
              }
              className={CLASE_INPUT}
            />
          </label>
        </ModalEdicion>
      )}

      <ModalConfirmacion
        abierto={confirmandoEliminar}
        titulo="Eliminar solicitud"
        descripcion="Se eliminarán la solicitud y todas sus líneas."
        detalle="El historial de esta solicitud se perderá. Esta acción no se puede deshacer."
        etiqueta="Solicitudes de compra"
        confirmarTexto="Sí, eliminar"
        variante="peligro"
        pendiente={pendiente}
        onConfirmar={eliminar}
        onCancelar={() => setConfirmandoEliminar(false)}
      />
    </div>
  );
}
