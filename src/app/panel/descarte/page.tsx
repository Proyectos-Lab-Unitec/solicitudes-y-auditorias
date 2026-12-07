import Link from "next/link";
import { redirect } from "next/navigation";
import { FiPlus } from "react-icons/fi";
import { ToastOnMount } from "@/components/toast-on-mount";
import { requireModulo } from "@/lib/auth";
import { listarSolicitudesDescarte } from "@/lib/supabase/descarte";
import { ListaSolicitudesDescarte } from "./components/lista-solicitudes";

export const instant = false;

export const metadata = {
  title: "Solicitudes de descarte | Gestión de Laboratorios",
};

export default async function DescartePage({
  searchParams,
}: {
  searchParams: Promise<{ creada?: string; actualizada?: string }>;
}) {
  const perfil = await requireModulo("descarte");
  const params = await searchParams;

  if (perfil.rol !== "usuario" && perfil.rol !== "consultor") {
    redirect("/panel");
  }

  const { solicitudes, error } = await listarSolicitudesDescarte(
    perfil.rol === "usuario" ? { solicitanteId: perfil.id } : undefined
  );

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="etiqueta-tecnica text-[9px] text-acento">
            Solicitudes / Descarte
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-texto">
            {perfil.rol === "consultor"
              ? "Solicitudes de descarte"
              : "Mis solicitudes de descarte"}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-tenue">
            {perfil.rol === "consultor"
              ? "Consulta todas las solicitudes de descarte en solo lectura."
              : "Solicita la baja de activos y genera la carta y el formato AF-02."}
          </p>
        </div>

        {perfil.rol === "usuario" && (
          <Link
            href="/panel/descarte/nueva"
            className="inline-flex items-center gap-2 rounded-lg bg-superficie-azul px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-acento"
          >
            <FiPlus className="size-4" />
            Nueva solicitud
          </Link>
        )}
      </section>

      {params.creada && (
        <ToastOnMount mensaje="Solicitud creada correctamente." />
      )}

      {params.actualizada && (
        <ToastOnMount mensaje="Solicitud actualizada y enviada nuevamente a revisión." />
      )}

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          No se pudieron cargar las solicitudes: {error}
        </p>
      )}

      <ListaSolicitudesDescarte
        solicitudes={solicitudes}
        rol={perfil.rol === "consultor" ? "consultor" : "usuario"}
      />
    </div>
  );
}
