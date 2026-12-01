"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { FiCheck, FiPackage, FiPlus, FiTrash2 } from "react-icons/fi";
import {
  CANTIDAD_MAXIMA,
  CANTIDAD_MINIMA,
  JUSTIFICACION_MAXIMA,
  JUSTIFICACION_MINIMA,
  NOMBRE_ITEM_MAXIMO,
  PROVEEDOR_MAXIMO,
  UNIDAD_MAXIMA,
  normalizarComparacion,
  urlImagenCompra,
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
  nombre: string;
  cantidad: string;
  unidad: string;
  proveedor: string;
};

type SolicitudInicial = {
  id: string;
  laboratorio_id: string | null;
  justificacion: string;
  lineas: Array<{
    item_id: string | null;
    item_nombre: string;
    cantidad: number;
    unidad: string | null;
    proveedor: string | null;
  }>;
};

const INICIAL: EstadoAccion = { ok: false };

function nuevaLinea(
  itemId: string,
  nombre: string,
  unidad = "",
  proveedor = ""
): LineaFormulario {
  return {
    key: crypto.randomUUID(),
    itemId,
    nombre,
    cantidad: "1",
    unidad,
    proveedor,
  };
}

export function FormularioSolicitud({
  laboratorios,
  items,
  solicitud,
  modo = "usuario",
}: {
  laboratorios: LaboratorioGlobal[];
  items: ItemCompra[];
  solicitud?: SolicitudInicial;
  /** El admin reutiliza el formulario desde la bandeja de solicitudes. */
  modo?: "usuario" | "admin";
}) {
  const esAdmin = modo === "admin";
  const router = useRouter();
  const [laboratorioId, setLaboratorioId] = useState(
    solicitud?.laboratorio_id ?? ""
  );
  const [justificacion, setJustificacion] = useState(
    solicitud?.justificacion ?? ""
  );
  const [lineas, setLineas] = useState<LineaFormulario[]>(() => {
    if (!solicitud?.lineas.length) return [];

    return solicitud.lineas.map((linea) => {
      const item = items.find((fila) => fila.id === linea.item_id);

      return {
        key: crypto.randomUUID(),
        itemId: item?.id ?? "",
        nombre: item?.nombre ?? linea.item_nombre,
        cantidad: String(linea.cantidad),
        unidad: item?.unidad ?? linea.unidad ?? "",
        proveedor: item?.proveedor ?? linea.proveedor ?? "",
      };
    });
  });
  const [busqueda, setBusqueda] = useState("");
  const [categoriaFiltro, setCategoriaFiltro] = useState("");
  const [pendiente, setPendiente] = useState(false);
  const [error, setError] = useState("");

  const categorias = useMemo(() => {
    const mapa = new Map<string, string>();

    for (const item of items) {
      if (item.categoria_id && item.categoria) {
        mapa.set(item.categoria_id, item.categoria.nombre);
      }
    }

    return [...mapa.entries()]
      .map(([id, nombre]) => ({ id, nombre }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  }, [items]);

  const haySinCategoria = items.some((item) => !item.categoria_id);

  const itemsFiltrados = useMemo(() => {
    const q = normalizarComparacion(busqueda);

    return items
      .filter((item) => {
        if (categoriaFiltro === "sin-categoria" && item.categoria_id) {
          return false;
        }

        if (
          categoriaFiltro &&
          categoriaFiltro !== "sin-categoria" &&
          item.categoria_id !== categoriaFiltro
        ) {
          return false;
        }

        if (!q) return true;

        const texto = normalizarComparacion(
          [
            item.nombre,
            item.descripcion ?? "",
            item.proveedor ?? "",
            item.unidad ?? "",
            item.categoria?.nombre ?? "",
          ].join(" ")
        );

        return texto.includes(q);
      })
      .sort((a, b) => {
        const categoriaA = a.categoria?.nombre ?? "Sin categoría";
        const categoriaB = b.categoria?.nombre ?? "Sin categoría";
        return (
          categoriaA.localeCompare(categoriaB, "es") ||
          a.nombre.localeCompare(b.nombre, "es")
        );
      });
  }, [items, busqueda, categoriaFiltro]);

  const textoBusqueda = busqueda.trim();
  const textoNormalizado = normalizarComparacion(textoBusqueda);
  const itemExacto = textoNormalizado
    ? items.find(
        (item) => normalizarComparacion(item.nombre) === textoNormalizado
      )
    : undefined;
  const nombreYaAgregado = lineas.some(
    (linea) =>
      normalizarComparacion(linea.nombre) === textoNormalizado &&
      Boolean(textoNormalizado)
  );
  const puedeAgregarLibre =
    textoBusqueda.length >= 2 &&
    textoBusqueda.length <= NOMBRE_ITEM_MAXIMO &&
    !itemExacto &&
    !nombreYaAgregado;

  const hayFiltros = Boolean(textoBusqueda || categoriaFiltro);

  function agregarItem(item: ItemCompra) {
    if (lineas.some((linea) => linea.itemId === item.id)) return;

    setError("");
    setLineas((actuales) => [
      ...actuales,
      nuevaLinea(
        item.id,
        item.nombre,
        item.unidad ?? "",
        item.proveedor ?? ""
      ),
    ]);
  }

  function agregarLibre() {
    const nombre = textoBusqueda;

    if (nombre.length < 2) {
      setError("Escribe al menos 2 caracteres para el ítem nuevo.");
      return;
    }

    if (nombreYaAgregado) {
      setError("Ese ítem ya está en la solicitud.");
      return;
    }

    setError("");
    setLineas((actuales) => [...actuales, nuevaLinea("", nombre)]);
    setBusqueda("");
  }

  function quitarLinea(key: string) {
    setLineas((actuales) =>
      actuales.filter((linea) => linea.key !== key)
    );
  }

  function actualizarCantidad(key: string, cantidad: string) {
    setLineas((actuales) =>
      actuales.map((linea) =>
        linea.key === key ? { ...linea, cantidad } : linea
      )
    );
  }

  function actualizarUnidad(key: string, unidad: string) {
    setLineas((actuales) =>
      actuales.map((linea) =>
        linea.key === key ? { ...linea, unidad } : linea
      )
    );
  }

  function actualizarProveedor(key: string, proveedor: string) {
    setLineas((actuales) =>
      actuales.map((linea) =>
        linea.key === key ? { ...linea, proveedor } : linea
      )
    );
  }

  function limpiarFiltros() {
    setBusqueda("");
    setCategoriaFiltro("");
  }

  async function enviar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendiente) return;

    setError("");

    if (lineas.length === 0) {
      setError("Agrega al menos un ítem a la solicitud.");
      return;
    }

    const vistos = new Set<string>();

    for (const linea of lineas) {
      const nombre = linea.nombre.trim();

      if (!nombre) {
        setError("Todos los ítems deben tener un nombre.");
        return;
      }

      if (nombre.length < 2) {
        setError("El nombre del ítem debe tener al menos 2 caracteres.");
        return;
      }

      if (nombre.length > NOMBRE_ITEM_MAXIMO) {
        setError(
          `El nombre del ítem no puede superar ${NOMBRE_ITEM_MAXIMO} caracteres.`
        );
        return;
      }

      if (linea.unidad.trim().length > UNIDAD_MAXIMA) {
        setError(
          `La unidad no puede superar ${UNIDAD_MAXIMA} caracteres.`
        );
        return;
      }

      if (linea.proveedor.trim().length > PROVEEDOR_MAXIMO) {
        setError(
          `El proveedor no puede superar ${PROVEEDOR_MAXIMO} caracteres.`
        );
        return;
      }

      const clave = normalizarComparacion(nombre);

      if (vistos.has(clave)) {
        setError("No puedes repetir el mismo ítem en una solicitud.");
        return;
      }

      vistos.add(clave);
    }

    const formData = new FormData();
    if (solicitud) formData.set("id", solicitud.id);
    formData.set("laboratorio_id", laboratorioId);
    formData.set("justificacion", justificacion);

    for (const linea of lineas) {
      formData.append("item_id", linea.itemId);
      formData.append("nombre", linea.nombre);
      formData.append("cantidad", linea.cantidad);
      formData.append("unidad", linea.unidad);
      formData.append("proveedor", linea.proveedor);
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
        router.push(esAdmin ? "/panel/solicitudes" : "/panel/compras");
        return;
      }

      if (esAdmin) {
        router.push(`/panel/solicitudes/compras/${id}?creada=1`);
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

  const totalCantidad = lineas.reduce(
    (total, linea) => total + (Number(linea.cantidad) || 0),
    0
  );

  return (
    <form onSubmit={enviar} className="space-y-4">
      {laboratorios.length === 0 && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          No hay laboratorios activos. Pide al administrador que cree uno en
          Configuración / Laboratorios.
        </p>
      )}

      <section className="rounded-xl border border-borde bg-tarjeta p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="etiqueta-tecnica text-[9px] text-acento">
              Ítems solicitados
            </p>
            <h2 className="mt-1 text-base font-semibold text-texto">
              ¿Qué necesitas?
            </h2>
            <p className="text-sm text-tenue">
              Busca en el catálogo o escribe un ítem que todavía no esté
              registrado.
            </p>
          </div>

          <div className="rounded-lg border border-borde bg-superficie-clara px-3 py-2 text-right">
            <p className="etiqueta-tecnica text-[9px] text-tenue">
              En la solicitud
            </p>
            <p className="text-sm font-semibold text-texto">
              {lineas.length} ítem(s) · {totalCantidad} pieza(s)
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2 rounded-lg border border-borde bg-superficie-clara p-3 sm:flex-row">
          <input
            type="search"
            value={busqueda}
            onChange={(evento) => setBusqueda(evento.target.value)}
            placeholder="Buscar por nombre, descripción o categoría"
            aria-label="Buscar ítems del catálogo"
            disabled={pendiente}
            maxLength={NOMBRE_ITEM_MAXIMO}
            className={`flex-1 ${CLASE_INPUT_SM}`}
          />

          <select
            value={categoriaFiltro}
            onChange={(evento) => setCategoriaFiltro(evento.target.value)}
            aria-label="Filtrar ítems por categoría"
            disabled={pendiente}
            className={`${CLASE_INPUT_SM} sm:w-56`}
          >
            <option value="">Todas las categorías</option>
            {categorias.map((categoria) => (
              <option key={categoria.id} value={categoria.id}>
                {categoria.nombre}
              </option>
            ))}
            {haySinCategoria && (
              <option value="sin-categoria">Sin categoría</option>
            )}
          </select>

          {hayFiltros && (
            <button
              type="button"
              onClick={limpiarFiltros}
              className="rounded-lg border border-borde bg-white px-3 py-2 text-sm font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto"
            >
              Limpiar
            </button>
          )}
        </div>

        {puedeAgregarLibre && (
          <button
            type="button"
            onClick={agregarLibre}
            disabled={pendiente}
            className="mt-2 flex w-full items-center gap-2 rounded-lg border border-dashed border-acento/50 bg-blue-50 px-3 py-2.5 text-left text-sm font-medium text-acento transition hover:border-acento hover:bg-blue-100 disabled:opacity-60"
          >
            <FiPlus className="size-4 shrink-0" />
            Agregar «{textoBusqueda}» como ítem nuevo
          </button>
        )}

        <div className="mt-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-texto">
              En la solicitud
            </h3>
            <span className="text-xs text-tenue">
              Ajusta la cantidad de cada ítem
            </span>
          </div>

          {lineas.length === 0 ? (
            <p className="mt-2 rounded-lg border border-dashed border-borde bg-superficie-clara/50 px-4 py-6 text-center text-sm text-tenue">
              Aún no has agregado ítems. Búscalos en el catálogo o escribe uno
              nuevo arriba.
            </p>
          ) : (
            <div className="mt-2 space-y-2">
              {lineas.map((linea) => {
                const item = items.find(
                  (fila) => fila.id === linea.itemId
                );
                const imagen = urlImagenCompra(item?.imagen_path);
                const esLibre = !linea.itemId;

                return (
                  <article
                    key={linea.key}
                    className="rounded-lg border border-borde bg-white p-3"
                  >
                    <div className="flex gap-3">
                      <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-borde bg-superficie-clara">
                        {imagen ? (
                          <Image
                            src={imagen}
                            alt={linea.nombre}
                            width={96}
                            height={96}
                            unoptimized
                            className="size-12 object-cover"
                          />
                        ) : (
                          <FiPackage className="size-5 text-tenue" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-texto">
                              {linea.nombre}
                            </p>
                            <p className="text-xs text-tenue">
                              {item?.categoria?.nombre ?? "Ítem nuevo"}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => quitarLinea(linea.key)}
                            disabled={pendiente}
                            aria-label={`Quitar ${linea.nombre}`}
                            className="shrink-0 rounded-lg border border-red-200 bg-red-50 p-2 text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                          >
                            <FiTrash2 className="size-3.5" />
                          </button>
                        </div>

                        {!esLibre &&
                          (item?.unidad || item?.proveedor) && (
                            <p className="mt-1 text-xs text-tenue">
                              {item?.unidad && (
                                <span>Unidad: {item.unidad}</span>
                              )}
                              {item?.unidad && item?.proveedor && " · "}
                              {item?.proveedor && (
                                <span>Proveedor: {item.proveedor}</span>
                              )}
                            </p>
                          )}

                        <div className="mt-2 flex flex-wrap items-end gap-2">
                          <label className="flex items-center gap-1 text-xs text-tenue">
                            Cant.
                            <input
                              type="number"
                              min={CANTIDAD_MINIMA}
                              max={CANTIDAD_MAXIMA}
                              step={1}
                              value={linea.cantidad}
                              onChange={(evento) =>
                                actualizarCantidad(
                                  linea.key,
                                  evento.target.value
                                )
                              }
                              disabled={pendiente}
                              aria-label={`Cantidad de ${linea.nombre}`}
                              className={`${CLASE_INPUT_SM} w-20`}
                            />
                          </label>

                          {esLibre && (
                            <>
                              <label className="flex min-w-0 flex-1 items-center gap-1 text-xs text-tenue">
                                Unidad
                                <input
                                  type="text"
                                  value={linea.unidad}
                                  onChange={(evento) =>
                                    actualizarUnidad(
                                      linea.key,
                                      evento.target.value
                                    )
                                  }
                                  maxLength={UNIDAD_MAXIMA}
                                  disabled={pendiente}
                                  placeholder="Opcional (litros)"
                                  aria-label={`Unidad de ${linea.nombre}`}
                                  className={`${CLASE_INPUT_SM} min-w-0 flex-1`}
                                />
                              </label>

                              <label className="flex min-w-0 flex-1 items-center gap-1 text-xs text-tenue">
                                Proveedor
                                <input
                                  type="text"
                                  value={linea.proveedor}
                                  onChange={(evento) =>
                                    actualizarProveedor(
                                      linea.key,
                                      evento.target.value
                                    )
                                  }
                                  maxLength={PROVEEDOR_MAXIMO}
                                  disabled={pendiente}
                                  placeholder="Opcional"
                                  aria-label={`Proveedor de ${linea.nombre}`}
                                  className={`${CLASE_INPUT_SM} min-w-0 flex-1`}
                                />
                              </label>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-5 border-t border-borde pt-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-texto">Catálogo</h3>
            <span className="text-xs text-tenue">
              {itemsFiltrados.length} de {items.length}
            </span>
          </div>

          {items.length === 0 ? (
            <p className="mt-2 rounded-lg border border-dashed border-borde bg-superficie-clara/50 px-4 py-6 text-center text-sm text-tenue">
              No hay ítems registrados. Escribe el nombre arriba y agrégalo como
              ítem nuevo.
            </p>
          ) : itemsFiltrados.length === 0 ? (
            <p className="mt-2 rounded-lg border border-dashed border-borde bg-superficie-clara/50 px-4 py-6 text-center text-sm text-tenue">
              No hay ítems que coincidan con la búsqueda o el filtro.
            </p>
          ) : (
            <div className="mt-2 max-h-80 overflow-y-auto pr-1">
              <div className="space-y-2">
                {itemsFiltrados.map((item) => {
                  const imagen = urlImagenCompra(item.imagen_path);
                  const agregado = lineas.some(
                    (linea) => linea.itemId === item.id
                  );

                  return (
                    <article
                      key={item.id}
                      className="flex gap-3 rounded-lg border border-borde bg-white p-3"
                    >
                      <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-borde bg-superficie-clara">
                        {imagen ? (
                          <Image
                            src={imagen}
                            alt={item.nombre}
                            width={112}
                            height={112}
                            unoptimized
                            className="size-14 object-cover"
                          />
                        ) : (
                          <FiPackage className="size-5 text-tenue" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-texto">
                          {item.nombre}
                        </p>
                        <p className="text-xs text-tenue">
                          {item.categoria?.nombre ?? "Sin categoría"}
                        </p>
                        {item.descripcion && (
                          <p className="mt-1 line-clamp-2 text-xs leading-5 text-tenue">
                            {item.descripcion}
                          </p>
                        )}
                        {(item.unidad || item.proveedor) && (
                          <p className="mt-1 text-xs text-tenue">
                            {item.unidad && (
                              <span>Unidad: {item.unidad}</span>
                            )}
                            {item.unidad && item.proveedor && " · "}
                            {item.proveedor && (
                              <span>Proveedor: {item.proveedor}</span>
                            )}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => agregarItem(item)}
                        disabled={pendiente || agregado}
                        aria-label={
                          agregado
                            ? `${item.nombre} ya está en la solicitud`
                            : `Agregar ${item.nombre}`
                        }
                        className={`self-start rounded-lg p-2 transition ${
                          agregado
                            ? "bg-green-50 text-green-700 ring-1 ring-green-100"
                            : "bg-superficie-azul text-white hover:bg-acento"
                        } disabled:cursor-default`}
                      >
                        {agregado ? (
                          <FiCheck className="size-4" />
                        ) : (
                          <FiPlus className="size-4" />
                        )}
                      </button>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="rounded-xl border border-borde bg-tarjeta p-4 sm:p-5">
        <p className="etiqueta-tecnica text-[9px] text-acento">
          Datos generales
        </p>

        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              Laboratorio para el que se solicitan los ítems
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
              ? "/panel/solicitudes"
              : solicitud
                ? `/panel/compras/${solicitud.id}`
                : "/panel/compras"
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
