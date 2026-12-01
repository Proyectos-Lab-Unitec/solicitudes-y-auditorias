import Link from "next/link";
import { redirect } from "next/navigation";
import { FiMapPin, FiPlus, FiShoppingCart } from "react-icons/fi";
import { requireModulo } from "@/lib/auth";
import { listarSolicitudes } from "@/lib/supabase/compras";
import { BandejaCompras } from "./components/bandeja-compras";

export const instant = false;

export const metadata = {
  title: "Bandeja de solicitudes | Gestión de Laboratorios",
};

export default async function SolicitudesPage() {
  const perfil = await requireModulo("solicitudes");

  if (perfil.rol !== "admin") redirect("/panel");

  const { solicitudes, error } = await listarSolicitudes();

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="etiqueta-tecnica text-[9px] text-acento">
            Administración / Solicitudes
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-texto">
            Bandeja de solicitudes
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-tenue">
            Revisa y aprueba las solicitudes de compra. Mantenimiento y descarte
            se habilitarán más adelante.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/panel/solicitudes/compras/nueva"
            className="inline-flex items-center gap-2 rounded-lg bg-superficie-azul px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-acento"
          >
            <FiPlus className="size-4" />
            Nueva solicitud
          </Link>
          <Link
            href="/panel/solicitudes/compras/catalogo"
            className="inline-flex items-center gap-2 rounded-lg border border-borde bg-tarjeta px-3 py-2 text-sm font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto"
          >
            <FiShoppingCart className="size-4" />
            Catálogo de ítems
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

      <section className="flex flex-wrap gap-2">
        <span className="rounded-lg bg-superficie-azul px-3 py-2 text-sm font-semibold text-white">
          Compras
        </span>
        <span className="rounded-lg border border-borde bg-tarjeta px-3 py-2 text-sm text-tenue">
          Mantenimiento · Pronto
        </span>
        <span className="rounded-lg border border-borde bg-tarjeta px-3 py-2 text-sm text-tenue">
          Descarte · Pronto
        </span>
      </section>

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          No se pudieron cargar las solicitudes: {error}
        </p>
      )}

      <BandejaCompras solicitudes={solicitudes} />
    </div>
  );
}
