"use client";

import { useEffect, useMemo, useState } from "react";
import { CLASE_CAMPO, CLASE_INPUT_SM } from "@/lib/estilos";
import { iniciales } from "@/lib/nombre";
import { ETIQUETA_ROL } from "@/lib/roles";
import type { Perfil, Rol } from "@/lib/types";
import { UsuarioAcciones } from "./usuario-acciones";

export type UsuarioAdmin = Perfil & { creado_en: string | null };

function BadgeRol({ rol }: { rol: Rol }) {
  const estilos: Record<Rol, string> = {
    admin: "bg-blue-50 text-blue-700 ring-blue-100",
    usuario: "bg-slate-100 text-slate-700 ring-slate-200",
    consultor: "bg-purple-50 text-purple-700 ring-purple-100",
    checklist: "bg-teal-50 text-teal-700 ring-teal-100",
  };

  return (
    <span
      className={`inline-flex rounded-md px-2 py-1 text-[10px] font-semibold tracking-[0.08em] uppercase ring-1 ring-inset ${estilos[rol]}`}
    >
      {ETIQUETA_ROL[rol]}
    </span>
  );
}

function BadgeEstado({ activo }: { activo: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[10px] font-semibold tracking-[0.08em] uppercase ring-1 ring-inset ${
        activo
          ? "bg-green-50 text-green-700 ring-green-100"
          : "bg-amber-50 text-amber-700 ring-amber-100"
      }`}
    >
      <span
        className={`size-1.5 rounded-full ${
          activo ? "bg-green-600" : "bg-amber-600"
        }`}
      />
      {activo ? "Activo" : "Pendiente"}
    </span>
  );
}

function formatearFechaCreacion(valor: string | null) {
  if (!valor) return "—";

  return new Intl.DateTimeFormat("es-SV", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(valor));
}

export function ListaUsuarios({
  usuarios,
  adminId,
  busquedaInicial,
  rolInicial,
}: {
  usuarios: UsuarioAdmin[];
  adminId: string;
  busquedaInicial: string;
  rolInicial: Rol | "";
}) {
  const [busqueda, setBusqueda] = useState(busquedaInicial);
  const [rol, setRol] = useState<Rol | "">(rolInicial);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();

    return usuarios.filter((usuario) => {
      const coincideTexto =
        !q ||
        usuario.nombre.toLowerCase().includes(q) ||
        usuario.correo.toLowerCase().includes(q);
      const coincideRol = !rol || usuario.rol === rol;
      return coincideTexto && coincideRol;
    });
  }, [usuarios, busqueda, rol]);

  const hayFiltros = Boolean(busqueda.trim() || rol);

  // Mantiene la URL compartible sin navegar ni recargar la lista.
  useEffect(() => {
    const params = new URLSearchParams();
    const q = busqueda.trim();
    if (q) params.set("q", q);
    if (rol) params.set("rol", rol);

    const query = params.toString();
    window.history.replaceState(
      null,
      "",
      query ? `?${query}` : window.location.pathname
    );
  }, [busqueda, rol]);

  function limpiar() {
    setBusqueda("");
    setRol("");
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 rounded-xl border border-borde bg-tarjeta p-3 sm:flex-row sm:items-center">
        <input
          type="search"
          name="q"
          value={busqueda}
          onChange={(evento) => setBusqueda(evento.target.value)}
          placeholder="Buscar por nombre o correo"
          aria-label="Buscar por nombre o correo"
          className={`flex-1 ${CLASE_INPUT_SM}`}
        />
        <select
          name="rol"
          value={rol}
          onChange={(evento) => setRol(evento.target.value as Rol | "")}
          aria-label="Filtrar por rol"
          className={`${CLASE_CAMPO} text-sm`}
        >
          <option value="">Todos los roles</option>
          <option value="admin">Administrador</option>
          <option value="usuario">Usuario</option>
          <option value="consultor">Consultor</option>
          <option value="checklist">Checklist</option>
        </select>
        {hayFiltros && (
          <button
            type="button"
            onClick={limpiar}
            className="text-center text-sm font-medium text-acento hover:text-superficie-azul"
          >
            Limpiar
          </button>
        )}
      </div>

      <p className="text-right text-xs text-tenue">
        Mostrando {filtrados.length} de {usuarios.length} usuario(s)
      </p>

      <div className="overflow-hidden rounded-xl border border-borde bg-tarjeta">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead className="bg-superficie-clara etiqueta-tecnica text-[9px] text-tenue">
              <tr>
                <th className="px-4 py-3 font-semibold">Nombre</th>
                <th className="px-4 py-3 font-semibold">Correo</th>
                <th className="px-4 py-3 font-semibold">Rol</th>
                <th className="px-4 py-3 font-semibold">Área</th>
                <th className="px-4 py-3 font-semibold">Estado</th>
                <th className="px-4 py-3 font-semibold">Creado</th>
                <th className="px-4 py-3 text-right font-semibold">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map((usuario) => (
                <tr
                  key={usuario.id}
                  className="border-t border-borde transition-colors hover:bg-superficie-clara/60"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-superficie-clara text-[10px] font-semibold text-acento ring-1 ring-borde">
                        {iniciales(usuario.nombre)}
                      </span>
                      <span className="font-medium text-texto">
                        {usuario.nombre}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-tenue">{usuario.correo}</td>
                  <td className="px-4 py-3">
                    <BadgeRol rol={usuario.rol} />
                  </td>
                  <td className="px-4 py-3 text-tenue">
                    {usuario.area || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <BadgeEstado activo={usuario.activo} />
                  </td>
                  <td className="px-4 py-3 etiqueta-tecnica text-[9px] text-tenue">
                    {formatearFechaCreacion(usuario.creado_en)}
                  </td>
                  <td className="px-4 py-3">
                    <UsuarioAcciones
                      id={usuario.id}
                      nombre={usuario.nombre}
                      correo={usuario.correo}
                      area={usuario.area}
                      rol={usuario.rol}
                      activo={usuario.activo}
                      esPropio={usuario.id === adminId}
                    />
                  </td>
                </tr>
              ))}

              {filtrados.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center">
                    <p className="text-sm font-medium text-texto">
                      No hay usuarios que coincidan
                    </p>
                    <p className="mt-1 text-sm text-tenue">
                      Prueba con otra búsqueda o limpia los filtros.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
