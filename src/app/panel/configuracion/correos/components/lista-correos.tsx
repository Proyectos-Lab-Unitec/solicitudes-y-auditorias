"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FiMail, FiTrash2 } from "react-icons/fi";
import { ModalConfirmacion } from "@/components/modal-confirmacion";
import { formatearFecha } from "@/lib/compras";
import type { CorreoCompra } from "@/lib/tipos-compra";
import { cambiarActivoCorreo, eliminarCorreo } from "../actions";

export function ListaCorreos({ correos }: { correos: CorreoCompra[] }) {
  if (correos.length === 0) {
    return (
      <p className="rounded-xl border border-borde bg-tarjeta px-5 py-12 text-center text-sm text-tenue">
        Todavía no hay correos configurados. Las solicitudes se seguirán
        registrando, pero no se notificará a nadie hasta que agregues uno.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {correos.map((correo) => (
        <FilaCorreo key={correo.id} correo={correo} />
      ))}
    </div>
  );
}

function FilaCorreo({ correo }: { correo: CorreoCompra }) {
  const router = useRouter();
  const [confirmando, setConfirmando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const [pendiente, startTransition] = useTransition();

  function alternarActivo() {
    setError("");
    setMensaje("");

    startTransition(async () => {
      const resultado = await cambiarActivoCorreo(correo.id, !correo.activo);

      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo cambiar el correo.");
        return;
      }

      setMensaje(resultado.mensaje ?? "Correo actualizado.");
      router.refresh();
    });
  }

  function eliminar() {
    setError("");
    setMensaje("");

    startTransition(async () => {
      const resultado = await eliminarCorreo(correo.id);

      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo eliminar el correo.");
        setConfirmando(false);
        return;
      }

      setConfirmando(false);
      router.refresh();
    });
  }

  return (
    <article className="flex flex-col gap-3 rounded-xl border border-borde bg-tarjeta p-4 sm:flex-row sm:items-center">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-superficie-clara text-acento ring-1 ring-borde">
        <FiMail className="size-5" />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-sm font-semibold text-texto">
            {correo.correo}
          </p>
          <span
            className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.08em] uppercase ring-1 ring-inset ${
              correo.activo
                ? "bg-green-50 text-green-700 ring-green-100"
                : "bg-slate-100 text-slate-600 ring-slate-200"
            }`}
          >
            {correo.activo ? "Activo" : "Inactivo"}
          </span>
        </div>
        <p className="mt-0.5 text-xs text-tenue">
          Agregado el {formatearFecha(correo.creado_en)}
        </p>

        {mensaje && <p className="mt-1 text-xs text-green-700">{mensaje}</p>}
        {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={alternarActivo}
          disabled={pendiente}
          className="rounded-lg border border-borde bg-white px-3 py-1.5 text-xs font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto disabled:opacity-50"
        >
          {correo.activo ? "Desactivar" : "Activar"}
        </button>

        <button
          type="button"
          onClick={() => {
            setError("");
            setConfirmando(true);
          }}
          disabled={pendiente}
          className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-100 disabled:opacity-50"
        >
          <FiTrash2 className="size-3.5" />
          Eliminar
        </button>
      </div>

      <ModalConfirmacion
        abierto={confirmando}
        titulo="Eliminar correo"
        descripcion={`Se quitará ${correo.correo} de las notificaciones de compras.`}
        detalle="Las solicitudes anteriores no se modifican y el historial de envíos se conserva."
        etiqueta="Correos de notificación"
        confirmarTexto="Sí, eliminar"
        variante="peligro"
        pendiente={pendiente}
        onConfirmar={eliminar}
        onCancelar={() => setConfirmando(false)}
      />
    </article>
  );
}
