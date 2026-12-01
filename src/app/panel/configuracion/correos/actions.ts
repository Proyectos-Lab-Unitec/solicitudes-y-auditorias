"use server";

import { revalidatePath } from "next/cache";
import { getPerfilActual } from "@/lib/auth";
import { CORREOS_MAXIMOS, esCorreo } from "@/lib/compras";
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
  revalidatePath("/panel/configuracion/correos");
}

function mensajeError(error: { code?: string; message: string }) {
  if (error.code === "23505") {
    return "Ese correo ya está en la lista. Si estaba desactivado, actívalo en lugar de agregarlo de nuevo.";
  }

  return error.message;
}

export async function agregarCorreo(
  _estado: EstadoAccion,
  formData: FormData
): Promise<EstadoAccion> {
  const admin = await exigirAdmin();
  if (!admin) return { ok: false, error: "No autorizado." };

  const correo = leerTexto(formData, "correo").toLowerCase();

  if (!correo) return { ok: false, error: "Escribe un correo." };
  if (correo.length > 160) {
    return { ok: false, error: "El correo no puede superar 160 caracteres." };
  }
  if (!esCorreo(correo)) {
    return { ok: false, error: "El correo no tiene un formato válido." };
  }

  try {
    const supabase = createAdminClient();
    const { count, error: conteoError } = await supabase
      .from("correos_compra")
      .select("id", { count: "exact", head: true });

    if (conteoError) return { ok: false, error: conteoError.message };

    if ((count ?? 0) >= CORREOS_MAXIMOS) {
      return {
        ok: false,
        error: `Solo puedes guardar hasta ${CORREOS_MAXIMOS} correos.`,
      };
    }

    const { error } = await supabase.from("correos_compra").insert({
      correo,
      creado_por: admin.id,
    });

    if (error) return { ok: false, error: mensajeError(error) };

    revalidar();
    return { ok: true, mensaje: `${correo} agregado a las notificaciones.` };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo agregar el correo.",
    };
  }
}

export async function cambiarActivoCorreo(
  id: string,
  activo: boolean
): Promise<EstadoAccion> {
  const admin = await exigirAdmin();
  if (!admin) return { ok: false, error: "No autorizado." };
  if (!id) return { ok: false, error: "Correo inválido." };

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("correos_compra")
      .update({ activo })
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) return { ok: false, error: error.message };
    if (!data) return { ok: false, error: "El correo ya no existe." };

    revalidar();
    return {
      ok: true,
      mensaje: activo
        ? "Correo activado: recibirá las próximas solicitudes."
        : "Correo desactivado: dejará de recibir notificaciones.",
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo cambiar el correo.",
    };
  }
}

export async function eliminarCorreo(id: string): Promise<EstadoAccion> {
  const admin = await exigirAdmin();
  if (!admin) return { ok: false, error: "No autorizado." };
  if (!id) return { ok: false, error: "Correo inválido." };

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("correos_compra")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) return { ok: false, error: error.message };
    if (!data) return { ok: false, error: "El correo ya no existe." };

    revalidar();
    return { ok: true, mensaje: "Correo eliminado de la lista." };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo eliminar el correo.",
    };
  }
}
