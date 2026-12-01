import "server-only";

import {
  ETIQUETA_ESTADO_COMPRA,
  contarItems,
  esCorreo,
  formatearCantidad,
  formatearFechaHora,
  totalCantidad,
} from "./compras";
import {
  correosHabilitados,
  enviarPorPowerAutomate,
  type AdjuntoCorreo,
} from "./correo";
import {
  generarDocumentoSolicitud,
  nombreArchivoSolicitud,
} from "./documentos/solicitud-compra";
import { createAdminClient } from "./supabase/admin";
import { obtenerSolicitud } from "./supabase/compras";
import type { SolicitudCompra } from "./tipos-compra";
import type { EstadoAccion } from "./types";

type TipoEnvio = "notificacion" | "confirmacion" | "manual";
type ResultadoEnvio = EstadoAccion & { destinatario: string };

/** Correos activos que reciben cada solicitud nueva. */
export async function listarCorreosActivos() {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("correos_compra")
    .select("correo")
    .eq("activo", true)
    .order("correo");

  if (error) return { correos: [] as string[], error: error.message };

  return {
    correos: (data ?? []).map((fila) => fila.correo as string),
    error: "",
  };
}

/**
 * Notifica una solicitud recién creada:
 * - a todos los correos activos de la configuración;
 * - al solicitante, con una confirmación.
 *
 * Se ejecuta después de responder al usuario (after) y nunca lanza: un fallo
 * de correo no puede romper la creación de la solicitud.
 */
export async function notificarSolicitudCreada(solicitudId: string) {
  if (!correosHabilitados()) return;

  try {
    const { solicitud } = await obtenerSolicitud(solicitudId);
    if (!solicitud) return;

    const adjunto = await adjuntoDe(solicitud);
    const { correos } = await listarCorreosActivos();
    const asunto = asuntoNotificacion(solicitud);
    const cuerpo = cuerpoNotificacion(solicitud);

    const tareas: Promise<ResultadoEnvio>[] = correos.map((correo) =>
      enviarYRegistrar({
        solicitud,
        tipo: "notificacion",
        destinatario: correo,
        asunto,
        cuerpo,
        adjunto,
      })
    );

    const correoSolicitante = solicitud.solicitante?.correo;

    if (correoSolicitante && esCorreo(correoSolicitante)) {
      tareas.push(
        enviarYRegistrar({
          solicitud,
          tipo: "confirmacion",
          destinatario: correoSolicitante,
          asunto: asuntoConfirmacion(solicitud),
          cuerpo: cuerpoConfirmacion(solicitud),
          adjunto,
        })
      );
    }

    await Promise.allSettled(tareas);
  } catch (error) {
    console.error(
      "No se pudieron enviar las notificaciones de la solicitud:",
      error
    );
  }
}

/** Envío manual desde el detalle, solo para el admin. */
export async function enviarSolicitudManual(
  solicitudId: string,
  correo: string
): Promise<EstadoAccion> {
  if (!correosHabilitados()) {
    return {
      ok: false,
      error:
        "El envío de correos no está configurado en este entorno. En producción requiere POWER_AUTOMATE_URL.",
    };
  }

  if (!esCorreo(correo)) {
    return { ok: false, error: "Escribe un correo válido." };
  }

  const { solicitud, error } = await obtenerSolicitud(solicitudId);
  if (error || !solicitud) {
    return { ok: false, error: "La solicitud ya no existe." };
  }

  try {
    const adjunto = await adjuntoDe(solicitud);
    const resultado = await enviarYRegistrar({
      solicitud,
      tipo: "manual",
      destinatario: correo.trim(),
      asunto: asuntoNotificacion(solicitud),
      cuerpo: cuerpoNotificacion(solicitud),
      adjunto,
    });

    return resultado.ok
      ? { ok: true, mensaje: `Solicitud enviada a ${resultado.destinatario}.` }
      : { ok: false, error: resultado.error };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo enviar la solicitud.",
    };
  }
}

async function adjuntoDe(solicitud: SolicitudCompra): Promise<AdjuntoCorreo> {
  const documento = await generarDocumentoSolicitud(solicitud);

  return {
    nombre: nombreArchivoSolicitud(solicitud.codigo),
    contenidoBase64: documento.toString("base64"),
  };
}

async function enviarYRegistrar({
  solicitud,
  tipo,
  destinatario,
  asunto,
  cuerpo,
  adjunto,
}: {
  solicitud: SolicitudCompra;
  tipo: TipoEnvio;
  destinatario: string;
  asunto: string;
  cuerpo: string;
  adjunto: AdjuntoCorreo;
}): Promise<ResultadoEnvio> {
  const resultado = await enviarPorPowerAutomate({
    destinatario,
    asunto,
    cuerpo,
    adjuntos: [adjunto],
  });

  try {
    const supabase = createAdminClient();
    const { error } = await supabase.from("correos_solicitud").insert({
      solicitud_id: solicitud.id,
      tipo,
      destinatario,
      asunto,
      adjunto: true,
      estado: resultado.ok ? "enviado" : "error",
      error: resultado.error,
    });

    if (error) {
      console.error("No se pudo registrar el envío de correo:", error.message);
    }
  } catch (error) {
    console.error("No se pudo registrar el envío de correo:", error);
  }

  return { ...resultado, destinatario };
}

function asuntoNotificacion(solicitud: SolicitudCompra) {
  return `Nueva solicitud de compra ${solicitud.codigo} · ${solicitud.laboratorio_nombre}`;
}

function asuntoConfirmacion(solicitud: SolicitudCompra) {
  return `Solicitud de compra ${solicitud.codigo} registrada`;
}

function cuerpoNotificacion(solicitud: SolicitudCompra) {
  return `
    <div style="font-family:Arial,Helvetica,sans-serif;color:#222222;line-height:1.55;max-width:640px">
      <p style="margin:0 0 12px">Se registró una nueva solicitud de compra en el sistema.</p>
      ${tablaResumen(solicitud)}
      <p style="margin:16px 0 4px"><strong>Justificación</strong></p>
      <p style="margin:0;white-space:pre-wrap">${escaparHtml(solicitud.justificacion)}</p>
      <p style="margin:18px 0 0;color:#5A6B7B;font-size:13px">
        Se adjunta el formulario ${escaparHtml(solicitud.codigo)} en Word con el detalle completo.
      </p>
    </div>
  `;
}

function cuerpoConfirmacion(solicitud: SolicitudCompra) {
  const nombre = solicitud.solicitante?.nombre ?? "colaborador";

  return `
    <div style="font-family:Arial,Helvetica,sans-serif;color:#222222;line-height:1.55;max-width:640px">
      <p style="margin:0 0 12px">Hola, ${escaparHtml(nombre)}:</p>
      <p style="margin:0 0 12px">
        Tu solicitud de compra fue registrada correctamente. El equipo de
        Coordinación de Laboratorios la revisará y te dará seguimiento.
      </p>
      ${tablaResumen(solicitud)}
      <p style="margin:18px 0 0;color:#5A6B7B;font-size:13px">
        Se adjunta una copia del formulario ${escaparHtml(solicitud.codigo)} en Word.
      </p>
    </div>
  `;
}

function tablaResumen(solicitud: SolicitudCompra) {
  const filas: Array<[string, string]> = [
    ["Solicitud", solicitud.codigo],
    ["Laboratorio", solicitud.laboratorio_nombre],
    ["Solicitante", solicitud.solicitante?.nombre ?? "—"],
    ["Área", solicitud.solicitante?.area || "—"],
    ["Fecha", formatearFechaHora(solicitud.creado_en)],
    [
      "Ítems",
      `${contarItems(solicitud.lineas)} línea(s) · ${formatearCantidad(
        totalCantidad(solicitud.lineas)
      )} pieza(s)`,
    ],
    ["Estado", ETIQUETA_ESTADO_COMPRA[solicitud.estado]],
  ];

  return `
    <table style="border-collapse:collapse;font-size:14px;width:100%;max-width:560px">
      ${filas
        .map(
          ([etiqueta, valor]) => `
        <tr>
          <td style="padding:6px 8px;border-bottom:1px solid #E2E8F0;color:#5A6B7B;width:34%">${escaparHtml(
            etiqueta
          )}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #E2E8F0">${escaparHtml(
            valor
          )}</td>
        </tr>`
        )
        .join("")}
    </table>
  `;
}

function escaparHtml(valor: string) {
  return valor
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
