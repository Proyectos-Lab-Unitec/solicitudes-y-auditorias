import { redirect } from "next/navigation";
import { requireModulo } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { primerError } from "@/lib/supabase/errores";
import { FormularioSolicitudMantenimiento } from "../components/formulario-solicitud";

export const instant = false;
/** Margen para el envío de correos después de crear la solicitud. */
export const maxDuration = 60;

export const metadata = {
  title: "Nueva solicitud de mantenimiento | Gestión de Laboratorios",
};

type Laboratorio = {
  id: string;
  codigo: string;
  nombre: string;
  ubicacion: string | null;
  activo: boolean;
};

export default async function NuevaSolicitudMantenimientoPage() {
  const perfil = await requireModulo("mantenimiento");

  if (perfil.rol !== "usuario") redirect("/panel/mantenimiento");

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("laboratorios")
    .select("id, codigo, nombre, ubicacion, activo")
    .eq("activo", true)
    .order("nombre");

  const errorCarga = primerError([error]);

  return (
    <div className="space-y-6">
      <section>
        <p className="etiqueta-tecnica text-[9px] text-acento">
          Solicitudes / Mantenimiento / Nueva
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-texto">
          Nueva solicitud de mantenimiento
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-tenue">
          Completa los datos del equipo y describe el mantenimiento que
          necesitas. La solicitud quedará pendiente de revisión.
        </p>
      </section>

      {errorCarga && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          No se pudieron cargar los laboratorios: {errorCarga}
        </p>
      )}

      <FormularioSolicitudMantenimiento
        laboratorios={(data ?? []) as Laboratorio[]}
      />
    </div>
  );
}
