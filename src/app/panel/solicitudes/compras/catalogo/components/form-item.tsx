"use client";

import { useState } from "react";
import { ModalEdicion } from "@/components/modal-edicion";
import {
  NOMBRE_ITEM_MAXIMO,
  UNIDADES_SUGERIDAS,
  urlImagenCompra,
} from "@/lib/compras";
import { CLASE_INPUT } from "@/lib/estilos";
import type { EstadoAccion } from "@/lib/types";
import type { CategoriaCompra, ItemCompra } from "@/lib/tipos-compra";
import { guardarItem } from "../../../actions";
import { CampoImagen } from "./campo-imagen";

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
      descripcion="Los ítems activos aparecen al crear solicitudes de compra."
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

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-texto">
            Categoría
          </span>
          <input
            name="categoria"
            type="text"
            list="categorias-compra"
            maxLength={40}
            defaultValue={item?.categoria?.nombre ?? ""}
            disabled={pendiente}
            placeholder="Elige o escribe una nueva"
            className={CLASE_INPUT}
          />
          <datalist id="categorias-compra">
            {categorias
              .filter((categoria) => categoria.activo)
              .map((categoria) => (
                <option key={categoria.id} value={categoria.nombre} />
              ))}
          </datalist>
          <span className="mt-1 block text-xs text-tenue">
            Si escribes una categoría nueva, se crea al guardar.
          </span>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-texto">
            Unidad
          </span>
          <input
            name="unidad"
            type="text"
            list="unidades-compra"
            maxLength={20}
            defaultValue={item?.unidad ?? "Unidad"}
            disabled={pendiente}
            className={CLASE_INPUT}
          />
          <datalist id="unidades-compra">
            {UNIDADES_SUGERIDAS.map((unidad) => (
              <option key={unidad} value={unidad} />
            ))}
          </datalist>
        </label>
      </div>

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
