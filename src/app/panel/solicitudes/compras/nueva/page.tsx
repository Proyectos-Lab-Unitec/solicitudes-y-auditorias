import Link from "next/link";
import { redirect } from "next/navigation";
import { FiArrowLeft } from "react-icons/fi";
import { requireModulo } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizarItems } from "@/lib/supabase/compras";
import { primerError } from "@/lib/supabase/errores";
import type { LaboratorioGlobal } from "@/lib/tipos-compra";
import { FormularioSolicitud } from "../../../compras/components/formulario-solicitud";

export const instant = false;
/** Margen para el envío de correos después de crear la solicitud. */
export const maxDuration = 60;

export const metadata = {
  title: "Nueva solicitud de compra | Gestión de Laboratorios",
};

export default async function NuevaSolicitudAdminPage() {
  const perfil = await requireModulo("solicitudes");
  if (perfil.rol !== "admin") redirect("/panel");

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
    <div className="space-y-5">
      <Link
        href="/panel/solicitudes"
        className="inline-flex items-center gap-2 text-sm font-medium text-tenue transition hover:text-acento"
      >
        <FiArrowLeft className="size-4" />
        Volver a la bandeja
      </Link>

      <section>
        <p className="etiqueta-tecnica text-[9px] text-acento">
          Solicitudes / Compras / Nueva
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-texto">
          Nueva solicitud de compra
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-tenue">
          La solicitud quedará registrada a tu nombre y aparecerá en la bandeja
          para su revisión.
        </p>
      </section>

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          No se pudo cargar el catálogo: {error}
        </p>
      )}

      <FormularioSolicitud
        modo="admin"
        laboratorios={(labsRes.data ?? []) as LaboratorioGlobal[]}
        items={normalizarItems(itemsRes.data)}
      />
    </div>
  );
}
