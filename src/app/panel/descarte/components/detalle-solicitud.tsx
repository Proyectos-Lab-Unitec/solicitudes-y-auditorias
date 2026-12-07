import { BadgeEstadoDescarte } from "@/components/estado-descarte";
import {
  ETIQUETA_ESTADO_DESCARTE,
  ETIQUETA_TIPO_BAJA,
  formatearCantidad,
  formatearFecha,
  formatearFechaHora,
  formatearLempiras,
} from "@/lib/descarte";
import { ETIQUETA_ROL } from "@/lib/roles";
import type { SolicitudDescarte } from "@/lib/tipos-descarte";

function Dato({
  etiqueta,
  valor,
  secundario,
}: {
  etiqueta: string;
  valor: string;
  secundario?: string | null;
}) {
  return (
    <div>
      <dt className="etiqueta-tecnica text-[9px] text-tenue">{etiqueta}</dt>
      <dd className="mt-1 text-sm text-texto">{valor}</dd>
      {secundario && <dd className="text-xs text-tenue">{secundario}</dd>}
    </div>
  );
}

function Seccion({
  titulo,
  children,
}: {
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-borde bg-tarjeta p-5">
      <h2 className="text-base font-semibold text-texto">{titulo}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function DetalleSolicitudDescarte({
  solicitud,
}: {
  solicitud: SolicitudDescarte;
}) {
  return (
    <div className="space-y-4">
      <Seccion titulo="A. Datos de la solicitud">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Dato etiqueta="No. de solicitud" valor={solicitud.codigo} />
          <Dato
            etiqueta="Fecha de requerimiento"
            valor={formatearFecha(solicitud.fecha_requerimiento)}
          />
          <Dato
            etiqueta="Solicitante"
            valor={solicitud.solicitante?.nombre ?? "—"}
            secundario={solicitud.solicitante?.correo}
          />
          <Dato
            etiqueta="Área / rol"
            valor={solicitud.solicitante?.area || "—"}
            secundario={
              solicitud.solicitante
                ? ETIQUETA_ROL[solicitud.solicitante.rol]
                : undefined
            }
          />
          <Dato
            etiqueta="Laboratorio"
            valor={solicitud.laboratorio_nombre}
          />
          <Dato
            etiqueta="Tipo de baja"
            valor={ETIQUETA_TIPO_BAJA[solicitud.tipo_baja]}
          />
          <div>
            <dt className="etiqueta-tecnica text-[9px] text-tenue">Estado</dt>
            <dd className="mt-1">
              <BadgeEstadoDescarte estado={solicitud.estado} />
            </dd>
          </div>
          <Dato
            etiqueta="Creada"
            valor={formatearFechaHora(solicitud.creado_en)}
          />
        </dl>

        <div className="mt-4 border-t border-borde pt-4">
          <p className="etiqueta-tecnica text-[9px] text-tenue">
            Motivo general
          </p>
          <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-texto">
            {solicitud.motivo}
          </p>
        </div>
      </Seccion>

      <Seccion titulo="B. Activos">
        {solicitud.activos.length === 0 ? (
          <p className="text-sm text-tenue">La solicitud no tiene activos.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-borde">
            <table className="w-full min-w-[64rem] border-collapse text-sm">
              <thead className="bg-superficie-clara text-left">
                <tr>
                  {[
                    "Cant.",
                    "Descripción",
                    "Marca",
                    "Serie",
                    "No. inventario",
                    "No. activo",
                    "Etiqueta",
                    "Costo original",
                    "Valor en libros",
                    "Valor de venta",
                    "Motivo",
                  ].map((titulo) => (
                    <th
                      key={titulo}
                      className="border-b border-borde px-3 py-2 text-xs font-semibold text-tenue"
                    >
                      {titulo}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {solicitud.activos.map((activo) => (
                  <tr
                    key={activo.id}
                    className="border-b border-borde/70 last:border-0"
                  >
                    <td className="px-3 py-2 text-center text-texto">
                      {formatearCantidad(activo.cantidad)}
                    </td>
                    <td className="px-3 py-2 text-texto">
                      {activo.descripcion}
                    </td>
                    <td className="px-3 py-2 text-tenue">
                      {activo.marca || "—"}
                    </td>
                    <td className="px-3 py-2 text-tenue">
                      {activo.serie || "—"}
                    </td>
                    <td className="px-3 py-2 text-tenue">
                      {activo.numero_inventario || "—"}
                    </td>
                    <td className="px-3 py-2 text-tenue">
                      {activo.numero_activo_jde || "—"}
                    </td>
                    <td className="px-3 py-2 text-tenue">
                      {activo.etiqueta || "—"}
                    </td>
                    <td className="px-3 py-2 text-right text-texto">
                      {formatearLempiras(activo.costo_original)}
                    </td>
                    <td className="px-3 py-2 text-right text-texto">
                      {formatearLempiras(activo.valor_en_libros)}
                    </td>
                    <td className="px-3 py-2 text-right text-texto">
                      {formatearLempiras(activo.valor_venta)}
                    </td>
                    <td className="px-3 py-2 text-tenue">
                      {activo.motivo_baja || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Seccion>

      <Seccion titulo="C. Documentos de soporte">
        {solicitud.documentos.length === 0 ? (
          <p className="text-sm text-tenue">
            No se registraron documentos de soporte.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-borde">
            <table className="w-full min-w-[36rem] border-collapse text-sm">
              <thead className="bg-superficie-clara text-left">
                <tr>
                  <th className="border-b border-borde px-3 py-2 text-xs font-semibold text-tenue">
                    Tipo de documento
                  </th>
                  <th className="border-b border-borde px-3 py-2 text-xs font-semibold text-tenue">
                    N.º de documento
                  </th>
                  <th className="border-b border-borde px-3 py-2 text-xs font-semibold text-tenue">
                    Detalle
                  </th>
                </tr>
              </thead>
              <tbody>
                {solicitud.documentos.map((documento) => (
                  <tr
                    key={documento.id}
                    className="border-b border-borde/70 last:border-0"
                  >
                    <td className="px-3 py-2 text-texto">
                      {documento.tipo_documento}
                    </td>
                    <td className="px-3 py-2 text-tenue">
                      {documento.numero_documento || "—"}
                    </td>
                    <td className="px-3 py-2 text-tenue">
                      {documento.detalle || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Seccion>

      <Seccion titulo="D. Revisión">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Dato
            etiqueta="Recibido por"
            valor={solicitud.revisor?.nombre ?? "—"}
            secundario={formatearFechaHora(solicitud.revisado_en)}
          />
          <Dato
            etiqueta="Decisión"
            valor={ETIQUETA_ESTADO_DESCARTE[solicitud.estado]}
          />
        </dl>

        {solicitud.comentario_admin && (
          <div className="mt-4 rounded-lg border border-borde bg-superficie-clara px-3 py-2">
            <p className="etiqueta-tecnica text-[9px] text-tenue">
              Motivo / comentarios
            </p>
            <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-texto">
              {solicitud.comentario_admin}
            </p>
          </div>
        )}
      </Seccion>

      <Seccion titulo="E. Datos del AF-02 y autorizaciones">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Dato
            etiqueta="Solicitado por"
            valor={solicitud.solicitado_por || "—"}
          />
          <Dato
            etiqueta="Fecha de solicitud"
            valor={formatearFecha(solicitud.fecha_solicitud)}
          />
          <Dato
            etiqueta="Autorización 1 (Contraloría)"
            valor={solicitud.autorizacion_1_nombre || "—"}
            secundario={formatearFecha(solicitud.autorizacion_1_fecha)}
          />
          <Dato
            etiqueta="Autorización 2 (Vicepresidencia Financiera)"
            valor={solicitud.autorizacion_2_nombre || "—"}
            secundario={formatearFecha(solicitud.autorizacion_2_fecha)}
          />
        </dl>
      </Seccion>
    </div>
  );
}
