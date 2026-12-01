"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FiMail } from "react-icons/fi";
import { ModalEdicion } from "@/components/modal-edicion";
import { CLASE_INPUT } from "@/lib/estilos";
import type { EstadoAccion } from "@/lib/types";
import { enviarSolicitudCorreo } from "../actions";

const INICIAL: EstadoAccion = { ok: false };

export function EnviarSolicitud({
  id,
  codigo,
}: {
  id: string;
  codigo: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const [mensaje, setMensaje] = useState("");

  return (
    <div className="flex flex-col items-end gap-2">
      <button
        type="button"
        onClick={() => {
          setMensaje("");
          setAbierto(true);
        }}
        className="inline-flex items-center gap-2 rounded-lg border border-borde bg-white px-3 py-2 text-sm font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto"
      >
        <FiMail className="size-4" />
        Enviar por correo
      </button>

      {mensaje && (
        <p className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-xs text-green-800">
          {mensaje}
        </p>
      )}

      {abierto && (
        <ModalEnvio
          id={id}
          codigo={codigo}
          onClose={() => setAbierto(false)}
          onEnviado={(texto) => {
            setAbierto(false);
            setMensaje(texto);
          }}
        />
      )}
    </div>
  );
}

function ModalEnvio({
  id,
  codigo,
  onClose,
  onEnviado,
}: {
  id: string;
  codigo: string;
  onClose: () => void;
  onEnviado: (mensaje: string) => void;
}) {
  const router = useRouter();
  const [estado, formAction, pendiente] = useActionState(
    enviarSolicitudCorreo,
    INICIAL
  );

  useEffect(() => {
    if (!estado.ok) return;

    router.refresh();
    onEnviado(estado.mensaje ?? "Solicitud enviada.");
  }, [estado, onEnviado, router]);

  return (
    <ModalEdicion
      titulo="Enviar solicitud por correo"
      etiqueta="Solicitudes / Compras"
      descripcion={`Se enviará ${codigo} con el formulario en Word adjunto.`}
      guardando={pendiente}
      error={estado.error ?? ""}
      idTitulo="enviar-solicitud-correo"
      accion={formAction}
      onClose={onClose}
      textoGuardar="Enviar"
      textoGuardando="Enviando…"
    >
      <input type="hidden" name="id" value={id} />

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium text-texto">
          Correo destinatario
        </span>
        <input
          name="correo"
          type="email"
          required
          maxLength={160}
          autoComplete="off"
          placeholder="compras@unitec.edu"
          disabled={pendiente}
          className={CLASE_INPUT}
        />
        <span className="mt-1 block text-xs text-tenue">
          El formulario se adjunta automáticamente.
        </span>
      </label>
    </ModalEdicion>
  );
}
