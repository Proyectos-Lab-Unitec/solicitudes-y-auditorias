import "server-only";

import {
  ETIQUETA_ESTADO_DESCARTE,
  ETIQUETA_TIPO_BAJA,
  formatearFechaHora,
} from "./descarte";
import { esCorreo } from "./compras";
import { correosHabilitados, enviarPorPowerAutomate } from "./correo";
import { listarCorreosActivos } from "./notificaciones-compra";
import { createAdminClient } from "./supabase/admin";
import { obtenerSolicitudDescarte } from "./supabase/descarte";
import type { SolicitudDescarte } from "./tipos-descarte";
import type { EstadoAccion } from "./types";

type TipoEnvio = "notificacion" | "confirmacion";
type ResultadoEnvio = EstadoAccion & { destinatario: string };

/**
 * Notifica una solicitud de descarte recién creada:
 * - a todos los correos activos de la lista compartida;
 * - al solicitante, con una confirmación.
 *
 * Se ejecuta después de responder al usuario (after) y nunca lanza.
 */
export async function notificarSolicitudDescarteCreada(solicitudId: string) {
  if (!correosHabilitados()) return;

  try {
    const { solicitud } = await obtenerSolicitudDescarte(solicitudId);
    if (!solicitud) return;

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
        })
      );
    }

    await Promise.allSettled(tareas);
  } catch (error) {
    console.error(
      "No se pudieron enviar las notificaciones de descarte:",
      error
    );
  }
}

async function enviarYRegistrar({
  solicitud,
  tipo,
  destinatario,
  asunto,
  cuerpo,
}: {
  solicitud: SolicitudDescarte;
  tipo: TipoEnvio;
  destinatario: string;
  asunto: string;
  cuerpo: string;
}): Promise<ResultadoEnvio> {
  const resultado = await enviarPorPowerAutomate({
    destinatario,
    asunto,
    cuerpo,
  });

  try {
    const supabase = createAdminClient();
    const { error } = await supabase.from("correos_descarte_envios").insert({
      solicitud_id: solicitud.id,
      tipo,
      destinatario,
      asunto,
      estado: resultado.ok ? "enviado" : "error",
      error: resultado.error,
    });

    if (error) {
      console.error(
        "No se pudo registrar el envío de correo de descarte:",
        error.message
      );
    }
  } catch (error) {
    console.error(
      "No se pudo registrar el envío de correo de descarte:",
      error
    );
  }

  return { ...resultado, destinatario };
}

function asuntoNotificacion(solicitud: SolicitudDescarte) {
  return `Nueva solicitud de descarte ${solicitud.codigo} · ${solicitud.laboratorio_nombre}`;
}

function asuntoConfirmacion(solicitud: SolicitudDescarte) {
  return `Solicitud de descarte ${solicitud.codigo} recibida`;
}

function cuerpoNotificacion(solicitud: SolicitudDescarte) {
  return `
    <div style="font-family:Arial,Helvetica,sans-serif;color:#222222;line-height:1.55;max-width:640px">
      <p style="margin:0 0 12px">Se registró una nueva solicitud de descarte en el sistema.</p>
      ${tablaResumen(solicitud)}
      <p style="margin:16px 0 4px"><strong>Motivo</strong></p>
      <p style="margin:0;white-space:pre-wrap">${escaparHtml(solicitud.motivo)}</p>
      <p style="margin:18px 0 0;color:#5A6B7B;font-size:13px">
        Este es un aviso automático del sistema de Gestión de Laboratorios.
      </p>
    </div>
  `;
}

function cuerpoConfirmacion(solicitud: SolicitudDescarte) {
  const nombre = solicitud.solicitante?.nombre ?? "colaborador";

  return `
    <div style="font-family:Arial,Helvetica,sans-serif;color:#222222;line-height:1.55;max-width:640px">
      <p style="margin:0 0 12px">Hola, ${escaparHtml(nombre)}:</p>
      <p style="margin:0 0 12px">
        Tu solicitud de descarte fue recibida correctamente. El equipo de
        Coordinación de Laboratorios la revisará y te dará seguimiento.
      </p>
      ${tablaResumen(solicitud)}
      <p style="margin:18px 0 0;color:#5A6B7B;font-size:13px">
        Este es un aviso automático del sistema de Gestión de Laboratorios.
      </p>
    </div>
  `;
}

function tablaResumen(solicitud: SolicitudDescarte) {
  const filas: Array<[string, string]> = [
    ["Solicitud", solicitud.codigo],
    ["Laboratorio", solicitud.laboratorio_nombre],
    ["Solicitante", solicitud.solicitante?.nombre ?? "—"],
    ["Área", solicitud.solicitante?.area || "—"],
    ["Tipo de baja", ETIQUETA_TIPO_BAJA[solicitud.tipo_baja]],
    ["Activos", String(solicitud.activos.length)],
    ["Fecha", formatearFechaHora(solicitud.creado_en)],
    ["Estado", ETIQUETA_ESTADO_DESCARTE[solicitud.estado]],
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
