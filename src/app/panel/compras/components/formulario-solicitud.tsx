"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { FiCheck, FiPlus, FiShoppingCart } from "react-icons/fi";
import {
  CANTIDAD_MAXIMA,
  CANTIDAD_MINIMA,
  ITEMS_POR_PAGINA,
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
import type {
  ItemCompra,
  LaboratorioGlobal,
  LineaFormularioCompra,
} from "@/lib/tipos-compra";
import { VistaPreviaImagen } from "@/components/vista-previa-imagen";
import { Paginacion } from "@/components/paginacion";
import {
  actualizarSolicitudCompra,
  crearSolicitudCompra,
} from "../actions";
import { ModalCarrito } from "./modal-carrito";
import { ModalItemLibre, type DatosItemLibre } from "./modal-item-libre";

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
  cantidad = "1",
  unidad = "",
  proveedor = ""
): LineaFormularioCompra {
  return {
    key: crypto.randomUUID(),
    itemId,
    nombre,
    cantidad,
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
  const [lineas, setLineas] = useState<LineaFormularioCompra[]>(() => {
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
  const [pagina, setPagina] = useState(1);
  const [carritoAbierto, setCarritoAbierto] = useState(false);
  const [errorCarrito, setErrorCarrito] = useState("");
  const [itemLibre, setItemLibre] = useState<string | null>(null);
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

  const totalPaginas = Math.max(
    1,
    Math.ceil(itemsFiltrados.length / ITEMS_POR_PAGINA)
  );
  const paginaActual = Math.min(pagina, totalPaginas);
  const inicioPagina = (paginaActual - 1) * ITEMS_POR_PAGINA;
  const itemsPagina = itemsFiltrados.slice(
    inicioPagina,
    inicioPagina + ITEMS_POR_PAGINA
  );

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

  const totalCantidad = lineas.reduce(
    (total, linea) => total + (Number(linea.cantidad) || 0),
    0
  );

  const laboratorioSeleccionado = laboratorios.find(
    (laboratorio) => laboratorio.id === laboratorioId
  );

  function agregarItem(item: ItemCompra) {
    if (lineas.some((linea) => linea.itemId === item.id)) return;

    setError("");
    setLineas((actuales) => [
      ...actuales,
      nuevaLinea(
        item.id,
        item.nombre,
        "1",
        item.unidad ?? "",
        item.proveedor ?? ""
      ),
    ]);
  }

  function abrirItemLibre() {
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
    setItemLibre(nombre);
  }

  function agregarItemLibre(datos: DatosItemLibre): string | null {
    const clave = normalizarComparacion(datos.nombre);

    if (lineas.some((linea) => normalizarComparacion(linea.nombre) === clave)) {
      return "Ese ítem ya está en la solicitud.";
    }

    if (items.some((item) => normalizarComparacion(item.nombre) === clave)) {
      return "Ese ítem ya existe en el catálogo. Agrégalo desde la tabla.";
    }

    setError("");
    setLineas((actuales) => [
      ...actuales,
      nuevaLinea(
        "",
        datos.nombre,
        datos.cantidad,
        datos.unidad,
        datos.proveedor
      ),
    ]);
    setBusqueda("");
    setPagina(1);
    setItemLibre(null);

    return null;
  }

  function quitarLinea(key: string) {
    setErrorCarrito("");
    setLineas((actuales) => actuales.filter((linea) => linea.key !== key));
  }

  function actualizarCantidad(key: string, cantidad: string) {
    setErrorCarrito("");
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
    setPagina(1);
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

      const cantidad = Number(linea.cantidad);

      if (
        !Number.isInteger(cantidad) ||
        cantidad < CANTIDAD_MINIMA ||
        cantidad > CANTIDAD_MAXIMA
      ) {
        setError("");
        setErrorCarrito(
          `La cantidad de "${nombre}" debe ser un número entero entre ${CANTIDAD_MINIMA} y ${CANTIDAD_MAXIMA}.`
        );
        setCarritoAbierto(true);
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

  return (
    <>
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

            <div className="text-right">
              <button
                type="button"
                onClick={() => setCarritoAbierto(true)}
                aria-haspopup="dialog"
                aria-expanded={carritoAbierto}
                aria-label={`Abrir carrito: ${lineas.length} ítem(s)`}
                className="inline-flex items-center gap-2 rounded-lg border border-borde bg-white px-3 py-2 text-sm font-semibold text-texto shadow-sm transition hover:border-acento/40 hover:bg-superficie-clara"
              >
                <span className="relative">
                  <FiShoppingCart className="size-5 text-acento" />
                  {lineas.length > 0 && (
                    <span
                      aria-hidden
                      className="absolute -top-2 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-superficie-azul px-1 text-[9px] leading-none font-bold text-white"
                    >
                      {lineas.length}
                    </span>
                  )}
                </span>
                Carrito
              </button>
              <p className="mt-1 text-xs text-tenue">
                {lineas.length} ítem(s) · {totalCantidad} pieza(s)
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2 rounded-lg border border-borde bg-superficie-clara p-3 sm:flex-row">
            <input
              type="search"
              value={busqueda}
              onChange={(evento) => {
                setBusqueda(evento.target.value);
                setPagina(1);
              }}
              onKeyDown={(evento) => {
                if (evento.key !== "Enter") return;

                evento.preventDefault();

                if (puedeAgregarLibre && !pendiente) {
                  abrirItemLibre();
                }
              }}
              placeholder="Buscar por nombre, descripción o categoría"
              aria-label="Buscar ítems del catálogo"
              disabled={pendiente}
              maxLength={NOMBRE_ITEM_MAXIMO}
              className={`flex-1 ${CLASE_INPUT_SM}`}
            />

            <select
              value={categoriaFiltro}
              onChange={(evento) => {
                setCategoriaFiltro(evento.target.value);
                setPagina(1);
              }}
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
              onClick={abrirItemLibre}
              disabled={pendiente}
              className="mt-2 flex w-full items-center gap-2 rounded-lg border border-dashed border-acento/50 bg-blue-50 px-3 py-2.5 text-left text-sm font-medium text-acento transition hover:border-acento hover:bg-blue-100 disabled:opacity-60"
            >
              <FiPlus className="size-4 shrink-0" />
              Agregar «{textoBusqueda}» como ítem nuevo
            </button>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-borde bg-superficie-clara/60 px-3 py-2.5">
            <p className="text-sm text-tenue" aria-live="polite">
              {lineas.length === 0 ? (
                "Aún no has agregado ítems. Búscalos en el catálogo o escribe uno nuevo."
              ) : (
                <>
                  <strong className="text-texto">{lineas.length}</strong> ítem(s)
                  en el carrito ·{" "}
                  <strong className="text-texto">{totalCantidad}</strong>{" "}
                  pieza(s)
                </>
              )}
            </p>

            {lineas.length > 0 && (
              <button
                type="button"
                onClick={() => setCarritoAbierto(true)}
                className="text-sm font-semibold text-acento transition hover:text-superficie-azul"
              >
                Ver carrito
              </button>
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
                No hay ítems registrados. Escribe el nombre arriba y agrégalo
                como ítem nuevo.
              </p>
            ) : itemsFiltrados.length === 0 ? (
              <p className="mt-2 rounded-lg border border-dashed border-borde bg-superficie-clara/50 px-4 py-6 text-center text-sm text-tenue">
                No hay ítems que coincidan con la búsqueda o el filtro.
              </p>
            ) : (
              <>
                <div className="mt-2 max-h-[28rem] overflow-auto rounded-lg border border-borde">
                <table className="w-full min-w-[42rem] border-collapse text-sm">
                  <caption className="sr-only">
                    Catálogo de ítems disponibles para la solicitud
                  </caption>
                  <thead className="sticky top-0 z-10 bg-superficie-clara text-left">
                    <tr>
                      <th
                        scope="col"
                        className="border-b border-borde px-3 py-2 text-xs font-semibold text-tenue"
                      >
                        Ítem
                      </th>
                      <th
                        scope="col"
                        className="border-b border-borde px-3 py-2 text-xs font-semibold text-tenue"
                      >
                        Categoría
                      </th>
                      <th
                        scope="col"
                        className="hidden border-b border-borde px-3 py-2 text-xs font-semibold text-tenue md:table-cell"
                      >
                        Unidad
                      </th>
                      <th
                        scope="col"
                        className="hidden border-b border-borde px-3 py-2 text-xs font-semibold text-tenue lg:table-cell"
                      >
                        Proveedor
                      </th>
                      <th
                        scope="col"
                        className="border-b border-borde px-3 py-2 text-right text-xs font-semibold text-tenue"
                      >
                        Agregar
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {itemsPagina.map((item) => {
                      const imagen = urlImagenCompra(item.imagen_path);
                      const agregado = lineas.some(
                        (linea) => linea.itemId === item.id
                      );

                      return (
                        <tr
                          key={item.id}
                          className="border-b border-borde/70 last:border-0 hover:bg-superficie-clara/60"
                        >
                          <td className="px-3 py-2">
                            <div className="flex min-w-0 items-center gap-2">
                              <VistaPreviaImagen
                                src={imagen}
                                alt={item.nombre}
                              />
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-texto">
                                  {item.nombre}
                                </p>
                                {item.descripcion && (
                                  <p
                                    className="truncate text-xs text-tenue"
                                    title={item.descripcion}
                                  >
                                    {item.descripcion}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-xs text-tenue">
                            {item.categoria?.nombre ?? "Sin categoría"}
                          </td>
                          <td className="hidden px-3 py-2 text-xs text-tenue md:table-cell">
                            {item.unidad || "—"}
                          </td>
                          <td className="hidden px-3 py-2 text-xs text-tenue lg:table-cell">
                            {item.proveedor || "—"}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <button
                              type="button"
                              onClick={() => agregarItem(item)}
                              disabled={pendiente || agregado}
                              aria-label={
                                agregado
                                  ? `${item.nombre} ya está en el carrito`
                                  : `Agregar ${item.nombre} al carrito`
                              }
                              title={
                                agregado
                                  ? "Ya está en el carrito"
                                  : "Agregar al carrito"
                              }
                              className={`inline-flex size-8 items-center justify-center rounded-lg transition ${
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
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                </div>

                <Paginacion
                  pagina={paginaActual}
                  totalPaginas={totalPaginas}
                  total={itemsFiltrados.length}
                  porPagina={ITEMS_POR_PAGINA}
                  onCambiar={setPagina}
                  etiqueta="Paginación del catálogo"
                />
              </>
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
                {justificacion.trim().length}/{JUSTIFICACION_MAXIMA} caracteres
                · mínimo {JUSTIFICACION_MINIMA}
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

      {carritoAbierto && (
        <ModalCarrito
          lineas={lineas}
          items={items}
          pendiente={pendiente}
          totalCantidad={totalCantidad}
          error={errorCarrito}
          onCerrar={() => setCarritoAbierto(false)}
          onCantidad={actualizarCantidad}
          onUnidad={actualizarUnidad}
          onProveedor={actualizarProveedor}
          onQuitar={quitarLinea}
        />
      )}

      {itemLibre !== null && (
        <ModalItemLibre
          nombreInicial={itemLibre}
          onCerrar={() => setItemLibre(null)}
          onAgregar={agregarItemLibre}
        />
      )}
    </>
  );
}
