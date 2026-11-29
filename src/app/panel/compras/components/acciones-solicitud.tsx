"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ModalConfirmacion } from "@/components/modal-confirmacion";
import { cancelarSolicitudCompra } from "../actions";

export function BotonCancelarSolicitud({ id }: { id: string }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState("");
  const [pendiente, startTransition] = useTransition();

  function cancelar() {
    setError("");

    startTransition(async () => {
      const resultado = await cancelarSolicitudCompra(id);

      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo cancelar.");
        return;
      }

      setAbierto(false);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={() => {
          setError("");
          setAbierto(true);
        }}
        className="rounded-lg border border-borde bg-white px-2.5 py-1.5 text-xs font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto"
      >
        Cancelar
      </button>

      {error && <p className="text-[11px] text-red-600">{error}</p>}

      <ModalConfirmacion
        abierto={abierto}
        titulo="Cancelar solicitud"
        descripcion="La solicitud quedará cancelada y ya no se podrá editar."
        detalle="Si necesitas los ítems, deberás crear una nueva solicitud."
        etiqueta="Solicitudes de compra"
        confirmarTexto="Sí, cancelar"
        variante="peligro"
        pendiente={pendiente}
        onConfirmar={cancelar}
        onCancelar={() => setAbierto(false)}
      />
    </div>
  );
}
