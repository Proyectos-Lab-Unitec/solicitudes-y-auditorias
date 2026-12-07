"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FiPlus, FiTrash2 } from "react-icons/fi";
import {
  DESCRIPCION_ACTIVO_MAXIMA,
  DOCUMENTO_DETALLE_MAXIMO,
  DOCUMENTO_NUMERO_MAXIMO,
  DOCUMENTO_TIPO_MAXIMO,
  ETIQUETA_MAXIMA,
  ETIQUETA_TIPO_BAJA,
  MARCA_MAXIMA,
  MAX_ACTIVOS,
  MAX_DOCUMENTOS,
  MOTIVO_BAJA_MAXIMO,
  MOTIVO_MAXIMO,
  MOTIVO_MINIMO,
  NUMERO_ACTIVO_MAXIMO,
  NUMERO_INVENTARIO_MAXIMO,
  SERIE_MAXIMA,
  TIPOS_BAJA,
} from "@/lib/descarte";
import { CLASE_BOTON_PRIMARIO, CLASE_INPUT } from "@/lib/estilos";
import type { EstadoAccion } from "@/lib/types";
import type {
  LineaActivoFormulario,
  LineaDocumentoFormulario,
  SolicitudDescarte,
} from "@/lib/tipos-descarte";
import {
  actualizarSolicitudDescarte,
  crearSolicitudDescarte,
} from "../actions";

type Laboratorio = {
  id: string;
  codigo: string;
  nombre: string;
  ubicacion: string | null;
  activo: boolean;
};

const INICIAL: EstadoAccion = { ok: false };

function fechaHoy() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/El_Salvador",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function nuevaLineaActivo(): LineaActivoFormulario {
  return {
    key: crypto.randomUUID(),
    cantidad: "",
    descripcion: "",
    marca: "",
    serie: "",
    numero_inventario: "",
    numero_activo_jde: "",
    etiqueta: "",
    costo_original: "",
    valor_en_libros: "",
    valor_venta: "",
    motivo_baja: "",
  };
}

function nuevaLineaDocumento(): LineaDocumentoFormulario {
  return {
    key: crypto.randomUUID(),
    tipo_documento: "",
    numero_documento: "",
    detalle: "",
  };
}

export function FormularioSolicitudDescarte({
  laboratorios,
  solicitud,
  modo = "usuario",
}: {
  laboratorios: Laboratorio[];
  solicitud?: SolicitudDescarte;
  modo?: "usuario" | "admin";
}) {
  const esAdmin = modo === "admin";
  const router = useRouter();
  const [laboratorioId, setLaboratorioId] = useState(
    solicitud?.laboratorio_id ?? ""
  );
  const [activos, setActivos] = useState<LineaActivoFormulario[]>(() => {
    if (solicitud?.activos.length) {
      return solicitud.activos.map((activo) => ({
        key: crypto.randomUUID(),
        cantidad: String(activo.cantidad),
        descripcion: activo.descripcion,
        marca: activo.marca ?? "",
        serie: activo.serie ?? "",
        numero_inventario: activo.numero_inventario ?? "",
        numero_activo_jde: activo.numero_activo_jde ?? "",
        etiqueta: activo.etiqueta ?? "",
        costo_original:
          activo.costo_original === null ? "" : String(activo.costo_original),
        valor_en_libros:
          activo.valor_en_libros === null
            ? ""
            : String(activo.valor_en_libros),
        valor_venta:
          activo.valor_venta === null ? "" : String(activo.valor_venta),
        motivo_baja: activo.motivo_baja ?? "",
      }));
    }

    return [nuevaLineaActivo()];
  });
  const [documentos, setDocumentos] = useState<LineaDocumentoFormulario[]>(() => {
    if (solicitud?.documentos.length) {
      return solicitud.documentos.map((documento) => ({
        key: crypto.randomUUID(),
        tipo_documento: documento.tipo_documento,
        numero_documento: documento.numero_documento ?? "",
        detalle: documento.detalle ?? "",
      }));
    }

    return [nuevaLineaDocumento()];
  });
  const [pendiente, setPendiente] = useState(false);
  const [error, setError] = useState("");

  const laboratorioSeleccionado = laboratorios.find(
    (laboratorio) => laboratorio.id === laboratorioId
  );

  function agregarActivo() {
    if (activos.length >= MAX_ACTIVOS) return;
    setActivos((actuales) => [...actuales, nuevaLineaActivo()]);
  }

  function quitarActivo(key: string) {
    setActivos((actuales) => {
      const siguientes = actuales.filter((linea) => linea.key !== key);
      return siguientes.length > 0 ? siguientes : [nuevaLineaActivo()];
    });
  }

  function actualizarActivo(
    key: string,
    campo: keyof Omit<LineaActivoFormulario, "key">,
    valor: string
  ) {
    setActivos((actuales) =>
      actuales.map((linea) =>
        linea.key === key ? { ...linea, [campo]: valor } : linea
      )
    );
  }

  function agregarDocumento() {
    if (documentos.length >= MAX_DOCUMENTOS) return;
    setDocumentos((actuales) => [...actuales, nuevaLineaDocumento()]);
  }

  function quitarDocumento(key: string) {
    setDocumentos((actuales) => {
      const siguientes = actuales.filter((linea) => linea.key !== key);
      return siguientes.length > 0 ? siguientes : [nuevaLineaDocumento()];
    });
  }

  function actualizarDocumento(
    key: string,
    campo: keyof Omit<LineaDocumentoFormulario, "key">,
    valor: string
  ) {
    setDocumentos((actuales) =>
      actuales.map((linea) =>
        linea.key === key ? { ...linea, [campo]: valor } : linea
      )
    );
  }

  async function enviar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendiente) return;

    setError("");
    setPendiente(true);

    try {
      const formData = new FormData(event.currentTarget);
      const resultado = solicitud
        ? await actualizarSolicitudDescarte(INICIAL, formData)
        : await crearSolicitudDescarte(INICIAL, formData);

      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo guardar la solicitud.");
        return;
      }

      const id = resultado.id ?? solicitud?.id;

      if (!id) {
        router.push(
          esAdmin ? "/panel/solicitudes/descarte" : "/panel/descarte"
        );
        return;
      }

      if (esAdmin) {
        router.push(
          solicitud
            ? `/panel/solicitudes/descarte/${id}?actualizada=1`
            : `/panel/solicitudes/descarte/${id}?creada=1`
        );
        return;
      }

      router.push(
        solicitud
          ? `/panel/descarte/${id}?actualizada=1`
          : `/panel/descarte/${id}?creada=1`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo guardar la solicitud."
      );
    } finally {
      setPendiente(false);
    }
  }

  return (
    <form onSubmit={enviar} className="space-y-4">
      {solicitud && <input type="hidden" name="id" value={solicitud.id} />}

      {laboratorios.length === 0 && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          No hay laboratorios activos. Pide al administrador que cree uno en
          Configuración / Laboratorios.
        </p>
      )}

      {solicitud && laboratorioSeleccionado === undefined && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          El laboratorio original ya no está activo. Selecciona otro antes de
          guardar.
        </p>
      )}

      <section className="rounded-xl border border-borde bg-tarjeta p-4 sm:p-5">
        <p className="etiqueta-tecnica text-[9px] text-acento">
          Datos generales
        </p>
        <h2 className="mt-1 text-base font-semibold text-texto">
          Solicitud de baja de activos
        </h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              Laboratorio
            </span>
            <select
              name="laboratorio_id"
              value={laboratorioId}
              onChange={(evento) => setLaboratorioId(evento.target.value)}
              required
              disabled={pendiente}
              className={CLASE_INPUT}
            >
              <option value="">Selecciona un laboratorio</option>
              {laboratorios.map((laboratorio) => (
                <option key={laboratorio.id} value={laboratorio.id}>
                  {laboratorio.codigo} · {laboratorio.nombre}
                </option>
              ))}
            </select>
            {laboratorioSeleccionado?.ubicacion && (
              <span className="mt-1 block text-xs text-tenue">
                {laboratorioSeleccionado.ubicacion}
              </span>
            )}
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              Tipo de baja
            </span>
            <select
              name="tipo_baja"
              defaultValue={solicitud?.tipo_baja ?? ""}
              required
              disabled={pendiente}
              className={CLASE_INPUT}
            >
              <option value="">Selecciona el tipo</option>
              {TIPOS_BAJA.map((tipo) => (
                <option key={tipo} value={tipo}>
                  {ETIQUETA_TIPO_BAJA[tipo]}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              Fecha de requerimiento
            </span>
            <input
              type="date"
              name="fecha_requerimiento"
              defaultValue={solicitud?.fecha_requerimiento ?? fechaHoy()}
              required
              disabled={pendiente}
              className={CLASE_INPUT}
            />
          </label>

          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              Motivo general
            </span>
            <textarea
              name="motivo"
              defaultValue={solicitud?.motivo ?? ""}
              required
              minLength={MOTIVO_MINIMO}
              maxLength={MOTIVO_MAXIMO}
              rows={4}
              disabled={pendiente}
              placeholder="Explica por qué se solicita la baja de estos activos."
              className={CLASE_INPUT}
            />
            <span className="mt-1 block text-xs text-tenue">
              Mínimo {MOTIVO_MINIMO} caracteres. Se usará en la carta y como
              motivo por defecto en el AF-02.
            </span>
          </label>
        </div>
      </section>

      <section className="rounded-xl border border-borde bg-tarjeta p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="etiqueta-tecnica text-[9px] text-acento">Activos</p>
            <h2 className="mt-1 text-base font-semibold text-texto">
              Activos que se darán de baja
            </h2>
            <p className="text-xs text-tenue">
              Agrega cada equipo o activo. Los datos contables pueden completarse
              después.
            </p>
          </div>

          <button
            type="button"
            onClick={agregarActivo}
            disabled={pendiente || activos.length >= MAX_ACTIVOS}
            className="inline-flex items-center gap-1.5 rounded-lg border border-borde bg-white px-3 py-2 text-sm font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto disabled:opacity-60"
          >
            <FiPlus className="size-4" />
            Agregar activo
          </button>
        </div>

        <div className="mt-3 space-y-3">
          {activos.map((activo, indice) => (
            <div
              key={activo.key}
              className="rounded-lg border border-borde bg-superficie-clara/60 p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-texto">
                  Activo {indice + 1}
                </h3>
                <button
                  type="button"
                  onClick={() => quitarActivo(activo.key)}
                  disabled={pendiente}
                  aria-label={`Quitar activo ${indice + 1}`}
                  className="rounded-lg border border-borde bg-white p-2 text-tenue transition hover:bg-red-50 hover:text-red-700 disabled:opacity-60"
                >
                  <FiTrash2 className="size-4" />
                </button>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <label className="block">
                  <span className="mb-1 block text-[11px] font-medium text-tenue">
                    Cantidad
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    name="activo_cantidad"
                    value={activo.cantidad}
                    onChange={(evento) =>
                      actualizarActivo(
                        activo.key,
                        "cantidad",
                        evento.target.value
                      )
                    }
                    disabled={pendiente}
                    className={`${CLASE_INPUT} text-sm`}
                  />
                </label>

                <label className="block lg:col-span-2">
                  <span className="mb-1 block text-[11px] font-medium text-tenue">
                    Descripción
                  </span>
                  <input
                    type="text"
                    name="activo_descripcion"
                    value={activo.descripcion}
                    onChange={(evento) =>
                      actualizarActivo(
                        activo.key,
                        "descripcion",
                        evento.target.value
                      )
                    }
                    maxLength={DESCRIPCION_ACTIVO_MAXIMA}
                    disabled={pendiente}
                    className={`${CLASE_INPUT} text-sm`}
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-[11px] font-medium text-tenue">
                    Marca
                  </span>
                  <input
                    type="text"
                    name="activo_marca"
                    value={activo.marca}
                    onChange={(evento) =>
                      actualizarActivo(activo.key, "marca", evento.target.value)
                    }
                    maxLength={MARCA_MAXIMA}
                    disabled={pendiente}
                    className={`${CLASE_INPUT} text-sm`}
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-[11px] font-medium text-tenue">
                    Serie
                  </span>
                  <input
                    type="text"
                    name="activo_serie"
                    value={activo.serie}
                    onChange={(evento) =>
                      actualizarActivo(activo.key, "serie", evento.target.value)
                    }
                    maxLength={SERIE_MAXIMA}
                    disabled={pendiente}
                    className={`${CLASE_INPUT} text-sm`}
                  />
                </label>

                <label className="block sm:col-span-2">
                  <span className="mb-1 block text-[11px] font-medium text-tenue">
                    No. de inventario
                  </span>
                  <input
                    type="text"
                    name="activo_numero_inventario"
                    value={activo.numero_inventario}
                    onChange={(evento) =>
                      actualizarActivo(
                        activo.key,
                        "numero_inventario",
                        evento.target.value
                      )
                    }
                    maxLength={NUMERO_INVENTARIO_MAXIMO}
                    disabled={pendiente}
                    className={`${CLASE_INPUT} text-sm`}
                  />
                </label>

                <label className="block lg:col-span-3">
                  <span className="mb-1 block text-[11px] font-medium text-tenue">
                    Motivo específico del activo
                  </span>
                  <input
                    type="text"
                    name="activo_motivo_baja"
                    value={activo.motivo_baja}
                    onChange={(evento) =>
                      actualizarActivo(
                        activo.key,
                        "motivo_baja",
                        evento.target.value
                      )
                    }
                    maxLength={MOTIVO_BAJA_MAXIMO}
                    disabled={pendiente}
                    placeholder="Si se deja vacío, se usa el motivo general."
                    className={`${CLASE_INPUT} text-sm`}
                  />
                </label>
              </div>

              <details className="mt-3 rounded-lg border border-borde bg-white p-3">
                <summary className="cursor-pointer text-sm font-medium text-texto">
                  Datos contables opcionales
                </summary>
                <p className="mt-1 text-xs text-tenue">
                  El administrador también puede completarlos al revisar el
                  AF-02.
                </p>

                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium text-tenue">
                      No. activo JDE
                    </span>
                    <input
                      type="text"
                      name="activo_numero_activo_jde"
                      value={activo.numero_activo_jde}
                      onChange={(evento) =>
                        actualizarActivo(
                          activo.key,
                          "numero_activo_jde",
                          evento.target.value
                        )
                      }
                      maxLength={NUMERO_ACTIVO_MAXIMO}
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
                      name="activo_etiqueta"
                      value={activo.etiqueta}
                      onChange={(evento) =>
                        actualizarActivo(
                          activo.key,
                          "etiqueta",
                          evento.target.value
                        )
                      }
                      maxLength={ETIQUETA_MAXIMA}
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
                      name="activo_costo_original"
                      value={activo.costo_original}
                      onChange={(evento) =>
                        actualizarActivo(
                          activo.key,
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
                      name="activo_valor_en_libros"
                      value={activo.valor_en_libros}
                      onChange={(evento) =>
                        actualizarActivo(
                          activo.key,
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
                      name="activo_valor_venta"
                      value={activo.valor_venta}
                      onChange={(evento) =>
                        actualizarActivo(
                          activo.key,
                          "valor_venta",
                          evento.target.value
                        )
                      }
                      disabled={pendiente}
                      className={`${CLASE_INPUT} text-sm`}
                    />
                  </label>
                </div>
              </details>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-borde bg-tarjeta p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="etiqueta-tecnica text-[9px] text-acento">
              Documentos de soporte
            </p>
            <h2 className="mt-1 text-base font-semibold text-texto">
              Documentos que se entregarán a contabilidad
            </h2>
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
                  name="documento_tipo"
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
                  name="documento_numero"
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
                  name="documento_detalle"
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
      </section>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        <Link
          href={
            esAdmin
              ? "/panel/solicitudes/descarte"
              : solicitud
                ? `/panel/descarte/${solicitud.id}`
                : "/panel/descarte"
          }
          className="rounded-lg border border-borde bg-white px-4 py-2.5 text-sm font-medium text-tenue transition hover:bg-superficie-clara"
        >
          Cancelar
        </Link>
        <button
          type="submit"
          disabled={pendiente || laboratorios.length === 0}
          className={CLASE_BOTON_PRIMARIO}
        >
          {pendiente
            ? "Guardando…"
            : solicitud
              ? "Guardar cambios"
              : "Crear solicitud"}
        </button>
      </div>
    </form>
  );
}
