import type { Rol } from "./types";

export const ESTADOS_AUDITORIA = ["borrador", "completada"] as const;
export type EstadoAuditoria = (typeof ESTADOS_AUDITORIA)[number];

export const ETIQUETA_ESTADO_AUDITORIA: Record<EstadoAuditoria, string> = {
  borrador: "Borrador",
  completada: "Completada",
};

export const CLASE_ESTADO_AUDITORIA: Record<EstadoAuditoria, string> = {
  borrador: "bg-amber-50 text-amber-700 ring-amber-100",
  completada: "bg-green-50 text-green-700 ring-green-100",
};

export const CATEGORIAS_SEGURIDAD = [
  "acto_inseguro",
  "condicion_insegura",
] as const;

export type CategoriaSeguridad = (typeof CATEGORIAS_SEGURIDAD)[number];

export const ETIQUETA_CATEGORIA_SEGURIDAD: Record<CategoriaSeguridad, string> = {
  acto_inseguro: "Actos inseguros",
  condicion_insegura: "Condiciones inseguras",
};

export const EVALUACIONES_SEGURIDAD = [
  "pendiente",
  "cumple",
  "no_cumple",
  "no_aplica",
] as const;

export type EvaluacionSeguridad = (typeof EVALUACIONES_SEGURIDAD)[number];

export const ETIQUETA_EVALUACION_SEGURIDAD: Record<EvaluacionSeguridad, string> = {
  pendiente: "Pendiente",
  cumple: "Cumple",
  no_cumple: "No cumple",
  no_aplica: "No aplica",
};

export const ETIQUETA_PESO_SEGURIDAD: Record<number, string> = {
  1: "Leve",
  2: "Moderado",
  3: "Alto",
  4: "Muy alto",
  5: "Crítico",
};

export type LaboratorioAuditoria = {
  id: string;
  codigo: string;
  nombre: string;
  ubicacion: string | null;
  activo: boolean;
};

export type PerfilAuditoria = {
  id: string;
  nombre: string;
  rol: Rol;
};

export type Paso5S = {
  paso: number;
  nombre: string;
  peso: number;
  orden: number;
  activo: boolean;
};

export type Criterio5S = {
  id: string;
  laboratorio_id: string;
  paso: number;
  texto: string;
  puntaje_maximo: number;
  ayuda: string | null;
  orden: number;
  activo: boolean;
};

export type Auditoria5SFila = {
  id: string;
  numero: string;
  laboratorio_id: string;
  fecha: string;
  anio: number;
  trimestre: string;
  estado: EstadoAuditoria;
  auditor_id: string | null;
  auditores: string | null;
  observaciones: string | null;
  puntaje_total: number;
  puntaje_maximo: number;
  porcentaje: number;
  completado_en: string | null;
  creado_en: string;
};

export type Respuesta5SFila = {
  id: string;
  auditoria_id: string;
  paso: number;
  criterio_orden: number;
  criterio_texto: string;
  puntaje_maximo: number;
  puntaje: number;
  hallazgos: number;
  observacion: string | null;
  orden: number;
};

export type RiesgoSeguridad = {
  id: string;
  laboratorio_id: string;
  categoria: CategoriaSeguridad;
  descripcion: string;
  peso: number;
  orden: number;
  activo: boolean;
};

export type AuditoriaSeguridadFila = {
  id: string;
  numero: string;
  laboratorio_id: string;
  fecha: string;
  anio: number;
  trimestre: string;
  estado: EstadoAuditoria;
  auditor_id: string | null;
  auditores: string | null;
  observaciones: string | null;
  peso_total_aplicable: number;
  peso_detectado: number;
  cumplimiento: number;
  indice_riesgo: number;
  completado_en: string | null;
  creado_en: string;
};

export type HallazgoSeguridad = {
  hallazgo: string;
  accion: string;
  responsable: string;
  fechaCompromiso: string;
};

export type RespuestaSeguridadFila = {
  id: string;
  auditoria_id: string;
  riesgo_id: string | null;
  categoria: CategoriaSeguridad;
  descripcion: string;
  peso_original: number;
  peso_aplicado: number;
  motivo_ajuste: string | null;
  evaluacion: EvaluacionSeguridad;
  hallazgo: string | null;
  accion: string | null;
  responsable: string | null;
  fecha_compromiso: string | null;
  hallazgos: HallazgoSeguridad[] | null;
  orden: number;
};

export type Respuesta5SCalculo = {
  paso: number;
  puntaje: number;
  puntaje_maximo: number;
};

export type Paso5SCalculo = {
  paso: number;
  nombre: string;
  peso: number;
  puntaje: number;
  maximo: number;
  porcentaje: number;
};

export type Resultado5S = {
  pasos: Paso5SCalculo[];
  total: number;
  maximo: number;
  porcentaje: number;
};

export type RespuestaSeguridadCalculo = {
  evaluacion: EvaluacionSeguridad;
  peso_aplicado: number;
};

export type ResultadoSeguridad = {
  pesoTotal: number;
  pesoDetectado: number;
  cumplimiento: number;
  indiceRiesgo: number;
  evaluadas: number;
  total: number;
};

function redondear(valor: number) {
  return Math.round(valor * 100) / 100;
}

export function calcular5S(
  respuestas: Respuesta5SCalculo[],
  pasos: Paso5S[]
): Resultado5S {
  const pasosCalculados = [...pasos]
    .filter((paso) => paso.activo)
    .sort((a, b) => a.orden - b.orden || a.paso - b.paso)
    .map((paso) => {
      const propias = respuestas.filter(
        (respuesta) => respuesta.paso === paso.paso
      );
      const puntaje = redondear(
        propias.reduce((total, respuesta) => total + respuesta.puntaje, 0)
      );
      const maximo = redondear(
        propias.reduce(
          (total, respuesta) => total + respuesta.puntaje_maximo,
          0
        )
      );

      return {
        paso: paso.paso,
        nombre: paso.nombre,
        peso: paso.peso,
        puntaje,
        maximo,
        porcentaje: maximo > 0 ? redondear((puntaje / maximo) * 100) : 0,
      };
    });

  const total = redondear(
    pasosCalculados.reduce((suma, paso) => suma + paso.puntaje, 0)
  );
  const maximo = redondear(
    pasosCalculados.reduce((suma, paso) => suma + paso.maximo, 0)
  );
  const pesoTotal = pasosCalculados.reduce((suma, paso) => suma + paso.peso, 0);
  const ponderado =
    pesoTotal > 0
      ? pasosCalculados.reduce(
          (suma, paso) => suma + paso.porcentaje * paso.peso,
          0
        ) / pesoTotal
      : 0;

  return {
    pasos: pasosCalculados,
    total,
    maximo,
    porcentaje: redondear(ponderado),
  };
}

export function calcularSeguridad(
  respuestas: RespuestaSeguridadCalculo[]
): ResultadoSeguridad {
  const evaluadas = respuestas.filter(
    (respuesta) =>
      respuesta.evaluacion === "cumple" ||
      respuesta.evaluacion === "no_cumple"
  );

  const pesoTotal = redondear(
    evaluadas.reduce((suma, respuesta) => suma + respuesta.peso_aplicado, 0)
  );
  const pesoDetectado = redondear(
    evaluadas
      .filter((respuesta) => respuesta.evaluacion === "no_cumple")
      .reduce((suma, respuesta) => suma + respuesta.peso_aplicado, 0)
  );

  const cumplimiento =
    pesoTotal > 0
      ? redondear(((pesoTotal - pesoDetectado) / pesoTotal) * 100)
      : 100;

  return {
    pesoTotal,
    pesoDetectado,
    cumplimiento,
    indiceRiesgo: redondear(100 - cumplimiento),
    evaluadas: evaluadas.length,
    total: respuestas.length,
  };
}

/** Etiqueta corta de una S: S1, S2, ... S5. */
export function etiquetaPaso5S(paso: number) {
  return `S${paso}`;
}

export function nivel5S(porcentaje: number) {
  if (porcentaje >= 90) return { nivel: "Excelente", clase: "text-green-700" };
  if (porcentaje >= 75) return { nivel: "Bueno", clase: "text-emerald-700" };
  if (porcentaje >= 60) return { nivel: "Regular", clase: "text-amber-700" };
  return { nivel: "Bajo", clase: "text-red-700" };
}

export function nivelSeguridad(cumplimiento: number) {
  if (cumplimiento >= 90)
    return { nivel: "Muy seguro", clase: "text-green-700" };
  if (cumplimiento >= 75)
    return { nivel: "Seguro", clase: "text-emerald-700" };
  if (cumplimiento >= 60)
    return { nivel: "Riesgo medio", clase: "text-amber-700" };
  if (cumplimiento >= 40)
    return { nivel: "Riesgo alto", clase: "text-orange-700" };
  return { nivel: "Riesgo crítico", clase: "text-red-700" };
}

export function fechaHoy() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/El_Salvador",
  }).format(new Date());
}

export function anioActual() {
  return Number(fechaHoy().slice(0, 4));
}

export function trimestreDeFecha(fecha: string) {
  const mes = Number(fecha.slice(5, 7));
  return `Q${Math.floor((mes - 1) / 3) + 1}`;
}

export function formatearFecha(fecha: string | null) {
  if (!fecha) return "—";
  const [anio, mes, dia] = fecha.split("-");
  return anio && mes && dia ? `${dia}/${mes}/${anio}` : fecha;
}

export function formatearFechaHora(valor: string | null) {
  if (!valor) return "—";
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return "—";

  return new Intl.DateTimeFormat("es-SV", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "America/El_Salvador",
  }).format(fecha);
}

export function formatearPorcentaje(valor: number) {
  return `${new Intl.NumberFormat("es-SV", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(valor)}%`;
}

export function esFechaISO(fecha: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(fecha);
}

/** Nombre corto para la hoja de Excel (máximo 31 caracteres). */
export function nombreHojaExcel(nombre: string) {
  const corto = nombre.replace(/^Laboratorio de /i, "Lab ");
  return corto.slice(0, 31);
}
