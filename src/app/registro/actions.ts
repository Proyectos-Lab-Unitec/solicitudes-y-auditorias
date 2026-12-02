"use server";

import { esCorreoInstitucional } from "@/lib/constantes";
import { createAdminClient } from "@/lib/supabase/admin";
import type { EstadoAccion } from "@/lib/types";

/**
 * Crea la cuenta desde el servidor con el correo ya confirmado.
 *
 * El registro público no debe depender del correo de confirmación de Supabase:
 * la cuenta de Auth nace confirmada y el perfil queda inactivo (lo crea el
 * trigger `crear_perfil`), así que el administrador sigue siendo el único que
 * puede aprobar el acceso.
 */
export async function crearCuenta(
  _estado: EstadoAccion,
  formData: FormData
): Promise<EstadoAccion> {
  const nombre = String(formData.get("nombre") ?? "").trim();
  const correo = String(formData.get("correo") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirmar = String(formData.get("confirmar") ?? "");

  if (nombre.length < 3) {
    return { ok: false, error: "Escribe tu nombre completo." };
  }

  if (!esCorreoInstitucional(correo)) {
    return {
      ok: false,
      error: "Usa un correo institucional válido.",
    };
  }

  if (password.length < 8) {
    return {
      ok: false,
      error: "La contraseña debe tener al menos 8 caracteres.",
    };
  }

  if (password !== confirmar) {
    return { ok: false, error: "Las contraseñas no coinciden." };
  }

  try {
    const supabase = createAdminClient();

    const { error } = await supabase.auth.admin.createUser({
      email: correo,
      password,
      email_confirm: true,
      user_metadata: { nombre },
    });

    if (error) {
      const yaExiste =
        error.code === "email_exists" ||
        error.message.includes("already been registered") ||
        error.message.includes("already registered");

      if (yaExiste) {
        return {
          ok: false,
          error: "Ese correo ya tiene una cuenta. Intenta iniciar sesión.",
        };
      }

      console.error("No se pudo crear la cuenta:", error.message);

      return {
        ok: false,
        error: "No se pudo crear la cuenta. Intenta de nuevo.",
      };
    }

    return { ok: true };
  } catch (error) {
    console.error("No se pudo crear la cuenta:", error);

    return {
      ok: false,
      error: "No se pudo crear la cuenta. Intenta de nuevo.",
    };
  }
}
