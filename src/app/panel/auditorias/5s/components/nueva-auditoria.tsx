"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FiLoader, FiPlus } from "react-icons/fi";
import { fechaHoy, type LaboratorioAuditoria } from "@/lib/auditorias";
import { CLASE_BOTON_PRIMARIO, CLASE_INPUT } from "@/lib/estilos";
import { crearAuditoria5s } from "../actions";

export function NuevaAuditoria5S({
  laboratorios,
}: {
  laboratorios: LaboratorioAuditoria[];
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pendiente, startTransition] = useTransition();

  function enviar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendiente) return;

    const form = event.currentTarget;
    const datos = new FormData(form);
    setError("");

    startTransition(async () => {
      const resultado = await crearAuditoria5s(datos);

      if (!resultado.ok) {
        setError(resultado.error ?? "No se pudo crear la auditoría.");
        return;
      }

      if (resultado.id) {
        router.push(`/panel/auditorias/5s/${resultado.id}`);
      } else {
        router.refresh();
      }
    });
  }

  return (
    <form
      onSubmit={enviar}
      className="rounded-xl border border-borde bg-tarjeta p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="etiqueta-tecnica text-[9px] text-acento">
            Nueva auditoría
          </p>
          <h2 className="mt-1 text-base font-semibold text-texto">
            Crear auditoría 5S
          </h2>
          <p className="text-xs text-tenue">
            Se cargan los criterios activos del catálogo y se guarda una copia
            para esta auditoría.
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block lg:col-span-2">
          <span className="mb-1 block text-[11px] font-medium text-tenue">
            Laboratorio
          </span>
          <select name="laboratorio_id" required className={CLASE_INPUT}>
            <option value="">Selecciona un laboratorio</option>
            {laboratorios.map((laboratorio) => (
              <option key={laboratorio.id} value={laboratorio.id}>
                {laboratorio.codigo} · {laboratorio.nombre}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-tenue">
            Fecha
          </span>
          <input
            type="date"
            name="fecha"
            defaultValue={fechaHoy()}
            required
            className={CLASE_INPUT}
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-tenue">
            Observaciones (opcional)
          </span>
          <input
            type="text"
            name="observaciones"
            maxLength={2000}
            placeholder="Nota general de la auditoría"
            className={CLASE_INPUT}
          />
        </label>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      <div className="mt-4 flex justify-end">
        <button
          type="submit"
          disabled={pendiente || laboratorios.length === 0}
          className={`inline-flex items-center gap-2 ${CLASE_BOTON_PRIMARIO}`}
        >
          {pendiente ? (
            <FiLoader className="size-4 animate-spin" />
          ) : (
            <FiPlus className="size-4" />
          )}
          {pendiente ? "Creando…" : "Crear auditoría"}
        </button>
      </div>
    </form>
  );
}
