"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { FiImage, FiPlus, FiTag } from "react-icons/fi";
import { urlImagenCompra } from "@/lib/compras";
import { CLASE_INPUT_SM } from "@/lib/estilos";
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
          onChange={(evento) => setBusqueda(evento.target.value)}
          placeholder="Buscar por nombre, descripción o categoría"
          aria-label="Buscar ítems"
          className={`flex-1 ${CLASE_INPUT_SM}`}
        />

        <select
          value={categoriaId}
          onChange={(evento) => setCategoriaId(evento.target.value)}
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
        <div className="space-y-3">
          {filtrados.map((item) => {
            const imagen = urlImagenCompra(item.imagen_path);

            return (
              <article
                key={item.id}
                className="flex flex-col gap-3 rounded-xl border border-borde bg-tarjeta p-4 sm:flex-row sm:items-start"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-borde bg-superficie-clara">
                    {imagen ? (
                      <Image
                        src={imagen}
                        alt={item.nombre}
                        width={128}
                        height={128}
                        unoptimized
                        className="size-16 object-cover"
                      />
                    ) : (
                      <FiImage className="size-5 text-tenue" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.08em] uppercase ring-1 ring-inset ${
                          item.activo
                            ? "bg-green-50 text-green-700 ring-green-100"
                            : "bg-slate-100 text-slate-600 ring-slate-200"
                        }`}
                      >
                        {item.activo ? "Activo" : "Inactivo"}
                      </span>
                      <span className="rounded-md bg-superficie-clara px-1.5 py-0.5 text-[10px] font-medium text-tenue ring-1 ring-inset ring-borde">
                        {item.categoria?.nombre ?? "Sin categoría"}
                      </span>
                    </div>

                    <h2 className="mt-1 text-sm font-semibold text-texto">
                      {item.nombre}
                    </h2>

                    {(item.unidad || item.proveedor) && (
                      <p className="text-xs text-tenue">
                        {item.unidad && <span>Unidad: {item.unidad}</span>}
                        {item.unidad && item.proveedor && " · "}
                        {item.proveedor && (
                          <span>Proveedor: {item.proveedor}</span>
                        )}
                      </p>
                    )}

                    {item.descripcion && (
                      <p className="mt-1 line-clamp-2 text-sm leading-6 text-tenue">
                        {item.descripcion}
                      </p>
                    )}

                    <p className="mt-1 text-xs text-tenue">
                      {item.uso} solicitud(es)
                    </p>
                  </div>
                </div>

                <div className="shrink-0 border-t border-borde pt-3 sm:border-t-0 sm:border-l sm:pl-3 sm:pt-0">
                  <AccionesItem
                    item={item}
                    uso={item.uso}
                    onEditar={() => {
                      setMensaje("");
                      setEditando(item);
                    }}
                  />
                </div>
              </article>
            );
          })}
        </div>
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
