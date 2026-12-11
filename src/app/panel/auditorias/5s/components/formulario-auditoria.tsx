"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  FiCheck,
  FiLoader,
  FiRotateCcw,
  FiSave,
} from "react-icons/fi";
import { useToast } from "@/components/toast";
import {
  calcular5S,
  etiquetaPaso5S,
  formatearPorcentaje,
  nivel5S,
  type Auditoria5SFila,
  type LaboratorioAuditoria,
  type Paso5S,
  type Respuesta5SFila,
} from "@/lib/auditorias";
import { CLASE_BOTON_PRIMARIO, CLASE_INPUT } from "@/lib/estilos";
import { guardarAuditoria5s, reabrirAuditoria5s } from "../actions";
import { GraficoTelarana } from "./grafico-telarana";

type RespuestaEditable = {
  paso: number;
  criterioOrden: number;
  criterioTexto: string;
  puntajeMaximo: number;
  orden: number;
  puntaje: string;
  hallazgos: string;
  observacion: string;
};

function aEditable(respuesta: Respuesta5SFila): RespuestaEditable {
  return {
    paso: respuesta.paso,
    criterioOrden: respuesta.criterio_orden,
    criterioTexto: respuesta.criterio_texto,
    puntajeMaximo: Number(respuesta.puntaje_maximo),
    orden: respuesta.orden,
    puntaje: String(respuesta.puntaje),
    hallazgos: String(respuesta.hallazgos),
    observacion: respuesta.observacion ?? "",
  };
}

export function FormularioAuditoria5S({
  auditoria,
  laboratorio,
  respuestas,
  pasos,
  soloLectura,
}: {
  auditoria: Auditoria5SFila;
  laboratorio: LaboratorioAuditoria;
  respuestas: Respuesta5SFila[];
  pasos: Paso5S[];
  soloLectura: boolean;
}) {
  const router = useRouter();
  const { success, error: toastError } = useToast();
  const [filas, setFilas] = useState<RespuestaEditable[]>(() =>
    respuestas.map(aEditable)
  );
  const [observaciones, setObservaciones] = useState(
    auditoria.observaciones ?? ""
  );
  const [error, setError] = useState("");
  const [pendiente, startTransition] = useTransition();
  const [reabriendo, startReabrir] = useTransition();

  const resultado = useMemo(
    () =>
      calcular5S(
        filas.map((fila) => ({
          paso: fila.paso,
          puntaje: Number(fila.puntaje || "0"),
          puntaje_maximo: fila.puntajeMaximo,
        })),
        pasos
      ),
    [filas, pasos]
  );

  const bloqueado = soloLectura || auditoria.estado === "completada";
  const nivel = nivel5S(resultado.porcentaje);
  const pasosOrdenados = [...pasos]
    .filter((paso) => paso.activo)
    .sort((a, b) => a.orden - b.orden || a.paso - b.paso);

  function actualizar(
    paso: number,
    criterioOrden: number,
    campo: "puntaje" | "hallazgos" | "observacion",
    valor: string
  ) {
    setFilas((actuales) =>
      actuales.map((fila) =>
        fila.paso === paso && fila.criterioOrden === criterioOrden
          ? { ...fila, [campo]: valor }
          : fila
      )
    );
  }

  function guardar(completar: boolean) {
    if (pendiente || bloqueado) return;
    setError("");

    startTransition(async () => {
      const respuesta = await guardarAuditoria5s(
        auditoria.id,
        filas.map((fila) => ({
          paso: fila.paso,
          criterioOrden: fila.criterioOrden,
          puntaje: fila.puntaje,
          hallazgos: fila.hallazgos,
          observacion: fila.observacion,
        })),
        observaciones,
        completar
      );

      if (!respuesta.ok) {
        setError(respuesta.error ?? "No se pudo guardar la auditoría.");
        toastError(respuesta.error ?? "No se pudo guardar la auditoría.");
        return;
      }

      success(respuesta.mensaje ?? "Auditoría guardada.");
      router.refresh();
    });
  }

  function reabrir() {
    if (reabriendo) return;
    startReabrir(async () => {
      const respuesta = await reabrirAuditoria5s(auditoria.id);
      if (!respuesta.ok) {
        toastError(respuesta.error ?? "No se pudo reabrir la auditoría.");
        return;
      }
      success(respuesta.mensaje ?? "Auditoría reabierta.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-borde bg-tarjeta p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="etiqueta-tecnica text-[9px] text-acento">
              Resumen de la auditoría
            </p>
            <h2 className="mt-1 text-lg font-semibold text-texto">
              {laboratorio.nombre}
            </h2>
            <p className="mt-1 text-sm text-tenue">
              {resultado.total.toFixed(2)} / {resultado.maximo.toFixed(2)} puntos
              · {formatearPorcentaje(resultado.porcentaje)} ·{" "}
              <span className={nivel.clase}>{nivel.nivel}</span>
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 text-right">
            <div className="rounded-lg border border-borde bg-superficie-clara px-3 py-2">
              <p className="etiqueta-tecnica text-[8px] text-tenue">Puntaje</p>
              <p className="text-lg font-semibold text-texto">
                {resultado.total.toFixed(1)}
              </p>
            </div>
            <div className="rounded-lg border border-borde bg-superficie-clara px-3 py-2">
              <p className="etiqueta-tecnica text-[8px] text-tenue">Máximo</p>
              <p className="text-lg font-semibold text-texto">
                {resultado.maximo.toFixed(1)}
              </p>
            </div>
            <div className="rounded-lg border border-borde bg-superficie-clara px-3 py-2">
              <p className="etiqueta-tecnica text-[8px] text-tenue">Avance</p>
              <p className="text-lg font-semibold text-texto">
                {formatearPorcentaje(resultado.porcentaje)}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-borde bg-tarjeta p-5">
        <div className="mb-2">
          <p className="etiqueta-tecnica text-[9px] text-acento">
            Gráfico de telaraña
          </p>
          <h2 className="mt-1 text-base font-semibold text-texto">
            Comportamiento de las 5S
          </h2>
          <p className="mt-1 text-xs text-tenue">
            Cada eje muestra el porcentaje obtenido en la S correspondiente.
          </p>
        </div>
        <GraficoTelarana datos={resultado.pasos} />
      </section>

      <div className="space-y-4">
        {pasosOrdenados.map((paso) => {
          const propias = filas
            .filter((fila) => fila.paso === paso.paso)
            .sort((a, b) => a.orden - b.orden);
          const calculado = resultado.pasos.find(
            (item) => item.paso === paso.paso
          );

          return (
            <section
              key={paso.paso}
              className="rounded-xl border border-borde bg-tarjeta"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-borde px-4 py-3">
                <div>
                  <p className="etiqueta-tecnica text-[9px] text-acento">
                    {etiquetaPaso5S(paso.paso)}
                  </p>
                  <h3 className="text-base font-semibold text-texto">
                    {paso.nombre}
                  </h3>
                </div>
                <div className="text-right text-sm text-tenue">
                  <p>
                    {calculado?.puntaje.toFixed(2) ?? "0"} /{" "}
                    {calculado?.maximo.toFixed(2) ?? "0"} puntos
                  </p>
                  <p className="text-xs">
                    {formatearPorcentaje(calculado?.porcentaje ?? 0)}
                  </p>
                </div>
              </div>

              <div className="divide-y divide-borde">
                {propias.map((fila, indice) => (
                  <div key={`${fila.paso}-${fila.criterioOrden}`} className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm leading-6 text-texto">
                        <span className="mr-1 font-semibold text-tenue">
                          {indice + 1}.
                        </span>
                        {fila.criterioTexto}
                      </p>
                      <span className="shrink-0 rounded-md bg-superficie-clara px-2 py-0.5 text-[10px] font-semibold text-tenue">
                        Máx. {fila.puntajeMaximo}
                      </span>
                    </div>

                    <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-[0.8fr_0.7fr_2fr]">
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-medium text-tenue">
                          Puntos obtenidos
                        </span>
                        <select
                          value={fila.puntaje}
                          onChange={(evento) =>
                            actualizar(
                              fila.paso,
                              fila.criterioOrden,
                              "puntaje",
                              evento.target.value
                            )
                          }
                          disabled={bloqueado || pendiente}
                          className={`${CLASE_INPUT} text-sm`}
                        >
                          {Array.from(
                            { length: fila.puntajeMaximo + 1 },
                            (_, valor) => valor
                          ).map((valor) => (
                            <option key={valor} value={valor}>
                              {valor}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block">
                        <span className="mb-1 block text-[11px] font-medium text-tenue">
                          Hallazgos
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={99}
                          value={fila.hallazgos}
                          onChange={(evento) =>
                            actualizar(
                              fila.paso,
                              fila.criterioOrden,
                              "hallazgos",
                              evento.target.value
                            )
                          }
                          disabled={bloqueado || pendiente}
                          className={`${CLASE_INPUT} text-sm`}
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1 block text-[11px] font-medium text-tenue">
                          Observación
                        </span>
                        <input
                          type="text"
                          value={fila.observacion}
                          onChange={(evento) =>
                            actualizar(
                              fila.paso,
                              fila.criterioOrden,
                              "observacion",
                              evento.target.value
                            )
                          }
                          maxLength={1000}
                          disabled={bloqueado || pendiente}
                          placeholder="Describe el hallazgo si se perdieron puntos."
                          className={`${CLASE_INPUT} text-sm`}
                        />
                      </label>
                    </div>
                  </div>
                ))}

                {propias.length === 0 && (
                  <p className="px-4 py-4 text-sm text-tenue">
                    Esta S no tiene criterios activos.
                  </p>
                )}
              </div>
            </section>
          );
        })}
      </div>

      <section className="rounded-xl border border-borde bg-tarjeta p-5">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-texto">
            Observaciones generales
          </span>
          <textarea
            value={observaciones}
            onChange={(evento) => setObservaciones(evento.target.value)}
            rows={4}
            maxLength={2000}
            disabled={bloqueado || pendiente}
            placeholder="Conclusiones, recomendaciones o notas de la auditoría."
            className={CLASE_INPUT}
          />
        </label>

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </p>
        )}

        <div className="mt-4 flex flex-wrap justify-end gap-2">
          {!bloqueado && (
            <>
              <button
                type="button"
                onClick={() => guardar(false)}
                disabled={pendiente}
                className="inline-flex items-center gap-2 rounded-lg border border-borde bg-white px-4 py-2.5 text-sm font-medium text-tenue transition hover:bg-superficie-clara disabled:opacity-60"
              >
                {pendiente ? (
                  <FiLoader className="size-4 animate-spin" />
                ) : (
                  <FiSave className="size-4" />
                )}
                {pendiente ? "Guardando…" : "Guardar borrador"}
              </button>
              <button
                type="button"
                onClick={() => guardar(true)}
                disabled={pendiente}
                className={`inline-flex items-center gap-2 ${CLASE_BOTON_PRIMARIO}`}
              >
                {pendiente ? (
                  <FiLoader className="size-4 animate-spin" />
                ) : (
                  <FiCheck className="size-4" />
                )}
                {pendiente ? "Guardando…" : "Completar auditoría"}
              </button>
            </>
          )}

          {auditoria.estado === "completada" && !soloLectura && (
            <button
              type="button"
              onClick={reabrir}
              disabled={reabriendo}
              className="inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-800 transition hover:bg-amber-100 disabled:opacity-60"
            >
              {reabriendo ? (
                <FiLoader className="size-4 animate-spin" />
              ) : (
                <FiRotateCcw className="size-4" />
              )}
              {reabriendo ? "Reabriendo…" : "Reabrir para edición"}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
