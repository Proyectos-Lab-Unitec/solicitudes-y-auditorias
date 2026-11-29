"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ModalConfirmacion } from "@/components/modal-confirmacion";
import type { ItemCompra } from "@/lib/tipos-compra";
import { cambiarActivoItem, eliminarItemCompra } from "../../../actions";

export function AccionesItem({
  item,
  uso,
  onEditar,
}: {
  item: ItemCompra;
  uso: number;
  onEditar: () => void;
}) {
  const router = useRouter();
  const [confirmando, setConfirmando] = useState(false);
  const [error, setError] = useState("");
  const [pendiente, startTransition] = useTransition();

  function alternarActivo() {
    setError("");

    startTransition(async () => {
      const resultado = await cambiarActivoItem(item.id, !item.activo);

      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo cambiar el estado.");
        return;
      }

      router.refresh();
    });
  }

  function eliminar() {
    setError("");

    startTransition(async () => {
      const resultado = await eliminarItemCompra(item.id);

      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo eliminar el ítem.");
        return;
      }

      setConfirmando(false);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={onEditar}
        className="rounded-lg border border-borde bg-white px-2.5 py-1.5 text-xs font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto"
      >
        Editar
      </button>

      <button
        type="button"
        onClick={alternarActivo}
        disabled={pendiente}
        className="rounded-lg border border-borde bg-white px-2.5 py-1.5 text-xs font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto disabled:opacity-60"
      >
        {item.activo ? "Desactivar" : "Activar"}
      </button>

      <button
        type="button"
        onClick={() => {
          setError("");
          setConfirmando(true);
        }}
        className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-100"
      >
        Eliminar
      </button>

      {error && <p className="w-full text-[11px] text-red-600">{error}</p>}

      <ModalConfirmacion
        abierto={confirmando}
        titulo="Eliminar ítem"
        descripcion="Esta acción no se puede deshacer."
        detalle={
          uso > 0
            ? `El ítem aparece en ${uso} solicitud(es). Se conservará su nombre en el historial.`
            : "El ítem se eliminará del catálogo y se borrará su imagen."
        }
        etiqueta="Catálogo de compras"
        confirmarTexto="Sí, eliminar"
        variante="peligro"
        pendiente={pendiente}
        onConfirmar={eliminar}
        onCancelar={() => setConfirmando(false)}
      />
    </div>
  );
}
