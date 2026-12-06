import Link from "next/link";
import { redirect } from "next/navigation";
import { FiMapPin, FiPlus } from "react-icons/fi";
import { requireModulo } from "@/lib/auth";
import { listarSolicitudesMantenimiento } from "@/lib/supabase/mantenimiento";
import { BandejaMantenimiento } from "../components/bandeja-mantenimiento";
import { TabsSolicitudes } from "../components/tabs-solicitudes";

export const instant = false;

export const metadata = {
  title: "Solicitudes de mantenimiento | Gestión de Laboratorios",
};

export default async function BandejaMantenimientoPage({
  searchParams,
}: {
  searchParams: Promise<{ creada?: string; actualizada?: string }>;
}) {
  const perfil = await requireModulo("solicitudes");
  if (perfil.rol !== "admin") redirect("/panel");

  const avisos = await searchParams;
  const { solicitudes, error } = await listarSolicitudesMantenimiento();

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="etiqueta-tecnica text-[9px] text-acento">
            Administración / Solicitudes
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-texto">
            Bandeja de mantenimiento
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-tenue">
            Revisa, aprueba y da seguimiento a las solicitudes de mantenimiento
            de los laboratorios.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/panel/solicitudes/mantenimiento/nueva"
            className="inline-flex items-center gap-2 rounded-lg bg-superficie-azul px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-acento"
          >
            <FiPlus className="size-4" />
            Nueva solicitud
          </Link>
          <Link
            href="/panel/configuracion/laboratorios"
            className="inline-flex items-center gap-2 rounded-lg border border-borde bg-tarjeta px-3 py-2 text-sm font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto"
          >
            <FiMapPin className="size-4" />
            Laboratorios
          </Link>
        </div>
      </section>

      <TabsSolicitudes activa="mantenimiento" />

      {avisos.creada && (
        <p className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          Solicitud creada correctamente.
        </p>
      )}

      {avisos.actualizada && (
        <p className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          Solicitud actualizada y enviada nuevamente a revisión.
        </p>
      )}

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          No se pudieron cargar las solicitudes: {error}
        </p>
      )}

      <BandejaMantenimiento solicitudes={solicitudes} />
    </div>
  );
}
