"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FiPlus, FiTrash2 } from "react-icons/fi";
import {
  CANTIDAD_MAXIMA,
  JUSTIFICACION_MAXIMA,
  JUSTIFICACION_MINIMA,
} from "@/lib/compras";
import {
  CLASE_BOTON_PRIMARIO,
  CLASE_INPUT,
  CLASE_INPUT_SM,
} from "@/lib/estilos";
import type { EstadoAccion } from "@/lib/types";
import type { ItemCompra, LaboratorioGlobal } from "@/lib/tipos-compra";
import {
  actualizarSolicitudCompra,
  crearSolicitudCompra,
} from "../actions";

type LineaFormulario = {
  key: string;
  itemId: string;
  cantidad: string;
  nombreAnterior?: string;
};

type SolicitudInicial = {
  id: string;
  laboratorio_id: string | null;
  justificacion: string;
  lineas: Array<{
    item_id: string | null;
    item_nombre: string;
    cantidad: number;
  }>;
};

const INICIAL: EstadoAccion = { ok: false };

function nuevaLinea(): LineaFormulario {
  return {
    key: crypto.randomUUID(),
    itemId: "",
    cantidad: "1",
  };
}

export function FormularioSolicitud({
  laboratorios,
  items,
  solicitud,
}: {
  laboratorios: LaboratorioGlobal[];
  items: ItemCompra[];
  solicitud?: SolicitudInicial;
}) {
  const router = useRouter();
  const [laboratorioId, setLaboratorioId] = useState(
    solicitud?.laboratorio_id ?? ""
  );
  const [justificacion, setJustificacion] = useState(
    solicitud?.justificacion ?? ""
  );
  const [lineas, setLineas] = useState<LineaFormulario[]>(() => {
    if (!solicitud?.lineas.length) return [nuevaLinea()];

    const activos = new Set(items.map((item) => item.id));

    return solicitud.lineas.map((linea) => ({
      key: crypto.randomUUID(),
      itemId:
        linea.item_id && activos.has(linea.item_id) ? linea.item_id : "",
      cantidad: String(linea.cantidad),
      nombreAnterior: linea.item_nombre,
    }));
  });
  const [pendiente, setPendiente] = useState(false);
  const [error, setError] = useState("");

  const grupos = useMemo(() => {
    const mapa = new Map<string, ItemCompra[]>();

    for (const item of items) {
      const clave = item.categoria?.nombre ?? "Sin categoría";
      const lista = mapa.get(clave) ?? [];
      lista.push(item);
      mapa.set(clave, lista);
    }

    return [...mapa.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [items]);

  const itemsDisponibles = useMemo(() => {
    return new Set(items.map((item) => item.id));
  }, [items]);

  const hayItemNoDisponible = lineas.some(
    (linea) => !linea.itemId && Boolean(linea.nombreAnterior)
  );

  function actualizarLinea(
    key: string,
    cambios: Partial<Pick<LineaFormulario, "itemId" | "cantidad">>
  ) {
    setLineas((actuales) =>
      actuales.map((linea) =>
        linea.key === key ? { ...linea, ...cambios } : linea
      )
    );
  }

  function agregarLinea() {
    setLineas((actuales) => [...actuales, nuevaLinea()]);
  }

  function quitarLinea(key: string) {
    setLineas((actuales) =>
      actuales.length === 1
        ? actuales
        : actuales.filter((linea) => linea.key !== key)
    );
  }

  async function enviar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendiente) return;

    setError("");

    const itemsElegidos = lineas.map((linea) => linea.itemId);
    if (itemsElegidos.some((itemId) => !itemId)) {
      setError("Selecciona un ítem en cada línea.");
      return;
    }

    if (new Set(itemsElegidos).size !== itemsElegidos.length) {
      setError("No puedes repetir el mismo ítem en una solicitud.");
      return;
    }

    const formData = new FormData();
    if (solicitud) formData.set("id", solicitud.id);
    formData.set("laboratorio_id", laboratorioId);
    formData.set("justificacion", justificacion);

    for (const linea of lineas) {
      formData.append("item_id", linea.itemId);
      formData.append("cantidad", linea.cantidad);
    }

    setPendiente(true);

    try {
      const resultado = solicitud
        ? await actualizarSolicitudCompra(INICIAL, formData)
        : await crearSolicitudCompra(INICIAL, formData);

      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo guardar la solicitud.");
        return;
      }

      const id = resultado.id ?? solicitud?.id;

      if (!id) {
        router.push("/panel/compras");
        return;
      }

      router.push(
        solicitud
          ? `/panel/compras/${id}?actualizada=1`
          : `/panel/compras/${id}?creada=1`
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

  const laboratorioSeleccionado = laboratorios.find(
    (laboratorio) => laboratorio.id === laboratorioId
  );

  return (
    <form onSubmit={enviar} className="space-y-4">
      {laboratorios.length === 0 && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          No hay laboratorios activos. Pide al administrador que cree uno en
          Configuración / Laboratorios.
        </p>
      )}

      {items.length === 0 && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          No hay ítems activos en el catálogo. Pide al administrador que cree
          uno antes de solicitar una compra.
        </p>
      )}

      <section className="rounded-xl border border-borde bg-tarjeta p-4 sm:p-5">
        <p className="etiqueta-tecnica text-[9px] text-acento">
          Datos generales
        </p>

        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              Laboratorio
            </span>
            <select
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

          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              Justificación
            </span>
            <textarea
              value={justificacion}
              onChange={(evento) => setJustificacion(evento.target.value)}
              required
              minLength={JUSTIFICACION_MINIMA}
              maxLength={JUSTIFICACION_MAXIMA}
              rows={4}
              disabled={pendiente}
              placeholder="Explica para qué se necesitan los ítems y por qué."
              className={CLASE_INPUT}
            />
            <span className="mt-1 block text-xs text-tenue">
              {justificacion.trim().length}/{JUSTIFICACION_MAXIMA} caracteres ·
              mínimo {JUSTIFICACION_MINIMA}
            </span>
          </label>
        </div>
      </section>

      <section className="rounded-xl border border-borde bg-tarjeta p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="etiqueta-tecnica text-[9px] text-acento">
              Ítems solicitados
            </p>
            <h2 className="mt-1 text-base font-semibold text-texto">
              Líneas de la solicitud
            </h2>
          </div>

          <button
            type="button"
            onClick={agregarLinea}
            disabled={pendiente}
            className="inline-flex items-center gap-2 rounded-lg border border-borde bg-white px-3 py-2 text-sm font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto disabled:opacity-60"
          >
            <FiPlus className="size-4" />
            Agregar ítem
          </button>
        </div>

        {hayItemNoDisponible && (
          <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Uno de los ítems originales ya no está disponible. Selecciona un
            reemplazo antes de guardar.
          </p>
        )}

        <div className="mt-4 space-y-3">
          {lineas.map((linea, indice) => {
            const item = items.find((fila) => fila.id === linea.itemId);

            return (
              <div
                key={linea.key}
                className="grid gap-3 rounded-lg border border-borde bg-superficie-clara/60 p-3 sm:grid-cols-[1fr_140px_auto] sm:items-end"
              >
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-tenue">
                    Ítem {indice + 1}
                  </span>
                  <select
                    value={linea.itemId}
                    onChange={(evento) =>
                      actualizarLinea(linea.key, {
                        itemId: evento.target.value,
                      })
                    }
                    required
                    disabled={pendiente}
                    className={CLASE_INPUT_SM}
                  >
                    <option value="">
                      {linea.nombreAnterior
                        ? `No disponible: ${linea.nombreAnterior}`
                        : "Selecciona un ítem"}
                    </option>

                    {grupos.map(([categoria, lista]) => (
                      <optgroup key={categoria} label={categoria}>
                        {lista.map((opcion) => (
                          <option
                            key={opcion.id}
                            value={opcion.id}
                            disabled={!itemsDisponibles.has(opcion.id)}
                          >
                            {opcion.nombre} · {opcion.unidad}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  {item?.descripcion && (
                    <span className="mt-1 block text-xs text-tenue">
                      {item.descripcion}
                    </span>
                  )}
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-tenue">
                    Cantidad
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="0.01"
                      max={CANTIDAD_MAXIMA}
                      step="0.01"
                      value={linea.cantidad}
                      onChange={(evento) =>
                        actualizarLinea(linea.key, {
                          cantidad: evento.target.value,
                        })
                      }
                      required
                      disabled={pendiente}
                      className={CLASE_INPUT_SM}
                    />
                    <span className="shrink-0 text-xs text-tenue">
                      {item?.unidad ?? "—"}
                    </span>
                  </div>
                </label>

                <button
                  type="button"
                  onClick={() => quitarLinea(linea.key)}
                  disabled={pendiente || lineas.length === 1}
                  aria-label={`Quitar ítem ${indice + 1}`}
                  className="rounded-lg border border-red-200 bg-red-50 p-2 text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <FiTrash2 className="size-4" />
                </button>
              </div>
            );
          })}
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
            solicitud ? `/panel/compras/${solicitud.id}` : "/panel/compras"
          }
          className="rounded-lg border border-borde bg-white px-4 py-2.5 text-sm font-medium text-tenue transition hover:bg-superficie-clara"
        >
          Cancelar
        </Link>
        <button
          type="submit"
          disabled={pendiente || items.length === 0 || laboratorios.length === 0}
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
