import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { FiArrowLeft } from "react-icons/fi";
import { BadgeEstadoSolicitud } from "@/components/estado-solicitud";
import { requireModulo } from "@/lib/auth";
import {
  contarItems,
  formatearCantidad,
  formatearFechaHora,
} from "@/lib/compras";
import { obtenerSolicitud } from "@/lib/supabase/compras";
import { RevisionSolicitud } from "../../components/revision-solicitud";

export const instant = false;

export const metadata = {
  title: "Revisar solicitud de compra | Gestión de Laboratorios",
};

export default async function RevisionSolicitudPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const perfil = await requireModulo("solicitudes");
  if (perfil.rol !== "admin") redirect("/panel");

  const { id } = await params;
  const { solicitud, error } = await obtenerSolicitud(id);

  if (error || !solicitud) notFound();

  return (
    <div className="space-y-5">
      <Link
        href="/panel/solicitudes"
        className="inline-flex items-center gap-2 text-sm font-medium text-tenue transition hover:text-acento"
      >
        <FiArrowLeft className="size-4" />
        Volver a la bandeja
      </Link>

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

          <RevisionSolicitud id={solicitud.id} estado={solicitud.estado} />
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

        <div className="mt-3 divide-y divide-borde">
          {solicitud.lineas.map((linea) => (
            <div
              key={linea.id}
              className="flex flex-wrap items-baseline justify-between gap-2 py-2.5"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-texto">
                  {linea.item_nombre}
                </p>
                {linea.es_libre ? (
                  <p className="text-xs text-tenue">
                    Ítem no registrado en el catálogo
                  </p>
                ) : !linea.item_id ? (
                  <p className="text-xs text-tenue">
                    Ítem eliminado del catálogo
                  </p>
                ) : null}
              </div>
              <p className="text-sm font-semibold text-texto">
                {formatearCantidad(linea.cantidad)}
              </p>
            </div>
          ))}
        </div>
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
    </div>
  );
}
