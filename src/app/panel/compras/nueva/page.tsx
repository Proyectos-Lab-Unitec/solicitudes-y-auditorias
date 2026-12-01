import { redirect } from "next/navigation";
import { requireModulo } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizarItems } from "@/lib/supabase/compras";
import { primerError } from "@/lib/supabase/errores";
import type { LaboratorioGlobal } from "@/lib/tipos-compra";
import { FormularioSolicitud } from "../components/formulario-solicitud";

export const instant = false;
/** Margen para el envío de correos después de crear la solicitud. */
export const maxDuration = 60;

export const metadata = {
  title: "Nueva solicitud de compra | Gestión de Laboratorios",
};

export default async function NuevaSolicitudPage() {
  const perfil = await requireModulo("compras");

  if (perfil.rol !== "usuario") redirect("/panel/compras");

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

  const error = primerError([labsRes.error, itemsRes.error]);

  return (
    <div className="space-y-6">
      <section>
        <p className="etiqueta-tecnica text-[9px] text-acento">
          Solicitudes / Compras / Nueva
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-texto">
          Nueva solicitud de compra
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-tenue">
          Elige el laboratorio, agrega todos los ítems que necesitas y explica
          brevemente la justificación.
        </p>
      </section>

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          No se pudo cargar el catálogo: {error}
        </p>
      )}

      <FormularioSolicitud
        laboratorios={(labsRes.data ?? []) as LaboratorioGlobal[]}
        items={normalizarItems(itemsRes.data)}
      />
    </div>
  );
}
