import "server-only";

import type {
  ActivoDescarte,
  DocumentoSoporteDescarte,
  EnvioDescarte,
  SolicitudDescarte,
} from "@/lib/tipos-descarte";
import { createAdminClient } from "./admin";

const SELECT_SOLICITUD = `
  id,
  codigo,
  laboratorio_id,
  laboratorio_nombre,
  solicitante_id,
  tipo_baja,
  fecha_requerimiento,
  motivo,
  estado,
  comentario_admin,
  revisado_por,
  revisado_en,
  solicitado_por,
  fecha_solicitud,
  autorizacion_1_nombre,
  autorizacion_1_fecha,
  autorizacion_2_nombre,
  autorizacion_2_fecha,
  creado_en,
  actualizado_en,
  activos:solicitudes_descarte_activos(
    id,
    cantidad,
    descripcion,
    marca,
    serie,
    numero_inventario,
    numero_activo_jde,
    etiqueta,
    costo_original,
    valor_en_libros,
    valor_venta,
    motivo_baja,
    orden
  ),
  documentos:solicitudes_descarte_documentos(
    id,
    tipo_documento,
    numero_documento,
    detalle,
    orden
  ),
  solicitante:perfiles!solicitudes_descarte_solicitante_id_fkey(
    nombre,
    correo,
    area,
    rol
  ),
  revisor:perfiles!solicitudes_descarte_revisado_por_fkey(nombre)
`;

type FilaActivo = Omit<
  ActivoDescarte,
  "cantidad" | "costo_original" | "valor_en_libros" | "valor_venta"
> & {
  cantidad: number | string;
  costo_original: number | string | null;
  valor_en_libros: number | string | null;
  valor_venta: number | string | null;
};

type FilaSolicitud = Omit<
  SolicitudDescarte,
  "activos" | "documentos" | "solicitante" | "revisor"
> & {
  activos: FilaActivo[] | null;
  documentos: DocumentoSoporteDescarte[] | null;
  solicitante:
    | SolicitudDescarte["solicitante"]
    | NonNullable<SolicitudDescarte["solicitante"]>[]
    | null;
  revisor:
    | SolicitudDescarte["revisor"]
    | NonNullable<SolicitudDescarte["revisor"]>[]
    | null;
};

function primero<T>(valor: T | T[] | null | undefined): T | null {
  if (!valor) return null;
  return Array.isArray(valor) ? (valor[0] ?? null) : valor;
}

function numero(valor: number | string | null) {
  return valor === null || valor === undefined ? null : Number(valor);
}

function normalizar(fila: FilaSolicitud): SolicitudDescarte {
  return {
    ...fila,
    activos: (fila.activos ?? [])
      .map((activo) => ({
        ...activo,
        cantidad: Number(activo.cantidad),
        costo_original: numero(activo.costo_original),
        valor_en_libros: numero(activo.valor_en_libros),
        valor_venta: numero(activo.valor_venta),
      }))
      .sort((a, b) => a.orden - b.orden),
    documentos: (fila.documentos ?? []).sort((a, b) => a.orden - b.orden),
    solicitante: primero(fila.solicitante),
    revisor: primero(fila.revisor),
  };
}

export async function listarSolicitudesDescarte(opciones?: {
  solicitanteId?: string;
}) {
  const supabase = createAdminClient();
  const consulta = supabase
    .from("solicitudes_descarte")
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

export async function obtenerSolicitudDescarte(id: string) {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("solicitudes_descarte")
    .select(SELECT_SOLICITUD)
    .eq("id", id)
    .maybeSingle();

  return {
    solicitud: data ? normalizar(data as unknown as FilaSolicitud) : null,
    error: error?.message ?? "",
  };
}

export async function listarEnviosDescarte(solicitudId: string) {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("correos_descarte_envios")
    .select("id, tipo, destinatario, asunto, estado, error, creado_en")
    .eq("solicitud_id", solicitudId)
    .order("creado_en", { ascending: false });

  return {
    envios: (data ?? []) as EnvioDescarte[],
    error: error?.message ?? "",
  };
}
