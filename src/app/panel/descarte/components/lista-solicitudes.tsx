"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { FiInbox } from "react-icons/fi";
import { BadgeEstadoDescarte } from "@/components/estado-descarte";
import {
  ESTADOS_DESCARTE,
  ETIQUETA_ESTADO_DESCARTE,
  ETIQUETA_TIPO_BAJA,
  TIPOS_BAJA,
  formatearFecha,
  puedeCancelarSolicitudDescarte,
  puedeEditarSolicitudDescarte,
  recortar,
  type EstadoDescarte,
  type TipoBaja,
} from "@/lib/descarte";
import { CLASE_INPUT_SM } from "@/lib/estilos";
import type { SolicitudDescarte } from "@/lib/tipos-descarte";
import { BotonCancelarSolicitudDescarte } from "./acciones-solicitud";

export function ListaSolicitudesDescarte({
  solicitudes,
  rol,
}: {
  solicitudes: SolicitudDescarte[];
  rol: "usuario" | "consultor";
}) {
  const [busqueda, setBusqueda] = useState("");
  const [estado, setEstado] = useState<EstadoDescarte | "">("");
  const [tipo, setTipo] = useState<TipoBaja | "">("");

  const resumen = useMemo(() => {
    return ESTADOS_DESCARTE.reduce<Record<EstadoDescarte, number>>(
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
      if (tipo && solicitud.tipo_baja !== tipo) return false;
      if (!q) return true;

      const texto = [
        solicitud.codigo,
        solicitud.laboratorio_nombre,
        solicitud.solicitante?.nombre ?? "",
        solicitud.solicitante?.area ?? "",
        ...solicitud.activos.map((activo) =>
          [
            activo.descripcion,
            activo.numero_inventario ?? "",
            activo.numero_activo_jde ?? "",
            activo.etiqueta ?? "",
          ].join(" ")
        ),
      ]
        .join(" ")
        .toLowerCase();

      return texto.includes(q);
    });
  }, [solicitudes, busqueda, estado, tipo]);

  return (
    <div className="space-y-4">
      <section className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {ESTADOS_DESCARTE.map((clave) => (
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
              {ETIQUETA_ESTADO_DESCARTE[clave]}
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
          placeholder="Buscar por código, activo, inventario o laboratorio"
          aria-label="Buscar solicitudes de descarte"
          className={`${CLASE_INPUT_SM} lg:col-span-2`}
        />

        <select
          value={estado}
          onChange={(evento) =>
            setEstado(evento.target.value as EstadoDescarte | "")
          }
          aria-label="Filtrar por estado"
          className={CLASE_INPUT_SM}
        >
          <option value="">Todos los estados</option>
          {ESTADOS_DESCARTE.map((clave) => (
            <option key={clave} value={clave}>
              {ETIQUETA_ESTADO_DESCARTE[clave]}
            </option>
          ))}
        </select>

        <select
          value={tipo}
          onChange={(evento) =>
            setTipo(evento.target.value as TipoBaja | "")
          }
          aria-label="Filtrar por tipo de baja"
          className={CLASE_INPUT_SM}
        >
          <option value="">Todos los tipos</option>
          {TIPOS_BAJA.map((clave) => (
            <option key={clave} value={clave}>
              {ETIQUETA_TIPO_BAJA[clave]}
            </option>
          ))}
        </select>
      </div>

      {filtradas.length === 0 ? (
        <section className="rounded-xl border border-borde bg-tarjeta px-5 py-12 text-center">
          <FiInbox className="mx-auto size-8 text-tenue" />
          <h2 className="mt-3 text-base font-semibold text-texto">
            {solicitudes.length === 0
              ? "Todavía no hay solicitudes de descarte"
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
                    <BadgeEstadoDescarte estado={solicitud.estado} />
                  </div>

                  <h2 className="mt-1 text-base font-semibold text-texto">
                    {solicitud.laboratorio_nombre}
                  </h2>
                  <p className="mt-0.5 text-xs text-tenue">
                    {ETIQUETA_TIPO_BAJA[solicitud.tipo_baja]} ·{" "}
                    {solicitud.activos.length} activo(s) ·{" "}
                    {formatearFecha(solicitud.fecha_requerimiento)}
                    {rol === "consultor" && solicitud.solicitante
                      ? ` · ${solicitud.solicitante.nombre}`
                      : ""}
                  </p>
                </div>

                <Link
                  href={`/panel/descarte/${solicitud.id}`}
                  className="rounded-lg border border-borde bg-white px-3 py-1.5 text-xs font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto"
                >
                  Ver detalle
                </Link>
              </div>

              <p className="mt-3 border-t border-borde pt-3 text-sm text-tenue">
                {recortar(solicitud.motivo, 220)}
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
                (puedeEditarSolicitudDescarte(solicitud.estado) ||
                  puedeCancelarSolicitudDescarte(solicitud.estado)) && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-borde pt-3">
                    {puedeEditarSolicitudDescarte(solicitud.estado) && (
                      <Link
                        href={`/panel/descarte/${solicitud.id}/editar`}
                        className="rounded-lg border border-borde bg-white px-2.5 py-1.5 text-xs font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto"
                      >
                        Editar
                      </Link>
                    )}

                    {puedeCancelarSolicitudDescarte(solicitud.estado) && (
                      <BotonCancelarSolicitudDescarte id={solicitud.id} />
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
