"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FiSave } from "react-icons/fi";
import { CLASE_BOTON_PRIMARIO, CLASE_INPUT } from "@/lib/estilos";
import {
  ETIQUETA_ESTADO_EJECUCION,
  ETIQUETA_RESULTADO_ORDEN,
  ESTADOS_EJECUCION,
  RESULTADOS_ORDEN,
  type EstadoEjecucion,
  type ResultadoOrden,
} from "@/lib/mantenimiento";
import type { OrdenMantenimiento } from "@/lib/tipos-mantenimiento";
import { actualizarOrdenMantenimiento } from "../actions";

export function EjecucionOrden({ orden }: { orden: OrdenMantenimiento }) {
  const router = useRouter();
  const [estadoEjecucion, setEstadoEjecucion] = useState<EstadoEjecucion>(
    orden.estado_ejecucion
  );
  const [fechaInicio, setFechaInicio] = useState(orden.fecha_inicio ?? "");
  const [fechaFin, setFechaFin] = useState(orden.fecha_fin ?? "");
  const [tecnico, setTecnico] = useState(orden.tecnico_ejecutor ?? "");
  const [tiempo, setTiempo] = useState(orden.tiempo_invertido ?? "");
  const [trabajo, setTrabajo] = useState(orden.trabajo_realizado ?? "");
  const [repuestosUsados, setRepuestosUsados] = useState(
    orden.repuestos_utilizados ?? ""
  );
  const [resultado, setResultado] = useState<ResultadoOrden | "">(
    orden.resultado ?? ""
  );
  const [observaciones, setObservaciones] = useState(
    orden.observaciones_cierre ?? ""
  );
  const [recibido, setRecibido] = useState(
    orden.recibido_conforme_por ?? ""
  );
  const [firmaFecha, setFirmaFecha] = useState(orden.firma_fecha ?? "");
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [pendiente, startTransition] = useTransition();

  const cerrada =
    orden.estado_ejecucion === "completada" ||
    orden.estado_ejecucion === "cancelada";

  function guardar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendiente || cerrada) return;

    if (
      (estadoEjecucion === "en_proceso" ||
        estadoEjecucion === "en_espera_repuesto" ||
        estadoEjecucion === "completada") &&
      tecnico.trim().length < 2
    ) {
      setError("Escribe el nombre del técnico ejecutor.");
      return;
    }

    if (estadoEjecucion === "completada") {
      if (!fechaFin) {
        setError("Indica la fecha de finalización.");
        return;
      }

      if (trabajo.trim().length < 10) {
        setError("Describe el trabajo realizado (mínimo 10 caracteres).");
        return;
      }

      if (!resultado) {
        setError("Selecciona el resultado del mantenimiento.");
        return;
      }
    }

    if (estadoEjecucion === "cancelada" && observaciones.trim().length < 5) {
      setError("Explica el motivo de la cancelación.");
      return;
    }

    setError("");

    startTransition(async () => {
      const resultadoAccion = await actualizarOrdenMantenimiento(orden.id, {
        estadoEjecucion,
        fechaInicio,
        fechaFin,
        tecnicoEjecutor: tecnico,
        tiempoInvertido: tiempo,
        trabajoRealizado: trabajo,
        repuestosUtilizados: repuestosUsados,
        resultado,
        observacionesCierre: observaciones,
        recibidoConformePor: recibido,
        firmaFecha,
      });

      if (!resultadoAccion.ok) {
        setError(
          resultadoAccion.error ?? "No se pudo actualizar la orden."
        );
        return;
      }

      setMensaje(resultadoAccion.mensaje ?? "Orden actualizada.");
      router.refresh();
    });
  }

  return (
    <section className="rounded-xl border border-borde bg-tarjeta p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="etiqueta-tecnica text-[9px] text-acento">
            Orden de mantenimiento
          </p>
          <h2 className="mt-1 text-base font-semibold text-texto">
            {orden.codigo}
          </h2>
        </div>
        <span className="rounded-md bg-superficie-clara px-2 py-1 text-[10px] font-semibold tracking-[0.08em] uppercase text-tenue">
          {ETIQUETA_ESTADO_EJECUCION[orden.estado_ejecucion]}
        </span>
      </div>

      {cerrada ? (
        <p className="mt-3 rounded-lg border border-borde bg-superficie-clara px-3 py-2 text-sm text-tenue">
          La orden está cerrada y ya no se puede modificar. Los datos de cierre
          se muestran en el detalle.
        </p>
      ) : (
        <form onSubmit={guardar} className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-texto">
                Estado de ejecución
              </span>
              <select
                value={estadoEjecucion}
                onChange={(evento) =>
                  setEstadoEjecucion(
                    evento.target.value as EstadoEjecucion
                  )
                }
                disabled={pendiente}
                className={CLASE_INPUT}
              >
                {ESTADOS_EJECUCION.map((estado) => (
                  <option key={estado} value={estado}>
                    {ETIQUETA_ESTADO_EJECUCION[estado]}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-texto">
                Fecha de inicio
              </span>
              <input
                type="date"
                value={fechaInicio}
                onChange={(evento) => setFechaInicio(evento.target.value)}
                disabled={pendiente}
                className={CLASE_INPUT}
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-texto">
                Fecha de finalización
              </span>
              <input
                type="date"
                value={fechaFin}
                onChange={(evento) => setFechaFin(evento.target.value)}
                disabled={pendiente}
                className={CLASE_INPUT}
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-texto">
                Técnico ejecutor
              </span>
              <input
                type="text"
                value={tecnico}
                onChange={(evento) => setTecnico(evento.target.value)}
                maxLength={120}
                disabled={pendiente}
                className={CLASE_INPUT}
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-texto">
                Tiempo invertido
              </span>
              <input
                type="text"
                value={tiempo}
                onChange={(evento) => setTiempo(evento.target.value)}
                maxLength={60}
                disabled={pendiente}
                placeholder="Ej. 2 horas"
                className={CLASE_INPUT}
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-texto">
                Resultado
              </span>
              <select
                value={resultado}
                onChange={(evento) =>
                  setResultado(evento.target.value as ResultadoOrden | "")
                }
                disabled={pendiente}
                className={CLASE_INPUT}
              >
                <option value="">Selecciona el resultado</option>
                {RESULTADOS_ORDEN.map((valor) => (
                  <option key={valor} value={valor}>
                    {ETIQUETA_RESULTADO_ORDEN[valor]}
                  </option>
                ))}
              </select>
            </label>

            <label className="block sm:col-span-2 lg:col-span-3">
              <span className="mb-1.5 block text-sm font-medium text-texto">
                Trabajo realizado
              </span>
              <textarea
                value={trabajo}
                onChange={(evento) => setTrabajo(evento.target.value)}
                maxLength={2000}
                rows={3}
                disabled={pendiente}
                className={CLASE_INPUT}
              />
            </label>

            <label className="block sm:col-span-2 lg:col-span-3">
              <span className="mb-1.5 block text-sm font-medium text-texto">
                Repuestos utilizados
              </span>
              <textarea
                value={repuestosUsados}
                onChange={(evento) => setRepuestosUsados(evento.target.value)}
                maxLength={2000}
                rows={2}
                disabled={pendiente}
                className={CLASE_INPUT}
              />
            </label>

            <label className="block sm:col-span-2 lg:col-span-3">
              <span className="mb-1.5 block text-sm font-medium text-texto">
                Observaciones de cierre
              </span>
              <textarea
                value={observaciones}
                onChange={(evento) => setObservaciones(evento.target.value)}
                maxLength={1000}
                rows={2}
                disabled={pendiente}
                className={CLASE_INPUT}
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-texto">
                Recibido conforme por
              </span>
              <input
                type="text"
                value={recibido}
                onChange={(evento) => setRecibido(evento.target.value)}
                maxLength={120}
                disabled={pendiente}
                className={CLASE_INPUT}
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-texto">
                Fecha de firma
              </span>
              <input
                type="date"
                value={firmaFecha}
                onChange={(evento) => setFirmaFecha(evento.target.value)}
                disabled={pendiente}
                className={CLASE_INPUT}
              />
            </label>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {error}
            </p>
          )}

          {mensaje && (
            <p className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">
              {mensaje}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={pendiente}
              className={`inline-flex items-center gap-2 ${CLASE_BOTON_PRIMARIO}`}
            >
              <FiSave className="size-4" />
              {pendiente ? "Guardando…" : "Guardar orden"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
