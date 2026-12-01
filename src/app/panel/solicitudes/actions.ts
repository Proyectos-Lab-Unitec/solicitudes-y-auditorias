"use server";

import { revalidatePath } from "next/cache";
import { getPerfilActual } from "@/lib/auth";
import {
  CATEGORIA_MAXIMA,
  DESCRIPCION_ITEM_MAXIMO,
  NOMBRE_ITEM_MAXIMO,
  PROVEEDOR_MAXIMO,
  UNIDAD_MAXIMA,
  esCorreo,
} from "@/lib/compras";
import { leerTexto } from "@/lib/formularios";
import { enviarSolicitudManual } from "@/lib/notificaciones-compra";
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

export async function enviarSolicitudCorreo(
  _estado: EstadoAccion,
  formData: FormData
): Promise<EstadoAccion> {
  const admin = await exigirAdmin();
  if (!admin) return { ok: false, error: "No autorizado." };

  const id = leerTexto(formData, "id");
  const correo = leerTexto(formData, "correo").toLowerCase();

  if (!id) return { ok: false, error: "Solicitud inválida." };
  if (!esCorreo(correo)) {
    return { ok: false, error: "Escribe un correo válido." };
  }

  const resultado = await enviarSolicitudManual(id, correo);

  if (resultado.ok) revalidarSolicitudes(id);

  return resultado;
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
