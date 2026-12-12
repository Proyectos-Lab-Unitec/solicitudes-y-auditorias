import type { Rol } from "./types";
import type {
  ActividadPreventiva,
  EstadoEjecucion,
  EstadoEquipo,
  EstadoMantenimiento,
  Garantia,
  Periodicidad,
  PrioridadMantenimiento,
  RespuestaSiNo,
  ResultadoOrden,
  TipoMantenimiento,
} from "./mantenimiento";

export type RepuestoMantenimiento = {
  id: string;
  nombre: string;
  cantidad: number;
  unidad: string | null;
  observacion: string | null;
  orden: number;
};

export type OrdenMantenimiento = {
  id: string;
  codigo: string;
  solicitud_id: string;
  estado_ejecucion: EstadoEjecucion;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  tecnico_ejecutor: string | null;
  tiempo_invertido: string | null;
  trabajo_realizado: string | null;
  repuestos_utilizados: string | null;
  resultado: ResultadoOrden | null;
  observaciones_cierre: string | null;
  recibido_conforme_por: string | null;
  firma_fecha: string | null;
  creado_en: string;
  actualizado_en: string;
};

export type EnvioMantenimiento = {
  id: string;
  tipo: "notificacion" | "confirmacion" | "decision" | "manual";
  destinatario: string;
  asunto: string;
  estado: "enviado" | "error";
  error: string | null;
  creado_en: string;
};

export type SolicitudMantenimiento = {
  id: string;
  codigo: string;
  laboratorio_id: string | null;
  laboratorio_nombre: string;
  solicitante_id: string | null;
  tipo: TipoMantenimiento;
  prioridad_sugerida: PrioridadMantenimiento;

  equipo: string;
  codigo_inventario: string | null;
  marca: string | null;
  modelo: string | null;
  numero_serie: string | null;
  ubicacion: string | null;
  estado_equipo: EstadoEquipo;
  ultimo_mantenimiento: string | null;
  en_garantia: Garantia;

  periodicidad: Periodicidad | null;
  fecha_sugerida: string | null;
  horario_preferido: string | null;
  actividades: ActividadPreventiva[];
  actividad_otra: string | null;

  fecha_falla: string | null;
  equipo_en_uso: boolean | null;
  descripcion_falla: string | null;
  causa_probable: string | null;
  riesgo_seguridad: boolean | null;
  acciones_realizadas: string | null;

  justificacion: string;
  requiere_repuestos: RespuestaSiNo;
  requiere_proveedor_externo: RespuestaSiNo;

  estado: EstadoMantenimiento;
  comentario_admin: string | null;
  revisado_por: string | null;
  revisado_en: string | null;
  tipo_confirmado: TipoMantenimiento | null;
  prioridad_asignada: PrioridadMantenimiento | null;
  responsable_asignado: string | null;
  fecha_estimada_ejecucion: string | null;
  costo_estimado: number | null;

  creado_en: string;
  actualizado_en: string;

  repuestos: RepuestoMantenimiento[];
  orden: OrdenMantenimiento | null;
  solicitante: {
    nombre: string;
    correo: string;
    area: string | null;
    rol: Rol;
  } | null;
  revisor: { nombre: string } | null;
};

export type LineaRepuestoFormulario = {
  key: string;
  nombre: string;
  cantidad: string;
  unidad: string;
  observacion: string;
};
