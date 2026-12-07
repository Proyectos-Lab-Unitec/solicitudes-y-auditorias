"use server";

import { revalidatePath } from "next/cache";
import { getPerfilActual } from "@/lib/auth";
import {
  CATEGORIA_MAXIMA,
  DESCRIPCION_ITEM_MAXIMO,
  NOMBRE_ITEM_MAXIMO,
  PROVEEDOR_MAXIMO,
  UNIDAD_MAXIMA,
} from "@/lib/compras";
import { leerTexto } from "@/lib/formularios";
import {
  AUTORIZACION_NOMBRE_MAXIMO,
  COMENTARIO_MAXIMO as COMENTARIO_DESCARTE_MAXIMO,
  DOCUMENTO_DETALLE_MAXIMO,
  DOCUMENTO_NUMERO_MAXIMO,
  DOCUMENTO_TIPO_MAXIMO,
  ETIQUETA_MAXIMA,
  MAX_DOCUMENTOS,
  MOTIVO_BAJA_MAXIMO,
  NUMERO_ACTIVO_MAXIMO,
  SOLICITADO_POR_MAXIMO,
} from "@/lib/descarte";
import {
  COMENTARIO_MAXIMO,
  COSTO_MAXIMO,
  esEstadoEjecucion,
  esFechaISO,
  esPrioridadMantenimiento,
  esResultadoOrden,
  esTipoMantenimiento,
  OBSERVACIONES_CIERRE_MAXIMAS,
  parsearNumero,
  RECIBIDO_MAXIMO,
  REPUESTOS_USADOS_MAXIMO,
  RESPONSABLE_MAXIMO,
  TECNICO_MAXIMO,
  TIEMPO_MAXIMO,
  TRABAJO_MAXIMO,
} from "@/lib/mantenimiento";
import { createAdminClient } from "@/lib/supabase/admin";
import type { EstadoAccion } from "@/lib/types";

const TIPOS_IMAGEN = ["image/webp", "image/jpeg", "image/png"];
const MAX_IMAGEN = 2 * 1024 * 1024;

async function exigirAdmin() {
  const perfil = await getPerfilActual();

  if (!perfil || !perfil.activo || perfil.rol !== "admin") {
    return null;
  }

  return perfil;
}

function revalidarSolicitudes(id?: string) {
  revalidatePath("/panel/solicitudes");
  revalidatePath("/panel/compras");

  if (id) {
    revalidatePath(`/panel/solicitudes/compras/${id}`);
    revalidatePath(`/panel/compras/${id}`);
  }
}

function revalidarCatalogo() {
  revalidatePath("/panel/solicitudes");
  revalidatePath("/panel/solicitudes/compras/catalogo");
  revalidatePath("/panel/compras");
}

function mensajeDuplicado(error: { code?: string; message: string }) {
  return error.code === "23505"
    ? "Ya existe un registro con ese nombre o código."
    : error.message;
}

// ---------------------------------------------------------------------------
// Revisión de solicitudes
// ---------------------------------------------------------------------------

export async function revisarSolicitudCompra(
  id: string,
  estado: "aprobada" | "devuelta" | "rechazada",
  comentario: string
): Promise<EstadoAccion> {
  const admin = await exigirAdmin();
  if (!admin) return { ok: false, error: "No autorizado." };
  if (!id) return { ok: false, error: "Solicitud inválida." };

  if (!["aprobada", "devuelta", "rechazada"].includes(estado)) {
    return { ok: false, error: "Estado de revisión inválido." };
  }

  const comentarioLimpio = comentario.trim();

  if (estado !== "aprobada" && comentarioLimpio.length < 5) {
    return {
      ok: false,
      error: "Escribe un comentario de al menos 5 caracteres.",
    };
  }

  try {
    const supabase = createAdminClient();
    const { data: actual, error: lecturaError } = await supabase
      .from("solicitudes_compra")
      .select("id, estado")
      .eq("id", id)
      .maybeSingle();

    if (lecturaError) return { ok: false, error: lecturaError.message };
    if (!actual) return { ok: false, error: "La solicitud ya no existe." };
    if (actual.estado !== "pendiente") {
      return {
        ok: false,
        error: "Solo se pueden revisar solicitudes pendientes.",
      };
    }

    const { error } = await supabase
      .from("solicitudes_compra")
      .update({
        estado,
        comentario_admin: comentarioLimpio || null,
        revisado_por: admin.id,
        revisado_en: new Date().toISOString(),
      })
      .eq("id", id);

    if (error) return { ok: false, error: error.message };

    revalidarSolicitudes(id);
    return {
      ok: true,
      mensaje:
        estado === "aprobada"
          ? "Solicitud aprobada."
          : estado === "devuelta"
            ? "Solicitud devuelta al solicitante."
            : "Solicitud rechazada.",
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo revisar la solicitud.",
    };
  }
}

export async function eliminarSolicitudCompra(
  id: string
): Promise<EstadoAccion> {
  const admin = await exigirAdmin();
  if (!admin) return { ok: false, error: "No autorizado." };
  if (!id) return { ok: false, error: "Solicitud inválida." };

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("solicitudes_compra")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) return { ok: false, error: error.message };
    if (!data) return { ok: false, error: "La solicitud ya no existe." };

    revalidarSolicitudes(id);
    return { ok: true, mensaje: "Solicitud eliminada." };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo eliminar la solicitud.",
    };
  }
}

// ---------------------------------------------------------------------------
// Categorías
// ---------------------------------------------------------------------------

function validarCategoria(nombre: string) {
  const limpio = nombre.trim().replace(/\s+/g, " ");

  if (!limpio) return { error: "Escribe el nombre de la categoría." };
  if (limpio.length > CATEGORIA_MAXIMA) {
    return {
      error: `La categoría no puede superar ${CATEGORIA_MAXIMA} caracteres.`,
    };
  }

  return { nombre: limpio };
}

export async function crearCategoria(nombre: string): Promise<EstadoAccion> {
  const admin = await exigirAdmin();
  if (!admin) return { ok: false, error: "No autorizado." };

  const validacion = validarCategoria(nombre);
  if (validacion.error) return { ok: false, error: validacion.error };

  try {
    const supabase = createAdminClient();
    const { error } = await supabase.from("categorias_compra").insert({
      nombre: validacion.nombre,
      creado_por: admin.id,
    });

    if (error) return { ok: false, error: mensajeDuplicado(error) };

    revalidarCatalogo();
    return { ok: true, mensaje: "Categoría creada." };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error ? error.message : "No se pudo crear la categoría.",
    };
  }
}

export async function renombrarCategoria(
  id: string,
  nombre: string
): Promise<EstadoAccion> {
  const admin = await exigirAdmin();
  if (!admin) return { ok: false, error: "No autorizado." };
  if (!id) return { ok: false, error: "Categoría inválida." };

  const validacion = validarCategoria(nombre);
  if (validacion.error) return { ok: false, error: validacion.error };

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("categorias_compra")
      .update({ nombre: validacion.nombre })
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) return { ok: false, error: mensajeDuplicado(error) };
    if (!data) return { ok: false, error: "La categoría ya no existe." };

    revalidarCatalogo();
    return { ok: true, mensaje: "Categoría actualizada." };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo actualizar la categoría.",
    };
  }
}

export async function cambiarActivoCategoria(
  id: string,
  activo: boolean
): Promise<EstadoAccion> {
  const admin = await exigirAdmin();
  if (!admin) return { ok: false, error: "No autorizado." };
  if (!id) return { ok: false, error: "Categoría inválida." };

  try {
    const supabase = createAdminClient();
    const { error } = await supabase
      .from("categorias_compra")
      .update({ activo })
      .eq("id", id);

    if (error) return { ok: false, error: error.message };

    revalidarCatalogo();
    return {
      ok: true,
      mensaje: activo ? "Categoría activada." : "Categoría desactivada.",
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo cambiar la categoría.",
    };
  }
}

export async function eliminarCategoria(id: string): Promise<EstadoAccion> {
  const admin = await exigirAdmin();
  if (!admin) return { ok: false, error: "No autorizado." };
  if (!id) return { ok: false, error: "Categoría inválida." };

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("categorias_compra")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) return { ok: false, error: error.message };
    if (!data) return { ok: false, error: "La categoría ya no existe." };

    revalidarCatalogo();
    return {
      ok: true,
      mensaje: "Categoría eliminada. Sus ítems quedaron sin categoría.",
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo eliminar la categoría.",
    };
  }
}

// ---------------------------------------------------------------------------
// Catálogo de ítems
// ---------------------------------------------------------------------------

async function resolverCategoria(
  supabase: ReturnType<typeof createAdminClient>,
  nombre: string,
  adminId: string
) {
  if (!nombre.trim()) return null;

  const { data, error } = await supabase.rpc("resolver_categoria_compra", {
    p_nombre: nombre,
    p_creado_por: adminId,
  });

  if (error) throw new Error(error.message);

  return (data as string | null) ?? null;
}

async function subirImagen(
  supabase: ReturnType<typeof createAdminClient>,
  archivo: File
) {
  if (!TIPOS_IMAGEN.includes(archivo.type)) {
    throw new Error("La imagen debe ser WebP, JPG o PNG.");
  }

  if (archivo.size > MAX_IMAGEN) {
    throw new Error("La imagen no puede superar 2 MB.");
  }

  const extension =
    archivo.type === "image/webp"
      ? "webp"
      : archivo.type === "image/png"
        ? "png"
        : "jpg";

  const ruta = `items/${crypto.randomUUID()}.${extension}`;
  const bytes = await archivo.arrayBuffer();

  const { error } = await supabase.storage
    .from("catalogo-compra")
    .upload(ruta, bytes, {
      contentType: archivo.type,
      upsert: false,
    });

  if (error) throw new Error(error.message);

  return ruta;
}

async function borrarImagen(
  supabase: ReturnType<typeof createAdminClient>,
  ruta: string | null | undefined
) {
  if (!ruta) return;

  await supabase.storage.from("catalogo-compra").remove([ruta]);
}

export async function guardarItem(
  _estado: EstadoAccion,
  formData: FormData
): Promise<EstadoAccion> {
  const admin = await exigirAdmin();
  if (!admin) return { ok: false, error: "No autorizado." };

  const id = leerTexto(formData, "id");
  const nombre = leerTexto(formData, "nombre");
  const descripcion = leerTexto(formData, "descripcion");
  const proveedor = leerTexto(formData, "proveedor");
  const unidad = leerTexto(formData, "unidad");
  const categoriaNombre = leerTexto(formData, "categoria");
  const quitarImagen = leerTexto(formData, "quitar_imagen") === "1";
  const archivo = formData.get("imagen");

  if (nombre.length < 2) {
    return { ok: false, error: "Escribe el nombre del ítem." };
  }

  if (nombre.length > NOMBRE_ITEM_MAXIMO) {
    return {
      ok: false,
      error: `El nombre no puede superar ${NOMBRE_ITEM_MAXIMO} caracteres.`,
    };
  }

  if (descripcion.length > DESCRIPCION_ITEM_MAXIMO) {
    return {
      ok: false,
      error: `La descripción no puede superar ${DESCRIPCION_ITEM_MAXIMO} caracteres.`,
    };
  }

  if (proveedor.length > PROVEEDOR_MAXIMO) {
    return {
      ok: false,
      error: `El proveedor no puede superar ${PROVEEDOR_MAXIMO} caracteres.`,
    };
  }

  if (unidad.length > UNIDAD_MAXIMA) {
    return {
      ok: false,
      error: `La unidad no puede superar ${UNIDAD_MAXIMA} caracteres.`,
    };
  }

  const imagen = archivo instanceof File && archivo.size > 0 ? archivo : null;
  const supabase = createAdminClient();

  let imagenSubida: string | null = null;
  let imagenAnterior: string | null = null;

  try {
    if (id) {
      const { data: actual, error: lecturaError } = await supabase
        .from("catalogo_compra")
        .select("imagen_path")
        .eq("id", id)
        .maybeSingle();

      if (lecturaError) return { ok: false, error: lecturaError.message };
      if (!actual) return { ok: false, error: "El ítem ya no existe." };

      imagenAnterior = actual.imagen_path;
    }

    if (imagen && !quitarImagen) {
      imagenSubida = await subirImagen(supabase, imagen);
    }

    const categoriaId = await resolverCategoria(
      supabase,
      categoriaNombre,
      admin.id
    );

    const datos = {
      nombre,
      descripcion: descripcion || null,
      proveedor: proveedor || null,
      unidad: unidad || null,
      categoria_id: categoriaId,
      imagen_path: quitarImagen ? null : (imagenSubida ?? imagenAnterior),
    };

    if (id) {
      const { data, error } = await supabase
        .from("catalogo_compra")
        .update(datos)
        .eq("id", id)
        .select("id")
        .maybeSingle();

      if (error) {
        if (imagenSubida) await borrarImagen(supabase, imagenSubida);
        return { ok: false, error: mensajeDuplicado(error) };
      }

      if (!data) {
        if (imagenSubida) await borrarImagen(supabase, imagenSubida);
        return { ok: false, error: "El ítem ya no existe." };
      }

      if (
        imagenAnterior &&
        (imagenSubida || quitarImagen) &&
        imagenAnterior !== datos.imagen_path
      ) {
        await borrarImagen(supabase, imagenAnterior);
      }

      revalidarCatalogo();
      return { ok: true, mensaje: "Ítem actualizado." };
    }

    const { error } = await supabase.from("catalogo_compra").insert({
      ...datos,
      creado_por: admin.id,
    });

    if (error) {
      if (imagenSubida) await borrarImagen(supabase, imagenSubida);
      return { ok: false, error: mensajeDuplicado(error) };
    }

    revalidarCatalogo();
    return { ok: true, mensaje: `Ítem ${nombre} creado.` };
  } catch (error) {
    if (imagenSubida) await borrarImagen(supabase, imagenSubida);

    return {
      ok: false,
      error:
        error instanceof Error ? error.message : "No se pudo guardar el ítem.",
    };
  }
}

export async function cambiarActivoItem(
  id: string,
  activo: boolean
): Promise<EstadoAccion> {
  const admin = await exigirAdmin();
  if (!admin) return { ok: false, error: "No autorizado." };
  if (!id) return { ok: false, error: "Ítem inválido." };

  try {
    const supabase = createAdminClient();
    const { error } = await supabase
      .from("catalogo_compra")
      .update({ activo })
      .eq("id", id);

    if (error) return { ok: false, error: error.message };

    revalidarCatalogo();
    return {
      ok: true,
      mensaje: activo ? "Ítem activado." : "Ítem desactivado.",
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error ? error.message : "No se pudo cambiar el ítem.",
    };
  }
}

export async function eliminarItemCompra(id: string): Promise<EstadoAccion> {
  const admin = await exigirAdmin();
  if (!admin) return { ok: false, error: "No autorizado." };
  if (!id) return { ok: false, error: "Ítem inválido." };

  try {
    const supabase = createAdminClient();
    const { data: actual, error: lecturaError } = await supabase
      .from("catalogo_compra")
      .select("imagen_path")
      .eq("id", id)
      .maybeSingle();

    if (lecturaError) return { ok: false, error: lecturaError.message };

    const { data, error } = await supabase
      .from("catalogo_compra")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) return { ok: false, error: error.message };
    if (!data) return { ok: false, error: "El ítem ya no existe." };

    await borrarImagen(supabase, actual?.imagen_path);
    revalidarCatalogo();

    return {
      ok: true,
      mensaje: "Ítem eliminado. Las solicitudes conservan su historial.",
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error ? error.message : "No se pudo eliminar el ítem.",
    };
  }
}

// ---------------------------------------------------------------------------
// Mantenimiento: revisión y orden de trabajo
// ---------------------------------------------------------------------------

export type DatosRevisionMantenimiento = {
  tipoConfirmado?: string;
  prioridadAsignada?: string;
  comentario?: string;
  responsableAsignado?: string;
  fechaEstimadaEjecucion?: string;
  costoEstimado?: string;
};

export type DatosOrdenMantenimiento = {
  estadoEjecucion: string;
  fechaInicio?: string;
  fechaFin?: string;
  tecnicoEjecutor?: string;
  tiempoInvertido?: string;
  trabajoRealizado?: string;
  repuestosUtilizados?: string;
  resultado?: string;
  observacionesCierre?: string;
  recibidoConformePor?: string;
  firmaFecha?: string;
};

function revalidarMantenimiento(id?: string) {
  revalidatePath("/panel/solicitudes");
  revalidatePath("/panel/solicitudes/mantenimiento");
  revalidatePath("/panel/mantenimiento");

  if (id) {
    revalidatePath(`/panel/solicitudes/mantenimiento/${id}`);
    revalidatePath(`/panel/mantenimiento/${id}`);
  }
}

export async function revisarSolicitudMantenimiento(
  id: string,
  decision: "aprobada" | "devuelta" | "rechazada",
  datos: DatosRevisionMantenimiento
): Promise<EstadoAccion & { ordenCodigo?: string }> {
  const admin = await exigirAdmin();
  if (!admin) return { ok: false, error: "No autorizado." };
  if (!id) return { ok: false, error: "Solicitud inválida." };

  if (!["aprobada", "devuelta", "rechazada"].includes(decision)) {
    return { ok: false, error: "Decisión de revisión inválida." };
  }

  const tipoConfirmado = (datos.tipoConfirmado ?? "").trim();
  const prioridadAsignada = (datos.prioridadAsignada ?? "").trim();
  const comentario = (datos.comentario ?? "").trim();
  const responsableAsignado = (datos.responsableAsignado ?? "").trim();
  const fechaEstimadaEjecucion = (datos.fechaEstimadaEjecucion ?? "").trim();
  const costoTexto = (datos.costoEstimado ?? "").trim();

  if (tipoConfirmado && !esTipoMantenimiento(tipoConfirmado)) {
    return { ok: false, error: "El tipo confirmado no es válido." };
  }

  if (prioridadAsignada && !esPrioridadMantenimiento(prioridadAsignada)) {
    return { ok: false, error: "La prioridad asignada no es válida." };
  }

  if (decision === "aprobada") {
    if (!tipoConfirmado || !esTipoMantenimiento(tipoConfirmado)) {
      return { ok: false, error: "Confirma el tipo de mantenimiento." };
    }

    if (!prioridadAsignada || !esPrioridadMantenimiento(prioridadAsignada)) {
      return { ok: false, error: "Asigna una prioridad a la solicitud." };
    }
  }

  if (comentario.length > COMENTARIO_MAXIMO) {
    return {
      ok: false,
      error: `El comentario no puede superar ${COMENTARIO_MAXIMO} caracteres.`,
    };
  }

  if (decision !== "aprobada" && comentario.length < 5) {
    return {
      ok: false,
      error: "Escribe un comentario de al menos 5 caracteres.",
    };
  }

  if (responsableAsignado.length > RESPONSABLE_MAXIMO) {
    return {
      ok: false,
      error: `El responsable no puede superar ${RESPONSABLE_MAXIMO} caracteres.`,
    };
  }

  if (fechaEstimadaEjecucion && !esFechaISO(fechaEstimadaEjecucion)) {
    return { ok: false, error: "La fecha estimada no es válida." };
  }

  let costo: number | null = null;

  if (costoTexto) {
    const monto = parsearNumero(costoTexto);

    if (
      monto === null ||
      !Number.isFinite(monto) ||
      monto < 0 ||
      monto > COSTO_MAXIMO
    ) {
      return { ok: false, error: "El costo estimado no es válido." };
    }

    costo = monto;
  }

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase.rpc(
      "revisar_solicitud_mantenimiento",
      {
        p_solicitud_id: id,
        p_admin_id: admin.id,
        p_decision: decision,
        p_datos: {
          tipo_confirmado: tipoConfirmado || null,
          prioridad_asignada: prioridadAsignada || null,
          comentario_admin: comentario || null,
          responsable_asignado: responsableAsignado || null,
          fecha_estimada_ejecucion: fechaEstimadaEjecucion || null,
          costo_estimado: costo,
        },
      }
    );

    if (error) return { ok: false, error: error.message };

    const fila = Array.isArray(data)
      ? (data[0] as { orden_codigo?: string | null } | undefined)
      : (data as { orden_codigo?: string | null } | null);

    revalidarMantenimiento(id);

    return {
      ok: true,
      mensaje:
        decision === "aprobada"
          ? fila?.orden_codigo
            ? `Solicitud aprobada. Orden ${fila.orden_codigo} creada.`
            : "Solicitud aprobada."
          : decision === "devuelta"
            ? "Solicitud devuelta al solicitante."
            : "Solicitud rechazada.",
      ordenCodigo: fila?.orden_codigo ?? undefined,
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo revisar la solicitud.",
    };
  }
}

export async function actualizarOrdenMantenimiento(
  ordenId: string,
  datos: DatosOrdenMantenimiento
): Promise<EstadoAccion> {
  const admin = await exigirAdmin();
  if (!admin) return { ok: false, error: "No autorizado." };
  if (!ordenId) return { ok: false, error: "Orden inválida." };

  const estadoEjecucion = (datos.estadoEjecucion ?? "").trim();
  const fechaInicio = (datos.fechaInicio ?? "").trim();
  const fechaFin = (datos.fechaFin ?? "").trim();
  const tecnicoEjecutor = (datos.tecnicoEjecutor ?? "").trim();
  const tiempoInvertido = (datos.tiempoInvertido ?? "").trim();
  const trabajoRealizado = (datos.trabajoRealizado ?? "").trim();
  const repuestosUtilizados = (datos.repuestosUtilizados ?? "").trim();
  const resultado = (datos.resultado ?? "").trim();
  const observacionesCierre = (datos.observacionesCierre ?? "").trim();
  const recibidoConformePor = (datos.recibidoConformePor ?? "").trim();
  const firmaFecha = (datos.firmaFecha ?? "").trim();

  if (!esEstadoEjecucion(estadoEjecucion)) {
    return { ok: false, error: "Selecciona un estado de ejecución válido." };
  }

  if (fechaInicio && !esFechaISO(fechaInicio)) {
    return { ok: false, error: "La fecha de inicio no es válida." };
  }

  if (fechaFin && !esFechaISO(fechaFin)) {
    return { ok: false, error: "La fecha de finalización no es válida." };
  }

  if (firmaFecha && !esFechaISO(firmaFecha)) {
    return { ok: false, error: "La fecha de firma no es válida." };
  }

  if (fechaInicio && fechaFin && fechaFin < fechaInicio) {
    return {
      ok: false,
      error: "La fecha de finalización no puede ser anterior a la de inicio.",
    };
  }

  if (tecnicoEjecutor.length > TECNICO_MAXIMO) {
    return {
      ok: false,
      error: `El técnico no puede superar ${TECNICO_MAXIMO} caracteres.`,
    };
  }

  if (tiempoInvertido.length > TIEMPO_MAXIMO) {
    return {
      ok: false,
      error: `El tiempo invertido no puede superar ${TIEMPO_MAXIMO} caracteres.`,
    };
  }

  if (trabajoRealizado.length > TRABAJO_MAXIMO) {
    return {
      ok: false,
      error: `El trabajo realizado no puede superar ${TRABAJO_MAXIMO} caracteres.`,
    };
  }

  if (repuestosUtilizados.length > REPUESTOS_USADOS_MAXIMO) {
    return {
      ok: false,
      error: `Los repuestos utilizados no pueden superar ${REPUESTOS_USADOS_MAXIMO} caracteres.`,
    };
  }

  if (observacionesCierre.length > OBSERVACIONES_CIERRE_MAXIMAS) {
    return {
      ok: false,
      error: `Las observaciones no pueden superar ${OBSERVACIONES_CIERRE_MAXIMAS} caracteres.`,
    };
  }

  if (recibidoConformePor.length > RECIBIDO_MAXIMO) {
    return {
      ok: false,
      error: `El nombre de quien recibe no puede superar ${RECIBIDO_MAXIMO} caracteres.`,
    };
  }

  if (resultado && !esResultadoOrden(resultado)) {
    return { ok: false, error: "El resultado no es válido." };
  }

  if (
    estadoEjecucion === "en_proceso" ||
    estadoEjecucion === "en_espera_repuesto" ||
    estadoEjecucion === "completada"
  ) {
    if (tecnicoEjecutor.length < 2) {
      return {
        ok: false,
        error: "Escribe el nombre del técnico ejecutor.",
      };
    }
  }

  if (estadoEjecucion === "completada") {
    if (!fechaFin) {
      return { ok: false, error: "Indica la fecha de finalización." };
    }

    if (trabajoRealizado.length < 10) {
      return {
        ok: false,
        error: "Describe el trabajo realizado (mínimo 10 caracteres).",
      };
    }

    if (!resultado || !esResultadoOrden(resultado)) {
      return { ok: false, error: "Selecciona el resultado del mantenimiento." };
    }
  }

  if (estadoEjecucion === "cancelada" && observacionesCierre.length < 5) {
    return {
      ok: false,
      error: "Explica el motivo de la cancelación (mínimo 5 caracteres).",
    };
  }

  try {
    const supabase = createAdminClient();
    const { data: orden, error: ordenError } = await supabase
      .from("ordenes_mantenimiento")
      .select("solicitud_id")
      .eq("id", ordenId)
      .maybeSingle();

    if (ordenError) return { ok: false, error: ordenError.message };
    if (!orden) return { ok: false, error: "La orden ya no existe." };

    const { error } = await supabase.rpc("actualizar_orden_mantenimiento", {
      p_orden_id: ordenId,
      p_admin_id: admin.id,
      p_datos: {
        estado_ejecucion: estadoEjecucion,
        fecha_inicio: fechaInicio || null,
        fecha_fin: fechaFin || null,
        tecnico_ejecutor: tecnicoEjecutor || null,
        tiempo_invertido: tiempoInvertido || null,
        trabajo_realizado: trabajoRealizado || null,
        repuestos_utilizados: repuestosUtilizados || null,
        resultado: resultado || null,
        observaciones_cierre: observacionesCierre || null,
        recibido_conforme_por: recibidoConformePor || null,
        firma_fecha: firmaFecha || null,
      },
    });

    if (error) return { ok: false, error: error.message };

    revalidarMantenimiento(orden.solicitud_id);
    return { ok: true, mensaje: "Orden de mantenimiento actualizada." };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo actualizar la orden.",
    };
  }
}

// ---------------------------------------------------------------------------
// Descarte: revisión y datos del AF-02
// ---------------------------------------------------------------------------

export type DatosAf02Descarte = {
  solicitadoPor?: string;
  fechaSolicitud?: string;
  autorizacion1Nombre?: string;
  autorizacion1Fecha?: string;
  autorizacion2Nombre?: string;
  autorizacion2Fecha?: string;
  activos: Array<{
    id: string;
    numeroActivoJde?: string;
    etiqueta?: string;
    costoOriginal?: string;
    valorEnLibros?: string;
    valorVenta?: string;
    motivoBaja?: string;
  }>;
  documentos: Array<{
    tipoDocumento: string;
    numeroDocumento?: string;
    detalle?: string;
  }>;
};

function revalidarDescarte(id?: string) {
  revalidatePath("/panel/solicitudes");
  revalidatePath("/panel/solicitudes/descarte");
  revalidatePath("/panel/descarte");

  if (id) {
    revalidatePath(`/panel/solicitudes/descarte/${id}`);
    revalidatePath(`/panel/descarte/${id}`);
  }
}

function montoAf02(valor: string | undefined, etiqueta: string) {
  const limpio = (valor ?? "").trim();

  if (!limpio) return { valor: null as number | null };

  const numero = parsearNumero(limpio);

  if (
    numero === null ||
    !Number.isFinite(numero) ||
    numero < 0 ||
    numero > COSTO_MAXIMO
  ) {
    return { error: `${etiqueta} no es un monto válido.` };
  }

  return { valor: numero };
}

export async function revisarSolicitudDescarte(
  id: string,
  decision: "aprobada" | "devuelta" | "rechazada",
  comentario: string
): Promise<EstadoAccion> {
  const admin = await exigirAdmin();
  if (!admin) return { ok: false, error: "No autorizado." };
  if (!id) return { ok: false, error: "Solicitud inválida." };

  if (!["aprobada", "devuelta", "rechazada"].includes(decision)) {
    return { ok: false, error: "Decisión de revisión inválida." };
  }

  const comentarioLimpio = comentario.trim();

  if (comentarioLimpio.length > COMENTARIO_DESCARTE_MAXIMO) {
    return {
      ok: false,
      error: `El comentario no puede superar ${COMENTARIO_DESCARTE_MAXIMO} caracteres.`,
    };
  }

  if (decision !== "aprobada" && comentarioLimpio.length < 5) {
    return {
      ok: false,
      error: "Escribe un comentario de al menos 5 caracteres.",
    };
  }

  try {
    const supabase = createAdminClient();
    const { error } = await supabase.rpc("revisar_solicitud_descarte", {
      p_solicitud_id: id,
      p_admin_id: admin.id,
      p_decision: decision,
      p_datos: { comentario_admin: comentarioLimpio || null },
    });

    if (error) return { ok: false, error: error.message };

    revalidarDescarte(id);
    return {
      ok: true,
      mensaje:
        decision === "aprobada"
          ? "Solicitud aprobada."
          : decision === "devuelta"
            ? "Solicitud devuelta al solicitante."
            : "Solicitud rechazada.",
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo revisar la solicitud.",
    };
  }
}

export async function actualizarAf02Descarte(
  id: string,
  datos: DatosAf02Descarte
): Promise<EstadoAccion> {
  const admin = await exigirAdmin();
  if (!admin) return { ok: false, error: "No autorizado." };
  if (!id) return { ok: false, error: "Solicitud inválida." };

  const solicitadoPor = (datos.solicitadoPor ?? "").trim();
  const fechaSolicitud = (datos.fechaSolicitud ?? "").trim();
  const autorizacion1Nombre = (datos.autorizacion1Nombre ?? "").trim();
  const autorizacion1Fecha = (datos.autorizacion1Fecha ?? "").trim();
  const autorizacion2Nombre = (datos.autorizacion2Nombre ?? "").trim();
  const autorizacion2Fecha = (datos.autorizacion2Fecha ?? "").trim();

  if (solicitadoPor.length > SOLICITADO_POR_MAXIMO) {
    return {
      ok: false,
      error: `El nombre de quien solicita no puede superar ${SOLICITADO_POR_MAXIMO} caracteres.`,
    };
  }

  if (fechaSolicitud && !esFechaISO(fechaSolicitud)) {
    return { ok: false, error: "La fecha de solicitud no es válida." };
  }

  if (autorizacion1Nombre.length > AUTORIZACION_NOMBRE_MAXIMO) {
    return {
      ok: false,
      error: `El nombre de la autorización 1 no puede superar ${AUTORIZACION_NOMBRE_MAXIMO} caracteres.`,
    };
  }

  if (autorizacion1Fecha && !esFechaISO(autorizacion1Fecha)) {
    return { ok: false, error: "La fecha de la autorización 1 no es válida." };
  }

  if (autorizacion2Nombre.length > AUTORIZACION_NOMBRE_MAXIMO) {
    return {
      ok: false,
      error: `El nombre de la autorización 2 no puede superar ${AUTORIZACION_NOMBRE_MAXIMO} caracteres.`,
    };
  }

  if (autorizacion2Fecha && !esFechaISO(autorizacion2Fecha)) {
    return { ok: false, error: "La fecha de la autorización 2 no es válida." };
  }

  if (!Array.isArray(datos.activos)) {
    return { ok: false, error: "Los activos del AF-02 no son válidos." };
  }

  const activos: Array<Record<string, unknown>> = [];

  for (const activo of datos.activos) {
    const activoId = (activo.id ?? "").trim();

    if (!activoId) {
      return { ok: false, error: "Hay un activo sin identificador." };
    }

    const numeroActivo = (activo.numeroActivoJde ?? "").trim();
    const etiqueta = (activo.etiqueta ?? "").trim();
    const motivo = (activo.motivoBaja ?? "").trim();

    if (numeroActivo.length > NUMERO_ACTIVO_MAXIMO) {
      return {
        ok: false,
        error: `El número de activo no puede superar ${NUMERO_ACTIVO_MAXIMO} caracteres.`,
      };
    }

    if (etiqueta.length > ETIQUETA_MAXIMA) {
      return {
        ok: false,
        error: `La etiqueta no puede superar ${ETIQUETA_MAXIMA} caracteres.`,
      };
    }

    if (motivo.length > MOTIVO_BAJA_MAXIMO) {
      return {
        ok: false,
        error: `El motivo del activo no puede superar ${MOTIVO_BAJA_MAXIMO} caracteres.`,
      };
    }

    const costo = montoAf02(activo.costoOriginal, "El costo original");
    if (costo.error) return { ok: false, error: costo.error };

    const libros = montoAf02(activo.valorEnLibros, "El valor en libros");
    if (libros.error) return { ok: false, error: libros.error };

    const venta = montoAf02(activo.valorVenta, "El valor de venta");
    if (venta.error) return { ok: false, error: venta.error };

    activos.push({
      id: activoId,
      numero_activo_jde: numeroActivo || null,
      etiqueta: etiqueta || null,
      costo_original: costo.valor,
      valor_en_libros: libros.valor,
      valor_venta: venta.valor,
      motivo_baja: motivo || null,
    });
  }

  const documentos: Array<{
    tipo_documento: string;
    numero_documento: string | null;
    detalle: string | null;
  }> = [];

  for (const documento of datos.documentos ?? []) {
    const tipo = (documento.tipoDocumento ?? "").trim();
    const numero = (documento.numeroDocumento ?? "").trim();
    const detalle = (documento.detalle ?? "").trim();

    if (!tipo && !numero && !detalle) continue;

    if (tipo.length < 2 || tipo.length > DOCUMENTO_TIPO_MAXIMO) {
      return {
        ok: false,
        error: `El tipo de documento debe tener entre 2 y ${DOCUMENTO_TIPO_MAXIMO} caracteres.`,
      };
    }

    if (numero.length > DOCUMENTO_NUMERO_MAXIMO) {
      return {
        ok: false,
        error: `El número de documento no puede superar ${DOCUMENTO_NUMERO_MAXIMO} caracteres.`,
      };
    }

    if (detalle.length > DOCUMENTO_DETALLE_MAXIMO) {
      return {
        ok: false,
        error: `El detalle del documento no puede superar ${DOCUMENTO_DETALLE_MAXIMO} caracteres.`,
      };
    }

    documentos.push({
      tipo_documento: tipo,
      numero_documento: numero || null,
      detalle: detalle || null,
    });
  }

  if (documentos.length > MAX_DOCUMENTOS) {
    return {
      ok: false,
      error: `Una solicitud no puede tener más de ${MAX_DOCUMENTOS} documentos.`,
    };
  }

  try {
    const supabase = createAdminClient();
    const { error } = await supabase.rpc("actualizar_af02_descarte", {
      p_solicitud_id: id,
      p_admin_id: admin.id,
      p_datos: {
        solicitado_por: solicitadoPor || null,
        fecha_solicitud: fechaSolicitud || null,
        autorizacion_1_nombre: autorizacion1Nombre || null,
        autorizacion_1_fecha: autorizacion1Fecha || null,
        autorizacion_2_nombre: autorizacion2Nombre || null,
        autorizacion_2_fecha: autorizacion2Fecha || null,
      },
      p_activos: activos,
      p_documentos: documentos,
    });

    if (error) return { ok: false, error: error.message };

    revalidarDescarte(id);
    return { ok: true, mensaje: "Datos del AF-02 guardados." };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudieron guardar los datos del AF-02.",
    };
  }
}
