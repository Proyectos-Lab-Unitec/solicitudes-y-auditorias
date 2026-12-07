import { notFound, redirect } from "next/navigation";
import { requireModulo } from "@/lib/auth";
import { puedeEditarSolicitudDescarte } from "@/lib/descarte";
import { createAdminClient } from "@/lib/supabase/admin";
import { primerError } from "@/lib/supabase/errores";
import { obtenerSolicitudDescarte } from "@/lib/supabase/descarte";
import { FormularioSolicitudDescarte } from "../../components/formulario-solicitud";

export const instant = false;

export const metadata = {
  title: "Editar solicitud de descarte | Gestión de Laboratorios",
};

type Laboratorio = {
  id: string;
  codigo: string;
  nombre: string;
  ubicacion: string | null;
  activo: boolean;
};

export default async function EditarSolicitudDescartePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const perfil = await requireModulo("descarte");
  if (perfil.rol !== "usuario") redirect("/panel/descarte");

  const { id } = await params;
  const { solicitud, error } = await obtenerSolicitudDescarte(id);

  if (error || !solicitud) notFound();
  if (solicitud.solicitante_id !== perfil.id) notFound();
  if (!puedeEditarSolicitudDescarte(solicitud.estado)) {
    redirect(`/panel/descarte/${solicitud.id}`);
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
          Solicitudes / Descarte / Editar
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

      <FormularioSolicitudDescarte
        laboratorios={(data ?? []) as Laboratorio[]}
        solicitud={solicitud}
      />
    </div>
  );
}
