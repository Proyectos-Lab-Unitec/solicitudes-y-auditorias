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
  nivelSeguridad,
  type AuditoriaSeguridadFila,
  type LaboratorioAuditoria,
  type PerfilAuditoria,
  type RespuestaSeguridadFila,
} from "@/lib/auditorias";
import { createAdminClient } from "@/lib/supabase/admin";
import { primerError } from "@/lib/supabase/errores";
import { BotonEliminarAuditoriaSeguridad } from "../components/boton-eliminar";
import { FormularioAuditoriaSeguridad } from "../components/formulario-auditoria";

export const instant = false;

export const metadata = {
  title: "Auditoría de seguridad | Gestión de Laboratorios",
};

export default async function AuditoriaSeguridadDetallePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const perfil = await requireModulo("auditorias-seguridad");
  const { id } = await params;

  const supabase = createAdminClient();
  const { data: auditoria } = await supabase
    .from("auditorias_seguridad")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!auditoria) notFound();

  const [labRes, respuestasRes, perfilesRes] = await Promise.all([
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
    supabase.from("perfiles").select("id, nombre, rol"),
  ]);

  const errorCarga = primerError([
    labRes.error,
    respuestasRes.error,
    perfilesRes.error,
  ]);

  if (errorCarga || !labRes.data) notFound();

  const laboratorio = labRes.data as LaboratorioAuditoria;
  const respuestas = (respuestasRes.data ?? []) as RespuestaSeguridadFila[];
  const perfiles = (perfilesRes.data ?? []) as PerfilAuditoria[];
  const auditor =
    auditoria.auditores ??
    (auditoria.auditor_id
      ? perfiles.find((item) => item.id === auditoria.auditor_id)?.nombre
      : null) ??
    "—";
  const puedeEditar = perfil.rol === "admin" || perfil.rol === "usuario";
  const nivel = nivelSeguridad(auditoria.cumplimiento);

  return (
    <div className="space-y-5">
      <Link
        href="/panel/auditorias/seguridad"
        className="inline-flex items-center gap-2 text-sm font-medium text-tenue transition hover:text-acento"
      >
        <FiArrowLeft className="size-4" />
        Volver a auditorías de seguridad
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
              {formatearPorcentaje(auditoria.cumplimiento)} de cumplimiento ·{" "}
              <span className={nivel.clase}>{nivel.nivel}</span>
            </p>
            {auditoria.completado_en && (
              <p className="mt-1 text-xs text-tenue">
                Completada el {formatearFechaHora(auditoria.completado_en)}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <BotonDescarga
              href={`/api/auditorias/seguridad/${auditoria.id}/excel`}
              className="inline-flex items-center gap-2 rounded-lg border border-borde bg-white px-3 py-2 text-sm font-medium text-tenue transition hover:bg-superficie-clara hover:text-texto"
            >
              Descargar Excel
            </BotonDescarga>
            {puedeEditar && (
              <BotonEliminarAuditoriaSeguridad
                id={auditoria.id}
                numero={auditoria.numero}
                laboratorio={laboratorio.nombre}
              />
            )}
          </div>
        </div>
      </section>

      <FormularioAuditoriaSeguridad
        auditoria={auditoria as AuditoriaSeguridadFila}
        laboratorio={laboratorio}
        respuestas={respuestas}
        soloLectura={!puedeEditar}
      />
    </div>
  );
}
