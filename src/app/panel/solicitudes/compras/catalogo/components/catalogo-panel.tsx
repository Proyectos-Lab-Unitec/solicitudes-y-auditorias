"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { FiImage, FiPlus, FiTag } from "react-icons/fi";
import { urlImagenCompra, ITEMS_POR_PAGINA } from "@/lib/compras";
import { CLASE_INPUT_SM } from "@/lib/estilos";
import { Paginacion } from "@/components/paginacion";
import { VistaPreviaImagen } from "@/components/vista-previa-imagen";
import type {
  CategoriaCompra,
  ItemCatalogo,
} from "@/lib/tipos-compra";
import { AccionesItem } from "./acciones-item";
import { FormItem } from "./form-item";

export function CatalogoPanel({
  items,
  categorias,
}: {
  items: ItemCatalogo[];
  categorias: CategoriaCompra[];
}) {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [pagina, setPagina] = useState(1);
  const [editando, setEditando] = useState<ItemCatalogo | "nuevo" | null>(null);
  const [mensaje, setMensaje] = useState("");

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();

    return items.filter((item) => {
      if (categoriaId && item.categoria_id !== categoriaId) return false;
      if (!q) return true;

      const texto = [
        item.nombre,
        item.descripcion ?? "",
        item.proveedor ?? "",
        item.unidad ?? "",
        item.categoria?.nombre ?? "",
      ]
        .join(" ")
        .toLowerCase();

      return texto.includes(q);
    });
  }, [items, busqueda, categoriaId]);

  const totalPaginas = Math.max(
    1,
    Math.ceil(filtrados.length / ITEMS_POR_PAGINA)
  );
  const paginaActual = Math.min(pagina, totalPaginas);
  const inicioPagina = (paginaActual - 1) * ITEMS_POR_PAGINA;
  const itemsPagina = filtrados.slice(
    inicioPagina,
    inicioPagina + ITEMS_POR_PAGINA
  );

  const resumen = {
    total: items.length,
    activos: items.filter((item) => item.activo).length,
    categorias: categorias.length,
  };

  function alGuardar(texto: string) {
    setMensaje(texto);
    setEditando(null);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <section className="grid grid-cols-3 overflow-hidden rounded-xl border border-borde bg-tarjeta">
        {[
          { etiqueta: "Ítems", valor: resumen.total },
          { etiqueta: "Activos", valor: resumen.activos },
          { etiqueta: "Categorías", valor: resumen.categorias },
        ].map((dato, indice) => (
          <div
            key={dato.etiqueta}
            className={`p-4 ${indice > 0 ? "border-l border-borde" : ""}`}
          >
            <p className="etiqueta-tecnica text-[9px] text-tenue">
              {dato.etiqueta}
            </p>
            <p className="mt-1 text-2xl font-semibold text-texto">
              {dato.valor}
            </p>
          </div>
        ))}
      </section>

      {mensaje && (
        <p className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          {mensaje}
        </p>
      )}

      <div className="flex flex-col gap-3 rounded-xl border border-borde bg-tarjeta p-3 sm:flex-row sm:items-center">
        <input
          type="search"
          value={busqueda}
          onChange={(evento) => {
            setBusqueda(evento.target.value);
            setPagina(1);
          }}
          placeholder="Buscar por nombre, descripción o categoría"
          aria-label="Buscar ítems"
          className={`flex-1 ${CLASE_INPUT_SM}`}
        />

        <select
          value={categoriaId}
          onChange={(evento) => {
            setCategoriaId(evento.target.value);
            setPagina(1);
          }}
          aria-label="Filtrar por categoría"
          className={`${CLASE_INPUT_SM} sm:w-52`}
        >
          <option value="">Todas las categorías</option>
          {categorias.map((categoria) => (
            <option key={categoria.id} value={categoria.id}>
              {categoria.nombre}
              {categoria.activo ? "" : " (inactiva)"}
            </option>
          ))}
        </select>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setMensaje("");
              setEditando("nuevo");
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-superficie-azul px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-acento"
          >
            <FiPlus className="size-4" />
            Nuevo ítem
          </button>

          <Link
            href="/panel/solicitudes/compras/catalogo/categorias"
            className="inline-flex items-center gap-2 rounded-lg border border-borde bg-white px-3 py-2 text-sm font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto"
          >
            <FiTag className="size-4" />
            Categorías
          </Link>
        </div>
      </div>

      {filtrados.length === 0 ? (
        <section className="rounded-xl border border-borde bg-tarjeta px-5 py-12 text-center">
          <FiImage className="mx-auto size-8 text-tenue" />
          <h2 className="mt-3 text-base font-semibold text-texto">
            {items.length === 0
              ? "El catálogo está vacío"
              : "No hay ítems que coincidan"}
          </h2>
          <p className="mt-1 text-sm text-tenue">
            {items.length === 0
              ? "Crea el primer ítem para que los usuarios puedan solicitarlo."
              : "Cambia la búsqueda o el filtro de categoría."}
          </p>
        </section>
      ) : (
        <>
          <div className="max-h-[70dvh] overflow-auto rounded-xl border border-borde bg-tarjeta">
            <table className="w-full min-w-[48rem] border-collapse text-sm">
            <caption className="sr-only">
              Catálogo de ítems de compra
            </caption>
            <thead className="sticky top-0 z-10 bg-superficie-clara text-left">
              <tr>
                <th
                  scope="col"
                  className="border-b border-borde px-4 py-3 text-xs font-semibold text-tenue"
                >
                  Ítem
                </th>
                <th
                  scope="col"
                  className="hidden border-b border-borde px-4 py-3 text-xs font-semibold text-tenue sm:table-cell"
                >
                  Categoría
                </th>
                <th
                  scope="col"
                  className="hidden border-b border-borde px-4 py-3 text-xs font-semibold text-tenue md:table-cell"
                >
                  Unidad
                </th>
                <th
                  scope="col"
                  className="hidden border-b border-borde px-4 py-3 text-xs font-semibold text-tenue lg:table-cell"
                >
                  Proveedor
                </th>
                <th
                  scope="col"
                  className="hidden border-b border-borde px-4 py-3 text-xs font-semibold text-tenue xl:table-cell"
                >
                  Uso
                </th>
                <th
                  scope="col"
                  className="border-b border-borde px-4 py-3 text-xs font-semibold text-tenue"
                >
                  Estado
                </th>
                <th
                  scope="col"
                  className="border-b border-borde px-4 py-3 text-right text-xs font-semibold text-tenue"
                >
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody>
              {itemsPagina.map((item) => {
                const imagen = urlImagenCompra(item.imagen_path);

                return (
                  <tr
                    key={item.id}
                    className="border-b border-borde/70 last:border-0 hover:bg-superficie-clara/60"
                  >
                    <td className="px-4 py-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <VistaPreviaImagen src={imagen} alt={item.nombre} />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-texto">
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
                    <td className="hidden px-4 py-3 text-xs text-tenue sm:table-cell">
                      {item.categoria?.nombre ?? "Sin categoría"}
                    </td>
                    <td className="hidden px-4 py-3 text-xs text-tenue md:table-cell">
                      {item.unidad || "—"}
                    </td>
                    <td className="hidden px-4 py-3 text-xs text-tenue lg:table-cell">
                      {item.proveedor || "—"}
                    </td>
                    <td className="hidden px-4 py-3 text-xs text-tenue xl:table-cell">
                      {item.uso} solicitud(es)
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-md px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.08em] uppercase ring-1 ring-inset ${
                          item.activo
                            ? "bg-green-50 text-green-700 ring-green-100"
                            : "bg-slate-100 text-slate-600 ring-slate-200"
                        }`}
                      >
                        {item.activo ? "Activo" : "Inactivo"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end">
                        <AccionesItem
                          item={item}
                          uso={item.uso}
                          onEditar={() => {
                            setMensaje("");
                            setEditando(item);
                          }}
                        />
                      </div>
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
            total={filtrados.length}
            porPagina={ITEMS_POR_PAGINA}
            onCambiar={setPagina}
            etiqueta="Paginación del catálogo de compras"
          />
        </>
      )}

      {editando && (
        <FormItem
          key={editando === "nuevo" ? "nuevo" : editando.id}
          item={editando === "nuevo" ? undefined : editando}
          categorias={categorias}
          onClose={() => setEditando(null)}
          onGuardado={alGuardar}
        />
      )}
    </div>
  );
}
