import { getPerfilActual } from "@/lib/auth";
import type {
  AuditoriaSeguridadFila,
  LaboratorioAuditoria,
  RespuestaSeguridadFila,
} from "@/lib/auditorias";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  generarAuditoriaSeguridadExcel,
  nombreArchivoAuditoriaSeguridad,
} from "@/lib/documentos/auditoria-seguridad-excel";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const perfil = await getPerfilActual();
  if (!perfil || !perfil.activo) {
    return new Response("No autorizado.", { status: 401 });
  }

  if (
    perfil.rol !== "admin" &&
    perfil.rol !== "usuario" &&
    perfil.rol !== "consultor"
  ) {
    return new Response("Sin acceso.", { status: 403 });
  }

  const { id } = await params;
  const supabase = createAdminClient();

  const { data: auditoria } = await supabase
    .from("auditorias_seguridad")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!auditoria) {
    return new Response("Auditoría no encontrada.", { status: 404 });
  }

  const [{ data: laboratorio }, { data: respuestas }] = await Promise.all([
    supabase
      .from("laboratorios")
      .select("id, codigo, nombre, ubicacion, activo")
      .eq("id", auditoria.laboratorio_id)
      .maybeSingle(),
    supabase
      .from("auditorias_seguridad_respuestas")
      .select("*")
      .eq("auditoria_id", id)
      .order("orden"),
  ]);

  if (!laboratorio) {
    return new Response("Laboratorio no encontrado.", { status: 404 });
  }

  const documento = await generarAuditoriaSeguridadExcel({
    auditoria: auditoria as AuditoriaSeguridadFila,
    laboratorio: laboratorio as LaboratorioAuditoria,
    respuestas: (respuestas ?? []) as RespuestaSeguridadFila[],
  });

  return new Response(new Uint8Array(documento).buffer as ArrayBuffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${nombreArchivoAuditoriaSeguridad(
        auditoria.numero
      )}"`,
      "Cache-Control": "no-store",
    },
  });
}
