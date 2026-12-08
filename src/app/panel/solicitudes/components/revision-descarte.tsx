"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ModalEdicion } from "@/components/modal-edicion";
import { useToast } from "@/components/toast";
import { CLASE_INPUT } from "@/lib/estilos";
import type { SolicitudDescarte } from "@/lib/tipos-descarte";
import { revisarSolicitudDescarte } from "../actions";

type Revision = "aprobada" | "devuelta" | "rechazada";

const CONFIG: Record<
  Revision,
  { titulo: string; etiqueta: string; descripcion: string; boton: string }
> = {
  aprobada: {
    titulo: "Aprobar solicitud",
    etiqueta: "Revisión / Aprobar",
    descripcion:
      "La solicitud quedará aprobada y podrás completar los campos editables del AF-02.",
    boton: "Aprobar",
  },
  devuelta: {
    titulo: "Devolver solicitud",
    etiqueta: "Revisión / Devolver",
    descripcion:
      "El solicitante podrá corregirla y reenviarla. Explica qué información falta.",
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

export function RevisionDescarte({
  solicitud,
}: {
  solicitud: SolicitudDescarte;
}) {
  const router = useRouter();
  const { success } = useToast();
  const [modo, setModo] = useState<Revision | null>(null);
  const [comentario, setComentario] = useState("");
  const [error, setError] = useState("");
  const [pendiente, startTransition] = useTransition();

  const pendienteRevision = solicitud.estado === "pendiente";

  function abrir(revision: Revision) {
    setError("");
    setComentario(solicitud.comentario_admin ?? "");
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
      const resultado = await revisarSolicitudDescarte(
        solicitud.id,
        modo,
        comentario
      );

      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo revisar la solicitud.");
        return;
      }

      setModo(null);
      success(resultado.mensaje ?? "Solicitud revisada.");
      router.refresh();
    });
  }

  const config = modo ? CONFIG[modo] : null;

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap justify-end gap-2">
        {pendienteRevision ? (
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
        ) : (
          <p className="text-xs text-tenue">Esta solicitud ya fue revisada.</p>
        )}
      </div>

      {modo && config && (
        <ModalEdicion
          titulo={config.titulo}
          etiqueta={config.etiqueta}
          descripcion={config.descripcion}
          guardando={pendiente}
          error={error}
          idTitulo={`revision-descarte-${modo}`}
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
    </div>
  );
}
