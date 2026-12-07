import Link from "next/link";
import { notFound } from "next/navigation";
import { FiArrowLeft, FiDownload } from "react-icons/fi";
import { BadgeEstadoDescarte } from "@/components/estado-descarte";
import { ToastOnMount } from "@/components/toast-on-mount";
import { requireModulo } from "@/lib/auth";
import {
  ETIQUETA_TIPO_BAJA,
  formatearFechaHora,
  puedeCancelarSolicitudDescarte,
  puedeEditarSolicitudDescarte,
} from "@/lib/descarte";
import { obtenerSolicitudDescarte } from "@/lib/supabase/descarte";
import { BotonCancelarSolicitudDescarte } from "../components/acciones-solicitud";
import { DetalleSolicitudDescarte } from "../components/detalle-solicitud";

export const instant = false;

export const metadata = {
  title: "Detalle de solicitud de descarte | Gestión de Laboratorios",
};

export default async function DetalleSolicitudDescartePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ creada?: string; actualizada?: string }>;
}) {
  const perfil = await requireModulo("descarte");
  const { id } = await params;
  const avisos = await searchParams;
  const { solicitud, error } = await obtenerSolicitudDescarte(id);

  if (error || !solicitud) notFound();
  if (perfil.rol === "usuario" && solicitud.solicitante_id !== perfil.id) {
    notFound();
  }

  const esPropietario = solicitud.solicitante_id === perfil.id;
  const puedeEditar =
    perfil.rol === "usuario" &&
    esPropietario &&
    puedeEditarSolicitudDescarte(solicitud.estado);
  const puedeCancelar =
    perfil.rol === "usuario" &&
    esPropietario &&
    puedeCancelarSolicitudDescarte(solicitud.estado);

  return (
    <div className="space-y-5">
      <Link
        href="/panel/descarte"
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
              <BadgeEstadoDescarte estado={solicitud.estado} />
            </div>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-texto">
              {solicitud.laboratorio_nombre}
            </h1>
            <p className="mt-1 text-sm text-tenue">
              {ETIQUETA_TIPO_BAJA[solicitud.tipo_baja]} ·{" "}
              {solicitud.activos.length} activo(s) · Creada el{" "}
              {formatearFechaHora(solicitud.creado_en)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`/api/solicitudes/descarte/${solicitud.id}/carta`}
              className="inline-flex items-center gap-2 rounded-lg border border-borde bg-white px-3 py-2 text-sm font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto"
            >
              <FiDownload className="size-4" />
              Carta Word
            </a>
            <a
              href={`/api/solicitudes/descarte/${solicitud.id}/af02`}
              className="inline-flex items-center gap-2 rounded-lg border border-borde bg-white px-3 py-2 text-sm font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto"
            >
              <FiDownload className="size-4" />
              AF-02 Excel
            </a>

            {puedeEditar && (
              <Link
                href={`/panel/descarte/${solicitud.id}/editar`}
                className="rounded-lg border border-borde bg-white px-3 py-2 text-sm font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto"
              >
                Editar
              </Link>
            )}

            {puedeCancelar && (
              <BotonCancelarSolicitudDescarte id={solicitud.id} />
            )}
          </div>
        </div>
      </section>

      <DetalleSolicitudDescarte solicitud={solicitud} />
    </div>
  );
}
