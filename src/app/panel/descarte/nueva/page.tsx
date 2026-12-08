import { redirect } from "next/navigation";
import { requireModulo } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { primerError } from "@/lib/supabase/errores";
import { FormularioSolicitudDescarte } from "../components/formulario-solicitud";

export const instant = false;
/** Margen para el envío de correos después de crear la solicitud. */
export const maxDuration = 60;

export const metadata = {
  title: "Nueva solicitud de descarte | Gestión de Laboratorios",
};

type Laboratorio = {
  id: string;
  codigo: string;
  nombre: string;
  ubicacion: string | null;
  activo: boolean;
};

export default async function NuevaSolicitudDescartePage() {
  const perfil = await requireModulo("descarte");

  if (perfil.rol !== "usuario") redirect("/panel/descarte");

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
          Solicitudes / Descarte / Nueva
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-texto">
          Nueva solicitud de descarte
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-tenue">
          Registra los campos editables del AF-02: fecha, activos, cantidad,
          descripción, motivo y etiqueta. La solicitud quedará pendiente de
          revisión.
        </p>
      </section>

      {errorCarga && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          No se pudieron cargar los laboratorios: {errorCarga}
        </p>
      )}

      <FormularioSolicitudDescarte
        laboratorios={(data ?? []) as Laboratorio[]}
      />
    </div>
  );
}
