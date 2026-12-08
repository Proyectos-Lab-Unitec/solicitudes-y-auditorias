"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FiSave } from "react-icons/fi";
import { useToast } from "@/components/toast";
import {
  CANTIDAD_MAXIMA,
  DESCRIPCION_ACTIVO_MAXIMA,
  ETIQUETA_MAXIMA,
  MOTIVO_BAJA_MAXIMO,
} from "@/lib/descarte";
import { CLASE_BOTON_PRIMARIO, CLASE_INPUT } from "@/lib/estilos";
import type { SolicitudDescarte } from "@/lib/tipos-descarte";
import { actualizarAf02Descarte } from "../actions";

type ActivoAf02 = {
  id: string;
  cantidad: string;
  descripcion: string;
  etiqueta: string;
  motivo_baja: string;
};

export function DatosAf02({ solicitud }: { solicitud: SolicitudDescarte }) {
  const router = useRouter();
  const { success } = useToast();
  const [fechaRequerimiento, setFechaRequerimiento] = useState(
    solicitud.fecha_requerimiento
  );
  const [activos, setActivos] = useState<ActivoAf02[]>(() =>
    solicitud.activos.map((activo) => ({
      id: activo.id,
      cantidad: String(activo.cantidad),
      descripcion: activo.descripcion,
      etiqueta: activo.etiqueta ?? "",
      motivo_baja: activo.motivo_baja ?? "",
    }))
  );
  const [error, setError] = useState("");
  const [pendiente, startTransition] = useTransition();

  if (solicitud.estado !== "aprobada") {
    return (
      <section className="rounded-xl border border-borde bg-tarjeta p-5">
        <h2 className="text-base font-semibold text-texto">
          Datos editables del AF-02
        </h2>
        <p className="mt-2 text-sm text-tenue">
          Primero aprueba la solicitud para completar los datos del AF-02.
        </p>
      </section>
    );
  }

  function actualizarActivo(
    id: string,
    campo: Exclude<keyof ActivoAf02, "id">,
    valor: string
  ) {
    setActivos((actuales) =>
      actuales.map((activo) =>
        activo.id === id ? { ...activo, [campo]: valor } : activo
      )
    );
  }

  function guardar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendiente) return;

    setError("");

    startTransition(async () => {
      const resultado = await actualizarAf02Descarte(solicitud.id, {
        fechaRequerimiento,
        activos: activos.map((activo) => ({
          id: activo.id,
          cantidad: activo.cantidad,
          descripcion: activo.descripcion,
          etiqueta: activo.etiqueta,
          motivoBaja: activo.motivo_baja,
        })),
      });

      if (!resultado.ok) {
        setError(
          resultado.error ?? "No se pudieron guardar los datos del AF-02."
        );
        return;
      }

      success(resultado.mensaje ?? "Datos del AF-02 guardados.");
      router.refresh();
    });
  }

  return (
    <section className="rounded-xl border border-borde bg-tarjeta p-5">
      <div>
        <p className="etiqueta-tecnica text-[9px] text-acento">
          Formato contable
        </p>
        <h2 className="mt-1 text-base font-semibold text-texto">
          Datos editables del AF-02
        </h2>
        <p className="mt-1 text-sm text-tenue">
          Solo se pueden modificar los campos amarillos del formato original:
          fecha de requerimiento, cantidad, descripción, motivo de baja y
          etiqueta.
        </p>
      </div>

      <form onSubmit={guardar} className="mt-4 space-y-5">
        <label className="block max-w-xs">
          <span className="mb-1.5 block text-sm font-medium text-texto">
            Fecha de requerimiento
          </span>
          <input
            type="date"
            value={fechaRequerimiento}
            onChange={(evento) => setFechaRequerimiento(evento.target.value)}
            disabled={pendiente}
            className={CLASE_INPUT}
          />
        </label>

        <div>
          <h3 className="text-sm font-semibold text-texto">Activos</h3>
          <p className="text-xs text-tenue">
            Cada activo se imprimirá en una fila del AF-02.
          </p>

          <div className="mt-3 space-y-3">
            {activos.map((activo, indice) => (
              <div
                key={activo.id}
                className="rounded-lg border border-borde bg-superficie-clara/60 p-3"
              >
                <h4 className="text-sm font-semibold text-texto">
                  Activo {indice + 1}
                </h4>

                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium text-tenue">
                      Cantidad
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={activo.cantidad}
                      onChange={(evento) =>
                        actualizarActivo(
                          activo.id,
                          "cantidad",
                          evento.target.value
                        )
                      }
                      maxLength={4}
                      placeholder={`1–${CANTIDAD_MAXIMA}`}
                      disabled={pendiente}
                      className={`${CLASE_INPUT} text-sm`}
                    />
                  </label>

                  <label className="block sm:col-span-1 lg:col-span-2">
                    <span className="mb-1 block text-[11px] font-medium text-tenue">
                      Descripción
                    </span>
                    <input
                      type="text"
                      value={activo.descripcion}
                      onChange={(evento) =>
                        actualizarActivo(
                          activo.id,
                          "descripcion",
                          evento.target.value
                        )
                      }
                      maxLength={DESCRIPCION_ACTIVO_MAXIMA}
                      disabled={pendiente}
                      className={`${CLASE_INPUT} text-sm`}
                    />
                  </label>

                  <label className="block lg:col-span-2">
                    <span className="mb-1 block text-[11px] font-medium text-tenue">
                      Motivo de baja
                    </span>
                    <input
                      type="text"
                      value={activo.motivo_baja}
                      onChange={(evento) =>
                        actualizarActivo(
                          activo.id,
                          "motivo_baja",
                          evento.target.value
                        )
                      }
                      maxLength={MOTIVO_BAJA_MAXIMO}
                      disabled={pendiente}
                      className={`${CLASE_INPUT} text-sm`}
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium text-tenue">
                      Etiqueta
                    </span>
                    <input
                      type="text"
                      value={activo.etiqueta}
                      onChange={(evento) =>
                        actualizarActivo(
                          activo.id,
                          "etiqueta",
                          evento.target.value
                        )
                      }
                      maxLength={ETIQUETA_MAXIMA}
                      disabled={pendiente}
                      className={`${CLASE_INPUT} text-sm`}
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={pendiente}
            className={`inline-flex items-center gap-2 ${CLASE_BOTON_PRIMARIO}`}
          >
            <FiSave className="size-4" />
            {pendiente ? "Guardando…" : "Guardar datos del AF-02"}
          </button>
        </div>
      </form>
    </section>
  );
}
