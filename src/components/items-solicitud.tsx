import Image from "next/image";
import { FiPackage } from "react-icons/fi";
import { formatearCantidad, urlImagenCompra } from "@/lib/compras";
import type { LineaCompra } from "@/lib/tipos-compra";

export function ItemsSolicitud({ lineas }: { lineas: LineaCompra[] }) {
  return (
    <div className="mt-3 grid gap-2 sm:grid-cols-2">
      {lineas.map((linea) => {
        const imagen = urlImagenCompra(linea.item?.imagen_path);

        return (
          <article
            key={linea.id}
            className="flex items-center gap-3 rounded-lg border border-borde bg-white p-3"
          >
            <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-borde bg-superficie-clara">
              {imagen ? (
                <Image
                  src={imagen}
                  alt={linea.item_nombre}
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
              <p className="text-sm font-medium text-texto">
                {linea.item_nombre}
              </p>
              {linea.es_libre ? (
                <p className="text-xs text-tenue">
                  Ítem no registrado en el catálogo
                </p>
              ) : !linea.item_id ? (
                <p className="text-xs text-tenue">
                  Ítem eliminado del catálogo
                </p>
              ) : linea.item?.descripcion ? (
                <p className="line-clamp-2 text-xs leading-5 text-tenue">
                  {linea.item.descripcion}
                </p>
              ) : null}
            </div>

            <p className="shrink-0 self-start rounded-md bg-superficie-clara px-2 py-1 text-sm font-semibold text-texto">
              {formatearCantidad(linea.cantidad)}
            </p>
          </article>
        );
      })}
    </div>
  );
}
