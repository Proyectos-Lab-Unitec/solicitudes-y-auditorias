import "server-only";

import { ASUNTO_CORREO_MAXIMO, esCorreo } from "./compras";
import type { EstadoAccion } from "./types";

/**
 * Envío de correos por Power Automate.
 *
 * Es el mismo mecanismo del proyecto de Asistencias: un POST al trigger HTTP
 * del flujo con `{ destinatario, asunto, cuerpo }`. El flujo resuelve el SMTP.
 * Opcionalmente se agrega `adjuntos` con archivos en base64; el flujo debe
 * mapear ese campo a la acción "Enviar un correo" para incluirlos.
 *
 * La URL vive solo en el servidor (`POWER_AUTOMATE_URL`, sin prefijo
 * NEXT_PUBLIC_) y nunca se expone al navegador.
 */

/** Power Automate puede tardar en arrancar el flujo en frío. */
const TIEMPO_MAXIMO_MS = 20_000;

export type AdjuntoCorreo = {
  nombre: string;
  contenidoBase64: string;
};

function urlPowerAutomate() {
  return (process.env.POWER_AUTOMATE_URL ?? "").trim();
}

/**
 * En producción el envío está activo si hay URL configurada. En desarrollo se
 * puede habilitar explícitamente con `CORREOS_PERMITIR_LOCAL=true` para probar
 * con un flujo o un servidor simulado; por defecto no se envía nada en local.
 */
export function correosHabilitados() {
  if (!urlPowerAutomate()) return false;
  if (process.env.NODE_ENV === "production") return true;
  return process.env.CORREOS_PERMITIR_LOCAL === "true";
}

export async function enviarPorPowerAutomate({
  destinatario,
  asunto,
  cuerpo,
  adjuntos,
}: {
  destinatario: string;
  asunto: string;
  cuerpo: string;
  adjuntos?: AdjuntoCorreo[];
}): Promise<EstadoAccion> {
  const url = urlPowerAutomate();

  if (!url) {
    return {
      ok: false,
      error:
        "El envío de correos no está configurado: falta POWER_AUTOMATE_URL en el entorno.",
    };
  }

  if (!esCorreo(destinatario)) {
    return { ok: false, error: "El correo del destinatario no es válido." };
  }

  const payload: Record<string, unknown> = {
    destinatario: destinatario.trim(),
    asunto: asunto.slice(0, ASUNTO_CORREO_MAXIMO),
    cuerpo,
  };

  if (adjuntos && adjuntos.length > 0) {
    payload.adjuntos = adjuntos;
  }

  let respuesta: Response;

  try {
    respuesta = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      return {
        ok: false,
        error: `El flujo de Power Automate no respondió en ${
          TIEMPO_MAXIMO_MS / 1000
        } segundos.`,
      };
    }

    return {
      ok: false,
      error: `No se pudo contactar el flujo de Power Automate: ${mensaje(error)}`,
    };
  }

  if (respuesta.ok) return { ok: true };

  const detalle = await respuesta.text().catch(() => "");

  return {
    ok: false,
    error: `El flujo de Power Automate respondió HTTP ${respuesta.status}.${
      detalle ? ` ${detalle.slice(0, 300)}` : ""
    }`,
  };
}

function mensaje(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}
