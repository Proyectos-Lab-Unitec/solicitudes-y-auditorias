"use client";

import { FiShoppingCart, FiTrash2 } from "react-icons/fi";
import {
  CANTIDAD_MAXIMA,
  CANTIDAD_MINIMA,
  PROVEEDOR_MAXIMO,
  UNIDAD_MAXIMA,
} from "@/lib/compras";
import { CLASE_INPUT_SM } from "@/lib/estilos";
import type { ItemCompra, LineaFormularioCompra } from "@/lib/tipos-compra";
import { ModalBase } from "@/components/modal-base";

export function ModalCarrito({
  lineas,
  items,
  pendiente,
  totalCantidad,
  error,
  onCerrar,
  onCantidad,
  onUnidad,
  onProveedor,
  onQuitar,
}: {
  lineas: LineaFormularioCompra[];
  items: ItemCompra[];
  pendiente: boolean;
  totalCantidad: number;
  error?: string;
  onCerrar: () => void;
  onCantidad: (key: string, cantidad: string) => void;
  onUnidad: (key: string, unidad: string) => void;
  onProveedor: (key: string, proveedor: string) => void;
  onQuitar: (key: string) => void;
}) {
  return (
    <ModalBase
      titulo="Carrito de la solicitud"
      etiqueta="Ítems solicitados"
      descripcion="Revisa cantidades, unidad y proveedor antes de guardar."
      onClose={onCerrar}
      ancho="lg"
      footer={
        <>
          <p className="mr-auto text-xs text-tenue">
            {lineas.length} ítem(s) · {totalCantidad} pieza(s)
          </p>
          <button
            type="button"
            onClick={onCerrar}
            className="rounded-lg bg-superficie-azul px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-acento"
          >
            Listo
          </button>
        </>
      }
    >
      {error && (
        <p
          role="alert"
          className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      {lineas.length === 0 ? (
        <div className="rounded-lg border border-dashed border-borde bg-superficie-clara/50 px-4 py-8 text-center">
          <FiShoppingCart className="mx-auto size-7 text-tenue" />
          <p className="mt-3 text-sm font-medium text-texto">
            Tu carrito está vacío
          </p>
          <p className="mt-1 text-sm text-tenue">
            Agrega ítems desde el catálogo o escribe uno nuevo para empezar.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {lineas.map((linea) => {
            const item = items.find((fila) => fila.id === linea.itemId);
            const esLibre = !linea.itemId;

            return (
              <article
                key={linea.key}
                className="rounded-lg border border-borde bg-white p-3"
              >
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
                    onClick={() => onQuitar(linea.key)}
                    disabled={pendiente}
                    aria-label={`Quitar ${linea.nombre}`}
                    className="shrink-0 rounded-lg border border-red-200 bg-red-50 p-2 text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                  >
                    <FiTrash2 className="size-3.5" />
                  </button>
                </div>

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
                        onCantidad(linea.key, evento.target.value)
                      }
                      disabled={pendiente}
                      aria-label={`Cantidad de ${linea.nombre}`}
                      className={`${CLASE_INPUT_SM} w-20`}
                    />
                  </label>

                  {esLibre ? (
                    <>
                      <label className="flex min-w-0 flex-1 items-center gap-1 text-xs text-tenue">
                        Unidad
                        <input
                          type="text"
                          value={linea.unidad}
                          onChange={(evento) =>
                            onUnidad(linea.key, evento.target.value)
                          }
                          maxLength={UNIDAD_MAXIMA}
                          disabled={pendiente}
                          placeholder="Opcional"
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
                            onProveedor(linea.key, evento.target.value)
                          }
                          maxLength={PROVEEDOR_MAXIMO}
                          disabled={pendiente}
                          placeholder="Opcional"
                          aria-label={`Proveedor de ${linea.nombre}`}
                          className={`${CLASE_INPUT_SM} min-w-0 flex-1`}
                        />
                      </label>
                    </>
                  ) : (
                    (linea.unidad || linea.proveedor) && (
                      <p className="text-xs text-tenue">
                        {linea.unidad && (
                          <span>Unidad: {linea.unidad}</span>
                        )}
                        {linea.unidad && linea.proveedor && " · "}
                        {linea.proveedor && (
                          <span>Proveedor: {linea.proveedor}</span>
                        )}
                      </p>
                    )
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </ModalBase>
  );
}
