"use client";

import { useState } from "react";
import {
  CANTIDAD_MAXIMA,
  CANTIDAD_MINIMA,
  NOMBRE_ITEM_MAXIMO,
  PROVEEDOR_MAXIMO,
  UNIDAD_MAXIMA,
} from "@/lib/compras";
import { CLASE_INPUT, CLASE_INPUT_SM } from "@/lib/estilos";
import { ModalBase } from "@/components/modal-base";

export type DatosItemLibre = {
  nombre: string;
  cantidad: string;
  unidad: string;
  proveedor: string;
};

/**
 * Modal para agregar un ítem que todavía no está en el catálogo.
 *
 * Devuelve un mensaje de error si el padre rechaza la línea (por ejemplo, un
 * nombre repetido) o `null` si ya la agregó y el modal debe cerrarse.
 */
export function ModalItemLibre({
  nombreInicial,
  onCerrar,
  onAgregar,
}: {
  nombreInicial: string;
  onCerrar: () => void;
  onAgregar: (datos: DatosItemLibre) => string | null;
}) {
  const [nombre, setNombre] = useState(nombreInicial);
  const [cantidad, setCantidad] = useState("1");
  const [unidad, setUnidad] = useState("");
  const [proveedor, setProveedor] = useState("");
  const [error, setError] = useState("");

  function guardar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const nombreLimpio = nombre.trim();
    const numero = Number(cantidad);

    if (nombreLimpio.length < 2) {
      setError("El nombre del ítem debe tener al menos 2 caracteres.");
      return;
    }

    if (nombreLimpio.length > NOMBRE_ITEM_MAXIMO) {
      setError(
        `El nombre del ítem no puede superar ${NOMBRE_ITEM_MAXIMO} caracteres.`
      );
      return;
    }

    if (
      !Number.isInteger(numero) ||
      numero < CANTIDAD_MINIMA ||
      numero > CANTIDAD_MAXIMA
    ) {
      setError(
        `La cantidad debe ser un número entero entre ${CANTIDAD_MINIMA} y ${CANTIDAD_MAXIMA}.`
      );
      return;
    }

    if (unidad.trim().length > UNIDAD_MAXIMA) {
      setError(`La unidad no puede superar ${UNIDAD_MAXIMA} caracteres.`);
      return;
    }

    if (proveedor.trim().length > PROVEEDOR_MAXIMO) {
      setError(`El proveedor no puede superar ${PROVEEDOR_MAXIMO} caracteres.`);
      return;
    }

    const mensaje = onAgregar({
      nombre: nombreLimpio,
      cantidad: String(numero),
      unidad: unidad.trim(),
      proveedor: proveedor.trim(),
    });

    if (mensaje) setError(mensaje);
  }

  return (
    <ModalBase
      titulo="Nuevo ítem para la solicitud"
      etiqueta="Ítem no registrado"
      descripcion="Puedes ajustar el nombre, la cantidad, la unidad y el proveedor."
      onClose={onCerrar}
      footer={
        <>
          <button
            type="button"
            onClick={onCerrar}
            className="rounded-lg border border-borde bg-white px-4 py-2 text-sm font-medium text-tenue transition hover:bg-superficie-clara"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="form-item-libre"
            className="rounded-lg bg-superficie-azul px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-acento"
          >
            Agregar al carrito
          </button>
        </>
      }
    >
      <form id="form-item-libre" onSubmit={guardar} className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-texto">
            Nombre del ítem
          </span>
          <input
            type="text"
            value={nombre}
            onChange={(evento) => setNombre(evento.target.value)}
            maxLength={NOMBRE_ITEM_MAXIMO}
            required
            className={CLASE_INPUT}
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              Cantidad
            </span>
            <input
              type="number"
              min={CANTIDAD_MINIMA}
              max={CANTIDAD_MAXIMA}
              step={1}
              value={cantidad}
              onChange={(evento) => setCantidad(evento.target.value)}
              required
              className={CLASE_INPUT_SM}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              Unidad (opcional)
            </span>
            <input
              type="text"
              value={unidad}
              onChange={(evento) => setUnidad(evento.target.value)}
              maxLength={UNIDAD_MAXIMA}
              placeholder="Ej. litros"
              className={CLASE_INPUT_SM}
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-texto">
              Proveedor (opcional)
            </span>
            <input
              type="text"
              value={proveedor}
              onChange={(evento) => setProveedor(evento.target.value)}
              maxLength={PROVEEDOR_MAXIMO}
              placeholder="Ej. Distribuidora XYZ"
              className={CLASE_INPUT_SM}
            />
          </label>
        </div>

        <p className="text-xs text-tenue">
          La unidad y el proveedor pueden quedar vacíos. El ítem se guarda como
          texto libre dentro de la solicitud.
        </p>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </p>
        )}
      </form>
    </ModalBase>
  );
}
