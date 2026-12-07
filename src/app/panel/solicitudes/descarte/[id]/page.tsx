import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { FiArrowLeft, FiDownload } from "react-icons/fi";
import { BadgeEstadoDescarte } from "@/components/estado-descarte";
import { ToastOnMount } from "@/components/toast-on-mount";
import { requireModulo } from "@/lib/auth";
import { ETIQUETA_TIPO_BAJA, formatearFechaHora } from "@/lib/descarte";
import {
  listarEnviosDescarte,
  obtenerSolicitudDescarte,
} from "@/lib/supabase/descarte";
import { DetalleSolicitudDescarte } from "../../../descarte/components/detalle-solicitud";
import { DatosAf02 } from "../../components/datos-af02";
import { RevisionDescarte } from "../../components/revision-descarte";

export const instant = false;
/** Margen para el envío automático de la notificación. */
export const maxDuration = 60;

export const metadata = {
  title: "Revisar solicitud de descarte | Gestión de Laboratorios",
};

const ETIQUETA_TIPO_ENVIO: Record<string, string> = {
  notificacion: "Notificación",
  confirmacion: "Confirmación",
  decision: "Decisión",
  manual: "Envío manual",
};

export default async function RevisionSolicitudDescartePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ creada?: string; actualizada?: string }>;
}) {
  const perfil = await requireModulo("solicitudes");
  if (perfil.rol !== "admin") redirect("/panel");

  const { id } = await params;
  const avisos = await searchParams;

  const [{ solicitud, error }, { envios, error: errorEnvios }] =
    await Promise.all([
      obtenerSolicitudDescarte(id),
      listarEnviosDescarte(id),
    ]);

  if (error || !solicitud) notFound();

  return (
    <div className="space-y-5">
      <Link
        href="/panel/solicitudes/descarte"
        className="inline-flex items-center gap-2 text-sm font-medium text-tenue transition hover:text-acento"
      >
        <FiArrowLeft className="size-4" />
        Volver a la bandeja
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
              {solicitud.activos.length} activo(s) ·{" "}
              {solicitud.solicitante?.nombre ?? "Solicitante"} ·{" "}
              {formatearFechaHora(solicitud.creado_en)}
            </p>
          </div>

          <div className="flex flex-col items-end gap-2">
            <div className="flex flex-wrap justify-end gap-2">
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
            </div>

            <RevisionDescarte solicitud={solicitud} />
          </div>
        </div>
      </section>

      <DetalleSolicitudDescarte solicitud={solicitud} />

      <DatosAf02 solicitud={solicitud} />

      <section className="rounded-xl border border-borde bg-tarjeta p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-texto">Correos</h2>
          <p className="text-xs text-tenue">{envios.length} envío(s)</p>
        </div>

        {errorEnvios && (
          <p className="mt-2 text-sm text-red-700">{errorEnvios}</p>
        )}

        {envios.length === 0 ? (
          <p className="mt-2 text-sm text-tenue">
            Todavía no se ha enviado ningún correo. La notificación automática
            se registra al crear la solicitud.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {envios.map((envio) => (
              <article
                key={envio.id}
                className="flex flex-col gap-2 rounded-lg border border-borde bg-white p-3 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-texto">
                    {envio.destinatario}
                  </p>
                  <p className="text-xs text-tenue">
                    {ETIQUETA_TIPO_ENVIO[envio.tipo] ?? envio.tipo} ·{" "}
                    {formatearFechaHora(envio.creado_en)}
                  </p>
                  {envio.estado === "error" && envio.error && (
                    <p className="mt-1 text-xs text-red-600">{envio.error}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.08em] uppercase ring-1 ring-inset ${
                      envio.estado === "enviado"
                        ? "bg-green-50 text-green-700 ring-green-100"
                        : "bg-red-50 text-red-700 ring-red-100"
                    }`}
                  >
                    {envio.estado === "enviado" ? "Enviado" : "Error"}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
