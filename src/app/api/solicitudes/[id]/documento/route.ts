import { getPerfilActual } from "@/lib/auth";
import {
  generarDocumentoSolicitud,
  nombreArchivoSolicitud,
} from "@/lib/documentos/solicitud-compra";
import { obtenerSolicitud } from "@/lib/supabase/compras";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const perfil = await getPerfilActual();

  if (!perfil || !perfil.activo) {
    return new Response("No autorizado.", { status: 401 });
  }

  const { id } = await params;
  const { solicitud } = await obtenerSolicitud(id);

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

  const documento = await generarDocumentoSolicitud(solicitud);
  const cuerpo = new Uint8Array(documento).buffer as ArrayBuffer;

  return new Response(cuerpo, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="${nombreArchivoSolicitud(
        solicitud.codigo
      )}"`,
      "Cache-Control": "no-store",
    },
  });
}
