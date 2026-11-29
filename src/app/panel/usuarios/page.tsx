import { connection } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { esRol } from "@/lib/roles";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Rol } from "@/lib/types";
import { ListaUsuarios, type UsuarioAdmin } from "./components/lista-usuarios";
import { NuevoUsuario } from "./components/nuevo-usuario";

export const instant = false;

export const metadata = { title: "Usuarios | Gestión de Laboratorios" };

export default async function UsuariosPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; rol?: string }>;
}) {
  await connection();
  const adminActual = await requireAdmin();
  const params = await searchParams;

  const busquedaInicial = (params.q ?? "").trim();
  const rolInicial: Rol | "" = esRol(params.rol) ? params.rol : "";

  let todos: UsuarioAdmin[] = [];
  let errorCarga = "";

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("perfiles")
      .select("id, nombre, correo, rol, activo, area, creado_en")
      .order("creado_en", { ascending: false });

    if (error) {
      errorCarga = error.message;
    } else {
      todos = (data ?? []) as UsuarioAdmin[];
    }
  } catch (error) {
    errorCarga =
      error instanceof Error
        ? error.message
        : "No se pudo conectar con la administración de usuarios.";
  }

  const resumen = {
    total: todos.length,
    activos: todos.filter((usuario) => usuario.activo).length,
    pendientes: todos.filter((usuario) => !usuario.activo).length,
    admins: todos.filter((usuario) => usuario.rol === "admin").length,
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="etiqueta-tecnica text-[9px] text-acento">
            Administración / Usuarios
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-texto">
            Directorio de usuarios
          </h1>
          <p className="mt-1 text-sm text-tenue">
            Aprueba cuentas, asigna roles y controla el acceso al sistema.
          </p>
        </div>
      </section>

      <section className="grid grid-cols-2 overflow-hidden rounded-xl border border-borde bg-tarjeta sm:grid-cols-4">
        {[
          { etiqueta: "Total", valor: resumen.total },
          { etiqueta: "Activos", valor: resumen.activos },
          { etiqueta: "Pendientes", valor: resumen.pendientes },
          { etiqueta: "Administradores", valor: resumen.admins },
        ].map((item, indice) => (
          <div
            key={item.etiqueta}
            className={`p-4 ${
              indice % 2 === 1 ? "border-l border-borde" : ""
            } ${indice >= 2 ? "border-t border-borde sm:border-t-0" : ""} ${
              indice > 0 ? "sm:border-l sm:border-borde" : ""
            }`}
          >
            <p className="etiqueta-tecnica text-[9px] text-tenue">
              {item.etiqueta}
            </p>
            <p className="mt-1 text-2xl font-semibold text-texto">
              {item.valor}
            </p>
          </div>
        ))}
      </section>

      {errorCarga && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          No se pudieron cargar los usuarios: {errorCarga}
        </p>
      )}

      <NuevoUsuario />

      <ListaUsuarios
        usuarios={todos}
        adminId={adminActual.id}
        busquedaInicial={busquedaInicial}
        rolInicial={rolInicial}
      />
    </div>
  );
}
