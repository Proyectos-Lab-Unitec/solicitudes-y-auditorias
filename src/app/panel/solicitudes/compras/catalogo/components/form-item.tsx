"use client";

import { useState } from "react";
import { ModalEdicion } from "@/components/modal-edicion";
import {
  NOMBRE_ITEM_MAXIMO,
  PROVEEDOR_MAXIMO,
  UNIDAD_MAXIMA,
  normalizarComparacion,
  urlImagenCompra,
} from "@/lib/compras";
import { CLASE_INPUT } from "@/lib/estilos";
import type { EstadoAccion } from "@/lib/types";
import type { CategoriaCompra, ItemCompra } from "@/lib/tipos-compra";
import { guardarItem } from "../../../actions";
import { CampoImagen } from "./campo-imagen";
import { SelectorCategoria } from "./selector-categoria";

const INICIAL: EstadoAccion = { ok: false };

export function FormItem({
  item,
  categorias,
  onClose,
  onGuardado,
}: {
  item?: ItemCompra;
  categorias: CategoriaCompra[];
  onClose: () => void;
  onGuardado: (mensaje: string) => void;
}) {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [quitarImagen, setQuitarImagen] = useState(false);
  const [error, setError] = useState("");
  const [pendiente, setPendiente] = useState(false);

  async function guardar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendiente) return;

    setError("");
    const formData = new FormData(event.currentTarget);

    const categoriaTexto = String(formData.get("categoria") ?? "").trim();
    const categoriaExistente = categoriaTexto
      ? categorias.find(
          (categoria) =>
            normalizarComparacion(categoria.nombre) ===
            normalizarComparacion(categoriaTexto)
        )
      : undefined;

    if (categoriaExistente) {
      formData.set("categoria", categoriaExistente.nombre);
    }

    if (item) formData.set("id", item.id);
    if (archivo) formData.set("imagen", archivo);
    if (quitarImagen) formData.set("quitar_imagen", "1");

    setPendiente(true);

    try {
      const resultado = await guardarItem(INICIAL, formData);

      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo guardar el ítem.");
        return;
      }

      onGuardado(resultado.mensaje ?? "Ítem guardado.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo guardar el ítem."
      );
    } finally {
      setPendiente(false);
    }
  }

  return (
    <ModalEdicion
      titulo={item ? "Editar ítem" : "Nuevo ítem"}
      etiqueta="Catálogo / Ítems"
      descripcion="Los ítems activos aparecen como sugerencias al crear solicitudes."
      guardando={pendiente}
      error={error}
      idTitulo={item ? `editar-item-${item.id}` : "nuevo-item"}
      onClose={onClose}
      onGuardar={guardar}
      textoGuardar={item ? "Guardar cambios" : "Crear ítem"}
      textoGuardando="Guardando…"
    >
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-texto">
          Nombre
        </span>
        <input
          name="nombre"
          type="text"
          required
          maxLength={NOMBRE_ITEM_MAXIMO}
          defaultValue={item?.nombre ?? ""}
          disabled={pendiente}
          className={CLASE_INPUT}
        />
      </label>

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-texto">
          Descripción (opcional)
        </span>
        <textarea
          name="descripcion"
          rows={3}
          maxLength={500}
          defaultValue={item?.descripcion ?? ""}
          disabled={pendiente}
          className={CLASE_INPUT}
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-texto">
            Proveedor (opcional)
          </span>
          <input
            name="proveedor"
            type="text"
            maxLength={PROVEEDOR_MAXIMO}
            defaultValue={item?.proveedor ?? ""}
            disabled={pendiente}
            placeholder="Ej. Distribuidora XYZ"
            className={CLASE_INPUT}
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-texto">
            Unidad (opcional)
          </span>
          <input
            name="unidad"
            type="text"
            maxLength={UNIDAD_MAXIMA}
            defaultValue={item?.unidad ?? ""}
            disabled={pendiente}
            placeholder="Ej. litros, cajas, unidades"
            className={CLASE_INPUT}
          />
          <span className="mt-1 block text-xs text-tenue">
            Déjala vacía si el ítem solo se cuenta por piezas.
          </span>
        </label>
      </div>

      <SelectorCategoria
        categorias={categorias}
        valorInicial={item?.categoria?.nombre ?? ""}
        disabled={pendiente}
      />

      <CampoImagen
        imagenActual={urlImagenCompra(item?.imagen_path)}
        onArchivo={setArchivo}
        quitar={quitarImagen}
        onQuitar={setQuitarImagen}
        disabled={pendiente}
      />
    </ModalEdicion>
  );
}
