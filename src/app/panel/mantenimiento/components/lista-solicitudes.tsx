"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { FiFileText, FiInbox, FiTool } from "react-icons/fi";
import {
  BadgeEstadoEjecucion,
  BadgeEstadoMantenimiento,
} from "@/components/estado-mantenimiento";
import {
  ESTADOS_MANTENIMIENTO,
  ETIQUETA_ESTADO_MANTENIMIENTO,
  ETIQUETA_PRIORIDAD,
  ETIQUETA_TIPO_MANTENIMIENTO,
  PRIORIDADES_MANTENIMIENTO,
  TIPOS_MANTENIMIENTO,
  formatearFecha,
  puedeCancelarSolicitudMantenimiento,
  puedeEditarSolicitudMantenimiento,
  recortar,
  type EstadoMantenimiento,
  type PrioridadMantenimiento,
  type TipoMantenimiento,
} from "@/lib/mantenimiento";
import { CLASE_INPUT_SM } from "@/lib/estilos";
import type { SolicitudMantenimiento } from "@/lib/tipos-mantenimiento";
import { BotonCancelarSolicitudMantenimiento } from "./acciones-solicitud";

export function ListaSolicitudesMantenimiento({
  solicitudes,
  rol,
}: {
  solicitudes: SolicitudMantenimiento[];
  rol: "usuario" | "consultor";
}) {
  const [busqueda, setBusqueda] = useState("");
  const [estado, setEstado] = useState<EstadoMantenimiento | "">("");
  const [tipo, setTipo] = useState<TipoMantenimiento | "">("");
  const [prioridad, setPrioridad] = useState<PrioridadMantenimiento | "">("");

  const resumen = useMemo(() => {
    return ESTADOS_MANTENIMIENTO.reduce<Record<EstadoMantenimiento, number>>(
      (conteo, clave) => {
        conteo[clave] = solicitudes.filter(
          (solicitud) => solicitud.estado === clave
        ).length;
        return conteo;
      },
      {
        pendiente: 0,
        devuelta: 0,
        aprobada: 0,
        rechazada: 0,
        cancelada: 0,
      }
    );
  }, [solicitudes]);

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();

    return solicitudes.filter((solicitud) => {
      if (estado && solicitud.estado !== estado) return false;
      if (tipo && solicitud.tipo !== tipo) return false;
      if (prioridad && solicitud.prioridad_sugerida !== prioridad) return false;
      if (!q) return true;

      const texto = [
        solicitud.codigo,
        solicitud.laboratorio_nombre,
        solicitud.equipo,
        solicitud.solicitante?.nombre ?? "",
        solicitud.solicitante?.area ?? "",
        solicitud.orden?.codigo ?? "",
      ]
        .join(" ")
        .toLowerCase();

      return texto.includes(q);
    });
  }, [solicitudes, busqueda, estado, tipo, prioridad]);

  return (
    <div className="space-y-4">
      <section className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {ESTADOS_MANTENIMIENTO.map((clave) => (
          <button
            key={clave}
            type="button"
            onClick={() => setEstado(estado === clave ? "" : clave)}
            className={`rounded-xl border p-3 text-left transition ${
              estado === clave
                ? "border-acento bg-superficie-clara"
                : "border-borde bg-tarjeta hover:border-acento/40"
            }`}
          >
            <p className="etiqueta-tecnica text-[9px] text-tenue">
              {ETIQUETA_ESTADO_MANTENIMIENTO[clave]}
            </p>
            <p className="mt-1 text-xl font-semibold text-texto">
              {resumen[clave]}
            </p>
          </button>
        ))}
      </section>

      <div className="grid gap-3 rounded-xl border border-borde bg-tarjeta p-3 sm:grid-cols-2 lg:grid-cols-4">
        <input
          type="search"
          value={busqueda}
          onChange={(evento) => setBusqueda(evento.target.value)}
          placeholder="Buscar por código, equipo o laboratorio"
          aria-label="Buscar solicitudes de mantenimiento"
          className={`${CLASE_INPUT_SM} lg:col-span-2`}
        />

        <select
          value={estado}
          onChange={(evento) =>
            setEstado(evento.target.value as EstadoMantenimiento | "")
          }
          aria-label="Filtrar por estado"
          className={CLASE_INPUT_SM}
        >
          <option value="">Todos los estados</option>
          {ESTADOS_MANTENIMIENTO.map((clave) => (
            <option key={clave} value={clave}>
              {ETIQUETA_ESTADO_MANTENIMIENTO[clave]}
            </option>
          ))}
        </select>

        <select
          value={tipo}
          onChange={(evento) =>
            setTipo(evento.target.value as TipoMantenimiento | "")
          }
          aria-label="Filtrar por tipo"
          className={CLASE_INPUT_SM}
        >
          <option value="">Todos los tipos</option>
          {TIPOS_MANTENIMIENTO.map((clave) => (
            <option key={clave} value={clave}>
              {ETIQUETA_TIPO_MANTENIMIENTO[clave]}
            </option>
          ))}
        </select>

        <select
          value={prioridad}
          onChange={(evento) =>
            setPrioridad(evento.target.value as PrioridadMantenimiento | "")
          }
          aria-label="Filtrar por prioridad"
          className={CLASE_INPUT_SM}
        >
          <option value="">Todas las prioridades</option>
          {PRIORIDADES_MANTENIMIENTO.map((clave) => (
            <option key={clave} value={clave}>
              {ETIQUETA_PRIORIDAD[clave]}
            </option>
          ))}
        </select>
      </div>

      {filtradas.length === 0 ? (
        <section className="rounded-xl border border-borde bg-tarjeta px-5 py-12 text-center">
          <FiInbox className="mx-auto size-8 text-tenue" />
          <h2 className="mt-3 text-base font-semibold text-texto">
            {solicitudes.length === 0
              ? "Todavía no hay solicitudes de mantenimiento"
              : "No hay solicitudes que coincidan"}
          </h2>
          <p className="mt-1 text-sm text-tenue">
            {solicitudes.length === 0
              ? "Crea la primera solicitud desde el botón de arriba."
              : "Cambia la búsqueda o los filtros."}
          </p>
        </section>
      ) : (
        <div className="space-y-3">
          {filtradas.map((solicitud) => (
            <article
              key={solicitud.id}
              className="rounded-xl border border-borde bg-tarjeta p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="etiqueta-tecnica text-[9px] text-acento">
                      {solicitud.codigo}
                    </p>
                    <span className="inline-flex items-center gap-1.5">
                      <FiFileText
                        aria-hidden
                        className="size-3.5 text-tenue"
                      />
                      <span className="text-[10px] font-medium tracking-[0.08em] uppercase text-tenue">
                        Solicitud
                      </span>
                      <BadgeEstadoMantenimiento estado={solicitud.estado} />
                    </span>
                  </div>

                  <h2 className="mt-1 text-base font-semibold text-texto">
                    {solicitud.equipo}
                  </h2>
                  <p className="mt-0.5 text-xs text-tenue">
                    {solicitud.laboratorio_nombre} ·{" "}
                    {ETIQUETA_TIPO_MANTENIMIENTO[solicitud.tipo]} · Prioridad{" "}
                    {ETIQUETA_PRIORIDAD[
                      solicitud.prioridad_sugerida
                    ].toLowerCase()}{" "}
                    · {formatearFecha(solicitud.creado_en)}
                    {rol === "consultor" && solicitud.solicitante
                      ? ` · ${solicitud.solicitante.nombre}`
                      : ""}
                  </p>
                </div>

                <Link
                  href={`/panel/mantenimiento/${solicitud.id}`}
                  className="rounded-lg border border-borde bg-white px-3 py-1.5 text-xs font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto"
                >
                  Ver detalle
                </Link>
              </div>

              {solicitud.orden && (
                <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-borde bg-superficie-clara/60 px-3 py-2">
                  <FiTool aria-hidden className="size-3.5 text-tenue" />
                  <span className="text-xs font-medium text-tenue">
                    Orden {solicitud.orden.codigo}
                  </span>
                  <BadgeEstadoEjecucion
                    estado={solicitud.orden.estado_ejecucion}
                  />
                </div>
              )}

              <p className="mt-3 border-t border-borde pt-3 text-sm text-tenue">
                {recortar(solicitud.justificacion, 220)}
              </p>

              {solicitud.comentario_admin &&
                (solicitud.estado === "devuelta" ||
                  solicitud.estado === "rechazada") && (
                  <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                    <span className="font-semibold">Observación: </span>
                    {recortar(solicitud.comentario_admin, 240)}
                  </p>
                )}

              {rol === "usuario" &&
                (puedeEditarSolicitudMantenimiento(solicitud.estado) ||
                  puedeCancelarSolicitudMantenimiento(solicitud.estado)) && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-borde pt-3">
                    {puedeEditarSolicitudMantenimiento(solicitud.estado) && (
                      <Link
                        href={`/panel/mantenimiento/${solicitud.id}/editar`}
                        className="rounded-lg border border-borde bg-white px-2.5 py-1.5 text-xs font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto"
                      >
                        Editar
                      </Link>
                    )}

                    {puedeCancelarSolicitudMantenimiento(solicitud.estado) && (
                      <BotonCancelarSolicitudMantenimiento id={solicitud.id} />
                    )}
                  </div>
                )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
