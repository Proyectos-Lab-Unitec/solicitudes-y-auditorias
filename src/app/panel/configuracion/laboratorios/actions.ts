"use server";

import { revalidatePath } from "next/cache";
import { getPerfilActual } from "@/lib/auth";
import { leerTexto } from "@/lib/formularios";
import { createAdminClient } from "@/lib/supabase/admin";
import type { EstadoAccion } from "@/lib/types";

async function exigirAdmin() {
  const perfil = await getPerfilActual();

  if (!perfil || !perfil.activo || perfil.rol !== "admin") {
    return null;
  }

  return perfil;
}

function revalidar() {
  revalidatePath("/panel/configuracion/laboratorios");
  revalidatePath("/panel/compras");
  revalidatePath("/panel/solicitudes");
}

function mensajeError(error: { code?: string; message: string }) {
  return error.code === "23505"
    ? "Ese código de laboratorio ya existe."
    : error.message;
}

export async function guardarLaboratorio(
  _estado: EstadoAccion,
  formData: FormData
): Promise<EstadoAccion> {
  const admin = await exigirAdmin();
  if (!admin) return { ok: false, error: "No autorizado." };

  const id = leerTexto(formData, "id");
  const codigo = leerTexto(formData, "codigo").toUpperCase();
  const nombre = leerTexto(formData, "nombre");
  const ubicacion = leerTexto(formData, "ubicacion");

  if (!codigo) return { ok: false, error: "Escribe el código del laboratorio." };
  if (nombre.length < 3) {
    return { ok: false, error: "Escribe el nombre del laboratorio." };
  }

  try {
    const supabase = createAdminClient();

    if (id) {
      const { data, error } = await supabase
        .from("laboratorios")
        .update({
          codigo,
          nombre,
          ubicacion: ubicacion || null,
        })
        .eq("id", id)
        .select("id")
        .maybeSingle();

      if (error) return { ok: false, error: mensajeError(error) };
      if (!data) return { ok: false, error: "El laboratorio ya no existe." };

      revalidar();
      return { ok: true, mensaje: "Laboratorio actualizado." };
    }

    const { error } = await supabase.from("laboratorios").insert({
      codigo,
      nombre,
      ubicacion: ubicacion || null,
      creado_por: admin.id,
    });

    if (error) return { ok: false, error: mensajeError(error) };

    revalidar();
    return { ok: true, mensaje: `Laboratorio ${codigo} creado.` };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo guardar el laboratorio.",
    };
  }
}

export async function cambiarActivoLaboratorio(
  id: string,
  activo: boolean
): Promise<EstadoAccion> {
  const admin = await exigirAdmin();
  if (!admin) return { ok: false, error: "No autorizado." };
  if (!id) return { ok: false, error: "Laboratorio inválido." };

  try {
    const supabase = createAdminClient();
    const { error } = await supabase
      .from("laboratorios")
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

export async function eliminarLaboratorio(id: string): Promise<EstadoAccion> {
  const admin = await exigirAdmin();
  if (!admin) return { ok: false, error: "No autorizado." };
  if (!id) return { ok: false, error: "Laboratorio inválido." };

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("laboratorios")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) return { ok: false, error: error.message };
    if (!data) return { ok: false, error: "El laboratorio ya no existe." };

    revalidar();
    return {
      ok: true,
      mensaje:
        "Laboratorio eliminado. Las solicitudes conservan su nombre histórico.",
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
