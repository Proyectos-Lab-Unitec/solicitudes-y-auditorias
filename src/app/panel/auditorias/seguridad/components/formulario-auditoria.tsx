"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  FiCheck,
  FiLoader,
  FiPlus,
  FiRotateCcw,
  FiSave,
  FiTrash2,
} from "react-icons/fi";
import { useToast } from "@/components/toast";
import {
  calcularSeguridad,
  CATEGORIAS_SEGURIDAD,
  ETIQUETA_CATEGORIA_SEGURIDAD,
  ETIQUETA_EVALUACION_SEGURIDAD,
  ETIQUETA_PESO_SEGURIDAD,
  formatearPorcentaje,
  nivelSeguridad,
  type AuditoriaSeguridadFila,
  type CategoriaSeguridad,
  type EvaluacionSeguridad,
  type HallazgoSeguridad,
  type LaboratorioAuditoria,
  type RespuestaSeguridadFila,
} from "@/lib/auditorias";
import { CLASE_BOTON_PRIMARIO, CLASE_INPUT } from "@/lib/estilos";
import { guardarAuditoriaSeguridad, reabrirAuditoriaSeguridad } from "../actions";

type HallazgoEditable = HallazgoSeguridad;

type RespuestaEditable = {
  id: string;
  categoria: CategoriaSeguridad;
  descripcion: string;
  peso: number;
  orden: number;
  evaluacion: EvaluacionSeguridad;
  hallazgos: HallazgoEditable[];
};

const HALLAZGO_VACIO: HallazgoEditable = {
  hallazgo: "",
  accion: "",
  responsable: "",
  fechaCompromiso: "",
};

function aEditable(respuesta: RespuestaSeguridadFila): RespuestaEditable {
  const guardados =
    Array.isArray(respuesta.hallazgos) && respuesta.hallazgos.length > 0
      ? respuesta.hallazgos
      : respuesta.hallazgo ||
          respuesta.accion ||
          respuesta.responsable ||
          respuesta.fecha_compromiso
        ? [
            {
              hallazgo: respuesta.hallazgo ?? "",
              accion: respuesta.accion ?? "",
              responsable: respuesta.responsable ?? "",
              fechaCompromiso: respuesta.fecha_compromiso ?? "",
            },
          ]
        : [];

  return {
    id: respuesta.id,
    categoria: respuesta.categoria,
    descripcion: respuesta.descripcion,
    peso: Number(respuesta.peso_aplicado),
    orden: respuesta.orden,
    evaluacion: respuesta.evaluacion,
    hallazgos:
      guardados.length > 0 ? guardados : [{ ...HALLAZGO_VACIO }],
  };
}

const OPCIONES: Array<{
  valor: Exclude<EvaluacionSeguridad, "pendiente">;
  etiqueta: string;
  clase: string;
}> = [
  {
    valor: "cumple",
    etiqueta: "Cumple",
    clase: "border-green-200 bg-green-50 text-green-700 hover:bg-green-100",
  },
  {
    valor: "no_cumple",
    etiqueta: "No cumple",
    clase: "border-red-200 bg-red-50 text-red-700 hover:bg-red-100",
  },
  {
    valor: "no_aplica",
    etiqueta: "No aplica",
    clase: "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100",
  },
];

export function FormularioAuditoriaSeguridad({
  auditoria,
  laboratorio,
  respuestas,
  soloLectura,
}: {
  auditoria: AuditoriaSeguridadFila;
  laboratorio: LaboratorioAuditoria;
  respuestas: RespuestaSeguridadFila[];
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

  const bloqueado = soloLectura || auditoria.estado === "completada";

  const resultado = useMemo(
    () =>
      calcularSeguridad(
        filas.map((fila) => ({
          evaluacion: fila.evaluacion,
          peso_aplicado: fila.peso,
        }))
      ),
    [filas]
  );

  const nivel = nivelSeguridad(resultado.cumplimiento);

  function actualizarEvaluacion(
    id: string,
    evaluacion: Exclude<EvaluacionSeguridad, "pendiente">
  ) {
    setFilas((actuales) =>
      actuales.map((fila) => {
        if (fila.id !== id) return fila;

        if (evaluacion === "no_cumple" && fila.hallazgos.length === 0) {
          return { ...fila, evaluacion, hallazgos: [{ ...HALLAZGO_VACIO }] };
        }

        return { ...fila, evaluacion };
      })
    );
  }

  function actualizarHallazgo(
    id: string,
    indice: number,
    campo: keyof HallazgoEditable,
    valor: string
  ) {
    setFilas((actuales) =>
      actuales.map((fila) =>
        fila.id === id
          ? {
              ...fila,
              hallazgos: fila.hallazgos.map((hallazgo, posicion) =>
                posicion === indice
                  ? { ...hallazgo, [campo]: valor }
                  : hallazgo
              ),
            }
          : fila
      )
    );
  }

  function agregarHallazgo(id: string) {
    setFilas((actuales) =>
      actuales.map((fila) =>
        fila.id === id
          ? { ...fila, hallazgos: [...fila.hallazgos, { ...HALLAZGO_VACIO }] }
          : fila
      )
    );
  }

  function quitarHallazgo(id: string, indice: number) {
    setFilas((actuales) =>
      actuales.map((fila) =>
        fila.id === id
          ? {
              ...fila,
              hallazgos:
                fila.hallazgos.length > 1
                  ? fila.hallazgos.filter((_, posicion) => posicion !== indice)
                  : [{ ...HALLAZGO_VACIO }],
            }
          : fila
      )
    );
  }

  function guardar(completar: boolean) {
    if (pendiente || bloqueado) return;
    setError("");

    startTransition(async () => {
      const respuesta = await guardarAuditoriaSeguridad(
        auditoria.id,
        filas.map((fila) => ({
          id: fila.id,
          evaluacion: fila.evaluacion,
          hallazgos:
            fila.evaluacion === "no_cumple" ? fila.hallazgos : [],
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
      const respuesta = await reabrirAuditoriaSeguridad(auditoria.id);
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
              {formatearPorcentaje(resultado.cumplimiento)} de cumplimiento ·{" "}
              {formatearPorcentaje(resultado.indiceRiesgo)} de índice de riesgo ·{" "}
              <span className={nivel.clase}>{nivel.nivel}</span>
            </p>
            <p className="mt-1 text-xs text-tenue">
              {resultado.evaluadas} de {resultado.total} riesgos evaluados · peso
              detectado {resultado.pesoDetectado.toFixed(0)} de{" "}
              {resultado.pesoTotal.toFixed(0)}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 text-right">
            <div className="rounded-lg border border-borde bg-superficie-clara px-3 py-2">
              <p className="etiqueta-tecnica text-[8px] text-tenue">
                Cumplimiento
              </p>
              <p className="text-lg font-semibold text-texto">
                {formatearPorcentaje(resultado.cumplimiento)}
              </p>
            </div>
            <div className="rounded-lg border border-borde bg-superficie-clara px-3 py-2">
              <p className="etiqueta-tecnica text-[8px] text-tenue">
                Índice de riesgo
              </p>
              <p className="text-lg font-semibold text-texto">
                {formatearPorcentaje(resultado.indiceRiesgo)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {CATEGORIAS_SEGURIDAD.map((categoria) => {
        const propias = filas
          .filter((fila) => fila.categoria === categoria)
          .sort((a, b) => a.orden - b.orden);

        if (propias.length === 0) return null;

        return (
          <section
            key={categoria}
            className="rounded-xl border border-borde bg-tarjeta"
          >
            <div className="border-b border-borde px-4 py-3">
              <h3 className="text-base font-semibold text-texto">
                {ETIQUETA_CATEGORIA_SEGURIDAD[categoria]}
              </h3>
              <p className="text-xs text-tenue">
                {propias.length} riesgo(s) configurado(s)
              </p>
            </div>

            <div className="divide-y divide-borde">
              {propias.map((fila) => (
                <div key={fila.id} className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <p className="max-w-3xl text-sm leading-6 text-texto">
                      {fila.descripcion}
                    </p>
                    <span className="shrink-0 rounded-md bg-superficie-clara px-2 py-0.5 text-[10px] font-semibold text-tenue">
                      Peso {fila.peso} · {ETIQUETA_PESO_SEGURIDAD[fila.peso]}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {OPCIONES.map((opcion) => {
                      const activo = fila.evaluacion === opcion.valor;
                      return (
                        <button
                          key={opcion.valor}
                          type="button"
                          onClick={() =>
                            actualizarEvaluacion(fila.id, opcion.valor)
                          }
                          disabled={bloqueado || pendiente}
                          className={`rounded-lg border px-3 py-2 text-sm font-semibold transition disabled:opacity-60 ${
                            activo
                              ? opcion.clase
                              : "border-borde bg-white text-tenue hover:bg-superficie-clara"
                          }`}
                        >
                          {opcion.etiqueta}
                        </button>
                      );
                    })}
                    <span className="self-center text-xs text-tenue">
                      {fila.evaluacion === "pendiente"
                        ? "Sin evaluar"
                        : ETIQUETA_EVALUACION_SEGURIDAD[fila.evaluacion]}
                    </span>
                  </div>

                  {fila.evaluacion === "no_cumple" && (
                    <div className="mt-4 space-y-3">
                      {fila.hallazgos.map((hallazgo, indice) => (
                        <div
                          key={`${fila.id}-${indice}`}
                          className="rounded-lg border border-red-100 bg-red-50/30 p-3"
                        >
                          <div className="mb-3 flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-red-800">
                              Hallazgo {indice + 1}
                            </p>
                            {fila.hallazgos.length > 1 && (
                              <button
                                type="button"
                                onClick={() => quitarHallazgo(fila.id, indice)}
                                disabled={bloqueado || pendiente}
                                aria-label={`Quitar hallazgo ${indice + 1}`}
                                className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2 py-1 text-[11px] font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-60"
                              >
                                <FiTrash2 className="size-3.5" />
                                Quitar
                              </button>
                            )}
                          </div>

                          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            <label className="block sm:col-span-2">
                              <span className="mb-1 block text-[11px] font-medium text-tenue">
                                Hallazgo
                              </span>
                              <input
                                type="text"
                                value={hallazgo.hallazgo}
                                onChange={(evento) =>
                                  actualizarHallazgo(
                                    fila.id,
                                    indice,
                                    "hallazgo",
                                    evento.target.value
                                  )
                                }
                                maxLength={2000}
                                disabled={bloqueado || pendiente}
                                placeholder="Describe el riesgo detectado."
                                className={`${CLASE_INPUT} text-sm`}
                              />
                            </label>

                            <label className="block">
                              <span className="mb-1 block text-[11px] font-medium text-tenue">
                                Acción
                              </span>
                              <input
                                type="text"
                                value={hallazgo.accion}
                                onChange={(evento) =>
                                  actualizarHallazgo(
                                    fila.id,
                                    indice,
                                    "accion",
                                    evento.target.value
                                  )
                                }
                                maxLength={2000}
                                disabled={bloqueado || pendiente}
                                placeholder="Acción recomendada"
                                className={`${CLASE_INPUT} text-sm`}
                              />
                            </label>

                            <label className="block">
                              <span className="mb-1 block text-[11px] font-medium text-tenue">
                                Responsable
                              </span>
                              <input
                                type="text"
                                value={hallazgo.responsable}
                                onChange={(evento) =>
                                  actualizarHallazgo(
                                    fila.id,
                                    indice,
                                    "responsable",
                                    evento.target.value
                                  )
                                }
                                maxLength={120}
                                disabled={bloqueado || pendiente}
                                className={`${CLASE_INPUT} text-sm`}
                              />
                            </label>

                            <label className="block">
                              <span className="mb-1 block text-[11px] font-medium text-tenue">
                                Fecha compromiso
                              </span>
                              <input
                                type="date"
                                value={hallazgo.fechaCompromiso}
                                onChange={(evento) =>
                                  actualizarHallazgo(
                                    fila.id,
                                    indice,
                                    "fechaCompromiso",
                                    evento.target.value
                                  )
                                }
                                disabled={bloqueado || pendiente}
                                className={`${CLASE_INPUT} text-sm`}
                              />
                            </label>
                          </div>
                        </div>
                      ))}

                      {!bloqueado && (
                        <button
                          type="button"
                          onClick={() => agregarHallazgo(fila.id)}
                          disabled={pendiente}
                          className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-60"
                        >
                          <FiPlus className="size-4" />
                          Agregar hallazgo
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        );
      })}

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
