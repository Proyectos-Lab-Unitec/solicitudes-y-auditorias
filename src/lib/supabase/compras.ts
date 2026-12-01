import "server-only";

import type { ItemCompra, ItemLineaCompra, SolicitudCompra } from "@/lib/tipos-compra";
import { createAdminClient } from "./admin";

const SELECT_SOLICITUD = `
  id,
  codigo,
  laboratorio_id,
  laboratorio_nombre,
  justificacion,
  estado,
  comentario_admin,
  solicitante_id,
  revisado_por,
  revisado_en,
  creado_en,
  actualizado_en,
  lineas:solicitudes_compra_detalle(
    id,
    item_id,
    item_nombre,
    cantidad,
    orden,
    es_libre,
    proveedor,
    unidad,
    item:catalogo_compra(
      id,
      nombre,
      descripcion,
      imagen_path
    )
  ),
  solicitante:perfiles!solicitudes_compra_solicitante_id_fkey(
    nombre,
    correo,
    area,
    rol
  ),
  revisor:perfiles!solicitudes_compra_revisado_por_fkey(nombre)
`;

type FilaSolicitud = Omit<
  SolicitudCompra,
  "lineas" | "solicitante" | "revisor"
> & {
  lineas: Array<
    Omit<SolicitudCompra["lineas"][number], "cantidad" | "item"> & {
      cantidad: number | string;
      item: ItemLineaCompra | ItemLineaCompra[] | null;
    }
  > | null;
  solicitante:
    | SolicitudCompra["solicitante"]
    | NonNullable<SolicitudCompra["solicitante"]>[]
    | null;
  revisor:
    | SolicitudCompra["revisor"]
    | NonNullable<SolicitudCompra["revisor"]>[]
    | null;
};

type FilaItem = Omit<ItemCompra, "categoria"> & {
  categoria:
    | ItemCompra["categoria"]
    | NonNullable<ItemCompra["categoria"]>[]
    | null;
};

function primero<T>(valor: T | T[] | null | undefined): T | null {
  if (!valor) return null;
  return Array.isArray(valor) ? (valor[0] ?? null) : valor;
}

function normalizar(fila: FilaSolicitud): SolicitudCompra {
  return {
    ...fila,
    lineas: (fila.lineas ?? [])
      .map((linea) => ({
        ...linea,
        cantidad: Number(linea.cantidad),
        item: primero(linea.item),
      }))
      .sort((a, b) => a.orden - b.orden),
    solicitante: primero(fila.solicitante),
    revisor: primero(fila.revisor),
  };
}

/** Normaliza los ítems del catálogo, cuya relación llega como objeto o arreglo. */
export function normalizarItems(filas: unknown): ItemCompra[] {
  return ((filas ?? []) as FilaItem[]).map((item) => ({
    ...item,
    categoria: primero(item.categoria),
  }));
}

export async function listarSolicitudes(opciones?: {
  solicitanteId?: string;
}) {
  const supabase = createAdminClient();
  const consulta = supabase
    .from("solicitudes_compra")
    .select(SELECT_SOLICITUD)
    .order("creado_en", { ascending: false });

  const { data, error } = opciones?.solicitanteId
    ? await consulta.eq("solicitante_id", opciones.solicitanteId)
    : await consulta;

  return {
    solicitudes: ((data ?? []) as unknown as FilaSolicitud[]).map(normalizar),
    error: error?.message ?? "",
  };
}

export async function obtenerSolicitud(id: string) {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("solicitudes_compra")
    .select(SELECT_SOLICITUD)
    .eq("id", id)
    .maybeSingle();

  return {
    solicitud: data ? normalizar(data as unknown as FilaSolicitud) : null,
    error: error?.message ?? "",
  };
}
