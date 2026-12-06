"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ModalEdicion } from "@/components/modal-edicion";
import { CLASE_INPUT } from "@/lib/estilos";
import {
  ETIQUETA_PRIORIDAD,
  ETIQUETA_TIPO_MANTENIMIENTO,
  PRIORIDADES_MANTENIMIENTO,
  TIPOS_MANTENIMIENTO,
} from "@/lib/mantenimiento";
import type { SolicitudMantenimiento } from "@/lib/tipos-mantenimiento";
import { revisarSolicitudMantenimiento } from "../actions";

type Revision = "aprobada" | "devuelta" | "rechazada";

const CONFIG: Record<
  Revision,
  { titulo: string; etiqueta: string; descripcion: string; boton: string }
> = {
  aprobada: {
    titulo: "Aprobar solicitud",
    etiqueta: "Revisión / Aprobar",
    descripcion:
      "La solicitud quedará aprobada y se generará la orden de mantenimiento.",
    boton: "Aprobar y generar orden",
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

export function RevisionMantenimiento({
  solicitud,
}: {
  solicitud: SolicitudMantenimiento;
}) {
  const router = useRouter();
  const [modo, setModo] = useState<Revision | null>(null);
  const [tipoConfirmado, setTipoConfirmado] = useState(solicitud.tipo);
  const [prioridadAsignada, setPrioridadAsignada] = useState(
    solicitud.prioridad_sugerida
  );
  const [responsableAsignado, setResponsableAsignado] = useState("");
  const [fechaEstimada, setFechaEstimada] = useState("");
  const [costo, setCosto] = useState("");
  const [comentario, setComentario] = useState("");
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [pendiente, startTransition] = useTransition();

  const pendienteRevision = solicitud.estado === "pendiente";

  function abrir(revision: Revision) {
    setError("");
    setMensaje("");
    setModo(revision);
    setTipoConfirmado(solicitud.tipo_confirmado ?? solicitud.tipo);
    setPrioridadAsignada(
      solicitud.prioridad_asignada ?? solicitud.prioridad_sugerida
    );
    setResponsableAsignado(solicitud.responsable_asignado ?? "");
    setFechaEstimada(solicitud.fecha_estimada_ejecucion ?? "");
    setCosto(
      solicitud.costo_estimado === null
        ? ""
        : String(solicitud.costo_estimado)
    );
    setComentario(solicitud.comentario_admin ?? "");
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
      const resultado = await revisarSolicitudMantenimiento(
        solicitud.id,
        modo,
        {
          tipoConfirmado,
          prioridadAsignada,
          comentario,
          responsableAsignado,
          fechaEstimadaEjecucion: fechaEstimada,
          costoEstimado: costo,
        }
      );

      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo revisar la solicitud.");
        return;
      }

      setModo(null);
      setMensaje(resultado.mensaje ?? "Solicitud revisada.");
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
          idTitulo={`revision-mantenimiento-${modo}`}
          onClose={() => setModo(null)}
          onGuardar={guardar}
          textoGuardar={config.boton}
          textoGuardando="Guardando…"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-texto">
                Tipo confirmado
              </span>
              <select
                value={tipoConfirmado}
                onChange={(evento) =>
                  setTipoConfirmado(
                    evento.target.value as typeof tipoConfirmado
                  )
                }
                disabled={pendiente}
                className={CLASE_INPUT}
              >
                {TIPOS_MANTENIMIENTO.map((valor) => (
                  <option key={valor} value={valor}>
                    {ETIQUETA_TIPO_MANTENIMIENTO[valor]}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-texto">
                Prioridad asignada
              </span>
              <select
                value={prioridadAsignada}
                onChange={(evento) =>
                  setPrioridadAsignada(
                    evento.target.value as typeof prioridadAsignada
                  )
                }
                disabled={pendiente}
                className={CLASE_INPUT}
              >
                {PRIORIDADES_MANTENIMIENTO.map((valor) => (
                  <option key={valor} value={valor}>
                    {ETIQUETA_PRIORIDAD[valor]}
                  </option>
                ))}
              </select>
            </label>

            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-sm font-medium text-texto">
                Responsable asignado
              </span>
              <input
                type="text"
                value={responsableAsignado}
                onChange={(evento) =>
                  setResponsableAsignado(evento.target.value)
                }
                maxLength={120}
                disabled={pendiente}
                placeholder="Nombre de quien ejecutará el mantenimiento"
                className={CLASE_INPUT}
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-texto">
                Fecha estimada de ejecución
              </span>
              <input
                type="date"
                value={fechaEstimada}
                onChange={(evento) => setFechaEstimada(evento.target.value)}
                disabled={pendiente}
                className={CLASE_INPUT}
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-texto">
                Costo estimado (L)
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={costo}
                onChange={(evento) => setCosto(evento.target.value)}
                disabled={pendiente}
                placeholder="0.00"
                className={CLASE_INPUT}
              />
            </label>

            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-sm font-medium text-texto">
                Motivo / comentarios{" "}
                {modo === "aprobada" ? "(opcional)" : ""}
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
          </div>
        </ModalEdicion>
      )}
    </div>
  );
}
