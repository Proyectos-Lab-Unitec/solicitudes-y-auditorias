import type { EstadoCompra } from "./compras";
import type { Rol } from "./types";

export type LaboratorioGlobal = {
  id: string;
  codigo: string;
  nombre: string;
  ubicacion: string | null;
  activo: boolean;
};

export type LaboratorioConUso = LaboratorioGlobal & { solicitudes: number };

export type CategoriaCompra = {
  id: string;
  nombre: string;
  activo: boolean;
};

export type CategoriaConUso = CategoriaCompra & { items: number };

export type CorreoCompra = {
  id: string;
  correo: string;
  activo: boolean;
  creado_en: string;
};

export type CorreoEnviado = {
  id: string;
  tipo: "notificacion" | "confirmacion" | "manual";
  destinatario: string;
  asunto: string;
  estado: "enviado" | "error";
  error: string | null;
  creado_en: string;
};

export type ItemCompra = {
  id: string;
  nombre: string;
  descripcion: string | null;
  proveedor: string | null;
  unidad: string | null;
  categoria_id: string | null;
  imagen_path: string | null;
  activo: boolean;
  categoria: { id: string; nombre: string } | null;
};

export type ItemCatalogo = ItemCompra & { uso: number };

/** Línea editable del formulario de solicitud (estado local del carrito). */
export type LineaFormularioCompra = {
  key: string;
  itemId: string;
  nombre: string;
  cantidad: string;
  unidad: string;
  proveedor: string;
};

export type ItemLineaCompra = {
  id: string;
  nombre: string;
  descripcion: string | null;
  imagen_path: string | null;
};

export type LineaCompra = {
  id: string;
  item_id: string | null;
  item_nombre: string;
  cantidad: number;
  orden: number;
  es_libre: boolean;
  proveedor: string | null;
  unidad: string | null;
  item: ItemLineaCompra | null;
};

export type SolicitudCompra = {
  id: string;
  codigo: string;
  laboratorio_id: string | null;
  laboratorio_nombre: string;
  justificacion: string;
  estado: EstadoCompra;
  comentario_admin: string | null;
  solicitante_id: string | null;
  revisado_por: string | null;
  revisado_en: string | null;
  creado_en: string;
  actualizado_en: string;
  lineas: LineaCompra[];
  solicitante: {
    nombre: string;
    correo: string;
    area: string | null;
    rol: Rol;
  } | null;
  revisor: { nombre: string } | null;
};
