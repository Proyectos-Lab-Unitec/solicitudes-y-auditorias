import { notFound, redirect } from "next/navigation";
import { requireModulo } from "@/lib/auth";
import { puedeEditarSolicitudMantenimiento } from "@/lib/mantenimiento";
import { createAdminClient } from "@/lib/supabase/admin";
import { primerError } from "@/lib/supabase/errores";
import { obtenerSolicitudMantenimiento } from "@/lib/supabase/mantenimiento";
import { FormularioSolicitudMantenimiento } from "../../components/formulario-solicitud";

export const instant = false;

export const metadata = {
  title: "Editar solicitud de mantenimiento | Gestión de Laboratorios",
};

type Laboratorio = {
  id: string;
  codigo: string;
  nombre: string;
  ubicacion: string | null;
  activo: boolean;
};

export default async function EditarSolicitudMantenimientoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const perfil = await requireModulo("mantenimiento");
  if (perfil.rol !== "usuario") redirect("/panel/mantenimiento");

  const { id } = await params;
  const { solicitud, error } = await obtenerSolicitudMantenimiento(id);

  if (error || !solicitud) notFound();
  if (solicitud.solicitante_id !== perfil.id) notFound();
  if (!puedeEditarSolicitudMantenimiento(solicitud.estado)) {
    redirect(`/panel/mantenimiento/${solicitud.id}`);
  }

  const supabase = createAdminClient();
  const { data, error: errorLabs } = await supabase
    .from("laboratorios")
    .select("id, codigo, nombre, ubicacion, activo")
    .eq("activo", true)
    .order("nombre");

  const errorCarga = primerError([errorLabs]);

  return (
    <div className="space-y-6">
      <section>
        <p className="etiqueta-tecnica text-[9px] text-acento">
          Solicitudes / Mantenimiento / Editar
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-texto">
          Editar {solicitud.codigo}
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-tenue">
          Al guardar, la solicitud vuelve a quedar pendiente de revisión.
        </p>
      </section>

      {errorCarga && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          No se pudieron cargar los laboratorios: {errorCarga}
        </p>
      )}

      <FormularioSolicitudMantenimiento
        laboratorios={(data ?? []) as Laboratorio[]}
        solicitud={solicitud}
      />
    </div>
  );
}
