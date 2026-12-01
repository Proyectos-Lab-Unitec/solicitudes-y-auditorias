import Link from "next/link";
import { redirect } from "next/navigation";
import { FiArrowLeft } from "react-icons/fi";
import { requireModulo } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizarItems } from "@/lib/supabase/compras";
import { primerError } from "@/lib/supabase/errores";
import type { CategoriaCompra, ItemCatalogo } from "@/lib/tipos-compra";
import { CatalogoPanel } from "./components/catalogo-panel";

export const instant = false;

export const metadata = {
  title: "Catálogo de compras | Gestión de Laboratorios",
};

export default async function CatalogoPage() {
  const perfil = await requireModulo("solicitudes");
  if (perfil.rol !== "admin") redirect("/panel");

  const supabase = createAdminClient();

  const [categoriasRes, itemsRes, lineasRes] = await Promise.all([
    supabase
      .from("categorias_compra")
      .select("id, nombre, activo")
      .order("nombre"),
    supabase
      .from("catalogo_compra")
      .select(
        "id, nombre, descripcion, proveedor, unidad, categoria_id, imagen_path, activo, categoria:categorias_compra(id, nombre)"
      )
      .order("nombre"),
    supabase.from("solicitudes_compra_detalle").select("item_id"),
  ]);

  const error = primerError([
    categoriasRes.error,
    itemsRes.error,
    lineasRes.error,
  ]);

  const uso = new Map<string, number>();
  for (const linea of lineasRes.data ?? []) {
    if (!linea.item_id) continue;
    uso.set(linea.item_id, (uso.get(linea.item_id) ?? 0) + 1);
  }

  const items: ItemCatalogo[] = normalizarItems(itemsRes.data).map((item) => ({
    ...item,
    uso: uso.get(item.id) ?? 0,
  }));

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
          Solicitudes / Compras / Catálogo
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-texto">
          Catálogo de ítems
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-tenue">
          Los ítems activos aparecen como sugerencias; los usuarios también
          pueden escribir un ítem nuevo directamente en la solicitud. Al crear
          o editar un ítem puedes escribir una categoría nueva.
        </p>
      </section>

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          No se pudo cargar el catálogo: {error}
        </p>
      )}

      <CatalogoPanel
        items={items}
        categorias={(categoriasRes.data ?? []) as CategoriaCompra[]}
      />
    </div>
  );
}
