import { notFound, redirect } from "next/navigation";
import { requireModulo } from "@/lib/auth";
import { puedeEditarSolicitud } from "@/lib/compras";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizarItems, obtenerSolicitud } from "@/lib/supabase/compras";
import { primerError } from "@/lib/supabase/errores";
import type { LaboratorioGlobal } from "@/lib/tipos-compra";
import { FormularioSolicitud } from "../../components/formulario-solicitud";

export const instant = false;

export const metadata = {
  title: "Editar solicitud de compra | Gestión de Laboratorios",
};

export default async function EditarSolicitudPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const perfil = await requireModulo("compras");
  if (perfil.rol !== "usuario") redirect("/panel/compras");

  const { id } = await params;
  const { solicitud, error } = await obtenerSolicitud(id);

  if (error || !solicitud) notFound();
  if (solicitud.solicitante_id !== perfil.id) notFound();
  if (!puedeEditarSolicitud(solicitud.estado)) {
    redirect(`/panel/compras/${solicitud.id}`);
  }

  const supabase = createAdminClient();
  const [labsRes, itemsRes] = await Promise.all([
    supabase
      .from("laboratorios")
      .select("id, codigo, nombre, ubicacion, activo")
      .eq("activo", true)
      .order("nombre"),
    supabase
      .from("catalogo_compra")
      .select(
        "id, nombre, descripcion, proveedor, unidad, categoria_id, imagen_path, activo, categoria:categorias_compra(id, nombre)"
      )
      .eq("activo", true)
      .order("nombre"),
  ]);

  const errorCatalogo = primerError([labsRes.error, itemsRes.error]);
  const laboratorios = (labsRes.data ?? []) as LaboratorioGlobal[];
  const labDisponible = laboratorios.some(
    (laboratorio) => laboratorio.id === solicitud.laboratorio_id
  );

  return (
    <div className="space-y-6">
      <section>
        <p className="etiqueta-tecnica text-[9px] text-acento">
          Solicitudes / Compras / Editar
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-texto">
          Editar {solicitud.codigo}
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-tenue">
          Al guardar, la solicitud vuelve a quedar pendiente de revisión.
        </p>
      </section>

      {!labDisponible && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          El laboratorio original ya no está activo. Selecciona otro antes de
          guardar.
        </p>
      )}

      {errorCatalogo && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          No se pudo cargar el catálogo: {errorCatalogo}
        </p>
      )}

      <FormularioSolicitud
        laboratorios={laboratorios}
        items={normalizarItems(itemsRes.data)}
        solicitud={{
          id: solicitud.id,
          laboratorio_id: labDisponible ? solicitud.laboratorio_id : null,
          justificacion: solicitud.justificacion,
          lineas: solicitud.lineas.map((linea) => ({
            item_id: linea.item_id,
            item_nombre: linea.item_nombre,
            cantidad: linea.cantidad,
            unidad: linea.unidad,
            proveedor: linea.proveedor,
          })),
        }}
      />
    </div>
  );
}
