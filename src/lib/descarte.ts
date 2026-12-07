/** Reglas y textos compartidos por las pantallas de descarte. */

export {
  esFechaISO,
  formatearCantidad,
  formatearFecha,
  formatearFechaDocumento,
  formatearFechaHora,
  formatearLempiras,
  parsearNumero,
  recortar,
} from "./mantenimiento";

export const TIPOS_BAJA = [
  "venta",
  "destruccion",
  "obsolescencia",
  "donacion",
  "robo",
  "deterioro",
] as const;

export type TipoBaja = (typeof TIPOS_BAJA)[number];

export const ESTADOS_DESCARTE = [
  "pendiente",
  "devuelta",
  "aprobada",
  "rechazada",
  "cancelada",
] as const;

export type EstadoDescarte = (typeof ESTADOS_DESCARTE)[number];

export const ETIQUETA_TIPO_BAJA: Record<TipoBaja, string> = {
  venta: "Venta",
  destruccion: "Destrucción",
  obsolescencia: "Obsolescencia",
  donacion: "Donación",
  robo: "Robo",
  deterioro: "Deterioro",
};

export const ETIQUETA_ESTADO_DESCARTE: Record<EstadoDescarte, string> = {
  pendiente: "Pendiente",
  devuelta: "Requiere información",
  aprobada: "Aprobada",
  rechazada: "Rechazada",
  cancelada: "Cancelada",
};

export const CANTIDAD_MINIMA = 1;
export const CANTIDAD_MAXIMA = 9999;
export const DESCRIPCION_ACTIVO_MINIMA = 2;
export const DESCRIPCION_ACTIVO_MAXIMA = 300;
export const MARCA_MAXIMA = 80;
export const SERIE_MAXIMA = 80;
export const NUMERO_INVENTARIO_MAXIMO = 80;
export const NUMERO_ACTIVO_MAXIMO = 80;
export const ETIQUETA_MAXIMA = 80;
export const MOTIVO_BAJA_MAXIMO = 1000;
export const MOTIVO_MINIMO = 10;
export const MOTIVO_MAXIMO = 2000;
export const DOCUMENTO_TIPO_MAXIMO = 120;
export const DOCUMENTO_NUMERO_MAXIMO = 80;
export const DOCUMENTO_DETALLE_MAXIMO = 500;
export const COMENTARIO_MAXIMO = 1000;
export const SOLICITADO_POR_MAXIMO = 120;
export const AUTORIZACION_NOMBRE_MAXIMO = 120;
export const MAX_ACTIVOS = 50;
export const MAX_DOCUMENTOS = 20;
export const COSTO_MAXIMO = 99999999.99;

export function esTipoBaja(valor: string): valor is TipoBaja {
  return (TIPOS_BAJA as readonly string[]).includes(valor);
}

export function esEstadoDescarte(valor: string): valor is EstadoDescarte {
  return (ESTADOS_DESCARTE as readonly string[]).includes(valor);
}

export function puedeEditarSolicitudDescarte(estado: EstadoDescarte) {
  return estado === "pendiente" || estado === "devuelta";
}

export function puedeCancelarSolicitudDescarte(estado: EstadoDescarte) {
  return estado === "pendiente" || estado === "devuelta";
}

export function puedeRevisarSolicitudDescarte(estado: EstadoDescarte) {
  return estado === "pendiente";
}
