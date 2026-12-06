import Link from "next/link";
import { redirect } from "next/navigation";
import { FiPlus } from "react-icons/fi";
import { requireModulo } from "@/lib/auth";
import { listarSolicitudesMantenimiento } from "@/lib/supabase/mantenimiento";
import { ListaSolicitudesMantenimiento } from "./components/lista-solicitudes";

export const instant = false;

export const metadata = {
  title: "Solicitudes de mantenimiento | Gestión de Laboratorios",
};

export default async function MantenimientoPage({
  searchParams,
}: {
  searchParams: Promise<{ creada?: string; actualizada?: string }>;
}) {
  const perfil = await requireModulo("mantenimiento");
  const params = await searchParams;

  if (perfil.rol !== "usuario" && perfil.rol !== "consultor") {
    redirect("/panel");
  }

  const { solicitudes, error } = await listarSolicitudesMantenimiento(
    perfil.rol === "usuario" ? { solicitanteId: perfil.id } : undefined
  );

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="etiqueta-tecnica text-[9px] text-acento">
            Solicitudes / Mantenimiento
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-texto">
            {perfil.rol === "consultor"
              ? "Solicitudes de mantenimiento"
              : "Mis solicitudes de mantenimiento"}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-tenue">
            {perfil.rol === "consultor"
              ? "Consulta todas las solicitudes de mantenimiento en solo lectura."
              : "Reporta fallas o solicita mantenimiento preventivo para los equipos de tu laboratorio."}
          </p>
        </div>

        {perfil.rol === "usuario" && (
          <Link
            href="/panel/mantenimiento/nueva"
            className="inline-flex items-center gap-2 rounded-lg bg-superficie-azul px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-acento"
          >
            <FiPlus className="size-4" />
            Nueva solicitud
          </Link>
        )}
      </section>

      {params.creada && (
        <p className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          Solicitud creada correctamente.
        </p>
      )}

      {params.actualizada && (
        <p className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          Solicitud actualizada y enviada nuevamente a revisión.
        </p>
      )}

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          No se pudieron cargar las solicitudes: {error}
        </p>
      )}

      <ListaSolicitudesMantenimiento
        solicitudes={solicitudes}
        rol={perfil.rol === "consultor" ? "consultor" : "usuario"}
      />
    </div>
  );
}
