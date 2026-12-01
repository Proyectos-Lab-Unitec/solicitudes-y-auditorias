import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { FiArrowLeft, FiDownload } from "react-icons/fi";
import { BadgeEstadoSolicitud } from "@/components/estado-solicitud";
import { ItemsSolicitud } from "@/components/items-solicitud";
import { requireModulo } from "@/lib/auth";
import {
  ETIQUETA_TIPO_CORREO,
  contarItems,
  formatearFechaHora,
} from "@/lib/compras";
import { createAdminClient } from "@/lib/supabase/admin";
import { obtenerSolicitud } from "@/lib/supabase/compras";
import type { CorreoEnviado } from "@/lib/tipos-compra";
import { EnviarSolicitud } from "../../components/enviar-solicitud";
import { RevisionSolicitud } from "../../components/revision-solicitud";

export const instant = false;
/** Margen para el envío manual desde el modal. */
export const maxDuration = 60;

export const metadata = {
  title: "Revisar solicitud de compra | Gestión de Laboratorios",
};

export default async function RevisionSolicitudPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ creada?: string }>;
}) {
  const perfil = await requireModulo("solicitudes");
  if (perfil.rol !== "admin") redirect("/panel");

  const { id } = await params;
  const avisos = await searchParams;
  const { solicitud, error } = await obtenerSolicitud(id);

  if (error || !solicitud) notFound();

  const supabase = createAdminClient();
  const { data: correosData } = await supabase
    .from("correos_solicitud")
    .select(
      "id, tipo, destinatario, asunto, adjunto, estado, error, creado_en"
    )
    .eq("solicitud_id", solicitud.id)
    .order("creado_en", { ascending: false });

  const correos = (correosData ?? []) as CorreoEnviado[];

  return (
    <div className="space-y-5">
      <Link
        href="/panel/solicitudes"
        className="inline-flex items-center gap-2 text-sm font-medium text-tenue transition hover:text-acento"
      >
        <FiArrowLeft className="size-4" />
        Volver a la bandeja
      </Link>

      {avisos.creada && (
        <p className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          Solicitud creada correctamente.
        </p>
      )}

      <section className="rounded-xl border border-borde bg-tarjeta p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="etiqueta-tecnica text-[9px] text-acento">
                {solicitud.codigo}
              </p>
              <BadgeEstadoSolicitud estado={solicitud.estado} />
            </div>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-texto">
              {solicitud.laboratorio_nombre}
            </h1>
            <p className="mt-1 text-sm text-tenue">
              {contarItems(solicitud.lineas)} ítem(s) · Creada el{" "}
              {formatearFechaHora(solicitud.creado_en)}
            </p>
          </div>

          <div className="flex flex-col items-end gap-2">
            <div className="flex flex-wrap justify-end gap-2">
              <a
                href={`/api/solicitudes/${solicitud.id}/documento`}
                className="inline-flex items-center gap-2 rounded-lg border border-borde bg-white px-3 py-2 text-sm font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto"
              >
                <FiDownload className="size-4" />
                Descargar Word
              </a>
              <EnviarSolicitud id={solicitud.id} codigo={solicitud.codigo} />
            </div>

            <RevisionSolicitud id={solicitud.id} estado={solicitud.estado} />
          </div>
        </div>

        <dl className="mt-5 grid gap-4 border-t border-borde pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="etiqueta-tecnica text-[9px] text-tenue">
              Solicitante
            </dt>
            <dd className="mt-1 text-sm text-texto">
              {solicitud.solicitante?.nombre ?? "—"}
            </dd>
            {solicitud.solicitante?.correo && (
              <dd className="text-xs text-tenue">
                {solicitud.solicitante.correo}
              </dd>
            )}
          </div>

          <div>
            <dt className="etiqueta-tecnica text-[9px] text-tenue">
              Área
            </dt>
            <dd className="mt-1 text-sm text-texto">
              {solicitud.solicitante?.area || "—"}
            </dd>
          </div>

          <div>
            <dt className="etiqueta-tecnica text-[9px] text-tenue">
              Última revisión
            </dt>
            <dd className="mt-1 text-sm text-texto">
              {formatearFechaHora(solicitud.revisado_en)}
            </dd>
            {solicitud.revisor?.nombre && (
              <dd className="text-xs text-tenue">
                por {solicitud.revisor.nombre}
              </dd>
            )}
          </div>

          <div>
            <dt className="etiqueta-tecnica text-[9px] text-tenue">
              Actualizada
            </dt>
            <dd className="mt-1 text-sm text-texto">
              {formatearFechaHora(solicitud.actualizado_en)}
            </dd>
          </div>
        </dl>
      </section>

      <section className="rounded-xl border border-borde bg-tarjeta p-5">
        <h2 className="text-base font-semibold text-texto">Ítems solicitados</h2>

        <ItemsSolicitud lineas={solicitud.lineas} />
      </section>

      <section className="rounded-xl border border-borde bg-tarjeta p-5">
        <h2 className="text-base font-semibold text-texto">Justificación</h2>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-tenue">
          {solicitud.justificacion}
        </p>
      </section>

      {solicitud.comentario_admin && (
        <section className="rounded-xl border border-borde bg-superficie-clara p-5">
          <h2 className="text-sm font-semibold text-texto">
            Comentario registrado
          </h2>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-tenue">
            {solicitud.comentario_admin}
          </p>
        </section>
      )}

      <section className="rounded-xl border border-borde bg-tarjeta p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-texto">Correos</h2>
          <p className="text-xs text-tenue">{correos.length} envío(s)</p>
        </div>

        {correos.length === 0 ? (
          <p className="mt-2 text-sm text-tenue">
            Todavía no se ha enviado ningún correo. La notificación automática
            se registra al crear la solicitud.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {correos.map((correo) => (
              <article
                key={correo.id}
                className="flex flex-col gap-2 rounded-lg border border-borde bg-white p-3 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-texto">
                    {correo.destinatario}
                  </p>
                  <p className="text-xs text-tenue">
                    {ETIQUETA_TIPO_CORREO[correo.tipo]} ·{" "}
                    {formatearFechaHora(correo.creado_en)}
                  </p>
                  {correo.estado === "error" && correo.error && (
                    <p className="mt-1 text-xs text-red-600">{correo.error}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {correo.adjunto && (
                    <span className="rounded-md bg-superficie-clara px-1.5 py-0.5 text-[10px] font-medium text-tenue ring-1 ring-inset ring-borde">
                      Word adjunto
                    </span>
                  )}
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.08em] uppercase ring-1 ring-inset ${
                      correo.estado === "enviado"
                        ? "bg-green-50 text-green-700 ring-green-100"
                        : "bg-red-50 text-red-700 ring-red-100"
                    }`}
                  >
                    {correo.estado === "enviado" ? "Enviado" : "Error"}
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
