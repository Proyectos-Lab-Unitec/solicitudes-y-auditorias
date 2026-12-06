import "server-only";

import type {
  EnvioMantenimiento,
  OrdenMantenimiento,
  RepuestoMantenimiento,
  SolicitudMantenimiento,
} from "@/lib/tipos-mantenimiento";
import { createAdminClient } from "./admin";

const SELECT_SOLICITUD = `
  id,
  codigo,
  laboratorio_id,
  laboratorio_nombre,
  solicitante_id,
  tipo,
  prioridad_sugerida,
  equipo,
  codigo_inventario,
  marca,
  modelo,
  numero_serie,
  ubicacion,
  estado_equipo,
  ultimo_mantenimiento,
  en_garantia,
  periodicidad,
  fecha_sugerida,
  horario_preferido,
  actividades,
  actividad_otra,
  fecha_falla,
  equipo_en_uso,
  descripcion_falla,
  causa_probable,
  riesgo_seguridad,
  acciones_realizadas,
  justificacion,
  requiere_repuestos,
  requiere_proveedor_externo,
  estado,
  comentario_admin,
  revisado_por,
  revisado_en,
  tipo_confirmado,
  prioridad_asignada,
  responsable_asignado,
  fecha_estimada_ejecucion,
  costo_estimado,
  creado_en,
  actualizado_en,
  repuestos:solicitudes_mantenimiento_repuestos(
    id,
    nombre,
    cantidad,
    unidad,
    observacion,
    orden
  ),
  orden:ordenes_mantenimiento(
    id,
    codigo,
    solicitud_id,
    estado_ejecucion,
    fecha_inicio,
    fecha_fin,
    tecnico_ejecutor,
    tiempo_invertido,
    trabajo_realizado,
    repuestos_utilizados,
    resultado,
    observaciones_cierre,
    recibido_conforme_por,
    firma_fecha,
    creado_en,
    actualizado_en
  ),
  solicitante:perfiles!solicitudes_mantenimiento_solicitante_id_fkey(
    nombre,
    correo,
    area,
    rol
  ),
  revisor:perfiles!solicitudes_mantenimiento_revisado_por_fkey(nombre)
`;

type FilaSolicitud = Omit<
  SolicitudMantenimiento,
  "repuestos" | "orden" | "solicitante" | "revisor" | "costo_estimado"
> & {
  costo_estimado: number | string | null;
  repuestos: Array<
    Omit<RepuestoMantenimiento, "cantidad"> & { cantidad: number | string }
  > | null;
  orden: OrdenMantenimiento | OrdenMantenimiento[] | null;
  solicitante:
    | SolicitudMantenimiento["solicitante"]
    | NonNullable<SolicitudMantenimiento["solicitante"]>[]
    | null;
  revisor:
    | SolicitudMantenimiento["revisor"]
    | NonNullable<SolicitudMantenimiento["revisor"]>[]
    | null;
};

function primero<T>(valor: T | T[] | null | undefined): T | null {
  if (!valor) return null;
  return Array.isArray(valor) ? (valor[0] ?? null) : valor;
}

function normalizar(fila: FilaSolicitud): SolicitudMantenimiento {
  return {
    ...fila,
    costo_estimado:
      fila.costo_estimado === null || fila.costo_estimado === undefined
        ? null
        : Number(fila.costo_estimado),
    actividades: fila.actividades ?? [],
    repuestos: (fila.repuestos ?? [])
      .map((repuesto) => ({
        ...repuesto,
        cantidad: Number(repuesto.cantidad),
      }))
      .sort((a, b) => a.orden - b.orden),
    orden: primero(fila.orden),
    solicitante: primero(fila.solicitante),
    revisor: primero(fila.revisor),
  };
}

export async function listarSolicitudesMantenimiento(opciones?: {
  solicitanteId?: string;
}) {
  const supabase = createAdminClient();
  const consulta = supabase
    .from("solicitudes_mantenimiento")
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

export async function obtenerSolicitudMantenimiento(id: string) {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("solicitudes_mantenimiento")
    .select(SELECT_SOLICITUD)
    .eq("id", id)
    .maybeSingle();

  return {
    solicitud: data ? normalizar(data as unknown as FilaSolicitud) : null,
    error: error?.message ?? "",
  };
}

export async function listarEnviosMantenimiento(solicitudId: string) {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("correos_mantenimiento_envios")
    .select("id, tipo, destinatario, asunto, estado, error, creado_en")
    .eq("solicitud_id", solicitudId)
    .order("creado_en", { ascending: false });

  return {
    envios: (data ?? []) as EnvioMantenimiento[],
    error: error?.message ?? "",
  };
}
