"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  calcularSeguridad,
  CATEGORIAS_SEGURIDAD,
  esFechaISO,
  EVALUACIONES_SEGURIDAD,
  type CategoriaSeguridad,
  type EvaluacionSeguridad,
} from "@/lib/auditorias";
import { getPerfilActual } from "@/lib/auth";
import { leerTexto } from "@/lib/formularios";
import { createAdminClient } from "@/lib/supabase/admin";
import type { EstadoAccion } from "@/lib/types";

export type ResultadoAuditoriaSeguridad = EstadoAccion & { id?: string };

async function exigirAdmin() {
  const perfil = await getPerfilActual();
  if (!perfil || !perfil.activo || perfil.rol !== "admin") return null;
  return perfil;
}

async function exigirEditor() {
  const perfil = await getPerfilActual();
  if (!perfil || !perfil.activo) return null;
  if (perfil.rol !== "admin" && perfil.rol !== "usuario") return null;
  return perfil;
}

function revalidar(id?: string) {
  revalidatePath("/panel/auditorias/seguridad");
  if (id) revalidatePath(`/panel/auditorias/seguridad/${id}`);
}

export async function crearAuditoriaSeguridad(
  formData: FormData
): Promise<ResultadoAuditoriaSeguridad> {
  const perfil = await exigirEditor();
  if (!perfil) return { ok: false, error: "No autorizado." };

  const laboratorioId = leerTexto(formData, "laboratorio_id");
  const fecha = leerTexto(formData, "fecha");
  const observaciones = leerTexto(formData, "observaciones");

  if (!laboratorioId) {
    return { ok: false, error: "Selecciona un laboratorio." };
  }

  if (!fecha || !esFechaISO(fecha)) {
    return { ok: false, error: "Selecciona una fecha válida." };
  }

  if (observaciones.length > 2000) {
    return {
      ok: false,
      error: "Las observaciones no pueden superar 2000 caracteres.",
    };
  }

  try {
    const supabase = createAdminClient();

    const { data: laboratorio } = await supabase
      .from("laboratorios")
      .select("id")
      .eq("id", laboratorioId)
      .eq("activo", true)
      .maybeSingle();

    if (!laboratorio) {
      return { ok: false, error: "El laboratorio no existe o está inactivo." };
    }

    const { data: existente } = await supabase
      .from("auditorias_seguridad")
      .select("id")
      .eq("laboratorio_id", laboratorioId)
      .eq("fecha", fecha)
      .maybeSingle();

    if (existente) {
      return {
        ok: false,
        error: "Ya existe una auditoría de seguridad para ese laboratorio y fecha.",
        id: existente.id,
      };
    }

    const { data: riesgos, error: errorRiesgos } = await supabase
      .from("catalogo_riesgos_seguridad")
      .select("id, categoria, descripcion, peso, orden")
      .eq("laboratorio_id", laboratorioId)
      .eq("activo", true)
      .order("categoria")
      .order("orden");

    if (errorRiesgos) return { ok: false, error: errorRiesgos.message };

    if (!riesgos || riesgos.length === 0) {
      return {
        ok: false,
        error:
          "El laboratorio no tiene riesgos configurados. Agrega el catálogo primero.",
      };
    }

    const { data: creada, error: errorCrear } = await supabase
      .from("auditorias_seguridad")
      .insert({
        laboratorio_id: laboratorioId,
        fecha,
        auditor_id: perfil.id,
        auditores: perfil.nombre,
        observaciones: observaciones || null,
      })
      .select("id")
      .single();

    if (errorCrear || !creada) {
      return {
        ok: false,
        error: errorCrear?.message ?? "No se pudo crear la auditoría.",
      };
    }

    const filas = riesgos.map((riesgo, indice) => ({
      auditoria_id: creada.id,
      riesgo_id: riesgo.id,
      categoria: riesgo.categoria,
      descripcion: riesgo.descripcion,
      peso_original: riesgo.peso,
      peso_aplicado: riesgo.peso,
      evaluacion: "pendiente",
      hallazgo: null,
      accion: null,
      responsable: null,
      fecha_compromiso: null,
      orden: indice + 1,
    }));

    const { error: errorRespuestas } = await supabase
      .from("auditorias_seguridad_respuestas")
      .insert(filas);

    if (errorRespuestas) {
      await supabase
        .from("auditorias_seguridad")
        .delete()
        .eq("id", creada.id);
      return { ok: false, error: errorRespuestas.message };
    }

    revalidar(creada.id);
    return { ok: true, id: creada.id, mensaje: "Auditoría de seguridad creada." };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo crear la auditoría.",
    };
  }
}

export type HallazgoSeguridadEntrada = {
  hallazgo: string;
  accion: string;
  responsable: string;
  fechaCompromiso: string;
};

export type RespuestaSeguridadEntrada = {
  id: string;
  evaluacion: string;
  hallazgos: HallazgoSeguridadEntrada[];
};

export async function guardarAuditoriaSeguridad(
  auditoriaId: string,
  respuestas: RespuestaSeguridadEntrada[],
  observaciones: string,
  completar: boolean
): Promise<EstadoAccion> {
  const perfil = await exigirEditor();
  if (!perfil) return { ok: false, error: "No autorizado." };
  if (!auditoriaId) return { ok: false, error: "Auditoría inválida." };

  if (!Array.isArray(respuestas) || respuestas.length === 0) {
    return { ok: false, error: "No hay riesgos para guardar." };
  }

  if (observaciones.length > 2000) {
    return {
      ok: false,
      error: "Las observaciones no pueden superar 2000 caracteres.",
    };
  }

  try {
    const supabase = createAdminClient();

    const { data: auditoria } = await supabase
      .from("auditorias_seguridad")
      .select("id, estado")
      .eq("id", auditoriaId)
      .maybeSingle();

    if (!auditoria) return { ok: false, error: "Auditoría no encontrada." };
    if (auditoria.estado === "completada") {
      return { ok: false, error: "La auditoría ya está completada." };
    }

    const { data: actuales, error: errorActuales } = await supabase
      .from("auditorias_seguridad_respuestas")
      .select(
        "id, categoria, descripcion, peso_original, peso_aplicado, orden"
      )
      .eq("auditoria_id", auditoriaId);

    if (errorActuales) return { ok: false, error: errorActuales.message };

    const porId = new Map((actuales ?? []).map((fila) => [fila.id, fila]));
    const filas = [];
    const resultadoEntrada = [];

    for (const respuesta of respuestas) {
      const actual = porId.get(respuesta.id);
      if (!actual) {
        return { ok: false, error: "Hay un riesgo que no pertenece." };
      }

      if (!EVALUACIONES_SEGURIDAD.includes(respuesta.evaluacion as EvaluacionSeguridad)) {
        return { ok: false, error: "Hay una evaluación inválida." };
      }

      const evaluacion = respuesta.evaluacion as EvaluacionSeguridad;
      const hallazgosEntrada = Array.isArray(respuesta.hallazgos)
        ? respuesta.hallazgos
        : [];

      const hallazgos = hallazgosEntrada
        .map((hallazgo) => ({
          hallazgo: String(hallazgo.hallazgo ?? "").trim(),
          accion: String(hallazgo.accion ?? "").trim(),
          responsable: String(hallazgo.responsable ?? "").trim(),
          fechaCompromiso: String(hallazgo.fechaCompromiso ?? "").trim(),
        }))
        .filter(
          (hallazgo) =>
            hallazgo.hallazgo ||
            hallazgo.accion ||
            hallazgo.responsable ||
            hallazgo.fechaCompromiso
        );

      for (const hallazgo of hallazgos) {
        if (hallazgo.hallazgo.length > 2000) {
          return { ok: false, error: "Un hallazgo supera los 2000 caracteres." };
        }

        if (hallazgo.accion.length > 2000) {
          return { ok: false, error: "Una acción supera los 2000 caracteres." };
        }

        if (hallazgo.responsable.length > 120) {
          return {
            ok: false,
            error: "Un responsable supera los 120 caracteres.",
          };
        }

        if (hallazgo.fechaCompromiso && !esFechaISO(hallazgo.fechaCompromiso)) {
          return { ok: false, error: "Hay una fecha de compromiso inválida." };
        }
      }

      // El borrador se guarda tal como va. Solo al completar se exige que cada
      // riesgo marcado como "No cumple" tenga al menos un hallazgo.
      if (completar && evaluacion === "no_cumple" && hallazgos.length === 0) {
        return {
          ok: false,
          error:
            "Cada riesgo marcado como “No cumple” necesita al menos un hallazgo para completar la auditoría.",
        };
      }

      const primero = hallazgos[0];

      filas.push({
        id: actual.id,
        auditoria_id: auditoriaId,
        categoria: actual.categoria,
        descripcion: actual.descripcion,
        peso_original: actual.peso_original,
        peso_aplicado: actual.peso_aplicado,
        evaluacion,
        hallazgo: primero?.hallazgo || null,
        accion: primero?.accion || null,
        responsable: primero?.responsable || null,
        fecha_compromiso: primero?.fechaCompromiso || null,
        hallazgos,
        orden: actual.orden,
      });

      resultadoEntrada.push({
        evaluacion,
        peso_aplicado: actual.peso_aplicado,
      });
    }

    if (filas.length !== (actuales ?? []).length) {
      return { ok: false, error: "Faltan riesgos por guardar." };
    }

    if (completar) {
      const pendientes = resultadoEntrada.filter(
        (fila) => fila.evaluacion === "pendiente"
      ).length;

      if (pendientes > 0) {
        return {
          ok: false,
          error: `Evalúa todos los riesgos antes de completar. Quedan ${pendientes} pendiente(s).`,
        };
      }
    }

    const { error: errorGuardar } = await supabase
      .from("auditorias_seguridad_respuestas")
      .upsert(filas, { onConflict: "id" });

    if (errorGuardar) return { ok: false, error: errorGuardar.message };

    const resultado = calcularSeguridad(resultadoEntrada);

    const { error: errorAuditoria } = await supabase
      .from("auditorias_seguridad")
      .update({
        observaciones: observaciones.trim() || null,
        peso_total_aplicable: resultado.pesoTotal,
        peso_detectado: resultado.pesoDetectado,
        cumplimiento: resultado.cumplimiento,
        indice_riesgo: resultado.indiceRiesgo,
        ...(completar
          ? { estado: "completada", completado_en: new Date().toISOString() }
          : {}),
      })
      .eq("id", auditoriaId);

    if (errorAuditoria) return { ok: false, error: errorAuditoria.message };

    revalidar(auditoriaId);
    return {
      ok: true,
      mensaje: completar
        ? "Auditoría de seguridad completada."
        : "Auditoría de seguridad guardada.",
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo guardar la auditoría.",
    };
  }
}

export async function reabrirAuditoriaSeguridad(
  auditoriaId: string
): Promise<EstadoAccion> {
  const perfil = await exigirEditor();
  if (!perfil) return { ok: false, error: "No autorizado." };
  if (!auditoriaId) return { ok: false, error: "Auditoría inválida." };

  try {
    const supabase = createAdminClient();
    const { error } = await supabase
      .from("auditorias_seguridad")
      .update({ estado: "borrador", completado_en: null })
      .eq("id", auditoriaId);

    if (error) return { ok: false, error: error.message };

    revalidar(auditoriaId);
    return {
      ok: true,
      mensaje: "Auditoría de seguridad reabierta para edición.",
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo reabrir la auditoría.",
    };
  }
}

export async function eliminarAuditoriaSeguridad(
  auditoriaId: string
): Promise<EstadoAccion> {
  const perfil = await exigirEditor();
  if (!perfil) return { ok: false, error: "No autorizado." };
  if (!auditoriaId) return { ok: false, error: "Auditoría inválida." };

  try {
    const supabase = createAdminClient();
    const { data: auditoria } = await supabase
      .from("auditorias_seguridad")
      .select("id")
      .eq("id", auditoriaId)
      .maybeSingle();

    if (!auditoria) {
      return { ok: false, error: "Auditoría no encontrada." };
    }

    const { error } = await supabase
      .from("auditorias_seguridad")
      .delete()
      .eq("id", auditoriaId);

    if (error) return { ok: false, error: error.message };

    revalidar();
    return { ok: true, mensaje: "Auditoría de seguridad eliminada." };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo eliminar la auditoría.",
    };
  }
}

function volverCatalogo(lab: string, mensaje?: string): never {
  const query = mensaje
    ? `?lab=${lab}&error=${encodeURIComponent(mensaje)}`
    : `?lab=${lab}&ok=1`;
  redirect(`/panel/auditorias/seguridad/catalogo${query}`);
}

export async function guardarRiesgoSeguridad(formData: FormData): Promise<void> {
  const perfil = await exigirAdmin();
  if (!perfil) redirect("/panel");

  const id = leerTexto(formData, "id");
  const laboratorioId = leerTexto(formData, "laboratorio_id");
  const categoriaTexto = leerTexto(formData, "categoria");
  const descripcion = leerTexto(formData, "descripcion");
  const peso = Number.parseInt(leerTexto(formData, "peso"), 10);
  const activo = formData.get("activo") === "on";

  if (!laboratorioId) {
    redirect("/panel/auditorias/seguridad/catalogo");
  }

  if (
    !CATEGORIAS_SEGURIDAD.includes(categoriaTexto as CategoriaSeguridad)
  ) {
    volverCatalogo(laboratorioId, "La categoría no es válida.");
  }

  if (descripcion.length < 3 || descripcion.length > 500) {
    volverCatalogo(
      laboratorioId,
      "La descripción debe tener entre 3 y 500 caracteres."
    );
  }

  if (!Number.isInteger(peso) || peso < 1 || peso > 5) {
    volverCatalogo(laboratorioId, "El peso debe ser un entero entre 1 y 5.");
  }

  const categoria = categoriaTexto as CategoriaSeguridad;
  const supabase = createAdminClient();

  const { data: laboratorio } = await supabase
    .from("laboratorios")
    .select("id")
    .eq("id", laboratorioId)
    .maybeSingle();

  if (!laboratorio) {
    redirect("/panel/auditorias/seguridad/catalogo");
  }

  if (id) {
    const { error } = await supabase
      .from("catalogo_riesgos_seguridad")
      .update({
        categoria,
        descripcion,
        peso,
        activo,
      })
      .eq("id", id)
      .eq("laboratorio_id", laboratorioId);

    if (error) volverCatalogo(laboratorioId, error.message);
  } else {
    const { data: ultimo } = await supabase
      .from("catalogo_riesgos_seguridad")
      .select("orden")
      .eq("laboratorio_id", laboratorioId)
      .eq("categoria", categoria)
      .order("orden", { ascending: false })
      .limit(1)
      .maybeSingle();

    const { error } = await supabase
      .from("catalogo_riesgos_seguridad")
      .insert({
        laboratorio_id: laboratorioId,
        categoria,
        descripcion,
        peso,
        orden: (ultimo?.orden ?? 0) + 1,
        activo,
      });

    if (error) volverCatalogo(laboratorioId, error.message);
  }

  revalidatePath("/panel/auditorias/seguridad/catalogo");
  revalidatePath("/panel/auditorias/seguridad");
  redirect(`/panel/auditorias/seguridad/catalogo?lab=${laboratorioId}&ok=1`);
}

export async function eliminarRiesgoSeguridad(formData: FormData): Promise<void> {
  const perfil = await exigirAdmin();
  if (!perfil) redirect("/panel");

  const id = leerTexto(formData, "id");
  const laboratorioId = leerTexto(formData, "laboratorio_id");
  if (!id || !laboratorioId) {
    redirect("/panel/auditorias/seguridad/catalogo");
  }

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("catalogo_riesgos_seguridad")
    .delete()
    .eq("id", id)
    .eq("laboratorio_id", laboratorioId);

  if (error) volverCatalogo(laboratorioId, error.message);

  revalidatePath("/panel/auditorias/seguridad/catalogo");
  revalidatePath("/panel/auditorias/seguridad");
  redirect(`/panel/auditorias/seguridad/catalogo?lab=${laboratorioId}&ok=1`);
}
