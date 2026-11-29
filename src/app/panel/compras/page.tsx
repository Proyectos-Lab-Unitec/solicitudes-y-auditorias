import Link from "next/link";
import { redirect } from "next/navigation";
import { FiPlus } from "react-icons/fi";
import { requireModulo } from "@/lib/auth";
import { listarSolicitudes } from "@/lib/supabase/compras";
import { ListaSolicitudes } from "./components/lista-solicitudes";

export const instant = false;

export const metadata = {
  title: "Solicitudes de compra | Gestión de Laboratorios",
};

export default async function ComprasPage({
  searchParams,
}: {
  searchParams: Promise<{ creada?: string }>;
}) {
  const perfil = await requireModulo("compras");
  const params = await searchParams;

  if (perfil.rol !== "usuario" && perfil.rol !== "consultor") {
    redirect("/panel");
  }

  const { solicitudes, error } = await listarSolicitudes(
    perfil.rol === "usuario" ? { solicitanteId: perfil.id } : undefined
  );

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="etiqueta-tecnica text-[9px] text-acento">
            Solicitudes / Compras
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-texto">
            {perfil.rol === "consultor"
              ? "Solicitudes de compra"
              : "Mis solicitudes de compra"}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-tenue">
            {perfil.rol === "consultor"
              ? "Consulta todas las solicitudes registradas en solo lectura."
              : "Solicita los ítems que necesitas para tu laboratorio y revisa su estado."}
          </p>
        </div>

        {perfil.rol === "usuario" && (
          <Link
            href="/panel/compras/nueva"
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

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          No se pudieron cargar las solicitudes: {error}
        </p>
      )}

      <ListaSolicitudes
        solicitudes={solicitudes}
        rol={perfil.rol === "consultor" ? "consultor" : "usuario"}
      />
    </div>
  );
}
