import Link from "next/link";
import { notFound } from "next/navigation";
import {
  FiArrowLeft,
  FiDownload,
  FiFileText,
  FiTool,
} from "react-icons/fi";
import {
  BadgeEstadoEjecucion,
  BadgeEstadoMantenimiento,
} from "@/components/estado-mantenimiento";
import { ToastOnMount } from "@/components/toast-on-mount";
import { requireModulo } from "@/lib/auth";
import {
  formatearFechaHora,
  puedeCancelarSolicitudMantenimiento,
  puedeEditarSolicitudMantenimiento,
} from "@/lib/mantenimiento";
import { obtenerSolicitudMantenimiento } from "@/lib/supabase/mantenimiento";
import { BotonCancelarSolicitudMantenimiento } from "../components/acciones-solicitud";
import { DetalleSolicitudMantenimiento } from "../components/detalle-solicitud";

export const instant = false;

export const metadata = {
  title: "Detalle de solicitud de mantenimiento | Gestión de Laboratorios",
};

export default async function DetalleSolicitudMantenimientoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ creada?: string; actualizada?: string }>;
}) {
  const perfil = await requireModulo("mantenimiento");
  const { id } = await params;
  const avisos = await searchParams;
  const { solicitud, error } = await obtenerSolicitudMantenimiento(id);

  if (error || !solicitud) notFound();
  if (perfil.rol === "usuario" && solicitud.solicitante_id !== perfil.id) {
    notFound();
  }

  const esPropietario = solicitud.solicitante_id === perfil.id;
  const puedeEditar =
    perfil.rol === "usuario" &&
    esPropietario &&
    puedeEditarSolicitudMantenimiento(solicitud.estado);
  const puedeCancelar =
    perfil.rol === "usuario" &&
    esPropietario &&
    puedeCancelarSolicitudMantenimiento(solicitud.estado);

  return (
    <div className="space-y-5">
      <Link
        href="/panel/mantenimiento"
        className="inline-flex items-center gap-2 text-sm font-medium text-tenue transition hover:text-acento"
      >
        <FiArrowLeft className="size-4" />
        Volver a solicitudes
      </Link>

      {avisos.creada && (
        <ToastOnMount mensaje="Solicitud creada correctamente." />
      )}

      {avisos.actualizada && (
        <ToastOnMount mensaje="Solicitud actualizada y enviada nuevamente a revisión." />
      )}

      <section className="rounded-xl border border-borde bg-tarjeta p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="etiqueta-tecnica text-[9px] text-acento">
                {solicitud.codigo}
              </p>
              <span className="inline-flex items-center gap-1.5">
                <FiFileText aria-hidden className="size-3.5 text-tenue" />
                <span className="text-[10px] font-medium tracking-[0.08em] uppercase text-tenue">
                  Solicitud
                </span>
                <BadgeEstadoMantenimiento estado={solicitud.estado} />
              </span>
              {solicitud.orden && (
                <span className="inline-flex items-center gap-1.5">
                  <FiTool aria-hidden className="size-3.5 text-tenue" />
                  <span className="text-[10px] font-medium tracking-[0.08em] uppercase text-tenue">
                    Orden {solicitud.orden.codigo}
                  </span>
                  <BadgeEstadoEjecucion
                    estado={solicitud.orden.estado_ejecucion}
                  />
                </span>
              )}
            </div>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-texto">
              {solicitud.equipo}
            </h1>
            <p className="mt-1 text-sm text-tenue">
              {solicitud.laboratorio_nombre} · Creada el{" "}
              {formatearFechaHora(solicitud.creado_en)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`/api/solicitudes/mantenimiento/${solicitud.id}/documento`}
              className="inline-flex items-center gap-2 rounded-lg border border-borde bg-white px-3 py-2 text-sm font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto"
            >
              <FiDownload className="size-4" />
              Descargar Word
            </a>

            {puedeEditar && (
              <Link
                href={`/panel/mantenimiento/${solicitud.id}/editar`}
                className="rounded-lg border border-borde bg-white px-3 py-2 text-sm font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto"
              >
                Editar
              </Link>
            )}

            {puedeCancelar && (
              <BotonCancelarSolicitudMantenimiento id={solicitud.id} />
            )}
          </div>
        </div>
      </section>

      <DetalleSolicitudMantenimiento solicitud={solicitud} />
    </div>
  );
}
