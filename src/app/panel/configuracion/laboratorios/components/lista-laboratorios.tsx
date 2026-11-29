"use client";

import { useMemo, useState } from "react";
import { FiMapPin } from "react-icons/fi";
import { CLASE_INPUT_SM } from "@/lib/estilos";
import type { LaboratorioConUso } from "@/lib/tipos-compra";
import { AccionesLaboratorio } from "./acciones-laboratorio";

export function ListaLaboratorios({
  laboratorios,
}: {
  laboratorios: LaboratorioConUso[];
}) {
  const [busqueda, setBusqueda] = useState("");

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();

    if (!q) return laboratorios;

    return laboratorios.filter((laboratorio) => {
      const texto = [
        laboratorio.codigo,
        laboratorio.nombre,
        laboratorio.ubicacion ?? "",
      ]
        .join(" ")
        .toLowerCase();

      return texto.includes(q);
    });
  }, [laboratorios, busqueda]);

  return (
    <section className="space-y-3">
      <div className="flex flex-col gap-3 rounded-xl border border-borde bg-tarjeta p-3 sm:flex-row sm:items-center">
        <input
          type="search"
          value={busqueda}
          onChange={(evento) => setBusqueda(evento.target.value)}
          placeholder="Buscar por código, nombre o ubicación"
          aria-label="Buscar laboratorios"
          className={`flex-1 ${CLASE_INPUT_SM}`}
        />
        <p className="text-xs text-tenue">
          {filtrados.length} de {laboratorios.length}
        </p>
      </div>

      {filtrados.length === 0 ? (
        <p className="rounded-xl border border-borde bg-tarjeta px-4 py-10 text-center text-sm text-tenue">
          No hay laboratorios que coincidan con la búsqueda.
        </p>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {filtrados.map((laboratorio) => (
            <article
              key={laboratorio.id}
              className="rounded-xl border border-borde bg-tarjeta p-4"
            >
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-superficie-clara text-acento ring-1 ring-borde">
                  <FiMapPin className="size-5" />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="etiqueta-tecnica text-[9px] text-tenue">
                      {laboratorio.codigo}
                    </p>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.08em] uppercase ring-1 ring-inset ${
                        laboratorio.activo
                          ? "bg-green-50 text-green-700 ring-green-100"
                          : "bg-slate-100 text-slate-600 ring-slate-200"
                      }`}
                    >
                      {laboratorio.activo ? "Activo" : "Inactivo"}
                    </span>
                  </div>

                  <h3 className="mt-1 text-sm font-semibold text-texto">
                    {laboratorio.nombre}
                  </h3>
                  <p className="mt-0.5 text-xs text-tenue">
                    {laboratorio.ubicacion || "Sin ubicación"} ·{" "}
                    {laboratorio.solicitudes} solicitud(es)
                  </p>
                </div>
              </div>

              <div className="mt-3 border-t border-borde pt-3">
                <AccionesLaboratorio laboratorio={laboratorio} />
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
