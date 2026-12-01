"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { getPerfilActual } from "@/lib/auth";
import {
  CANTIDAD_MAXIMA,
  CANTIDAD_MINIMA,
  JUSTIFICACION_MAXIMA,
  JUSTIFICACION_MINIMA,
  MAX_LINEAS,
  NOMBRE_ITEM_MAXIMO,
  PROVEEDOR_MAXIMO,
  UNIDAD_MAXIMA,
  normalizarComparacion,
} from "@/lib/compras";
import { leerTexto } from "@/lib/formularios";
import { notificarSolicitudCreada } from "@/lib/notificaciones-compra";
import { createAdminClient } from "@/lib/supabase/admin";
import type { EstadoAccion } from "@/lib/types";

type LineaEntrada = {
  item_id: string | null;
  nombre?: string;
  cantidad: number;
  unidad: string | null;
  proveedor: string | null;
};

export type ResultadoSolicitud = EstadoAccion & { id?: string };

/** Usuarios y administradores pueden crear solicitudes de compra. */
async function exigirSolicitante() {
  const perfil = await getPerfilActual();

  if (
    !perfil ||
    !perfil.activo ||
    (perfil.rol !== "usuario" && perfil.rol !== "admin")
  ) {
    return null;
  }

  return perfil;
}

function leerLineas(formData: FormData) {
  const items = formData.getAll("item_id").map((valor) => String(valor).trim());
  const nombres = formData.getAll("nombre").map((valor) => String(valor).trim());
  const cantidades = formData
    .getAll("cantidad")
    .map((valor) => Number(String(valor).replace(",", ".")));
  const unidades = formData
    .getAll("unidad")
    .map((valor) => String(valor).trim());
  const proveedores = formData
    .getAll("proveedor")
    .map((valor) => String(valor).trim());

  if (
    items.length !== cantidades.length ||
    items.length !== nombres.length ||
    items.length !== unidades.length ||
    items.length !== proveedores.length
  ) {
    return { error: "Las líneas de la solicitud están incompletas." };
  }

  if (items.length === 0) {
    return { error: "Agrega al menos un ítem a la solicitud." };
  }

  if (items.length > MAX_LINEAS) {
    return { error: `Una solicitud no puede tener más de ${MAX_LINEAS} ítems.` };
  }

  const vistos = new Set<string>();
  const lineas: LineaEntrada[] = [];

  for (let indice = 0; indice < items.length; indice += 1) {
    const itemId = items[indice];
    const nombre = nombres[indice];
    const cantidad = cantidades[indice];
    const unidad = unidades[indice] || null;
    const proveedor = proveedores[indice] || null;

    if (!nombre) {
      return {
        error: "Selecciona un ítem o escribe su nombre en cada línea.",
      };
    }

    if (unidad && unidad.length > UNIDAD_MAXIMA) {
      return {
        error: `La unidad no puede superar ${UNIDAD_MAXIMA} caracteres.`,
      };
    }

    if (proveedor && proveedor.length > PROVEEDOR_MAXIMO) {
      return {
        error: `El proveedor no puede superar ${PROVEEDOR_MAXIMO} caracteres.`,
      };
    }

    if (nombre.length < 2) {
      return { error: "El nombre del ítem debe tener al menos 2 caracteres." };
    }

    if (nombre.length > NOMBRE_ITEM_MAXIMO) {
      return {
        error: `El nombre del ítem no puede superar ${NOMBRE_ITEM_MAXIMO} caracteres.`,
      };
    }

    const clave = normalizarComparacion(nombre);

    if (vistos.has(clave)) {
      return { error: "No puedes repetir el mismo ítem en una solicitud." };
    }

    if (
      !Number.isInteger(cantidad) ||
      cantidad < CANTIDAD_MINIMA ||
      cantidad > CANTIDAD_MAXIMA
    ) {
      return {
        error: `La cantidad debe ser un número entero entre ${CANTIDAD_MINIMA} y ${CANTIDAD_MAXIMA}.`,
      };
    }

    vistos.add(clave);
    lineas.push(
      itemId
        ? { item_id: itemId, cantidad, unidad, proveedor }
        : { item_id: null, nombre, cantidad, unidad, proveedor }
    );
  }

  return { lineas };
}

function validarJustificacion(valor: string) {
  const justificacion = valor.trim();

  if (justificacion.length < JUSTIFICACION_MINIMA) {
    return {
      error: `La justificación debe tener al menos ${JUSTIFICACION_MINIMA} caracteres.`,
    };
  }

  if (justificacion.length > JUSTIFICACION_MAXIMA) {
    return {
      error: `La justificación no puede superar ${JUSTIFICACION_MAXIMA} caracteres.`,
    };
  }

  return { justificacion };
}

function revalidar(id?: string) {
  revalidatePath("/panel/compras");
  revalidatePath("/panel/solicitudes");

  if (id) revalidatePath(`/panel/compras/${id}`);
}

export async function crearSolicitudCompra(
  _estado: EstadoAccion,
  formData: FormData
): Promise<ResultadoSolicitud> {
  const perfil = await exigirSolicitante();
  if (!perfil) return { ok: false, error: "No autorizado." };

  const laboratorioId = leerTexto(formData, "laboratorio_id");
  const justificacion = validarJustificacion(
    leerTexto(formData, "justificacion")
  );
  const lineas = leerLineas(formData);

  if (!laboratorioId) {
    return { ok: false, error: "Selecciona un laboratorio." };
  }

  if (justificacion.error) return { ok: false, error: justificacion.error };
  if (lineas.error) return { ok: false, error: lineas.error };

  let creada: { id: string; codigo: string } | null = null;

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase.rpc("crear_solicitud_compra", {
      p_solicitante_id: perfil.id,
      p_laboratorio_id: laboratorioId,
      p_justificacion: justificacion.justificacion,
      p_lineas: lineas.lineas,
    });

    if (error) return { ok: false, error: error.message };

    creada = Array.isArray(data)
      ? ((data[0] as { id: string; codigo: string } | undefined) ?? null)
      : ((data as { id: string; codigo: string } | null) ?? null);
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo crear la solicitud.",
    };
  }

  if (!creada) {
    return { ok: false, error: "No se pudo crear la solicitud." };
  }

  revalidar(creada.id);

  // La respuesta sale de inmediato; el correo se envía después.
  after(() => notificarSolicitudCreada(creada.id));

  return {
    ok: true,
    mensaje: `Solicitud ${creada.codigo} creada.`,
    id: creada.id,
  };
}

export async function actualizarSolicitudCompra(
  _estado: EstadoAccion,
  formData: FormData
): Promise<ResultadoSolicitud> {
  const perfil = await exigirSolicitante();
  if (!perfil) return { ok: false, error: "No autorizado." };

  const id = leerTexto(formData, "id");
  const laboratorioId = leerTexto(formData, "laboratorio_id");
  const justificacion = validarJustificacion(
    leerTexto(formData, "justificacion")
  );
  const lineas = leerLineas(formData);

  if (!id) return { ok: false, error: "Solicitud inválida." };
  if (!laboratorioId) {
    return { ok: false, error: "Selecciona un laboratorio." };
  }
  if (justificacion.error) return { ok: false, error: justificacion.error };
  if (lineas.error) return { ok: false, error: lineas.error };

  try {
    const supabase = createAdminClient();
    const { error } = await supabase.rpc("actualizar_solicitud_compra", {
      p_solicitud_id: id,
      p_solicitante_id: perfil.id,
      p_laboratorio_id: laboratorioId,
      p_justificacion: justificacion.justificacion,
      p_lineas: lineas.lineas,
    });

    if (error) return { ok: false, error: error.message };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo actualizar la solicitud.",
    };
  }

  revalidar(id);
  return {
    ok: true,
    mensaje: "Solicitud actualizada.",
    id,
  };
}

export async function cancelarSolicitudCompra(
  id: string
): Promise<EstadoAccion> {
  const perfil = await exigirSolicitante();
  if (!perfil) return { ok: false, error: "No autorizado." };
  if (!id) return { ok: false, error: "Solicitud inválida." };

  try {
    const supabase = createAdminClient();
    const { data: actual, error: lecturaError } = await supabase
      .from("solicitudes_compra")
      .select("id, estado, solicitante_id")
      .eq("id", id)
      .maybeSingle();

    if (lecturaError) return { ok: false, error: lecturaError.message };
    if (!actual || actual.solicitante_id !== perfil.id) {
      return { ok: false, error: "La solicitud no existe o no te pertenece." };
    }

    if (actual.estado !== "pendiente" && actual.estado !== "devuelta") {
      return {
        ok: false,
        error: "Solo puedes cancelar solicitudes pendientes o devueltas.",
      };
    }

    const { error } = await supabase
      .from("solicitudes_compra")
      .update({
        estado: "cancelada",
        actualizado_en: new Date().toISOString(),
      })
      .eq("id", id);

    if (error) return { ok: false, error: error.message };

    revalidar(id);
    return { ok: true, mensaje: "Solicitud cancelada." };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo cancelar la solicitud.",
    };
  }
}
