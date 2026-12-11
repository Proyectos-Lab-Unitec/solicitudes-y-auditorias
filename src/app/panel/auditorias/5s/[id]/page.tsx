import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { FiArrowLeft } from "react-icons/fi";
import { BotonDescarga } from "@/components/boton-descarga";
import { BadgeEstadoAuditoria } from "@/components/estado-auditoria";
import { requireModulo } from "@/lib/auth";
import {
  formatearFecha,
  formatearFechaHora,
  formatearPorcentaje,
  type Auditoria5SFila,
  type LaboratorioAuditoria,
  type Paso5S,
  type PerfilAuditoria,
  type Respuesta5SFila,
} from "@/lib/auditorias";
import { createAdminClient } from "@/lib/supabase/admin";
import { primerError } from "@/lib/supabase/errores";
import { BotonEliminarAuditoria5S } from "../components/boton-eliminar";
import { FormularioAuditoria5S } from "../components/formulario-auditoria";

export const instant = false;

export const metadata = {
  title: "Auditoría 5S | Gestión de Laboratorios",
};

export default async function Auditoria5SDetallePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const perfil = await requireModulo("auditorias-5s");
  const { id } = await params;

  const supabase = createAdminClient();
  const { data: auditoria } = await supabase
    .from("auditorias_5s")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!auditoria) notFound();

  const [labRes, respuestasRes, pasosRes, perfilesRes] = await Promise.all([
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
    supabase.from("perfiles").select("id, nombre, rol"),
  ]);

  const errorCarga = primerError([
    labRes.error,
    respuestasRes.error,
    pasosRes.error,
    perfilesRes.error,
  ]);

  if (errorCarga || !labRes.data) notFound();

  const laboratorio = labRes.data as LaboratorioAuditoria;
  const respuestas = (respuestasRes.data ?? []) as Respuesta5SFila[];
  const pasos = (pasosRes.data ?? []) as Paso5S[];
  const perfiles = (perfilesRes.data ?? []) as PerfilAuditoria[];
  const auditor =
    auditoria.auditores ??
    (auditoria.auditor_id
      ? perfiles.find((item) => item.id === auditoria.auditor_id)?.nombre
      : null) ??
    "—";
  const puedeEditar = perfil.rol === "admin" || perfil.rol === "usuario";

  return (
    <div className="space-y-5">
      <Link
        href="/panel/auditorias/5s"
        className="inline-flex items-center gap-2 text-sm font-medium text-tenue transition hover:text-acento"
      >
        <FiArrowLeft className="size-4" />
        Volver a auditorías 5S
      </Link>

      <section className="rounded-xl border border-borde bg-tarjeta p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="etiqueta-tecnica text-[9px] text-acento">
                {auditoria.numero}
              </p>
              <BadgeEstadoAuditoria estado={auditoria.estado} />
            </div>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-texto">
              {laboratorio.nombre}
            </h1>
            <p className="mt-1 text-sm text-tenue">
              {formatearFecha(auditoria.fecha)} · {auditor} ·{" "}
              {formatearPorcentaje(auditoria.porcentaje)} ·{" "}
              {auditoria.puntaje_total.toFixed(2)}/
              {auditoria.puntaje_maximo.toFixed(2)} puntos
            </p>
            {auditoria.completado_en && (
              <p className="mt-1 text-xs text-tenue">
                Completada el {formatearFechaHora(auditoria.completado_en)}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <BotonDescarga
              href={`/api/auditorias/5s/${auditoria.id}/excel`}
              className="inline-flex items-center gap-2 rounded-lg border border-borde bg-white px-3 py-2 text-sm font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto"
            >
              Descargar Excel
            </BotonDescarga>
            {puedeEditar && (
              <BotonEliminarAuditoria5S
                id={auditoria.id}
                numero={auditoria.numero}
                laboratorio={laboratorio.nombre}
              />
            )}
          </div>
        </div>
      </section>

      <FormularioAuditoria5S
        auditoria={auditoria as Auditoria5SFila}
        laboratorio={laboratorio}
        respuestas={respuestas}
        pasos={pasos}
        soloLectura={!puedeEditar}
      />
    </div>
  );
}
