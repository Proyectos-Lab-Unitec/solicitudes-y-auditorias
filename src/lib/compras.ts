/** Reglas y textos compartidos por las pantallas de compras. */

export const ESTADOS_COMPRA = [
  "pendiente",
  "devuelta",
  "aprobada",
  "rechazada",
  "cancelada",
] as const;

export type EstadoCompra = (typeof ESTADOS_COMPRA)[number];

export const ETIQUETA_ESTADO_COMPRA: Record<EstadoCompra, string> = {
  pendiente: "Pendiente",
  devuelta: "Devuelta",
  aprobada: "Aprobada",
  rechazada: "Rechazada",
  cancelada: "Cancelada",
};

export const CATEGORIAS_INICIALES = [
  "Cómputo",
  "Laboratorio",
  "Oficina",
  "Redes",
  "Otros",
] as const;

export const CANTIDAD_MINIMA = 1;
export const CANTIDAD_MAXIMA = 9999;
export const JUSTIFICACION_MINIMA = 10;
export const JUSTIFICACION_MAXIMA = 1000;
export const NOMBRE_ITEM_MAXIMO = 120;
export const DESCRIPCION_ITEM_MAXIMO = 500;
export const CATEGORIA_MAXIMA = 40;
export const PROVEEDOR_MAXIMO = 120;
export const UNIDAD_MAXIMA = 40;
export const MAX_LINEAS = 100;
export const ITEMS_POR_PAGINA = 10;
export const CORREOS_MAXIMOS = 50;
export const ASUNTO_CORREO_MAXIMO = 180;

/** Formato básico de correo, compartido por formularios y Server Actions. */
export const RE_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function esCorreo(valor: string) {
  return RE_CORREO.test(valor.trim());
}

export const ETIQUETA_TIPO_CORREO: Record<
  "notificacion" | "confirmacion" | "manual",
  string
> = {
  notificacion: "Notificación",
  confirmacion: "Confirmación",
  manual: "Envío manual",
};

export function esEstadoCompra(valor: string): valor is EstadoCompra {
  return (ESTADOS_COMPRA as readonly string[]).includes(valor);
}

export function puedeEditarSolicitud(estado: EstadoCompra) {
  return estado === "pendiente" || estado === "devuelta";
}

export function puedeCancelarSolicitud(estado: EstadoCompra) {
  return estado === "pendiente" || estado === "devuelta";
}

export function puedeRevisarSolicitud(estado: EstadoCompra) {
  return estado === "pendiente";
}

export function formatearCantidad(valor: number) {
  return new Intl.NumberFormat("es-SV", {
    maximumFractionDigits: 0,
  }).format(valor);
}

/** Cantidad con su métrica opcional, por ejemplo "5 litros" o "1". */
export function formatearCantidadUnidad(
  cantidad: number,
  unidad: string | null | undefined
) {
  const etiqueta = unidad?.trim();
  return etiqueta
    ? `${formatearCantidad(cantidad)} ${etiqueta}`
    : formatearCantidad(cantidad);
}

export function formatearFecha(valor: string | null) {
  if (!valor) return "—";

  return new Intl.DateTimeFormat("es-SV", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "America/El_Salvador",
  }).format(new Date(valor));
}

export function formatearFechaHora(valor: string | null) {
  if (!valor) return "—";

  return new Intl.DateTimeFormat("es-SV", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/El_Salvador",
  }).format(new Date(valor));
}

export function contarItems(lineas: { cantidad: number }[]) {
  return lineas.length;
}

export function totalCantidad(lineas: { cantidad: number }[]) {
  return lineas.reduce((total, linea) => total + Number(linea.cantidad), 0);
}

/** URL pública de la imagen de un ítem del catálogo. */
export function urlImagenCompra(ruta: string | null | undefined) {
  if (!ruta) return null;

  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return null;

  return `${base}/storage/v1/object/public/catalogo-compra/${ruta}`;
}

export function recortar(texto: string, maximo = 110) {
  const limpio = texto.trim();
  return limpio.length > maximo ? `${limpio.slice(0, maximo)}…` : limpio;
}

/**
 * Normaliza para comparar nombres escritos por el usuario con el catálogo:
 * ignora mayúsculas, acentos y espacios repetidos.
 */
export function normalizarComparacion(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}
