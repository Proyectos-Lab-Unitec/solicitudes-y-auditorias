"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FiPlus, FiSave, FiTrash2 } from "react-icons/fi";
import { useToast } from "@/components/toast";
import {
  DOCUMENTO_DETALLE_MAXIMO,
  DOCUMENTO_NUMERO_MAXIMO,
  DOCUMENTO_TIPO_MAXIMO,
  MAX_DOCUMENTOS,
} from "@/lib/descarte";
import { CLASE_BOTON_PRIMARIO, CLASE_INPUT } from "@/lib/estilos";
import type { SolicitudDescarte } from "@/lib/tipos-descarte";
import { actualizarAf02Descarte } from "../actions";

type LineaDocumento = {
  key: string;
  tipo_documento: string;
  numero_documento: string;
  detalle: string;
};

function nuevaLineaDocumento(): LineaDocumento {
  return {
    key: crypto.randomUUID(),
    tipo_documento: "",
    numero_documento: "",
    detalle: "",
  };
}

export function DatosAf02({ solicitud }: { solicitud: SolicitudDescarte }) {
  const router = useRouter();
  const { success } = useToast();
  const [solicitadoPor, setSolicitadoPor] = useState(
    solicitud.solicitado_por ?? solicitud.solicitante?.nombre ?? ""
  );
  const [fechaSolicitud, setFechaSolicitud] = useState(
    solicitud.fecha_solicitud ?? solicitud.fecha_requerimiento ?? ""
  );
  const [autorizacion1Nombre, setAutorizacion1Nombre] = useState(
    solicitud.autorizacion_1_nombre ?? ""
  );
  const [autorizacion1Fecha, setAutorizacion1Fecha] = useState(
    solicitud.autorizacion_1_fecha ?? ""
  );
  const [autorizacion2Nombre, setAutorizacion2Nombre] = useState(
    solicitud.autorizacion_2_nombre ?? ""
  );
  const [autorizacion2Fecha, setAutorizacion2Fecha] = useState(
    solicitud.autorizacion_2_fecha ?? ""
  );
  const [activos, setActivos] = useState(() =>
    solicitud.activos.map((activo) => ({
      id: activo.id,
      descripcion: activo.descripcion,
      cantidad: activo.cantidad,
      numero_activo_jde: activo.numero_activo_jde ?? "",
      etiqueta: activo.etiqueta ?? "",
      costo_original:
        activo.costo_original === null ? "" : String(activo.costo_original),
      valor_en_libros:
        activo.valor_en_libros === null ? "" : String(activo.valor_en_libros),
      valor_venta:
        activo.valor_venta === null ? "" : String(activo.valor_venta),
      motivo_baja: activo.motivo_baja ?? "",
    }))
  );
  const [documentos, setDocumentos] = useState<LineaDocumento[]>(() => {
    if (solicitud.documentos.length) {
      return solicitud.documentos.map((documento) => ({
        key: crypto.randomUUID(),
        tipo_documento: documento.tipo_documento,
        numero_documento: documento.numero_documento ?? "",
        detalle: documento.detalle ?? "",
      }));
    }

    return [nuevaLineaDocumento()];
  });
  const [error, setError] = useState("");
  const [pendiente, startTransition] = useTransition();

  if (solicitud.estado !== "aprobada") {
    return (
      <section className="rounded-xl border border-borde bg-tarjeta p-5">
        <h2 className="text-base font-semibold text-texto">
          Datos contables del AF-02
        </h2>
        <p className="mt-2 text-sm text-tenue">
          Primero aprueba la solicitud para completar los datos del AF-02.
        </p>
      </section>
    );
  }

  function actualizarActivo(
    id: string,
    campo:
      | "numero_activo_jde"
      | "etiqueta"
      | "costo_original"
      | "valor_en_libros"
      | "valor_venta"
      | "motivo_baja",
    valor: string
  ) {
    setActivos((actuales) =>
      actuales.map((activo) =>
        activo.id === id ? { ...activo, [campo]: valor } : activo
      )
    );
  }

  function actualizarDocumento(
    key: string,
    campo: "tipo_documento" | "numero_documento" | "detalle",
    valor: string
  ) {
    setDocumentos((actuales) =>
      actuales.map((documento) =>
        documento.key === key ? { ...documento, [campo]: valor } : documento
      )
    );
  }

  function agregarDocumento() {
    if (documentos.length >= MAX_DOCUMENTOS) return;
    setDocumentos((actuales) => [...actuales, nuevaLineaDocumento()]);
  }

  function quitarDocumento(key: string) {
    setDocumentos((actuales) => {
      const siguientes = actuales.filter((documento) => documento.key !== key);
      return siguientes.length > 0 ? siguientes : [nuevaLineaDocumento()];
    });
  }

  function guardar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendiente) return;

    setError("");

    startTransition(async () => {
      const resultado = await actualizarAf02Descarte(solicitud.id, {
        solicitadoPor,
        fechaSolicitud,
        autorizacion1Nombre,
        autorizacion1Fecha,
        autorizacion2Nombre,
        autorizacion2Fecha,
        activos: activos.map((activo) => ({
          id: activo.id,
          numeroActivoJde: activo.numero_activo_jde,
          etiqueta: activo.etiqueta,
          costoOriginal: activo.costo_original,
          valorEnLibros: activo.valor_en_libros,
          valorVenta: activo.valor_venta,
          motivoBaja: activo.motivo_baja,
        })),
        documentos: documentos.map((documento) => ({
          tipoDocumento: documento.tipo_documento,
          numeroDocumento: documento.numero_documento,
          detalle: documento.detalle,
        })),
      });

      if (!resultado.ok) {
        setError(
          resultado.error ?? "No se pudieron guardar los datos del AF-02."
        );
        return;
      }

      success(resultado.mensaje ?? "Datos del AF-02 guardados.");
      router.refresh();
    });
  }

  return (
    <section className="rounded-xl border border-borde bg-tarjeta p-5">
      <div>
        <p className="etiqueta-tecnica text-[9px] text-acento">
          Formato contable
        </p>
        <h2 className="mt-1 text-base font-semibold text-texto">
          Datos del AF-02
        </h2>
        <p className="mt-1 text-sm text-tenue">
          Completa los datos contables, los documentos de soporte y las
          autorizaciones. Estos datos se usarán en el Excel del AF-02.
        </p>
      </div>

      <form onSubmit={guardar} className="mt-4 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              Solicitado por
            </span>
            <input
              type="text"
              value={solicitadoPor}
              onChange={(evento) => setSolicitadoPor(evento.target.value)}
              maxLength={120}
              disabled={pendiente}
              className={CLASE_INPUT}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              Fecha de solicitud
            </span>
            <input
              type="date"
              value={fechaSolicitud}
              onChange={(evento) => setFechaSolicitud(evento.target.value)}
              disabled={pendiente}
              className={CLASE_INPUT}
            />
          </label>

          <div />

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              Autorización 1 (Contraloría)
            </span>
            <input
              type="text"
              value={autorizacion1Nombre}
              onChange={(evento) =>
                setAutorizacion1Nombre(evento.target.value)
              }
              maxLength={120}
              disabled={pendiente}
              className={CLASE_INPUT}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              Fecha autorización 1
            </span>
            <input
              type="date"
              value={autorizacion1Fecha}
              onChange={(evento) => setAutorizacion1Fecha(evento.target.value)}
              disabled={pendiente}
              className={CLASE_INPUT}
            />
          </label>

          <div />

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              Autorización 2 (Vicepresidencia Financiera)
            </span>
            <input
              type="text"
              value={autorizacion2Nombre}
              onChange={(evento) =>
                setAutorizacion2Nombre(evento.target.value)
              }
              maxLength={120}
              disabled={pendiente}
              className={CLASE_INPUT}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              Fecha autorización 2
            </span>
            <input
              type="date"
              value={autorizacion2Fecha}
              onChange={(evento) => setAutorizacion2Fecha(evento.target.value)}
              disabled={pendiente}
              className={CLASE_INPUT}
            />
          </label>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-texto">
            Datos contables por activo
          </h3>
          <p className="text-xs text-tenue">
            El número de activo, la etiqueta y los valores son opcionales.
          </p>

          <div className="mt-3 space-y-3">
            {activos.map((activo, indice) => (
              <div
                key={activo.id}
                className="rounded-lg border border-borde bg-superficie-clara/60 p-3"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="text-sm font-semibold text-texto">
                    Activo {indice + 1}: {activo.descripcion}
                  </h4>
                  <span className="text-xs text-tenue">
                    Cantidad: {activo.cantidad}
                  </span>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium text-tenue">
                      No. activo JDE
                    </span>
                    <input
                      type="text"
                      value={activo.numero_activo_jde}
                      onChange={(evento) =>
                        actualizarActivo(
                          activo.id,
                          "numero_activo_jde",
                          evento.target.value
                        )
                      }
                      maxLength={80}
                      disabled={pendiente}
                      className={`${CLASE_INPUT} text-sm`}
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium text-tenue">
                      Etiqueta
                    </span>
                    <input
                      type="text"
                      value={activo.etiqueta}
                      onChange={(evento) =>
                        actualizarActivo(
                          activo.id,
                          "etiqueta",
                          evento.target.value
                        )
                      }
                      maxLength={80}
                      disabled={pendiente}
                      className={`${CLASE_INPUT} text-sm`}
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium text-tenue">
                      Motivo de baja
                    </span>
                    <input
                      type="text"
                      value={activo.motivo_baja}
                      onChange={(evento) =>
                        actualizarActivo(
                          activo.id,
                          "motivo_baja",
                          evento.target.value
                        )
                      }
                      maxLength={1000}
                      disabled={pendiente}
                      className={`${CLASE_INPUT} text-sm`}
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium text-tenue">
                      Costo original (L)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={activo.costo_original}
                      onChange={(evento) =>
                        actualizarActivo(
                          activo.id,
                          "costo_original",
                          evento.target.value
                        )
                      }
                      disabled={pendiente}
                      className={`${CLASE_INPUT} text-sm`}
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium text-tenue">
                      Valor en libros (L)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={activo.valor_en_libros}
                      onChange={(evento) =>
                        actualizarActivo(
                          activo.id,
                          "valor_en_libros",
                          evento.target.value
                        )
                      }
                      disabled={pendiente}
                      className={`${CLASE_INPUT} text-sm`}
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium text-tenue">
                      Valor de venta (L)
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={activo.valor_venta}
                      onChange={(evento) =>
                        actualizarActivo(
                          activo.id,
                          "valor_venta",
                          evento.target.value
                        )
                      }
                      disabled={pendiente}
                      className={`${CLASE_INPUT} text-sm`}
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-texto">
                Documentos de soporte
              </h3>
              <p className="text-xs text-tenue">
                Se incluirán en el AF-02.
              </p>
            </div>

            <button
              type="button"
              onClick={agregarDocumento}
              disabled={pendiente || documentos.length >= MAX_DOCUMENTOS}
              className="inline-flex items-center gap-1.5 rounded-lg border border-borde bg-white px-3 py-2 text-sm font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto disabled:opacity-60"
            >
              <FiPlus className="size-4" />
              Agregar documento
            </button>
          </div>

          <div className="mt-3 space-y-2">
            {documentos.map((documento, indice) => (
              <div
                key={documento.key}
                className="grid gap-2 rounded-lg border border-borde bg-superficie-clara/60 p-3 sm:grid-cols-[1fr_0.8fr_1.6fr_auto]"
              >
                <label className="block">
                  <span className="mb-1 block text-[11px] font-medium text-tenue">
                    Tipo de documento
                  </span>
                  <input
                    type="text"
                    value={documento.tipo_documento}
                    onChange={(evento) =>
                      actualizarDocumento(
                        documento.key,
                        "tipo_documento",
                        evento.target.value
                      )
                    }
                    maxLength={DOCUMENTO_TIPO_MAXIMO}
                    disabled={pendiente}
                    className={`${CLASE_INPUT} text-sm`}
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-[11px] font-medium text-tenue">
                    N.º de documento
                  </span>
                  <input
                    type="text"
                    value={documento.numero_documento}
                    onChange={(evento) =>
                      actualizarDocumento(
                        documento.key,
                        "numero_documento",
                        evento.target.value
                      )
                    }
                    maxLength={DOCUMENTO_NUMERO_MAXIMO}
                    disabled={pendiente}
                    className={`${CLASE_INPUT} text-sm`}
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-[11px] font-medium text-tenue">
                    Detalle
                  </span>
                  <input
                    type="text"
                    value={documento.detalle}
                    onChange={(evento) =>
                      actualizarDocumento(
                        documento.key,
                        "detalle",
                        evento.target.value
                      )
                    }
                    maxLength={DOCUMENTO_DETALLE_MAXIMO}
                    disabled={pendiente}
                    className={`${CLASE_INPUT} text-sm`}
                  />
                </label>

                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => quitarDocumento(documento.key)}
                    disabled={pendiente}
                    aria-label={`Quitar documento ${indice + 1}`}
                    className="rounded-lg border border-borde bg-white p-2.5 text-tenue transition hover:bg-red-50 hover:text-red-700 disabled:opacity-60"
                  >
                    <FiTrash2 className="size-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={pendiente}
            className={`inline-flex items-center gap-2 ${CLASE_BOTON_PRIMARIO}`}
          >
            <FiSave className="size-4" />
            {pendiente ? "Guardando…" : "Guardar datos del AF-02"}
          </button>
        </div>
      </form>
    </section>
  );
}
