import { Webhook } from "https://esm.sh/standardwebhooks@1.0.0";

/**
 * Send Email Hook de Supabase Auth -> Power Automate.
 *
 * Supabase firma cada petición con Standard Webhooks. El endpoint verifica la
 * firma y reenvía el correo al flujo de Power Automate que ya usa el proyecto
 * (`{ destinatario, asunto, cuerpo }`), así no se usa el SMTP integrado.
 *
 * Desplegar con:
 *   supabase functions deploy send-email --no-verify-jwt --use-api
 *
 * Secretos requeridos en el proyecto:
 *   SEND_EMAIL_HOOK_SECRET   v1,whsec_...
 *   POWER_AUTOMATE_URL       URL del trigger HTTP del flujo
 *   APP_URL                  URL pública del sitio (opcional, se deduce)
 */

type EmailAction =
  | "signup"
  | "invite"
  | "magiclink"
  | "recovery"
  | "email_change"
  | "email"
  | "reauthentication"
  | "password_changed_notification"
  | "email_changed_notification"
  | "phone_changed_notification"
  | "identity_linked_notification"
  | "identity_unlinked_notification"
  | "mfa_factor_enrolled_notification"
  | "mfa_factor_unenrolled_notification";

type EmailData = {
  token: string;
  token_hash: string;
  redirect_to: string;
  email_action_type: EmailAction;
  site_url: string;
  token_new: string;
  token_hash_new: string;
  old_email: string;
  old_phone: string;
};

type HookPayload = {
  user: {
    id: string;
    email: string;
    new_email?: string;
    user_metadata?: { nombre?: string };
  };
  email_data: EmailData;
};

const MAX_CUERPO_BYTES = 64 * 1024;

const ASUNTOS: Record<string, string> = {
  recovery: "Restablece tu contraseña · Gestión de Laboratorios",
  signup: "Confirma tu correo · Gestión de Laboratorios",
  invite: "Invitación · Gestión de Laboratorios",
  magiclink: "Tu enlace de acceso · Gestión de Laboratorios",
  email_change: "Confirma tu nuevo correo · Gestión de Laboratorios",
  email: "Confirma tu correo · Gestión de Laboratorios",
  reauthentication: "Tu código de verificación · Gestión de Laboratorios",
  password_changed_notification: "Tu contraseña cambió · Gestión de Laboratorios",
  email_changed_notification: "Tu correo cambió · Gestión de Laboratorios",
  phone_changed_notification: "Tu teléfono cambió · Gestión de Laboratorios",
  identity_linked_notification: "Se vinculó un método de acceso",
  identity_unlinked_notification: "Se eliminó un método de acceso",
  mfa_factor_enrolled_notification: "Se agregó un método de verificación",
  mfa_factor_unenrolled_notification: "Se eliminó un método de verificación",
};

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return json({ error: "Método no permitido." }, 405);
  }

  const payload = await req.text();

  if (payload.length > MAX_CUERPO_BYTES) {
    return json({ error: "Payload demasiado grande." }, 413);
  }

  const secret = (Deno.env.get("SEND_EMAIL_HOOK_SECRET") ?? "").trim();

  // Falla cerrado: sin secreto no se puede verificar quién envía el hook.
  if (!secret) {
    console.error("Falta SEND_EMAIL_HOOK_SECRET en la función send-email.");
    return json({ error: "Hook no configurado." }, 500);
  }

  let datos: HookPayload;

  try {
    const headers = Object.fromEntries(req.headers);
    const wh = new Webhook(secret.replace("v1,whsec_", ""));
    datos = wh.verify(payload, headers) as HookPayload;
  } catch (error) {
    console.error(
      "Firma inválida en el hook de correo:",
      error instanceof Error ? error.message : String(error)
    );
    return json({ error: "Firma inválida." }, 401);
  }

  const { user, email_data: emailData } = datos;
  const destinatario = (user.email ?? "").trim().toLowerCase();

  if (!esCorreoValido(destinatario)) {
    return json({ error: "Destinatario inválido." }, 400);
  }

  const nombre = (user.user_metadata?.nombre ?? "").trim();
  const appUrl = urlApp(emailData);

  let correos: Array<{ destinatario: string; asunto: string; cuerpo: string }>;

  try {
    correos = construirCorreos({
      accion: emailData.email_action_type,
      nombre,
      destinatario,
      emailData,
      appUrl,
      nuevoCorreo: user.new_email,
    });
  } catch (error) {
    console.error(
      "No se pudo construir el correo de Auth:",
      error instanceof Error ? error.message : String(error)
    );
    return json({ error: "No se pudo construir el correo." }, 500);
  }

  const tarea = enviarTodos(correos);
  const runtime = (globalThis as {
    EdgeRuntime?: { waitUntil?: (promise: Promise<unknown>) => void };
  }).EdgeRuntime;

  // Responder rápido a GoTrue; el envío sigue en segundo plano.
  if (runtime?.waitUntil) {
    runtime.waitUntil(tarea);
  } else {
    await tarea;
  }

  return json({}, 200);
});

function construirCorreos({
  accion,
  nombre,
  destinatario,
  emailData,
  appUrl,
  nuevoCorreo,
}: {
  accion: EmailAction;
  nombre: string;
  destinatario: string;
  emailData: EmailData;
  appUrl: string;
  nuevoCorreo?: string;
}) {
  // Cambio de correo con "Secure Email Change": Supabase manda dos tokens y
  // los nombres vienen invertidos por compatibilidad (ver documentación).
  if (accion === "email_change" && emailData.token_hash_new && nuevoCorreo) {
    return [
      correo({
        destinatario,
        asunto: ASUNTOS.email_change,
        nombre,
        titulo: "Confirma tu correo actual",
        texto:
          "Recibimos una solicitud para cambiar el correo de tu cuenta. Confirma el cambio desde este correo actual.",
        enlace: `${appUrl}/auth/callback?token_hash=${encodeURIComponent(
          emailData.token_hash_new
        )}&type=email_change&next=${encodeURIComponent("/panel")}`,
        etiqueta: "Confirmar cambio",
      }),
      correo({
        destinatario: nuevoCorreo,
        asunto: ASUNTOS.email_change,
        nombre,
        titulo: "Confirma tu nuevo correo",
        texto:
          "Confirma este correo para usarlo como nuevo acceso a tu cuenta.",
        enlace: `${appUrl}/auth/callback?token_hash=${encodeURIComponent(
          emailData.token_hash
        )}&type=email_change&next=${encodeURIComponent("/panel")}`,
        etiqueta: "Confirmar correo",
      }),
    ];
  }

  if (esNotificacion(accion)) {
    return [
      correo({
        destinatario,
        asunto: ASUNTOS[accion] ?? "Aviso de seguridad",
        nombre,
        titulo: "Aviso de seguridad",
        texto: textoNotificacion(accion, emailData, nuevoCorreo),
      }),
    ];
  }

  const enlace = enlaceVerificacion(emailData, appUrl);
  const etiqueta =
    accion === "recovery"
      ? "Crear nueva contraseña"
      : accion === "signup"
        ? "Confirmar correo"
        : accion === "invite"
          ? "Aceptar invitación"
          : "Continuar";

  return [
    correo({
      destinatario,
      asunto: ASUNTOS[accion] ?? "Acceso a Gestión de Laboratorios",
      nombre,
      titulo:
        accion === "recovery"
          ? "Restablece tu contraseña"
          : accion === "signup"
            ? "Confirma tu correo"
            : accion === "invite"
              ? "Invitación al sistema"
              : "Tu enlace de acceso",
      texto:
        accion === "recovery"
          ? "Recibimos una solicitud para restablecer la contraseña de tu cuenta. El enlace vence pronto y solo puede usarse una vez. Si no lo solicitaste, ignora este correo."
          : "Usa el siguiente enlace para continuar. Si no esperabas este correo, puedes ignorarlo.",
      enlace,
      etiqueta,
      codigo: accion === "reauthentication" ? emailData.token : undefined,
    }),
  ];
}

/**
 * Para recuperación se usa el callback de la app con `token_hash`, así
 * funciona aunque el correo se abra en otro dispositivo (sin verifier PKCE).
 * Para el resto se usa el verificador estándar de Supabase.
 */
function enlaceVerificacion(emailData: EmailData, appUrl: string) {
  if (emailData.email_action_type === "recovery" && emailData.redirect_to) {
    try {
      const url = new URL(emailData.redirect_to);
      url.searchParams.set("token_hash", emailData.token_hash);
      url.searchParams.set("type", "recovery");

      if (!url.searchParams.get("next")) {
        url.searchParams.set("next", "/restablecer");
      }

      return url.toString();
    } catch {
      // Si redirect_to no es una URL válida, se usa el fallback de abajo.
    }
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const params = new URLSearchParams({
    token: emailData.token_hash,
    type: emailData.email_action_type,
    redirect_to: emailData.redirect_to || emailData.site_url || appUrl,
  });

  return `${supabaseUrl}/auth/v1/verify?${params.toString()}`;
}

function urlApp(emailData: EmailData) {
  const configurada = (Deno.env.get("APP_URL") ?? "").trim().replace(/\/$/, "");
  if (configurada) return configurada;

  try {
    return new URL(emailData.redirect_to || emailData.site_url).origin;
  } catch {
    return Deno.env.get("SITE_URL") ?? "https://gestion-laboratorios.netlify.app";
  }
}

function textoNotificacion(
  accion: EmailAction,
  emailData: EmailData,
  nuevoCorreo?: string
) {
  switch (accion) {
    case "password_changed_notification":
      return "La contraseña de tu cuenta fue actualizada. Si no reconoces este cambio, contacta al administrador.";
    case "email_changed_notification":
      return `El correo de tu cuenta cambió de ${
        emailData.old_email || "—"
      } a ${nuevoCorreo || "—"}. Si no reconoces este cambio, contacta al administrador.`;
    case "phone_changed_notification":
      return "El teléfono de tu cuenta fue actualizado. Si no reconoces este cambio, contacta al administrador.";
    case "identity_linked_notification":
      return "Se vinculó un nuevo método de acceso a tu cuenta. Si no reconoces este cambio, contacta al administrador.";
    case "identity_unlinked_notification":
      return "Se eliminó un método de acceso de tu cuenta. Si no reconoces este cambio, contacta al administrador.";
    case "mfa_factor_enrolled_notification":
      return "Se agregó un nuevo método de verificación a tu cuenta. Si no reconoces este cambio, contacta al administrador.";
    case "mfa_factor_unenrolled_notification":
      return "Se eliminó un método de verificación de tu cuenta. Si no reconoces este cambio, contacta al administrador.";
    default:
      return "Se realizó un cambio de seguridad en tu cuenta.";
  }
}

function esNotificacion(accion: EmailAction) {
  return accion.endsWith("_notification");
}

function correo({
  destinatario,
  asunto,
  nombre,
  titulo,
  texto,
  enlace,
  etiqueta,
  codigo,
}: {
  destinatario: string;
  asunto: string;
  nombre: string;
  titulo: string;
  texto: string;
  enlace?: string;
  etiqueta?: string;
  codigo?: string;
}) {
  const saludo = nombre ? `Hola, ${escaparHtml(nombre)}:` : "Hola:";
  const boton =
    enlace && etiqueta
      ? `<p style="margin:24px 0"><a href="${escaparHtml(
          enlace
        )}" style="display:inline-block;background:#0f49b6;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:8px">${escaparHtml(
          etiqueta
        )}</a></p>
         <p style="margin:0 0 12px;color:#5A6B7B;font-size:12px;word-break:break-all">Si el botón no funciona, copia este enlace:<br>${escaparHtml(
           enlace
         )}</p>`
      : "";
  const bloqueCodigo = codigo
    ? `<p style="margin:16px 0;font-size:24px;font-weight:700;letter-spacing:4px;color:#0f49b6">${escaparHtml(
        codigo
      )}</p>`
    : "";

  return {
    destinatario,
    asunto,
    cuerpo: `
      <div style="font-family:Arial,Helvetica,sans-serif;color:#222222;line-height:1.55;max-width:640px">
        <p style="margin:0 0 12px">${saludo}</p>
        <h2 style="margin:0 0 12px;font-size:20px;color:#0f49b6">${escaparHtml(
          titulo
        )}</h2>
        <p style="margin:0 0 12px">${escaparHtml(texto)}</p>
        ${bloqueCodigo}
        ${boton}
        <p style="margin:18px 0 0;color:#5A6B7B;font-size:13px">
          Este es un aviso automático del sistema de Gestión de Laboratorios.
        </p>
      </div>
    `,
  };
}

async function enviarTodos(
  correos: Array<{ destinatario: string; asunto: string; cuerpo: string }>
) {
  const resultados = await Promise.allSettled(correos.map(enviarPorPowerAutomate));

  resultados.forEach((resultado, indice) => {
    if (resultado.status === "rejected") {
      console.error(
        `No se pudo enviar el correo de Auth (${correos[indice]?.asunto}):`,
        resultado.reason instanceof Error
          ? resultado.reason.message
          : String(resultado.reason)
      );
    }
  });
}

async function enviarPorPowerAutomate({
  destinatario,
  asunto,
  cuerpo,
}: {
  destinatario: string;
  asunto: string;
  cuerpo: string;
}) {
  const url = (Deno.env.get("POWER_AUTOMATE_URL") ?? "").trim();

  if (!url) {
    throw new Error("Falta POWER_AUTOMATE_URL en la función send-email.");
  }

  const respuesta = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ destinatario, asunto, cuerpo }),
    signal: AbortSignal.timeout(20_000),
  });

  if (!respuesta.ok) {
    const detalle = await respuesta.text().catch(() => "");
    throw new Error(
      `Power Automate respondió HTTP ${respuesta.status}.${
        detalle ? ` ${detalle.slice(0, 200)}` : ""
      }`
    );
  }
}

function esCorreoValido(correo: string) {
  return (
    correo.length <= 254 &&
    /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]+$/.test(
      correo
    )
  );
}

function escaparHtml(valor: string) {
  return valor
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function json(cuerpo: unknown, status: number) {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
