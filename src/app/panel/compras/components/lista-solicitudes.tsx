"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { FiInbox } from "react-icons/fi";
import { BadgeEstadoSolicitud } from "@/components/estado-solicitud";
import {
  ESTADOS_COMPRA,
  ETIQUETA_ESTADO_COMPRA,
  contarItems,
  formatearCantidadUnidad,
  formatearFecha,
  puedeCancelarSolicitud,
  puedeEditarSolicitud,
  recortar,
  type EstadoCompra,
} from "@/lib/compras";
import { CLASE_INPUT_SM } from "@/lib/estilos";
import type { SolicitudCompra } from "@/lib/tipos-compra";
import { BotonCancelarSolicitud } from "./acciones-solicitud";

export function ListaSolicitudes({
  solicitudes,
  rol,
}: {
  solicitudes: SolicitudCompra[];
  rol: "usuario" | "consultor";
}) {
  const [busqueda, setBusqueda] = useState("");
  const [estado, setEstado] = useState<EstadoCompra | "">("");

  const resumen = useMemo(() => {
    return ESTADOS_COMPRA.reduce<Record<EstadoCompra, number>>(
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
      const coincideEstado = !estado || solicitud.estado === estado;
      if (!coincideEstado) return false;

      if (!q) return true;

      const texto = [
        solicitud.codigo,
        solicitud.laboratorio_nombre,
        solicitud.solicitante?.nombre ?? "",
        ...solicitud.lineas.map((linea) => linea.item_nombre),
      ]
        .join(" ")
        .toLowerCase();

      return texto.includes(q);
    });
  }, [solicitudes, busqueda, estado]);

  return (
    <div className="space-y-4">
      <section className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {ESTADOS_COMPRA.map((clave) => (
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
              {ETIQUETA_ESTADO_COMPRA[clave]}
            </p>
            <p className="mt-1 text-xl font-semibold text-texto">
              {resumen[clave]}
            </p>
          </button>
        ))}
      </section>

      <div className="flex flex-col gap-3 rounded-xl border border-borde bg-tarjeta p-3 sm:flex-row sm:items-center">
        <input
          type="search"
          value={busqueda}
          onChange={(evento) => setBusqueda(evento.target.value)}
          placeholder="Buscar por código, laboratorio o ítem"
          aria-label="Buscar solicitudes"
          className={`flex-1 ${CLASE_INPUT_SM}`}
        />

        <select
          value={estado}
          onChange={(evento) =>
            setEstado(evento.target.value as EstadoCompra | "")
          }
          aria-label="Filtrar por estado"
          className={`${CLASE_INPUT_SM} sm:w-52`}
        >
          <option value="">Todos los estados</option>
          {ESTADOS_COMPRA.map((clave) => (
            <option key={clave} value={clave}>
              {ETIQUETA_ESTADO_COMPRA[clave]}
            </option>
          ))}
        </select>
      </div>

      {filtradas.length === 0 ? (
        <section className="rounded-xl border border-borde bg-tarjeta px-5 py-12 text-center">
          <FiInbox className="mx-auto size-8 text-tenue" />
          <h2 className="mt-3 text-base font-semibold text-texto">
            {solicitudes.length === 0
              ? "Todavía no hay solicitudes"
              : "No hay solicitudes que coincidan"}
          </h2>
          <p className="mt-1 text-sm text-tenue">
            {solicitudes.length === 0
              ? "Crea la primera solicitud de compra desde el botón de arriba."
              : "Cambia la búsqueda o el filtro de estado."}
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
                    <BadgeEstadoSolicitud estado={solicitud.estado} />
                  </div>
                  <h2 className="mt-1 text-base font-semibold text-texto">
                    {solicitud.laboratorio_nombre}
                  </h2>
                  <p className="mt-0.5 text-xs text-tenue">
                    {formatearFecha(solicitud.creado_en)} ·{" "}
                    {contarItems(solicitud.lineas)} ítem(s)
                    {rol === "consultor" && solicitud.solicitante
                      ? ` · ${solicitud.solicitante.nombre}`
                      : ""}
                  </p>
                </div>

                <Link
                  href={`/panel/compras/${solicitud.id}`}
                  className="rounded-lg border border-borde bg-white px-3 py-1.5 text-xs font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto"
                >
                  Ver detalle
                </Link>
              </div>

              <ul className="mt-3 space-y-1 border-t border-borde pt-3">
                {solicitud.lineas.slice(0, 3).map((linea) => (
                  <li
                    key={linea.id}
                    className="flex items-baseline justify-between gap-3 text-sm text-texto"
                  >
                    <span className="min-w-0 truncate">{linea.item_nombre}</span>
                    <span className="shrink-0 text-tenue">
                      {formatearCantidadUnidad(linea.cantidad, linea.unidad)}
                    </span>
                  </li>
                ))}
                {solicitud.lineas.length > 3 && (
                  <li className="text-xs text-tenue">
                    +{solicitud.lineas.length - 3} ítem(s) más
                  </li>
                )}
              </ul>

              {solicitud.comentario_admin &&
                (solicitud.estado === "devuelta" ||
                  solicitud.estado === "rechazada") && (
                  <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                    <span className="font-semibold">Observación: </span>
                    {recortar(solicitud.comentario_admin, 220)}
                  </p>
                )}

              {rol === "usuario" &&
                (puedeEditarSolicitud(solicitud.estado) ||
                  puedeCancelarSolicitud(solicitud.estado)) && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-borde pt-3">
                    {puedeEditarSolicitud(solicitud.estado) && (
                      <Link
                        href={`/panel/compras/${solicitud.id}/editar`}
                        className="rounded-lg border border-borde bg-white px-2.5 py-1.5 text-xs font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto"
                      >
                        Editar
                      </Link>
                    )}

                    {puedeCancelarSolicitud(solicitud.estado) && (
                      <BotonCancelarSolicitud id={solicitud.id} />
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
