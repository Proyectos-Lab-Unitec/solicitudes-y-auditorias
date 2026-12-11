"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getPerfilActual } from "@/lib/auth";
import {
  calcular5S,
  esFechaISO,
  type Paso5S,
} from "@/lib/auditorias";
import { leerTexto } from "@/lib/formularios";
import { createAdminClient } from "@/lib/supabase/admin";
import type { EstadoAccion } from "@/lib/types";

export type ResultadoAuditoria5S = EstadoAccion & { id?: string };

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
  revalidatePath("/panel/auditorias/5s");
  if (id) revalidatePath(`/panel/auditorias/5s/${id}`);
}

const MAX_CRITERIOS_POR_PASO: Record<number, number> = {
  1: 4,
  2: 5,
  3: 3,
  4: 3,
  5: 3,
};

export async function crearAuditoria5s(
  formData: FormData
): Promise<ResultadoAuditoria5S> {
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
      .select("id, nombre")
      .eq("id", laboratorioId)
      .eq("activo", true)
      .maybeSingle();

    if (!laboratorio) {
      return { ok: false, error: "El laboratorio no existe o está inactivo." };
    }

    const { data: existente } = await supabase
      .from("auditorias_5s")
      .select("id")
      .eq("laboratorio_id", laboratorioId)
      .eq("fecha", fecha)
      .maybeSingle();

    if (existente) {
      return {
        ok: false,
        error: "Ya existe una auditoría 5S para ese laboratorio y fecha.",
        id: existente.id,
      };
    }

    const [{ data: pasos, error: errorPasos }, { data: criterios, error: errorCriterios }] =
      await Promise.all([
        supabase
          .from("catalogo_pasos_5s")
          .select("paso, nombre, peso, orden, activo")
          .eq("activo", true)
          .order("orden"),
        supabase
          .from("catalogo_criterios_5s")
          .select("id, laboratorio_id, paso, texto, puntaje_maximo, orden")
          .eq("laboratorio_id", laboratorioId)
          .eq("activo", true)
          .order("paso")
          .order("orden"),
      ]);

    if (errorPasos) return { ok: false, error: errorPasos.message };
    if (errorCriterios) return { ok: false, error: errorCriterios.message };
    if (!criterios || criterios.length === 0) {
      return {
        ok: false,
        error:
          "No hay criterios 5S activos para este laboratorio. Configura el catálogo primero.",
      };
    }

    const { data: creada, error: errorCrear } = await supabase
      .from("auditorias_5s")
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

    const filas = criterios.map((criterio, indice) => ({
      auditoria_id: creada.id,
      paso: criterio.paso,
      criterio_orden: criterio.orden,
      criterio_texto: criterio.texto,
      puntaje_maximo: criterio.puntaje_maximo,
      puntaje: 0,
      hallazgos: 0,
      observacion: null,
      orden: indice + 1,
    }));

    const { error: errorRespuestas } = await supabase
      .from("auditorias_5s_respuestas")
      .insert(filas);

    if (errorRespuestas) {
      await supabase.from("auditorias_5s").delete().eq("id", creada.id);
      return { ok: false, error: errorRespuestas.message };
    }

    const resultado = calcular5S(
      filas.map((fila) => ({
        paso: fila.paso,
        puntaje: fila.puntaje,
        puntaje_maximo: fila.puntaje_maximo,
      })),
      (pasos ?? []) as Paso5S[]
    );

    await supabase
      .from("auditorias_5s")
      .update({
        puntaje_maximo: resultado.maximo,
        puntaje_total: 0,
        porcentaje: 0,
      })
      .eq("id", creada.id);

    revalidar(creada.id);
    return { ok: true, id: creada.id, mensaje: "Auditoría 5S creada." };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error ? error.message : "No se pudo crear la auditoría.",
    };
  }
}

export type Respuesta5SEntrada = {
  paso: number;
  criterioOrden: number;
  puntaje: string;
  hallazgos: string;
  observacion: string;
};

export async function guardarAuditoria5s(
  auditoriaId: string,
  respuestas: Respuesta5SEntrada[],
  observaciones: string,
  completar: boolean
): Promise<EstadoAccion> {
  const perfil = await exigirEditor();
  if (!perfil) return { ok: false, error: "No autorizado." };
  if (!auditoriaId) return { ok: false, error: "Auditoría inválida." };

  if (!Array.isArray(respuestas) || respuestas.length === 0) {
    return { ok: false, error: "No hay criterios para guardar." };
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
      .from("auditorias_5s")
      .select("id, estado")
      .eq("id", auditoriaId)
      .maybeSingle();

    if (!auditoria) return { ok: false, error: "Auditoría no encontrada." };
    if (auditoria.estado === "completada") {
      return { ok: false, error: "La auditoría ya está completada." };
    }

    const [{ data: actuales, error: errorActuales }, { data: pasos }] =
      await Promise.all([
        supabase
          .from("auditorias_5s_respuestas")
          .select(
            "id, paso, criterio_orden, criterio_texto, puntaje_maximo, orden"
          )
          .eq("auditoria_id", auditoriaId),
        supabase
          .from("catalogo_pasos_5s")
          .select("paso, nombre, peso, orden, activo")
          .eq("activo", true)
          .order("orden"),
      ]);

    if (errorActuales) return { ok: false, error: errorActuales.message };

    const porClave = new Map(
      (actuales ?? []).map((fila) => [
        `${fila.paso}:${fila.criterio_orden}`,
        fila,
      ])
    );

    const filas = [];

    for (const respuesta of respuestas) {
      const actual = porClave.get(
        `${respuesta.paso}:${respuesta.criterioOrden}`
      );

      if (!actual) {
        return { ok: false, error: "Hay un criterio que no pertenece." };
      }

      const puntaje = Number(respuesta.puntaje);
      const hallazgos = Number(respuesta.hallazgos || "0");
      const maximo = Number(actual.puntaje_maximo);

      if (
        !Number.isFinite(puntaje) ||
        puntaje < 0 ||
        puntaje > maximo ||
        !Number.isFinite(hallazgos) ||
        hallazgos < 0 ||
        hallazgos > 99
      ) {
        return {
          ok: false,
          error: "Hay un puntaje o número de hallazgos inválido.",
        };
      }

      if (respuesta.observacion.length > 1000) {
        return {
          ok: false,
          error: "Una observación supera los 1000 caracteres.",
        };
      }

      filas.push({
        id: actual.id,
        auditoria_id: auditoriaId,
        paso: actual.paso,
        criterio_orden: actual.criterio_orden,
        criterio_texto: actual.criterio_texto,
        puntaje_maximo: actual.puntaje_maximo,
        puntaje,
        hallazgos,
        observacion: respuesta.observacion.trim() || null,
        orden: actual.orden,
      });
    }

    if (filas.length !== (actuales ?? []).length) {
      return { ok: false, error: "Faltan criterios por guardar." };
    }

    const { error: errorGuardar } = await supabase
      .from("auditorias_5s_respuestas")
      .upsert(filas, { onConflict: "id" });

    if (errorGuardar) return { ok: false, error: errorGuardar.message };

    const resultado = calcular5S(
      filas.map((fila) => ({
        paso: fila.paso,
        puntaje: fila.puntaje,
        puntaje_maximo: fila.puntaje_maximo,
      })),
      (pasos ?? []) as Paso5S[]
    );

    const { error: errorAuditoria } = await supabase
      .from("auditorias_5s")
      .update({
        observaciones: observaciones.trim() || null,
        puntaje_total: resultado.total,
        puntaje_maximo: resultado.maximo,
        porcentaje: resultado.porcentaje,
        ...(completar
          ? { estado: "completada", completado_en: new Date().toISOString() }
          : {}),
      })
      .eq("id", auditoriaId);

    if (errorAuditoria) return { ok: false, error: errorAuditoria.message };

    revalidar(auditoriaId);
    return {
      ok: true,
      mensaje: completar ? "Auditoría 5S completada." : "Auditoría 5S guardada.",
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

export async function reabrirAuditoria5s(
  auditoriaId: string
): Promise<EstadoAccion> {
  const perfil = await exigirEditor();
  if (!perfil) return { ok: false, error: "No autorizado." };
  if (!auditoriaId) return { ok: false, error: "Auditoría inválida." };

  try {
    const supabase = createAdminClient();
    const { error } = await supabase
      .from("auditorias_5s")
      .update({ estado: "borrador", completado_en: null })
      .eq("id", auditoriaId);

    if (error) return { ok: false, error: error.message };

    revalidar(auditoriaId);
    return { ok: true, mensaje: "Auditoría 5S reabierta para edición." };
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

export async function eliminarAuditoria5s(
  auditoriaId: string
): Promise<EstadoAccion> {
  const perfil = await exigirEditor();
  if (!perfil) return { ok: false, error: "No autorizado." };
  if (!auditoriaId) return { ok: false, error: "Auditoría inválida." };

  try {
    const supabase = createAdminClient();
    const { data: auditoria } = await supabase
      .from("auditorias_5s")
      .select("id")
      .eq("id", auditoriaId)
      .maybeSingle();

    if (!auditoria) {
      return { ok: false, error: "Auditoría no encontrada." };
    }

    const { error } = await supabase
      .from("auditorias_5s")
      .delete()
      .eq("id", auditoriaId);

    if (error) return { ok: false, error: error.message };

    revalidar();
    return { ok: true, mensaje: "Auditoría 5S eliminada." };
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

function volverCatalogo(mensaje?: string, laboratorioId?: string): never {
  const params = new URLSearchParams();
  if (laboratorioId) params.set("lab", laboratorioId);
  if (mensaje) params.set("error", mensaje);
  else params.set("ok", "1");
  redirect(`/panel/auditorias/5s/catalogo?${params.toString()}`);
}

export async function guardarPaso5S(formData: FormData): Promise<void> {
  const perfil = await exigirAdmin();
  if (!perfil) redirect("/panel");

  const laboratorioId = leerTexto(formData, "laboratorio_id");
  const paso = Number.parseInt(leerTexto(formData, "paso"), 10);
  const nombre = leerTexto(formData, "nombre");
  const peso = Number(leerTexto(formData, "peso"));
  const activo = formData.get("activo") === "on";

  if (!Number.isInteger(paso) || paso < 1 || paso > 5) {
    volverCatalogo("La S no es válida.", laboratorioId);
  }

  if (nombre.length < 3 || nombre.length > 80) {
    volverCatalogo(
      "El nombre de la S debe tener entre 3 y 80 caracteres.",
      laboratorioId
    );
  }

  if (!Number.isFinite(peso) || peso <= 0 || peso > 100) {
    volverCatalogo(
      "El peso debe ser mayor que 0 y menor o igual a 100.",
      laboratorioId
    );
  }

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("catalogo_pasos_5s")
    .update({ nombre, peso, activo })
    .eq("paso", paso);

  if (error) volverCatalogo(error.message, laboratorioId);

  revalidatePath("/panel/auditorias/5s/catalogo");
  revalidatePath("/panel/auditorias/5s");
  volverCatalogo(undefined, laboratorioId);
}

export async function guardarCriterio5S(formData: FormData): Promise<void> {
  const perfil = await exigirAdmin();
  if (!perfil) redirect("/panel");

  const id = leerTexto(formData, "id");
  const laboratorioId = leerTexto(formData, "laboratorio_id");
  const paso = Number.parseInt(leerTexto(formData, "paso"), 10);
  const texto = leerTexto(formData, "texto");
  const puntajeMaximo = Number(leerTexto(formData, "puntaje_maximo"));
  const activo = formData.get("activo") === "on";

  if (!laboratorioId) {
    volverCatalogo("Selecciona un laboratorio.");
  }

  if (!Number.isInteger(paso) || paso < 1 || paso > 5) {
    volverCatalogo("La S no es válida.", laboratorioId);
  }

  if (texto.length < 5 || texto.length > 500) {
    volverCatalogo(
      "El criterio debe tener entre 5 y 500 caracteres.",
      laboratorioId
    );
  }

  if (
    !Number.isFinite(puntajeMaximo) ||
    puntajeMaximo <= 0 ||
    puntajeMaximo > 100
  ) {
    volverCatalogo(
      "El puntaje máximo debe estar entre 0 y 100.",
      laboratorioId
    );
  }

  const supabase = createAdminClient();

  const { data: laboratorio } = await supabase
    .from("laboratorios")
    .select("id")
    .eq("id", laboratorioId)
    .maybeSingle();

  if (!laboratorio) {
    volverCatalogo("El laboratorio no existe.");
  }

  if (id) {
    const { error } = await supabase
      .from("catalogo_criterios_5s")
      .update({
        texto,
        puntaje_maximo: puntajeMaximo,
        activo,
      })
      .eq("id", id)
      .eq("laboratorio_id", laboratorioId);

    if (error) volverCatalogo(error.message, laboratorioId);
  } else {
    const { data: existentes } = await supabase
      .from("catalogo_criterios_5s")
      .select("id")
      .eq("laboratorio_id", laboratorioId)
      .eq("paso", paso);

    const limite = MAX_CRITERIOS_POR_PASO[paso] ?? 3;
    if ((existentes ?? []).length >= limite) {
      volverCatalogo(
        `El formato original admite hasta ${limite} criterios en la S${paso}.`,
        laboratorioId
      );
    }

    const { data: ultimo } = await supabase
      .from("catalogo_criterios_5s")
      .select("orden")
      .eq("laboratorio_id", laboratorioId)
      .eq("paso", paso)
      .order("orden", { ascending: false })
      .limit(1)
      .maybeSingle();

    const { error } = await supabase.from("catalogo_criterios_5s").insert({
      laboratorio_id: laboratorioId,
      paso,
      texto,
      puntaje_maximo: puntajeMaximo,
      orden: (ultimo?.orden ?? 0) + 1,
      activo,
    });

    if (error) volverCatalogo(error.message, laboratorioId);
  }

  revalidatePath("/panel/auditorias/5s/catalogo");
  revalidatePath("/panel/auditorias/5s");
  volverCatalogo(undefined, laboratorioId);
}

export async function eliminarCriterio5S(formData: FormData): Promise<void> {
  const perfil = await exigirAdmin();
  if (!perfil) redirect("/panel");

  const id = leerTexto(formData, "id");
  const laboratorioId = leerTexto(formData, "laboratorio_id");
  if (!id || !laboratorioId) volverCatalogo("Criterio inválido.", laboratorioId);

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("catalogo_criterios_5s")
    .delete()
    .eq("id", id)
    .eq("laboratorio_id", laboratorioId);

  if (error) volverCatalogo(error.message, laboratorioId);

  revalidatePath("/panel/auditorias/5s/catalogo");
  revalidatePath("/panel/auditorias/5s");
  volverCatalogo(undefined, laboratorioId);
}
