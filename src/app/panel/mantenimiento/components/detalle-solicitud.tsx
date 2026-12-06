import {
  BadgeEstadoEjecucion,
  BadgeEstadoMantenimiento,
} from "@/components/estado-mantenimiento";
import {
  ETIQUETA_ACTIVIDAD,
  ETIQUETA_ESTADO_EQUIPO,
  ETIQUETA_GARANTIA,
  ETIQUETA_PERIODICIDAD,
  ETIQUETA_PRIORIDAD,
  ETIQUETA_RESULTADO_ORDEN,
  ETIQUETA_SI_NO,
  ETIQUETA_TIPO_MANTENIMIENTO,
  formatearCantidad,
  formatearFecha,
  formatearFechaDocumento,
  formatearFechaHora,
  formatearLempiras,
} from "@/lib/mantenimiento";
import { ETIQUETA_ROL } from "@/lib/roles";
import type { SolicitudMantenimiento } from "@/lib/tipos-mantenimiento";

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

export function DetalleSolicitudMantenimiento({
  solicitud,
}: {
  solicitud: SolicitudMantenimiento;
}) {
  const revisor = solicitud.revisor?.nombre ?? "—";
  const orden = solicitud.orden;

  return (
    <div className="space-y-4">
      <Seccion titulo="A. Datos de la solicitud">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Dato etiqueta="No. de solicitud" valor={solicitud.codigo} />
          <Dato
            etiqueta="Fecha"
            valor={formatearFechaHora(solicitud.creado_en)}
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
          <div>
            <dt className="etiqueta-tecnica text-[9px] text-tenue">Estado</dt>
            <dd className="mt-1">
              <BadgeEstadoMantenimiento estado={solicitud.estado} />
            </dd>
          </div>
        </dl>
      </Seccion>

      <Seccion titulo="B. Tipo de solicitud y prioridad">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Dato
            etiqueta="Tipo de mantenimiento"
            valor={ETIQUETA_TIPO_MANTENIMIENTO[solicitud.tipo]}
          />
          <Dato
            etiqueta="Prioridad sugerida"
            valor={ETIQUETA_PRIORIDAD[solicitud.prioridad_sugerida]}
          />
          {solicitud.tipo_confirmado && (
            <Dato
              etiqueta="Tipo confirmado"
              valor={ETIQUETA_TIPO_MANTENIMIENTO[solicitud.tipo_confirmado]}
            />
          )}
          {solicitud.prioridad_asignada && (
            <Dato
              etiqueta="Prioridad asignada"
              valor={ETIQUETA_PRIORIDAD[solicitud.prioridad_asignada]}
            />
          )}
        </dl>
      </Seccion>

      <Seccion titulo="C. Datos del equipo o instalación">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Dato etiqueta="Equipo / instalación" valor={solicitud.equipo} />
          <Dato
            etiqueta="Código de inventario"
            valor={solicitud.codigo_inventario || "—"}
          />
          <Dato etiqueta="Marca" valor={solicitud.marca || "—"} />
          <Dato etiqueta="Modelo" valor={solicitud.modelo || "—"} />
          <Dato
            etiqueta="No. de serie"
            valor={solicitud.numero_serie || "—"}
          />
          <Dato
            etiqueta="Ubicación"
            valor={solicitud.ubicacion || "—"}
          />
          <Dato
            etiqueta="Estado actual"
            valor={ETIQUETA_ESTADO_EQUIPO[solicitud.estado_equipo]}
          />
          <Dato
            etiqueta="Último mantenimiento"
            valor={
              solicitud.ultimo_mantenimiento
                ? formatearFecha(solicitud.ultimo_mantenimiento)
                : "No registrado"
            }
          />
          <Dato
            etiqueta="En garantía"
            valor={ETIQUETA_GARANTIA[solicitud.en_garantia]}
          />
        </dl>
      </Seccion>

      <Seccion
        titulo={
          solicitud.tipo === "preventivo"
            ? "D.1 Mantenimiento preventivo"
            : "D.2 Mantenimiento correctivo"
        }
      >
        {solicitud.tipo === "preventivo" ? (
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Dato
              etiqueta="Periodicidad"
              valor={
                solicitud.periodicidad
                  ? ETIQUETA_PERIODICIDAD[solicitud.periodicidad]
                  : "—"
              }
            />
            <Dato
              etiqueta="Fecha sugerida"
              valor={formatearFecha(solicitud.fecha_sugerida)}
            />
            <Dato
              etiqueta="Horario preferido"
              valor={solicitud.horario_preferido || "—"}
            />
            <div className="sm:col-span-2 lg:col-span-4">
              <dt className="etiqueta-tecnica text-[9px] text-tenue">
                Actividades solicitadas
              </dt>
              <dd className="mt-1 flex flex-wrap gap-1.5">
                {solicitud.actividades.length === 0 ? (
                  <span className="text-sm text-tenue">—</span>
                ) : (
                  solicitud.actividades.map((actividad) => (
                    <span
                      key={actividad}
                      className="rounded-md bg-superficie-clara px-2 py-1 text-xs text-texto"
                    >
                      {ETIQUETA_ACTIVIDAD[actividad]}
                    </span>
                  ))
                )}
              </dd>
              {solicitud.actividad_otra && (
                <dd className="mt-1 text-sm text-tenue">
                  Otra: {solicitud.actividad_otra}
                </dd>
              )}
            </div>
          </dl>
        ) : (
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Dato
              etiqueta="Fecha de la falla"
              valor={formatearFecha(solicitud.fecha_falla)}
            />
            <Dato
              etiqueta="Equipo en uso al fallar"
              valor={
                solicitud.equipo_en_uso === null
                  ? "—"
                  : solicitud.equipo_en_uso
                    ? "Sí"
                    : "No"
              }
            />
            <Dato
              etiqueta="Riesgo de seguridad"
              valor={
                solicitud.riesgo_seguridad === null
                  ? "—"
                  : solicitud.riesgo_seguridad
                    ? "Sí"
                    : "No"
              }
            />
            <div className="sm:col-span-2 lg:col-span-4">
              <dt className="etiqueta-tecnica text-[9px] text-tenue">
                Descripción de la falla
              </dt>
              <dd className="mt-1 whitespace-pre-wrap text-sm leading-6 text-texto">
                {solicitud.descripcion_falla || "—"}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="etiqueta-tecnica text-[9px] text-tenue">
                Causa probable
              </dt>
              <dd className="mt-1 whitespace-pre-wrap text-sm leading-6 text-tenue">
                {solicitud.causa_probable || "—"}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="etiqueta-tecnica text-[9px] text-tenue">
                Acciones ya realizadas
              </dt>
              <dd className="mt-1 whitespace-pre-wrap text-sm leading-6 text-tenue">
                {solicitud.acciones_realizadas || "—"}
              </dd>
            </div>
          </dl>
        )}
      </Seccion>

      <Seccion titulo="E. Justificación y materiales">
        <p className="whitespace-pre-wrap text-sm leading-6 text-texto">
          {solicitud.justificacion}
        </p>

        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          <Dato
            etiqueta="Requiere repuestos"
            valor={ETIQUETA_SI_NO[solicitud.requiere_repuestos]}
          />
          <Dato
            etiqueta="Requiere proveedor externo"
            valor={ETIQUETA_SI_NO[solicitud.requiere_proveedor_externo]}
          />
        </dl>

        <div className="mt-4">
          <h3 className="text-sm font-semibold text-texto">
            Repuestos o materiales estimados
          </h3>

          {solicitud.repuestos.length === 0 ? (
            <p className="mt-1 text-sm text-tenue">No se registraron repuestos.</p>
          ) : (
            <div className="mt-2 overflow-x-auto rounded-lg border border-borde">
              <table className="w-full min-w-[36rem] border-collapse text-sm">
                <thead className="bg-superficie-clara text-left">
                  <tr>
                    <th className="border-b border-borde px-3 py-2 text-xs font-semibold text-tenue">
                      Repuesto / material
                    </th>
                    <th className="border-b border-borde px-3 py-2 text-xs font-semibold text-tenue">
                      Cantidad
                    </th>
                    <th className="border-b border-borde px-3 py-2 text-xs font-semibold text-tenue">
                      Unidad
                    </th>
                    <th className="border-b border-borde px-3 py-2 text-xs font-semibold text-tenue">
                      Observación
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {solicitud.repuestos.map((repuesto) => (
                    <tr
                      key={repuesto.id}
                      className="border-b border-borde/70 last:border-0"
                    >
                      <td className="px-3 py-2 text-texto">{repuesto.nombre}</td>
                      <td className="px-3 py-2 text-texto">
                        {formatearCantidad(repuesto.cantidad)}
                      </td>
                      <td className="px-3 py-2 text-tenue">
                        {repuesto.unidad || "—"}
                      </td>
                      <td className="px-3 py-2 text-tenue">
                        {repuesto.observacion || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Seccion>

      <Seccion titulo="F. Revisión y aprobación">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Dato
            etiqueta="Recibido por"
            valor={revisor}
            secundario={formatearFechaHora(solicitud.revisado_en)}
          />
          <Dato
            etiqueta="Decisión"
            valor={
              solicitud.estado === "devuelta"
                ? "Requiere más información"
                : solicitud.estado === "pendiente"
                  ? "Pendiente de revisión"
                  : solicitud.estado === "aprobada"
                    ? "Aprobada"
                    : solicitud.estado === "rechazada"
                      ? "Rechazada"
                      : "Cancelada"
            }
          />
          <Dato
            etiqueta="Responsable asignado"
            valor={solicitud.responsable_asignado || "—"}
          />
          <Dato
            etiqueta="Fecha estimada de ejecución"
            valor={formatearFecha(solicitud.fecha_estimada_ejecucion)}
          />
          <Dato
            etiqueta="Costo estimado"
            valor={formatearLempiras(solicitud.costo_estimado)}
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

      <Seccion titulo="G. Orden de mantenimiento y estado de ejecución">
        {!orden ? (
          <p className="text-sm text-tenue">
            La orden se genera cuando el administrador aprueba la solicitud.
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="etiqueta-tecnica text-[9px] text-acento">
                {orden.codigo}
              </span>
              <BadgeEstadoEjecucion estado={orden.estado_ejecucion} />
            </div>

            <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Dato
                etiqueta="Solicitud origen"
                valor={solicitud.codigo}
              />
              <Dato
                etiqueta="Fecha de inicio"
                valor={formatearFecha(orden.fecha_inicio)}
              />
              <Dato
                etiqueta="Fecha de finalización"
                valor={formatearFecha(orden.fecha_fin)}
              />
              <Dato
                etiqueta="Técnico ejecutor"
                valor={orden.tecnico_ejecutor || "—"}
              />
              <Dato
                etiqueta="Tiempo invertido"
                valor={orden.tiempo_invertido || "—"}
              />
              <Dato
                etiqueta="Resultado"
                valor={
                  orden.resultado
                    ? ETIQUETA_RESULTADO_ORDEN[orden.resultado]
                    : "—"
                }
              />
              <Dato
                etiqueta="Recibido conforme por"
                valor={orden.recibido_conforme_por || "—"}
              />
              <Dato
                etiqueta="Firma / fecha"
                valor={formatearFechaDocumento(orden.firma_fecha)}
              />
            </dl>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <p className="etiqueta-tecnica text-[9px] text-tenue">
                  Trabajo realizado
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-tenue">
                  {orden.trabajo_realizado || "—"}
                </p>
              </div>
              <div>
                <p className="etiqueta-tecnica text-[9px] text-tenue">
                  Repuestos utilizados
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-tenue">
                  {orden.repuestos_utilizados || "—"}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="etiqueta-tecnica text-[9px] text-tenue">
                  Observaciones de cierre
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-tenue">
                  {orden.observaciones_cierre || "—"}
                </p>
              </div>
            </div>
          </>
        )}
      </Seccion>
    </div>
  );
}
