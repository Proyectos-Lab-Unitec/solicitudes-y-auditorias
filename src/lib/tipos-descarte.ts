import type { Rol } from "./types";
import type { EstadoDescarte, TipoBaja } from "./descarte";

export type ActivoDescarte = {
  id: string;
  cantidad: number;
  descripcion: string;
  marca: string | null;
  serie: string | null;
  numero_inventario: string | null;
  numero_activo_jde: string | null;
  etiqueta: string | null;
  costo_original: number | null;
  valor_en_libros: number | null;
  valor_venta: number | null;
  motivo_baja: string | null;
  orden: number;
};

export type DocumentoSoporteDescarte = {
  id: string;
  tipo_documento: string;
  numero_documento: string | null;
  detalle: string | null;
  orden: number;
};

export type EnvioDescarte = {
  id: string;
  tipo: "notificacion" | "confirmacion" | "decision" | "manual";
  destinatario: string;
  asunto: string;
  estado: "enviado" | "error";
  error: string | null;
  creado_en: string;
};

export type SolicitudDescarte = {
  id: string;
  codigo: string;
  laboratorio_id: string | null;
  laboratorio_nombre: string;
  solicitante_id: string | null;
  tipo_baja: TipoBaja;
  fecha_requerimiento: string;
  motivo: string;
  estado: EstadoDescarte;
  comentario_admin: string | null;
  revisado_por: string | null;
  revisado_en: string | null;
  solicitado_por: string | null;
  fecha_solicitud: string | null;
  autorizacion_1_nombre: string | null;
  autorizacion_1_fecha: string | null;
  autorizacion_2_nombre: string | null;
  autorizacion_2_fecha: string | null;
  creado_en: string;
  actualizado_en: string;
  activos: ActivoDescarte[];
  documentos: DocumentoSoporteDescarte[];
  solicitante: {
    nombre: string;
    correo: string;
    area: string | null;
    rol: Rol;
  } | null;
  revisor: { nombre: string } | null;
};

export type LineaActivoFormulario = {
  key: string;
  cantidad: string;
  descripcion: string;
  marca: string;
  serie: string;
  numero_inventario: string;
  numero_activo_jde: string;
  etiqueta: string;
  costo_original: string;
  valor_en_libros: string;
  valor_venta: string;
  motivo_baja: string;
};

export type LineaDocumentoFormulario = {
  key: string;
  tipo_documento: string;
  numero_documento: string;
  detalle: string;
};
