"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getPerfilActual } from "@/lib/auth";
import {
  CATEGORIAS,
  ESTADOS_RESPUESTA,
  MAX_COMPUTADORAS,
  TRIMESTRES,
  anioValido,
  inicioTrimestre,
  semanaValida,
  sumarDias,
  type Categoria,
  type EstadoRespuesta,
  type Trimestre,
} from "@/lib/computo";
import { leerTexto } from "@/lib/formularios";
import { createAdminClient } from "@/lib/supabase/admin";
import type { EstadoAccion } from "@/lib/types";

async function exigirChecklist() {
  const perfil = await getPerfilActual();

  if (!perfil || !perfil.activo || perfil.rol !== "checklist") {
    return null;
  }

  return perfil;
}

function revalidar(auditoriaId?: string) {
  revalidatePath("/panel/auditorias/computo");

  if (auditoriaId) {
    revalidatePath(`/panel/auditorias/computo/${auditoriaId}`);
  }
}

type SiguienteOrden = { ok: true; orden: number } | { ok: false; error: string };

/** Siguiente posición libre dentro de una categoría del checklist. */
async function siguienteOrden(
  supabase: ReturnType<typeof createAdminClient>,
  categoria: Categoria
): Promise<SiguienteOrden> {
  const { data, error } = await supabase
    .from("checklist_items")
    .select("orden")
    .eq("categoria", categoria)
    .order("orden", { ascending: false })
    .limit(1);

  if (error) return { ok: false, error: error.message };

  return { ok: true, orden: (data?.[0]?.orden ?? 0) + 1 };
}

export async function crearLaboratorio(
  _estado: EstadoAccion,
  formData: FormData
): Promise<EstadoAccion> {
  const perfil = await exigirChecklist();
  if (!perfil) return { ok: false, error: "No autorizado." };

  const codigo = leerTexto(formData, "codigo");
  const nombre = leerTexto(formData, "nombre");
  const ubicacion = leerTexto(formData, "ubicacion");
  const cantidadTexto = leerTexto(formData, "cantidad");
  const cantidad = Number.parseInt(cantidadTexto || "0", 10);
  const prefijo =
    (leerTexto(formData, "prefijo") || "PC")
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, "")
      .slice(0, 6) || "PC";

  if (!codigo) return { ok: false, error: "Escribe el código del laboratorio." };
  if (nombre.length < 3) {
    return { ok: false, error: "Escribe el nombre del laboratorio." };
  }
  if (
    !Number.isInteger(cantidad) ||
    cantidad < 1 ||
    cantidad > MAX_COMPUTADORAS
  ) {
    return {
      ok: false,
      error: `Indica un número de computadoras entre 1 y ${MAX_COMPUTADORAS}.`,
    };
  }

  try {
    const supabase = createAdminClient();

    const { data: creado, error } = await supabase
      .from("labs_computo")
      .insert({
        codigo,
        nombre,
        ubicacion: ubicacion || null,
        creado_por: perfil.id,
      })
      .select("id")
      .single();

    if (error || !creado) {
      return {
        ok: false,
        error:
          error?.code === "23505"
            ? "Ese código de laboratorio ya existe."
            : (error?.message ?? "No se pudo crear el laboratorio."),
      };
    }

    const ancho = Math.max(2, String(cantidad).length);
    const computadoras = Array.from({ length: cantidad }, (_, indice) => ({
      laboratorio_id: creado.id,
      codigo: `${prefijo}-${String(indice + 1).padStart(ancho, "0")}`,
      nombre: `Equipo ${indice + 1}`,
      orden: indice + 1,
      creado_por: perfil.id,
    }));

    const { error: compsError } = await supabase
      .from("computadoras")
      .insert(computadoras);

    if (compsError) {
      await supabase.from("labs_computo").delete().eq("id", creado.id);
      return { ok: false, error: compsError.message };
    }

    revalidar();
    return {
      ok: true,
      mensaje: `Laboratorio ${codigo} creado con ${cantidad} computadora(s).`,
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo crear el laboratorio.",
    };
  }
}

export async function cambiarActivoLaboratorio(
  id: string,
  activo: boolean
): Promise<EstadoAccion> {
  const perfil = await exigirChecklist();
  if (!perfil) return { ok: false, error: "No autorizado." };

  try {
    const supabase = createAdminClient();
    const { error } = await supabase
      .from("labs_computo")
      .update({ activo })
      .eq("id", id);

    if (error) return { ok: false, error: error.message };

    revalidar();
    return {
      ok: true,
      mensaje: activo ? "Laboratorio activado." : "Laboratorio desactivado.",
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo cambiar el laboratorio.",
    };
  }
}

export async function crearComputadora(
  _estado: EstadoAccion,
  formData: FormData
): Promise<EstadoAccion> {
  const perfil = await exigirChecklist();
  if (!perfil) return { ok: false, error: "No autorizado." };

  const laboratorioId = leerTexto(formData, "laboratorio_id");
  const codigo = leerTexto(formData, "codigo");
  const nombre = leerTexto(formData, "nombre");
  const ordenTexto = leerTexto(formData, "orden");
  const orden = Number.parseInt(ordenTexto || "0", 10);

  if (!laboratorioId) {
    return { ok: false, error: "Selecciona un laboratorio." };
  }

  if (!codigo) return { ok: false, error: "Escribe el código de la computadora." };

  try {
    const supabase = createAdminClient();

    const { data: laboratorio } = await supabase
      .from("labs_computo")
      .select("id")
      .eq("id", laboratorioId)
      .maybeSingle();

    if (!laboratorio) {
      return { ok: false, error: "El laboratorio no existe." };
    }

    const { error } = await supabase.from("computadoras").insert({
      laboratorio_id: laboratorioId,
      codigo,
      nombre: nombre || null,
      orden: Number.isFinite(orden) ? orden : 0,
      creado_por: perfil.id,
    });

    if (error) {
      return {
        ok: false,
        error:
          error.code === "23505"
            ? "Ese código ya existe en el laboratorio."
            : error.message,
      };
    }

    revalidar();
    revalidatePath(`/panel/auditorias/computo/laboratorios/${laboratorioId}`);
    return { ok: true, mensaje: `Computadora ${codigo} creada.` };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo crear la computadora.",
    };
  }
}

export async function cambiarActivoComputadora(
  id: string,
  activo: boolean
): Promise<EstadoAccion> {
  const perfil = await exigirChecklist();
  if (!perfil) return { ok: false, error: "No autorizado." };

  try {
    const supabase = createAdminClient();
    const { error } = await supabase
      .from("computadoras")
      .update({ activo })
      .eq("id", id);

    if (error) return { ok: false, error: error.message };

    revalidar();
    return {
      ok: true,
      mensaje: activo ? "Computadora activada." : "Computadora desactivada.",
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo cambiar la computadora.",
    };
  }
}

export async function crearItem(
  _estado: EstadoAccion,
  formData: FormData
): Promise<EstadoAccion> {
  const perfil = await exigirChecklist();
  if (!perfil) return { ok: false, error: "No autorizado." };

  const nombre = leerTexto(formData, "nombre");
  const categoria = leerTexto(formData, "categoria") as Categoria;

  if (nombre.length < 2) {
    return { ok: false, error: "Escribe el nombre del ítem." };
  }

  if (!CATEGORIAS.includes(categoria)) {
    return { ok: false, error: "Selecciona Hardware o Software." };
  }

  try {
    const supabase = createAdminClient();

    // El orden ya no se escribe a mano: el ítem nuevo entra al final de su
    // bloque y se reordena con las flechas del listado.
    const siguiente = await siguienteOrden(supabase, categoria);
    if (!siguiente.ok) return { ok: false, error: siguiente.error };

    const { error } = await supabase.from("checklist_items").insert({
      nombre,
      categoria,
      orden: siguiente.orden,
      creado_por: perfil.id,
    });

    if (error) return { ok: false, error: error.message };

    revalidar();
    return { ok: true, mensaje: `Ítem "${nombre}" creado.` };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error ? error.message : "No se pudo crear el ítem.",
    };
  }
}

export async function cambiarActivoItem(
  id: string,
  activo: boolean
): Promise<EstadoAccion> {
  const perfil = await exigirChecklist();
  if (!perfil) return { ok: false, error: "No autorizado." };

  try {
    const supabase = createAdminClient();
    const { error } = await supabase
      .from("checklist_items")
      .update({ activo })
      .eq("id", id);

    if (error) return { ok: false, error: error.message };

    revalidar();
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

export async function eliminarLaboratorio(id: string): Promise<EstadoAccion> {
  const perfil = await exigirChecklist();
  if (!perfil) return { ok: false, error: "No autorizado." };
  if (!id) return { ok: false, error: "Laboratorio inválido." };

  try {
    const supabase = createAdminClient();

    // Las auditorías tienen FK `on delete restrict`: se eliminan primero y sus
    // equipos y respuestas caen en cascada. Luego el laboratorio borra sus
    // computadoras en cascada.
    const { error: auditoriasError } = await supabase
      .from("auditorias_computo")
      .delete()
      .eq("laboratorio_id", id);

    if (auditoriasError) {
      return { ok: false, error: auditoriasError.message };
    }

    const { data: eliminado, error } = await supabase
      .from("labs_computo")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) return { ok: false, error: error.message };
    if (!eliminado) {
      return { ok: false, error: "El laboratorio ya no existe." };
    }

    revalidar();
    return {
      ok: true,
      mensaje: "Laboratorio eliminado con sus computadoras y semanas.",
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo eliminar el laboratorio.",
    };
  }
}

export async function eliminarComputadora(id: string): Promise<EstadoAccion> {
  const perfil = await exigirChecklist();
  if (!perfil) return { ok: false, error: "No autorizado." };
  if (!id) return { ok: false, error: "Computadora inválida." };

  try {
    const supabase = createAdminClient();
    const { data: eliminada, error } = await supabase
      .from("computadoras")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) return { ok: false, error: error.message };
    if (!eliminada) {
      return { ok: false, error: "La computadora ya no existe." };
    }

    revalidar();
    return { ok: true, mensaje: "Computadora eliminada." };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo eliminar la computadora.",
    };
  }
}

export async function eliminarItem(id: string): Promise<EstadoAccion> {
  const perfil = await exigirChecklist();
  if (!perfil) return { ok: false, error: "No autorizado." };
  if (!id) return { ok: false, error: "Ítem inválido." };

  try {
    const supabase = createAdminClient();
    const { data: eliminado, error } = await supabase
      .from("checklist_items")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) return { ok: false, error: error.message };
    if (!eliminado) return { ok: false, error: "El ítem ya no existe." };

    revalidar();
    return { ok: true, mensaje: "Ítem eliminado." };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo eliminar el ítem.",
    };
  }
}

export async function actualizarLaboratorio(
  id: string,
  datos: { codigo: string; nombre: string; ubicacion: string }
): Promise<EstadoAccion> {
  const perfil = await exigirChecklist();
  if (!perfil) return { ok: false, error: "No autorizado." };
  if (!id) return { ok: false, error: "Laboratorio inválido." };

  const codigo = datos.codigo.trim();
  const nombre = datos.nombre.trim();
  const ubicacion = datos.ubicacion.trim();

  if (!codigo) return { ok: false, error: "Escribe el código del laboratorio." };
  if (nombre.length < 3) {
    return { ok: false, error: "Escribe el nombre del laboratorio." };
  }

  try {
    const supabase = createAdminClient();
    const { data: actualizado, error } = await supabase
      .from("labs_computo")
      .update({
        codigo,
        nombre,
        ubicacion: ubicacion || null,
      })
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) {
      return {
        ok: false,
        error:
          error.code === "23505"
            ? "Ese código de laboratorio ya existe."
            : error.message,
      };
    }

    if (!actualizado) {
      return { ok: false, error: "El laboratorio ya no existe." };
    }

    revalidar();
    revalidatePath(`/panel/auditorias/computo/laboratorios/${id}`);
    return { ok: true, mensaje: "Laboratorio actualizado." };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo actualizar el laboratorio.",
    };
  }
}

export async function actualizarComputadora(
  id: string,
  laboratorioId: string,
  datos: { codigo: string; nombre: string; orden: number }
): Promise<EstadoAccion> {
  const perfil = await exigirChecklist();
  if (!perfil) return { ok: false, error: "No autorizado." };
  if (!id) return { ok: false, error: "Computadora inválida." };

  const codigo = datos.codigo.trim();
  const nombre = datos.nombre.trim();

  if (!codigo) {
    return { ok: false, error: "Escribe el código de la computadora." };
  }

  try {
    const supabase = createAdminClient();
    const { data: actualizada, error } = await supabase
      .from("computadoras")
      .update({
        codigo,
        nombre: nombre || null,
        orden: Number.isFinite(datos.orden) ? datos.orden : 0,
      })
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) {
      return {
        ok: false,
        error:
          error.code === "23505"
            ? "Ese código ya existe en el laboratorio."
            : error.message,
      };
    }

    if (!actualizada) {
      return { ok: false, error: "La computadora ya no existe." };
    }

    revalidar();
    revalidatePath(`/panel/auditorias/computo/laboratorios/${laboratorioId}`);
    return { ok: true, mensaje: "Computadora actualizada." };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo actualizar la computadora.",
    };
  }
}

export async function actualizarItem(
  id: string,
  datos: { nombre: string; categoria: string }
): Promise<EstadoAccion> {
  const perfil = await exigirChecklist();
  if (!perfil) return { ok: false, error: "No autorizado." };
  if (!id) return { ok: false, error: "Ítem inválido." };

  const nombre = datos.nombre.trim();
  const categoria = datos.categoria as Categoria;

  if (nombre.length < 2) {
    return { ok: false, error: "Escribe el nombre del ítem." };
  }

  if (!CATEGORIAS.includes(categoria)) {
    return { ok: false, error: "Selecciona Hardware o Software." };
  }

  try {
    const supabase = createAdminClient();

    const { data: anterior } = await supabase
      .from("checklist_items")
      .select("categoria")
      .eq("id", id)
      .maybeSingle();

    if (!anterior) return { ok: false, error: "El ítem ya no existe." };

    const cambios: { nombre: string; categoria: Categoria; orden?: number } = {
      nombre,
      categoria,
    };

    // Si cambia de bloque, va al final de la nueva categoría para no chocar
    // con el orden que traía de la anterior.
    if (anterior.categoria !== categoria) {
      const siguiente = await siguienteOrden(supabase, categoria);
      if (!siguiente.ok) return { ok: false, error: siguiente.error };

      cambios.orden = siguiente.orden;
    }

    const { data: actualizado, error } = await supabase
      .from("checklist_items")
      .update(cambios)
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) return { ok: false, error: error.message };
    if (!actualizado) return { ok: false, error: "El ítem ya no existe." };

    revalidar();
    return { ok: true, mensaje: "Ítem actualizado." };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo actualizar el ítem.",
    };
  }
}

/**
 * Sube o baja un ítem dentro de su categoría. Recalcula el orden de todo el
 * bloque para que las flechas respeten el orden visible aunque haya huecos o
 * duplicados en los datos anteriores.
 */
export async function moverItem(
  id: string,
  direccion: "arriba" | "abajo"
): Promise<EstadoAccion> {
  const perfil = await exigirChecklist();
  if (!perfil) return { ok: false, error: "No autorizado." };
  if (!id) return { ok: false, error: "Ítem inválido." };
  if (direccion !== "arriba" && direccion !== "abajo") {
    return { ok: false, error: "Dirección inválida." };
  }

  try {
    const supabase = createAdminClient();

    const { data: item } = await supabase
      .from("checklist_items")
      .select("categoria")
      .eq("id", id)
      .maybeSingle();

    if (!item) return { ok: false, error: "El ítem ya no existe." };

    const { data: hermanos, error } = await supabase
      .from("checklist_items")
      .select("id, nombre, orden")
      .eq("categoria", item.categoria)
      .order("orden")
      .order("nombre");

    if (error) return { ok: false, error: error.message };

    const lista = hermanos ?? [];
    const indice = lista.findIndex((hermano) => hermano.id === id);

    if (indice < 0) return { ok: false, error: "El ítem ya no existe." };

    const destino = direccion === "arriba" ? indice - 1 : indice + 1;
    if (destino < 0 || destino >= lista.length) {
      return { ok: true, mensaje: "El ítem ya está en ese extremo." };
    }

    [lista[indice], lista[destino]] = [lista[destino], lista[indice]];

    for (let posicion = 0; posicion < lista.length; posicion++) {
      const { error: errorOrden } = await supabase
        .from("checklist_items")
        .update({ orden: posicion + 1 })
        .eq("id", lista[posicion].id);

      if (errorOrden) return { ok: false, error: errorOrden.message };
    }

    revalidar();
    return { ok: true, mensaje: "Ítem movido." };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "No se pudo mover el ítem.",
    };
  }
}

type SolicitudSemana = {
  laboratorioId: string;
  trimestre: Trimestre;
  numeroSemana: number;
  anio: number | null;
};

type SolicitudSemanaValida = SolicitudSemana & { anio: number };

function leerSolicitudSemana(formData: FormData): SolicitudSemana {
  return {
    laboratorioId: leerTexto(formData, "laboratorio_id"),
    trimestre: leerTexto(formData, "trimestre") as Trimestre,
    numeroSemana: Number.parseInt(leerTexto(formData, "numero_semana"), 10),
    anio: anioValido(leerTexto(formData, "anio")),
  };
}

function solicitudValida(
  solicitud: SolicitudSemana
): solicitud is SolicitudSemanaValida {
  return (
    Boolean(solicitud.laboratorioId) &&
    TRIMESTRES.includes(solicitud.trimestre) &&
    semanaValida(solicitud.numeroSemana) &&
    solicitud.anio !== null
  );
}

/** Vuelve al asistente conservando lo que el usuario ya había elegido. */
function urlAsistente(solicitud: SolicitudSemana, mensaje?: string) {
  const params = new URLSearchParams({ vista: "auditorias" });
  if (solicitud.laboratorioId) params.set("lab", solicitud.laboratorioId);
  if (TRIMESTRES.includes(solicitud.trimestre)) {
    params.set("trimestre", solicitud.trimestre);
  }
  if (solicitud.anio !== null) params.set("anio", String(solicitud.anio));
  if (mensaje) params.set("error", mensaje);
  return `/panel/auditorias/computo?${params.toString()}`;
}

/**
 * Devuelve el id de la semana (existente o recién creada) o un mensaje de
 * error. No redirige: quien llama decide el destino.
 */
async function resolverSemana(
  supabase: ReturnType<typeof createAdminClient>,
  solicitud: SolicitudSemanaValida,
  auditorId: string,
  irAlDetalle: (id: string) => string
): Promise<{ destino?: string; error?: string }> {
  const { laboratorioId, trimestre, numeroSemana, anio } = solicitud;

  const { data: existente } = await supabase
    .from("auditorias_computo")
    .select("id")
    .eq("laboratorio_id", laboratorioId)
    .eq("anio", anio)
    .eq("trimestre", trimestre)
    .eq("numero_semana", numeroSemana)
    .maybeSingle();

  if (existente) return { destino: irAlDetalle(existente.id) };

  const [
    { data: laboratorio },
    { data: computadoras },
    { data: items },
    { data: ancla },
    { data: config },
  ] = await Promise.all([
    supabase
      .from("labs_computo")
      .select("id")
      .eq("id", laboratorioId)
      .eq("activo", true)
      .maybeSingle(),
    supabase
      .from("computadoras")
      .select("id")
      .eq("laboratorio_id", laboratorioId)
      .eq("activo", true),
    supabase.from("checklist_items").select("id").eq("activo", true),
    supabase
      .from("auditorias_computo")
      .select("semana_inicio")
      .eq("laboratorio_id", laboratorioId)
      .eq("anio", anio)
      .eq("trimestre", trimestre)
      .eq("numero_semana", 1)
      .maybeSingle(),
    supabase
      .from("trimestres_config")
      .select("fecha_inicio")
      .eq("anio", anio)
      .eq("trimestre", trimestre)
      .maybeSingle(),
  ]);

  if (!laboratorio) {
    return { error: "El laboratorio no existe o está inactivo." };
  }

  if (!computadoras || computadoras.length === 0) {
    return { error: "El laboratorio no tiene computadoras activas." };
  }

  if (!items || items.length === 0) {
    return { error: "No hay ítems de checklist activos." };
  }

  const inicio =
    ancla?.semana_inicio ??
    config?.fecha_inicio ??
    inicioTrimestre(trimestre, anio);
  const semanaInicio = sumarDias(inicio, (numeroSemana - 1) * 7);

  const { data: creada, error: errorInsert } = await supabase
    .from("auditorias_computo")
    .insert({
      laboratorio_id: laboratorioId,
      anio,
      trimestre,
      numero_semana: numeroSemana,
      semana_inicio: semanaInicio,
      auditor_id: auditorId,
      estado: "borrador",
    })
    .select("id")
    .single();

  if (errorInsert || !creada) {
    if (errorInsert?.code === "23505") {
      const { data: otra } = await supabase
        .from("auditorias_computo")
        .select("id")
        .eq("laboratorio_id", laboratorioId)
        .eq("anio", anio)
        .eq("trimestre", trimestre)
        .eq("numero_semana", numeroSemana)
        .maybeSingle();

      if (otra) return { destino: irAlDetalle(otra.id) };
      return { error: "Ya existe una semana con esa fecha." };
    }

    return { error: errorInsert?.message ?? "No se pudo crear la semana." };
  }

  revalidar(creada.id);
  return { destino: irAlDetalle(creada.id) };
}

/**
 * Abre la semana elegida en el asistente (laboratorio → trimestre → semana).
 *
 * Si la semana todavía no existe, crea solo la auditoría; equipos y respuestas
 * se guardan en una única revisión al abrir el detalle. Si ya existe, lleva a
 * su detalle. Así el checklist no necesita "generar" las diez semanas de golpe.
 */
export async function abrirSemana(formData: FormData) {
  const perfil = await exigirChecklist();

  const solicitud = leerSolicitudSemana(formData);
  const volver = (mensaje?: string) => urlAsistente(solicitud, mensaje);

  if (!perfil) {
    redirect(volver("No autorizado."));
  }

  if (!solicitudValida(solicitud)) {
    redirect(volver("Selecciona un laboratorio, un trimestre y una semana."));
  }

  const { laboratorioId, trimestre } = solicitud;

  const irAlDetalle = (id: string) =>
    `/panel/auditorias/computo/${id}?lab=${laboratorioId}&trimestre=${trimestre}`;

  let destino = "";
  let error = "";

  try {
    const supabase = createAdminClient();
    const resultado = await resolverSemana(
      supabase,
      solicitud,
      perfil.id,
      irAlDetalle
    );

    destino = resultado.destino ?? "";
    error = resultado.error ?? "";
  } catch (caught) {
    error =
      caught instanceof Error ? caught.message : "No se pudo abrir la semana.";
  }

  if (destino) {
    redirect(destino);
  }

  redirect(volver(error || "No se pudo abrir la semana."));
}

type EquipoEntrada = {
  computadoraId: string;
  observacionHardware: string;
  observacionSoftware: string;
};

type RespuestaEntrada = {
  computadoraId: string;
  itemId: string;
  estado: string;
};

async function guardarRevisionInterno(
  supabase: ReturnType<typeof createAdminClient>,
  auditoriaId: string,
  equipos: EquipoEntrada[],
  respuestas: RespuestaEntrada[],
  observaciones: string
): Promise<EstadoAccion> {
  const { data: auditoria } = await supabase
    .from("auditorias_computo")
    .select("estado, laboratorio_id")
    .eq("id", auditoriaId)
    .single();

  if (!auditoria) return { ok: false, error: "Auditoría no encontrada." };

  if (auditoria.estado === "completada") {
    return {
      ok: false,
      error: "La revisión está completada y ya no se puede editar.",
    };
  }

  const { data: computadoras } = await supabase
    .from("computadoras")
    .select("id")
    .eq("laboratorio_id", auditoria.laboratorio_id);

  const idsComputadoras = new Set(
    (computadoras ?? []).map((computadora) => computadora.id)
  );

  const filasEquipos = equipos.map((equipo) => {
    if (!idsComputadoras.has(equipo.computadoraId)) {
      throw new Error("Hay una computadora que no pertenece al laboratorio.");
    }

    return {
      auditoria_id: auditoriaId,
      computadora_id: equipo.computadoraId,
      observacion_hardware: equipo.observacionHardware.trim() || null,
      observacion_software: equipo.observacionSoftware.trim() || null,
    };
  });

  if (filasEquipos.length > 0) {
    const { error } = await supabase
      .from("auditoria_computo_equipos")
      .upsert(filasEquipos, {
        onConflict: "auditoria_id,computadora_id",
      });

    if (error) return { ok: false, error: error.message };
  }

  const filasRespuestas = [];

  for (const respuesta of respuestas) {
    if (!idsComputadoras.has(respuesta.computadoraId) || !respuesta.itemId) {
      return { ok: false, error: "Hay una respuesta inválida." };
    }

    if (!ESTADOS_RESPUESTA.includes(respuesta.estado as EstadoRespuesta)) {
      return { ok: false, error: "Hay un estado de ítem inválido." };
    }

    filasRespuestas.push({
      auditoria_id: auditoriaId,
      computadora_id: respuesta.computadoraId,
      item_id: respuesta.itemId,
      estado: respuesta.estado,
    });
  }

  // Guardamos todas las combinaciones computadora/ítem, incluso las que quedan
  // sin marcar (pendiente), para poder contar los problemas al completar.
  const clavesRecibidas = new Set(
    respuestas.map(
      (respuesta) => `${respuesta.computadoraId}:${respuesta.itemId}`
    )
  );

  const [{ data: items }, { data: computadorasActivas }] = await Promise.all([
    supabase.from("checklist_items").select("id").eq("activo", true),
    supabase
      .from("computadoras")
      .select("id")
      .eq("laboratorio_id", auditoria.laboratorio_id)
      .eq("activo", true),
  ]);

  for (const computadora of computadorasActivas ?? []) {
    for (const item of items ?? []) {
      if (!clavesRecibidas.has(`${computadora.id}:${item.id}`)) {
        filasRespuestas.push({
          auditoria_id: auditoriaId,
          computadora_id: computadora.id,
          item_id: item.id,
          estado: "pendiente",
        });
      }
    }
  }

  if (filasRespuestas.length > 0) {
    const { error } = await supabase
      .from("auditoria_computo_respuestas")
      .upsert(filasRespuestas, {
        onConflict: "auditoria_id,computadora_id,item_id",
      });

    if (error) return { ok: false, error: error.message };
  }

  const { error: obsError } = await supabase
    .from("auditorias_computo")
    .update({ observaciones: observaciones.trim() || null })
    .eq("id", auditoriaId);

  if (obsError) return { ok: false, error: obsError.message };

  return { ok: true, mensaje: "Revisión guardada." };
}

export async function guardarSemana(
  auditoriaId: string,
  equipos: EquipoEntrada[],
  respuestas: RespuestaEntrada[],
  observaciones: string
): Promise<EstadoAccion> {
  const perfil = await exigirChecklist();
  if (!perfil) return { ok: false, error: "No autorizado." };

  try {
    const supabase = createAdminClient();
    const resultado = await guardarRevisionInterno(
      supabase,
      auditoriaId,
      equipos,
      respuestas,
      observaciones
    );

    if (!resultado.ok) return resultado;

    revalidar(auditoriaId);
    return resultado;
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo guardar la revisión.",
    };
  }
}

export async function completarSemana(
  auditoriaId: string,
  equipos: EquipoEntrada[],
  respuestas: RespuestaEntrada[],
  observaciones: string
): Promise<EstadoAccion> {
  const perfil = await exigirChecklist();
  if (!perfil) return { ok: false, error: "No autorizado." };

  try {
    const supabase = createAdminClient();

    const guardado = await guardarRevisionInterno(
      supabase,
      auditoriaId,
      equipos,
      respuestas,
      observaciones
    );

    if (!guardado.ok) return guardado;

    const { data: auditoria } = await supabase
      .from("auditorias_computo")
      .select("laboratorio_id, estado")
      .eq("id", auditoriaId)
      .single();

    if (!auditoria || auditoria.estado === "completada") {
      return { ok: false, error: "La revisión no está disponible." };
    }

    const { data: computadoras } = await supabase
      .from("computadoras")
      .select("id")
      .eq("laboratorio_id", auditoria.laboratorio_id)
      .eq("activo", true);

    const { data: items } = await supabase
      .from("checklist_items")
      .select("id")
      .eq("activo", true);

    if (!computadoras || computadoras.length === 0) {
      return { ok: false, error: "No hay computadoras activas en el laboratorio." };
    }

    if (!items || items.length === 0) {
      return { ok: false, error: "No hay ítems activos." };
    }

    const { data: respuestasActuales } = await supabase
      .from("auditoria_computo_respuestas")
      .select("computadora_id, item_id, estado")
      .eq("auditoria_id", auditoriaId);

    const marcados = new Set(
      (respuestasActuales ?? [])
        .filter((respuesta) => respuesta.estado === "ok")
        .map(
          (respuesta) => `${respuesta.computadora_id}:${respuesta.item_id}`
        )
    );

    let problemas = 0;

    for (const computadora of computadoras) {
      for (const item of items) {
        if (!marcados.has(`${computadora.id}:${item.id}`)) {
          problemas += 1;
        }
      }
    }

    const { error } = await supabase
      .from("auditorias_computo")
      .update({
        estado: "completada",
        completado_en: new Date().toISOString(),
        problemas,
      })
      .eq("id", auditoriaId);

    if (error) return { ok: false, error: error.message };

    revalidar(auditoriaId);
    return {
      ok: true,
      mensaje:
        problemas === 0
          ? "Semana completada sin problemas."
          : `Semana completada con ${problemas} problema(s).`,
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo completar la semana.",
    };
  }
}

/**
 * Devuelve una semana cerrada por error al estado borrador. Se borra la marca
 * de cierre para que la próxima finalización registre una hora nueva.
 */
export async function reabrirSemana(auditoriaId: string): Promise<EstadoAccion> {
  const perfil = await exigirChecklist();
  if (!perfil) return { ok: false, error: "No autorizado." };
  if (!auditoriaId) return { ok: false, error: "Auditoría inválida." };

  try {
    const supabase = createAdminClient();
    const { data: auditoria } = await supabase
      .from("auditorias_computo")
      .select("estado")
      .eq("id", auditoriaId)
      .maybeSingle();

    if (!auditoria) return { ok: false, error: "Auditoría no encontrada." };

    if (auditoria.estado !== "completada") {
      return { ok: false, error: "La semana ya está abierta para edición." };
    }

    const { error } = await supabase
      .from("auditorias_computo")
      .update({
        estado: "borrador",
        completado_en: null,
        problemas: 0,
      })
      .eq("id", auditoriaId);

    if (error) return { ok: false, error: error.message };

    revalidar(auditoriaId);
    return { ok: true, mensaje: "Semana reabierta para edición." };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo reabrir la semana.",
    };
  }
}
