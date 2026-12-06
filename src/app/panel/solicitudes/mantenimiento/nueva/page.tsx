import Link from "next/link";
import { redirect } from "next/navigation";
import { FiArrowLeft } from "react-icons/fi";
import { requireModulo } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { primerError } from "@/lib/supabase/errores";
import { FormularioSolicitudMantenimiento } from "../../../mantenimiento/components/formulario-solicitud";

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

export default async function NuevaSolicitudMantenimientoAdminPage() {
  const perfil = await requireModulo("solicitudes");
  if (perfil.rol !== "admin") redirect("/panel");

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("laboratorios")
    .select("id, codigo, nombre, ubicacion, activo")
    .eq("activo", true)
    .order("nombre");

  const errorCarga = primerError([error]);

  return (
    <div className="space-y-5">
      <Link
        href="/panel/solicitudes/mantenimiento"
        className="inline-flex items-center gap-2 text-sm font-medium text-tenue transition hover:text-acento"
      >
        <FiArrowLeft className="size-4" />
        Volver a la bandeja
      </Link>

      <section>
        <p className="etiqueta-tecnica text-[9px] text-acento">
          Solicitudes / Mantenimiento / Nueva
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-texto">
          Nueva solicitud de mantenimiento
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-tenue">
          La solicitud quedará registrada a tu nombre y aparecerá en la bandeja
          para su revisión.
        </p>
      </section>

      {errorCarga && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          No se pudieron cargar los laboratorios: {errorCarga}
        </p>
      )}

      <FormularioSolicitudMantenimiento
        modo="admin"
        laboratorios={(data ?? []) as Laboratorio[]}
      />
    </div>
  );
}
