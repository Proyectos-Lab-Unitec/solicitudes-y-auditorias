import { getPerfilActual } from "@/lib/auth";
import type {
  Auditoria5SFila,
  LaboratorioAuditoria,
  Paso5S,
  Respuesta5SFila,
} from "@/lib/auditorias";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  generarAuditoria5sExcel,
  nombreArchivoAuditoria5s,
} from "@/lib/documentos/auditoria-5s-excel";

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
    .from("auditorias_5s")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!auditoria) {
    return new Response("Auditoría no encontrada.", { status: 404 });
  }

  const [{ data: laboratorio }, { data: respuestas }, { data: pasos }] =
    await Promise.all([
      supabase
        .from("laboratorios")
        .select("id, codigo, nombre, ubicacion, activo")
        .eq("id", auditoria.laboratorio_id)
        .maybeSingle(),
      supabase
        .from("auditorias_5s_respuestas")
        .select("*")
        .eq("auditoria_id", id)
        .order("orden"),
      supabase
        .from("catalogo_pasos_5s")
        .select("paso, nombre, peso, orden, activo")
        .order("orden"),
    ]);

  if (!laboratorio) {
    return new Response("Laboratorio no encontrado.", { status: 404 });
  }

  const documento = await generarAuditoria5sExcel({
    auditoria: auditoria as Auditoria5SFila,
    laboratorio: laboratorio as LaboratorioAuditoria,
    respuestas: (respuestas ?? []) as Respuesta5SFila[],
    pasos: (pasos ?? []) as Paso5S[],
  });

  return new Response(new Uint8Array(documento).buffer as ArrayBuffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${nombreArchivoAuditoria5s(
        auditoria.numero
      )}"`,
      "Cache-Control": "no-store",
    },
  });
}
