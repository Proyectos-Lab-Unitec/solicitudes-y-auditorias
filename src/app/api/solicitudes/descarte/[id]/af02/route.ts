import { getPerfilActual } from "@/lib/auth";
import {
  generarAf02Descarte,
  nombreArchivoAf02Descarte,
} from "@/lib/documentos/af02-descarte";
import { obtenerSolicitudDescarte } from "@/lib/supabase/descarte";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const perfil = await getPerfilActual();

  if (!perfil || !perfil.activo) {
    return new Response("No autorizado.", { status: 401 });
  }

  const { id } = await params;
  const { solicitud } = await obtenerSolicitudDescarte(id);

  if (!solicitud) {
    return new Response("Solicitud no encontrada.", { status: 404 });
  }

  const permitido =
    perfil.rol === "admin" ||
    perfil.rol === "consultor" ||
    (perfil.rol === "usuario" && solicitud.solicitante_id === perfil.id);

  if (!permitido) {
    return new Response("Solicitud no encontrada.", { status: 404 });
  }

  const documento = await generarAf02Descarte(solicitud);
  const cuerpo = new Uint8Array(documento).buffer as ArrayBuffer;

  return new Response(cuerpo, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${nombreArchivoAf02Descarte(
        solicitud.codigo
      )}"`,
      "Cache-Control": "no-store",
    },
  });
}
