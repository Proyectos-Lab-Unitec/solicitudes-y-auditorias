import type { EstadoAuditoria, EstadoRespuesta, Trimestre } from "./computo";

/** Fila de `labs_computo` tal como la leen las páginas. */
export type LaboratorioFila = {
  id: string;
  codigo: string;
  nombre: string;
  ubicacion: string | null;
  activo: boolean;
};

/** Fila de `computadoras`. */
export type ComputadoraFila = {
  id: string;
  laboratorio_id: string;
  codigo: string;
  nombre: string | null;
  orden: number;
  activo: boolean;
};

/** Fila de `checklist_items`. */
export type ItemFila = {
  id: string;
  nombre: string;
  categoria: string;
  orden: number;
  activo: boolean;
};

/** Fila de `auditorias_computo`. */
export type AuditoriaFila = {
  id: string;
  laboratorio_id: string;
  anio: number;
  semana_inicio: string;
  trimestre: Trimestre;
  numero_semana: number;
  estado: EstadoAuditoria;
  auditor_id: string | null;
  observaciones: string | null;
  completado_en: string | null;
  problemas: number | null;
};

/** Fila mínima de `perfiles` para mostrar nombres. */
export type PerfilFila = { id: string; nombre: string };

/** Fila de `auditoria_computo_respuestas`. */
export type RespuestaFila = {
  auditoria_id: string;
  computadora_id: string;
  item_id: string;
  estado: EstadoRespuesta;
};

/** Fila de `auditoria_computo_equipos`. */
export type EquipoFila = {
  auditoria_id: string;
  computadora_id: string;
  observacion_hardware: string | null;
  observacion_software: string | null;
};
