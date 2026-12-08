/** Reglas, etiquetas y textos compartidos por las pantallas de mantenimiento. */

export const TIPOS_MANTENIMIENTO = ["preventivo", "correctivo"] as const;
export type TipoMantenimiento = (typeof TIPOS_MANTENIMIENTO)[number];

export const PRIORIDADES_MANTENIMIENTO = [
  "baja",
  "media",
  "alta",
  "urgente",
] as const;
export type PrioridadMantenimiento =
  (typeof PRIORIDADES_MANTENIMIENTO)[number];

export const ESTADOS_MANTENIMIENTO = [
  "pendiente",
  "devuelta",
  "aprobada",
  "rechazada",
  "cancelada",
] as const;
export type EstadoMantenimiento = (typeof ESTADOS_MANTENIMIENTO)[number];

export const ESTADOS_EJECUCION = [
  "pendiente",
  "en_proceso",
  "en_espera_repuesto",
  "completada",
  "cancelada",
] as const;
export type EstadoEjecucion = (typeof ESTADOS_EJECUCION)[number];

export const ESTADOS_EQUIPO = [
  "operativo",
  "operativo_con_fallas",
  "fuera_de_servicio",
] as const;
export type EstadoEquipo = (typeof ESTADOS_EQUIPO)[number];

export const GARANTIAS = ["si", "no", "no_sabe"] as const;
export type Garantia = (typeof GARANTIAS)[number];

export const PERIODICIDADES = [
  "mensual",
  "trimestral",
  "semestral",
  "anual",
  "unica_vez",
] as const;
export type Periodicidad = (typeof PERIODICIDADES)[number];

export const ACTIVIDADES_PREVENTIVAS = [
  "limpieza_general",
  "lubricacion",
  "calibracion",
  "inspeccion_electrica",
  "revision_software_firmware",
  "cambio_consumibles",
  "inspeccion_seguridad",
  "otra",
] as const;
export type ActividadPreventiva = (typeof ACTIVIDADES_PREVENTIVAS)[number];

export const RESPUESTAS_SI_NO = ["si", "no", "no_sabe"] as const;
export type RespuestaSiNo = (typeof RESPUESTAS_SI_NO)[number];

export const RESULTADOS_ORDEN = ["equipo_operativo", "pendiente"] as const;
export type ResultadoOrden = (typeof RESULTADOS_ORDEN)[number];

export const ETIQUETA_TIPO_MANTENIMIENTO: Record<TipoMantenimiento, string> = {
  preventivo: "Preventivo",
  correctivo: "Correctivo",
};

export const ETIQUETA_PRIORIDAD: Record<PrioridadMantenimiento, string> = {
  baja: "Baja",
  media: "Media",
  alta: "Alta",
  urgente: "Urgente",
};

export const ETIQUETA_ESTADO_MANTENIMIENTO: Record<
  EstadoMantenimiento,
  string
> = {
  pendiente: "Pendiente",
  devuelta: "Requiere información",
  aprobada: "Aprobada",
  rechazada: "Rechazada",
  cancelada: "Cancelada",
};

export const ETIQUETA_ESTADO_EJECUCION: Record<EstadoEjecucion, string> = {
  pendiente: "Pendiente",
  en_proceso: "En proceso",
  en_espera_repuesto: "En espera de repuesto",
  completada: "Completada",
  cancelada: "Cancelada",
};

export const ETIQUETA_ESTADO_EQUIPO: Record<EstadoEquipo, string> = {
  operativo: "Operativo",
  operativo_con_fallas: "Operativo con fallas",
  fuera_de_servicio: "Fuera de servicio",
};

export const ETIQUETA_GARANTIA: Record<Garantia, string> = {
  si: "Sí",
  no: "No",
  no_sabe: "Se desconoce",
};

export const ETIQUETA_PERIODICIDAD: Record<Periodicidad, string> = {
  mensual: "Mensual",
  trimestral: "Trimestral",
  semestral: "Semestral",
  anual: "Anual",
  unica_vez: "Única vez",
};

export const ETIQUETA_ACTIVIDAD: Record<ActividadPreventiva, string> = {
  limpieza_general: "Limpieza general",
  lubricacion: "Lubricación",
  calibracion: "Calibración",
  inspeccion_electrica: "Inspección eléctrica",
  revision_software_firmware: "Revisión de software / firmware",
  cambio_consumibles: "Cambio de consumibles",
  inspeccion_seguridad: "Inspección de seguridad",
  otra: "Otra",
};

export const ETIQUETA_SI_NO: Record<RespuestaSiNo, string> = {
  si: "Sí",
  no: "No",
  no_sabe: "Se desconoce",
};

export const ETIQUETA_RESULTADO_ORDEN: Record<ResultadoOrden, string> = {
  equipo_operativo: "Equipo operativo",
  pendiente: "Pendiente",
};

export const EQUIPO_MINIMO = 2;
export const EQUIPO_MAXIMO = 160;
export const CODIGO_INVENTARIO_MAXIMO = 60;
export const MARCA_MAXIMA = 80;
export const MODELO_MAXIMO = 80;
export const SERIE_MAXIMA = 80;
export const UBICACION_MAXIMA = 160;
export const HORARIO_MAXIMO = 80;
export const ACTIVIDAD_OTRA_MAXIMA = 120;
export const DESCRIPCION_FALLA_MINIMA = 10;
export const DESCRIPCION_FALLA_MAXIMA = 2000;
export const CAUSA_MAXIMA = 1000;
export const ACCIONES_MAXIMAS = 1000;
export const JUSTIFICACION_MINIMA = 10;
export const JUSTIFICACION_MAXIMA = 2000;
export const COMENTARIO_MAXIMO = 1000;
export const RESPONSABLE_MAXIMO = 120;
export const REPUESTO_NOMBRE_MAXIMO = 160;
export const REPUESTO_UNIDAD_MAXIMA = 40;
export const REPUESTO_OBSERVACION_MAXIMA = 300;
export const REPUESTOS_MAXIMOS = 50;
export const CANTIDAD_REPUESTO_MAXIMA = 999999;
export const TECNICO_MAXIMO = 120;
export const TIEMPO_MAXIMO = 60;
export const TRABAJO_MAXIMO = 2000;
export const REPUESTOS_USADOS_MAXIMO = 2000;
export const OBSERVACIONES_CIERRE_MAXIMAS = 1000;
export const RECIBIDO_MAXIMO = 120;
export const COSTO_MAXIMO = 99999999.99;

/** Mensaje del formato para el documento Word. */
export const DECLARACION_SOLICITANTE =
  "Declaro que la información proporcionada es correcta y que el mantenimiento solicitado es necesario para la operación y seguridad del laboratorio.";

export function esTipoMantenimiento(
  valor: string
): valor is TipoMantenimiento {
  return (TIPOS_MANTENIMIENTO as readonly string[]).includes(valor);
}

export function esPrioridadMantenimiento(
  valor: string
): valor is PrioridadMantenimiento {
  return (PRIORIDADES_MANTENIMIENTO as readonly string[]).includes(valor);
}

export function esEstadoMantenimiento(
  valor: string
): valor is EstadoMantenimiento {
  return (ESTADOS_MANTENIMIENTO as readonly string[]).includes(valor);
}

export function esEstadoEjecucion(valor: string): valor is EstadoEjecucion {
  return (ESTADOS_EJECUCION as readonly string[]).includes(valor);
}

export function esEstadoEquipo(valor: string): valor is EstadoEquipo {
  return (ESTADOS_EQUIPO as readonly string[]).includes(valor);
}

export function esGarantia(valor: string): valor is Garantia {
  return (GARANTIAS as readonly string[]).includes(valor);
}

export function esPeriodicidad(valor: string): valor is Periodicidad {
  return (PERIODICIDADES as readonly string[]).includes(valor);
}

export function esRespuestaSiNo(valor: string): valor is RespuestaSiNo {
  return (RESPUESTAS_SI_NO as readonly string[]).includes(valor);
}

export function esResultadoOrden(valor: string): valor is ResultadoOrden {
  return (RESULTADOS_ORDEN as readonly string[]).includes(valor);
}

export function esActividadPreventiva(
  valor: string
): valor is ActividadPreventiva {
  return (ACTIVIDADES_PREVENTIVAS as readonly string[]).includes(valor);
}

export function puedeEditarSolicitudMantenimiento(estado: EstadoMantenimiento) {
  return estado === "pendiente" || estado === "devuelta";
}

export function puedeCancelarSolicitudMantenimiento(
  estado: EstadoMantenimiento
) {
  return estado === "pendiente" || estado === "devuelta";
}

export function puedeRevisarSolicitudMantenimiento(
  estado: EstadoMantenimiento
) {
  return estado === "pendiente";
}

function parsearFecha(valor: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(valor)
    ? new Date(`${valor}T12:00:00`)
    : new Date(valor);
}

export function formatearFecha(valor: string | null) {
  if (!valor) return "—";

  return new Intl.DateTimeFormat("es-SV", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "America/El_Salvador",
  }).format(parsearFecha(valor));
}

export function formatearFechaHora(valor: string | null) {
  if (!valor) return "—";

  return new Intl.DateTimeFormat("es-SV", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/El_Salvador",
  }).format(parsearFecha(valor));
}

/** Formato de fecha para el documento oficial: DD/MM/AAAA. */
export function formatearFechaDocumento(valor: string | null) {
  if (!valor) return "—";

  return new Intl.DateTimeFormat("es-SV", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "America/El_Salvador",
  }).format(parsearFecha(valor));
}

/** Costo en lempiras: L 1,234.56. */
export function formatearLempiras(valor: number | null | undefined) {
  if (valor === null || valor === undefined) return "—";

  return `L ${new Intl.NumberFormat("es-HN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(valor)}`;
}

export function formatearCantidad(valor: number) {
  return new Intl.NumberFormat("es-SV", {
    maximumFractionDigits: 2,
  }).format(valor);
}

export function recortar(texto: string, maximo = 160) {
  const limpio = texto.trim();
  return limpio.length > maximo ? `${limpio.slice(0, maximo)}…` : limpio;
}

/** Convierte "1500.50", "1500,50" o "1,500.50" a número. */
export function parsearNumero(valor: string) {
  const limpio = valor.trim().replace(/\s/g, "");

  if (!limpio) return null;

  if (limpio.includes(",") && limpio.includes(".")) {
    return Number(limpio.replace(/,/g, ""));
  }

  if (limpio.includes(",")) {
    return Number(limpio.replace(",", "."));
  }

  return Number(limpio);
}

/** Fecha ISO (YYYY-MM-DD) válida para inputs type="date". */
export function esFechaISO(valor: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;

  const [anio, mes, dia] = valor.split("-").map(Number);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));

  return (
    fecha.getUTCFullYear() === anio &&
    fecha.getUTCMonth() === mes - 1 &&
    fecha.getUTCDate() === dia
  );
}
