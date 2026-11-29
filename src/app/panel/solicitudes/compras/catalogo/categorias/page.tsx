import Link from "next/link";
import { redirect } from "next/navigation";
import { FiArrowLeft } from "react-icons/fi";
import { requireModulo } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { primerError } from "@/lib/supabase/errores";
import type { CategoriaCompra } from "@/lib/tipos-compra";
import { GestionCategorias } from "./components/gestion-categorias";

export const instant = false;

export const metadata = {
  title: "Categorías de compras | Gestión de Laboratorios",
};

export default async function CategoriasPage() {
  const perfil = await requireModulo("solicitudes");
  if (perfil.rol !== "admin") redirect("/panel");

  const supabase = createAdminClient();

  const [categoriasRes, itemsRes] = await Promise.all([
    supabase
      .from("categorias_compra")
      .select("id, nombre, activo")
      .order("nombre"),
    supabase.from("catalogo_compra").select("categoria_id"),
  ]);

  const error = primerError([categoriasRes.error, itemsRes.error]);

  const uso = new Map<string, number>();
  for (const item of itemsRes.data ?? []) {
    if (!item.categoria_id) continue;
    uso.set(item.categoria_id, (uso.get(item.categoria_id) ?? 0) + 1);
  }

  const categorias = ((categoriasRes.data ?? []) as CategoriaCompra[]).map(
    (categoria) => ({
      ...categoria,
      items: uso.get(categoria.id) ?? 0,
    })
  );

  return (
    <div className="space-y-5">
      <Link
        href="/panel/solicitudes/compras/catalogo"
        className="inline-flex items-center gap-2 text-sm font-medium text-tenue transition hover:text-acento"
      >
        <FiArrowLeft className="size-4" />
        Volver al catálogo
      </Link>

      <section>
        <p className="etiqueta-tecnica text-[9px] text-acento">
          Catálogo / Categorías
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-texto">
          Categorías de ítems
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-tenue">
          Renombrar una categoría actualiza todos sus ítems. Al eliminarla, los
          ítems quedan sin categoría.
        </p>
      </section>

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          No se pudieron cargar las categorías: {error}
        </p>
      )}

      <GestionCategorias categorias={categorias} />
    </div>
  );
}
