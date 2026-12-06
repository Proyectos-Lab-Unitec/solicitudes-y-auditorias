"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FiPlus, FiTrash2 } from "react-icons/fi";
import {
  ACTIVIDADES_PREVENTIVAS,
  ETIQUETA_ACTIVIDAD,
  ETIQUETA_ESTADO_EQUIPO,
  ETIQUETA_GARANTIA,
  ETIQUETA_PERIODICIDAD,
  ETIQUETA_PRIORIDAD,
  ETIQUETA_SI_NO,
  ETIQUETA_TIPO_MANTENIMIENTO,
  ESTADOS_EQUIPO,
  GARANTIAS,
  JUSTIFICACION_MAXIMA,
  JUSTIFICACION_MINIMA,
  PERIODICIDADES,
  PRIORIDADES_MANTENIMIENTO,
  REPUESTO_NOMBRE_MAXIMO,
  REPUESTO_OBSERVACION_MAXIMA,
  REPUESTO_UNIDAD_MAXIMA,
  REPUESTOS_MAXIMOS,
  RESPUESTAS_SI_NO,
  TIPOS_MANTENIMIENTO,
  type ActividadPreventiva,
  type TipoMantenimiento,
} from "@/lib/mantenimiento";
import { CLASE_BOTON_PRIMARIO, CLASE_INPUT } from "@/lib/estilos";
import type { EstadoAccion } from "@/lib/types";
import type {
  LineaRepuestoFormulario,
  SolicitudMantenimiento,
} from "@/lib/tipos-mantenimiento";
import {
  actualizarSolicitudMantenimiento,
  crearSolicitudMantenimiento,
} from "../actions";

type Laboratorio = {
  id: string;
  codigo: string;
  nombre: string;
  ubicacion: string | null;
  activo: boolean;
};

const INICIAL: EstadoAccion = { ok: false };

function nuevaLineaRepuesto(): LineaRepuestoFormulario {
  return {
    key: crypto.randomUUID(),
    nombre: "",
    cantidad: "",
    unidad: "",
    observacion: "",
  };
}

export function FormularioSolicitudMantenimiento({
  laboratorios,
  solicitud,
  modo = "usuario",
}: {
  laboratorios: Laboratorio[];
  solicitud?: SolicitudMantenimiento;
  /** El admin reutiliza el formulario desde la bandeja de solicitudes. */
  modo?: "usuario" | "admin";
}) {
  const esAdmin = modo === "admin";
  const router = useRouter();
  const [laboratorioId, setLaboratorioId] = useState(
    solicitud?.laboratorio_id ?? ""
  );
  const [tipo, setTipo] = useState<TipoMantenimiento>(
    solicitud?.tipo ?? "preventivo"
  );
  const [actividades, setActividades] = useState<ActividadPreventiva[]>(
    solicitud?.tipo === "preventivo" ? solicitud.actividades : []
  );
  const [repuestos, setRepuestos] = useState<LineaRepuestoFormulario[]>(() => {
    if (solicitud?.repuestos.length) {
      return solicitud.repuestos.map((repuesto) => ({
        key: crypto.randomUUID(),
        nombre: repuesto.nombre,
        cantidad: String(repuesto.cantidad),
        unidad: repuesto.unidad ?? "",
        observacion: repuesto.observacion ?? "",
      }));
    }

    return [nuevaLineaRepuesto()];
  });
  const [pendiente, setPendiente] = useState(false);
  const [error, setError] = useState("");

  const laboratorioSeleccionado = laboratorios.find(
    (laboratorio) => laboratorio.id === laboratorioId
  );

  function cambiarTipo(nuevo: TipoMantenimiento) {
    setTipo(nuevo);

    if (nuevo !== "preventivo") {
      setActividades([]);
    }
  }

  function alternarActividad(actividad: ActividadPreventiva) {
    setActividades((actuales) =>
      actuales.includes(actividad)
        ? actuales.filter((item) => item !== actividad)
        : [...actuales, actividad]
    );
  }

  function agregarRepuesto() {
    if (repuestos.length >= REPUESTOS_MAXIMOS) return;
    setRepuestos((actuales) => [...actuales, nuevaLineaRepuesto()]);
  }

  function quitarRepuesto(key: string) {
    setRepuestos((actuales) => {
      const siguientes = actuales.filter((linea) => linea.key !== key);
      return siguientes.length > 0 ? siguientes : [nuevaLineaRepuesto()];
    });
  }

  function actualizarRepuesto(
    key: string,
    campo: "nombre" | "cantidad" | "unidad" | "observacion",
    valor: string
  ) {
    setRepuestos((actuales) =>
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
        ? await actualizarSolicitudMantenimiento(INICIAL, formData)
        : await crearSolicitudMantenimiento(INICIAL, formData);

      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo guardar la solicitud.");
        return;
      }

      const id = resultado.id ?? solicitud?.id;

      if (!id) {
        router.push(esAdmin ? "/panel/solicitudes/mantenimiento" : "/panel/mantenimiento");
        return;
      }

      if (esAdmin) {
        router.push(
          solicitud
            ? `/panel/solicitudes/mantenimiento/${id}?actualizada=1`
            : `/panel/solicitudes/mantenimiento/${id}?creada=1`
        );
        return;
      }

      router.push(
        solicitud
          ? `/panel/mantenimiento/${id}?actualizada=1`
          : `/panel/mantenimiento/${id}?creada=1`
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
          ¿Qué necesitas revisar?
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
        </div>

        <fieldset className="mt-4">
          <legend className="mb-2 text-sm font-medium text-texto">
            Tipo de mantenimiento
          </legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {TIPOS_MANTENIMIENTO.map((valor) => (
              <label
                key={valor}
                className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition ${
                  tipo === valor
                    ? "border-acento bg-superficie-clara"
                    : "border-borde bg-white hover:border-acento/40"
                }`}
              >
                <input
                  type="radio"
                  name="tipo"
                  value={valor}
                  checked={tipo === valor}
                  onChange={() => cambiarTipo(valor)}
                  required
                  disabled={pendiente}
                  className="mt-0.5 accent-superficie-azul"
                />
                <span>
                  <span className="block text-sm font-semibold text-texto">
                    {ETIQUETA_TIPO_MANTENIMIENTO[valor]}
                  </span>
                  <span className="block text-xs text-tenue">
                    {valor === "preventivo"
                      ? "Programado: limpieza, calibración o revisión."
                      : "Por falla o daño del equipo."}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="mt-4">
          <legend className="mb-2 text-sm font-medium text-texto">
            Prioridad sugerida
          </legend>
          <div className="flex flex-wrap gap-2">
            {PRIORIDADES_MANTENIMIENTO.map((valor) => (
              <label
                key={valor}
                className="flex cursor-pointer items-center gap-2 rounded-lg border border-borde bg-white px-3 py-2 text-sm text-texto transition hover:border-acento/40"
              >
                <input
                  type="radio"
                  name="prioridad_sugerida"
                  value={valor}
                  defaultChecked={solicitud?.prioridad_sugerida === valor}
                  required
                  disabled={pendiente}
                  className="accent-superficie-azul"
                />
                {ETIQUETA_PRIORIDAD[valor]}
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      <section className="rounded-xl border border-borde bg-tarjeta p-4 sm:p-5">
        <p className="etiqueta-tecnica text-[9px] text-acento">
          Equipo o instalación
        </p>
        <h2 className="mt-1 text-base font-semibold text-texto">
          Datos del equipo
        </h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              Equipo / instalación
            </span>
            <input
              type="text"
              name="equipo"
              defaultValue={solicitud?.equipo ?? ""}
              required
              minLength={2}
              maxLength={160}
              disabled={pendiente}
              placeholder="Ej. Horno de secado, campana de extracción, instalación eléctrica"
              className={CLASE_INPUT}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              Código de inventario
            </span>
            <input
              type="text"
              name="codigo_inventario"
              defaultValue={solicitud?.codigo_inventario ?? ""}
              maxLength={60}
              disabled={pendiente}
              className={CLASE_INPUT}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              Marca
            </span>
            <input
              type="text"
              name="marca"
              defaultValue={solicitud?.marca ?? ""}
              maxLength={80}
              disabled={pendiente}
              className={CLASE_INPUT}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              Modelo
            </span>
            <input
              type="text"
              name="modelo"
              defaultValue={solicitud?.modelo ?? ""}
              maxLength={80}
              disabled={pendiente}
              className={CLASE_INPUT}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              No. de serie
            </span>
            <input
              type="text"
              name="numero_serie"
              defaultValue={solicitud?.numero_serie ?? ""}
              maxLength={80}
              disabled={pendiente}
              className={CLASE_INPUT}
            />
          </label>

          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              Ubicación en el laboratorio
            </span>
            <input
              type="text"
              name="ubicacion"
              defaultValue={solicitud?.ubicacion ?? ""}
              maxLength={160}
              disabled={pendiente}
              className={CLASE_INPUT}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              Estado actual
            </span>
            <select
              name="estado_equipo"
              defaultValue={solicitud?.estado_equipo ?? ""}
              required
              disabled={pendiente}
              className={CLASE_INPUT}
            >
              <option value="">Selecciona el estado</option>
              {ESTADOS_EQUIPO.map((valor) => (
                <option key={valor} value={valor}>
                  {ETIQUETA_ESTADO_EQUIPO[valor]}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              Último mantenimiento
            </span>
            <input
              type="date"
              name="ultimo_mantenimiento"
              defaultValue={solicitud?.ultimo_mantenimiento ?? ""}
              disabled={pendiente}
              aria-describedby="ayuda-ultimo-mantenimiento"
              className={CLASE_INPUT}
            />
            <span
              id="ayuda-ultimo-mantenimiento"
              className="mt-1 block text-xs text-tenue"
            >
              Déjalo vacío si no hay registro.
            </span>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              En garantía
            </span>
            <select
              name="en_garantia"
              defaultValue={solicitud?.en_garantia ?? ""}
              required
              disabled={pendiente}
              className={CLASE_INPUT}
            >
              <option value="">Selecciona una opción</option>
              {GARANTIAS.map((valor) => (
                <option key={valor} value={valor}>
                  {ETIQUETA_GARANTIA[valor]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <section className="rounded-xl border border-borde bg-tarjeta p-4 sm:p-5">
        <p className="etiqueta-tecnica text-[9px] text-acento">
          Detalle del mantenimiento
        </p>
        <h2 className="mt-1 text-base font-semibold text-texto">
          {tipo === "preventivo"
            ? "Mantenimiento preventivo"
            : "Mantenimiento correctivo"}
        </h2>
        <p className="mt-1 text-sm text-tenue">
          {tipo === "preventivo"
            ? "Indica cuándo conviene programarlo y qué actividades se necesitan."
            : "Describe la falla, su causa probable y las acciones ya realizadas."}
        </p>

        {tipo === "preventivo" ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-texto">
                Periodicidad
              </span>
              <select
                name="periodicidad"
                defaultValue={solicitud?.periodicidad ?? ""}
                required
                disabled={pendiente}
                className={CLASE_INPUT}
              >
                <option value="">Selecciona la periodicidad</option>
                {PERIODICIDADES.map((valor) => (
                  <option key={valor} value={valor}>
                    {ETIQUETA_PERIODICIDAD[valor]}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-texto">
                Fecha sugerida
              </span>
              <input
                type="date"
                name="fecha_sugerida"
                defaultValue={solicitud?.fecha_sugerida ?? ""}
                required
                disabled={pendiente}
                className={CLASE_INPUT}
              />
            </label>

            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-sm font-medium text-texto">
                Horario preferido
              </span>
              <input
                type="text"
                name="horario_preferido"
                defaultValue={solicitud?.horario_preferido ?? ""}
                maxLength={80}
                disabled={pendiente}
                placeholder="Ej. martes de 8:00 a 10:00"
                className={CLASE_INPUT}
              />
            </label>

            <fieldset className="sm:col-span-2">
              <legend className="mb-2 text-sm font-medium text-texto">
                Actividades solicitadas
              </legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {ACTIVIDADES_PREVENTIVAS.map((actividad) => (
                  <label
                    key={actividad}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-borde bg-white px-3 py-2 text-sm text-texto transition hover:border-acento/40"
                  >
                    <input
                      type="checkbox"
                      name="actividades"
                      value={actividad}
                      checked={actividades.includes(actividad)}
                      onChange={() => alternarActividad(actividad)}
                      disabled={pendiente}
                      className="accent-superficie-azul"
                    />
                    {ETIQUETA_ACTIVIDAD[actividad]}
                  </label>
                ))}
              </div>
              {actividades.length === 0 && (
                <p className="mt-2 text-xs text-amber-700">
                  Selecciona al menos una actividad.
                </p>
              )}
            </fieldset>

            {actividades.includes("otra") && (
              <label className="block sm:col-span-2">
                <span className="mb-1.5 block text-sm font-medium text-texto">
                  Describe la actividad “Otra”
                </span>
                <input
                  type="text"
                  name="actividad_otra"
                  defaultValue={solicitud?.actividad_otra ?? ""}
                  required
                  minLength={2}
                  maxLength={120}
                  disabled={pendiente}
                  className={CLASE_INPUT}
                />
              </label>
            )}
          </div>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-texto">
                Fecha de la falla
              </span>
              <input
                type="date"
                name="fecha_falla"
                defaultValue={solicitud?.fecha_falla ?? ""}
                required
                disabled={pendiente}
                className={CLASE_INPUT}
              />
            </label>

            <fieldset>
              <legend className="mb-2 text-sm font-medium text-texto">
                ¿El equipo estaba en uso al fallar?
              </legend>
              <div className="flex flex-wrap gap-2">
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-borde bg-white px-3 py-2 text-sm text-texto">
                  <input
                    type="radio"
                    name="equipo_en_uso"
                    value="si"
                    defaultChecked={solicitud?.equipo_en_uso === true}
                    required
                    disabled={pendiente}
                    className="accent-superficie-azul"
                  />
                  Sí
                </label>
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-borde bg-white px-3 py-2 text-sm text-texto">
                  <input
                    type="radio"
                    name="equipo_en_uso"
                    value="no"
                    defaultChecked={solicitud?.equipo_en_uso === false}
                    disabled={pendiente}
                    className="accent-superficie-azul"
                  />
                  No
                </label>
              </div>
            </fieldset>

            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-sm font-medium text-texto">
                Descripción de la falla
              </span>
              <textarea
                name="descripcion_falla"
                defaultValue={solicitud?.descripcion_falla ?? ""}
                required
                minLength={10}
                maxLength={2000}
                rows={3}
                disabled={pendiente}
                placeholder="Qué ocurrió, cuándo y cómo se manifiesta."
                className={CLASE_INPUT}
              />
            </label>

            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-sm font-medium text-texto">
                Causa probable
              </span>
              <textarea
                name="causa_probable"
                defaultValue={solicitud?.causa_probable ?? ""}
                maxLength={1000}
                rows={2}
                disabled={pendiente}
                className={CLASE_INPUT}
              />
            </label>

            <fieldset>
              <legend className="mb-2 text-sm font-medium text-texto">
                ¿Existe riesgo de seguridad?
              </legend>
              <div className="flex flex-wrap gap-2">
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-borde bg-white px-3 py-2 text-sm text-texto">
                  <input
                    type="radio"
                    name="riesgo_seguridad"
                    value="si"
                    defaultChecked={solicitud?.riesgo_seguridad === true}
                    required
                    disabled={pendiente}
                    className="accent-superficie-azul"
                  />
                  Sí
                </label>
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-borde bg-white px-3 py-2 text-sm text-texto">
                  <input
                    type="radio"
                    name="riesgo_seguridad"
                    value="no"
                    defaultChecked={solicitud?.riesgo_seguridad === false}
                    disabled={pendiente}
                    className="accent-superficie-azul"
                  />
                  No
                </label>
              </div>
            </fieldset>

            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-sm font-medium text-texto">
                Acciones ya realizadas
              </span>
              <textarea
                name="acciones_realizadas"
                defaultValue={solicitud?.acciones_realizadas ?? ""}
                maxLength={1000}
                rows={2}
                disabled={pendiente}
                className={CLASE_INPUT}
              />
            </label>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-borde bg-tarjeta p-4 sm:p-5">
        <p className="etiqueta-tecnica text-[9px] text-acento">
          Justificación y materiales
        </p>
        <h2 className="mt-1 text-base font-semibold text-texto">
          Justificación
        </h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              Justificación / observaciones
            </span>
            <textarea
              name="justificacion"
              defaultValue={solicitud?.justificacion ?? ""}
              required
              minLength={JUSTIFICACION_MINIMA}
              maxLength={JUSTIFICACION_MAXIMA}
              rows={4}
              disabled={pendiente}
              placeholder="Explica por qué se necesita el mantenimiento y su impacto."
              className={CLASE_INPUT}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              ¿Requiere repuestos?
            </span>
            <select
              name="requiere_repuestos"
              defaultValue={solicitud?.requiere_repuestos ?? ""}
              required
              disabled={pendiente}
              className={CLASE_INPUT}
            >
              <option value="">Selecciona una opción</option>
              {RESPUESTAS_SI_NO.map((valor) => (
                <option key={valor} value={valor}>
                  {ETIQUETA_SI_NO[valor]}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              ¿Requiere proveedor externo?
            </span>
            <select
              name="requiere_proveedor_externo"
              defaultValue={solicitud?.requiere_proveedor_externo ?? ""}
              required
              disabled={pendiente}
              className={CLASE_INPUT}
            >
              <option value="">Selecciona una opción</option>
              {RESPUESTAS_SI_NO.map((valor) => (
                <option key={valor} value={valor}>
                  {ETIQUETA_SI_NO[valor]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-5 border-t border-borde pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-texto">
                Repuestos o materiales estimados
              </h3>
              <p className="text-xs text-tenue">
                Opcional. Agrega solo si los conoces.
              </p>
            </div>

            <button
              type="button"
              onClick={agregarRepuesto}
              disabled={pendiente || repuestos.length >= REPUESTOS_MAXIMOS}
              className="inline-flex items-center gap-1.5 rounded-lg border border-borde bg-white px-3 py-2 text-sm font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto disabled:opacity-60"
            >
              <FiPlus className="size-4" />
              Agregar
            </button>
          </div>

          <div className="mt-3 space-y-2">
            {repuestos.map((repuesto) => (
              <div
                key={repuesto.key}
                className="grid gap-2 rounded-lg border border-borde bg-superficie-clara/60 p-3 sm:grid-cols-[1.6fr_0.6fr_0.7fr_1.4fr_auto]"
              >
                <label className="block">
                  <span className="mb-1 block text-[11px] font-medium text-tenue">
                    Repuesto / material
                  </span>
                  <input
                    type="text"
                    name="repuesto_nombre"
                    value={repuesto.nombre}
                    onChange={(evento) =>
                      actualizarRepuesto(repuesto.key, "nombre", evento.target.value)
                    }
                    maxLength={REPUESTO_NOMBRE_MAXIMO}
                    disabled={pendiente}
                    className={`${CLASE_INPUT} text-sm`}
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-[11px] font-medium text-tenue">
                    Cantidad
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    name="repuesto_cantidad"
                    value={repuesto.cantidad}
                    onChange={(evento) =>
                      actualizarRepuesto(repuesto.key, "cantidad", evento.target.value)
                    }
                    disabled={pendiente}
                    className={`${CLASE_INPUT} text-sm`}
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-[11px] font-medium text-tenue">
                    Unidad
                  </span>
                  <input
                    type="text"
                    name="repuesto_unidad"
                    value={repuesto.unidad}
                    onChange={(evento) =>
                      actualizarRepuesto(repuesto.key, "unidad", evento.target.value)
                    }
                    maxLength={REPUESTO_UNIDAD_MAXIMA}
                    disabled={pendiente}
                    className={`${CLASE_INPUT} text-sm`}
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-[11px] font-medium text-tenue">
                    Observación
                  </span>
                  <input
                    type="text"
                    name="repuesto_observacion"
                    value={repuesto.observacion}
                    onChange={(evento) =>
                      actualizarRepuesto(
                        repuesto.key,
                        "observacion",
                        evento.target.value
                      )
                    }
                    maxLength={REPUESTO_OBSERVACION_MAXIMA}
                    disabled={pendiente}
                    className={`${CLASE_INPUT} text-sm`}
                  />
                </label>

                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => quitarRepuesto(repuesto.key)}
                    disabled={pendiente}
                    aria-label="Quitar repuesto"
                    className="rounded-lg border border-borde bg-white p-2.5 text-tenue transition hover:bg-red-50 hover:text-red-700 disabled:opacity-60"
                  >
                    <FiTrash2 className="size-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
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
              ? "/panel/solicitudes/mantenimiento"
              : solicitud
                ? `/panel/mantenimiento/${solicitud.id}`
                : "/panel/mantenimiento"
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
