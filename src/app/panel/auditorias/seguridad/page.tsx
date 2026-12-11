import Link from "next/link";
import { connection } from "next/server";
import { FiArrowRight } from "react-icons/fi";
import { BadgeEstadoAuditoria } from "@/components/estado-auditoria";
import { requireModulo } from "@/lib/auth";
import {
  formatearFecha,
  formatearPorcentaje,
  nivelSeguridad,
  type AuditoriaSeguridadFila,
  type LaboratorioAuditoria,
  type PerfilAuditoria,
} from "@/lib/auditorias";
import { createAdminClient } from "@/lib/supabase/admin";
import { primerError } from "@/lib/supabase/errores";
import { NuevaAuditoriaSeguridad } from "./components/nueva-auditoria";

export const instant = false;

export const metadata = {
  title: "Auditorías de seguridad | Gestión de Laboratorios",
};

export default async function AuditoriasSeguridadPage() {
  await connection();
  const perfil = await requireModulo("auditorias-seguridad");
  const esAdmin = perfil.rol === "admin";
  const puedeEditar = perfil.rol === "admin" || perfil.rol === "usuario";

  const supabase = createAdminClient();
  const [labsRes, auditoriasRes, perfilesRes] = await Promise.all([
    supabase
      .from("laboratorios")
      .select("id, codigo, nombre, ubicacion, activo")
      .order("nombre"),
    supabase
      .from("auditorias_seguridad")
      .select("*")
      .order("fecha", { ascending: false }),
    supabase.from("perfiles").select("id, nombre, rol"),
  ]);

  const errorCarga = primerError([
    labsRes.error,
    auditoriasRes.error,
    perfilesRes.error,
  ]);

  const laboratorios = (labsRes.data ?? []) as LaboratorioAuditoria[];
  const auditorias = (auditoriasRes.data ?? []) as AuditoriaSeguridadFila[];
  const perfiles = (perfilesRes.data ?? []) as PerfilAuditoria[];
  const labsPorId = new Map(laboratorios.map((lab) => [lab.id, lab]));
  const perfilesPorId = new Map(perfiles.map((p) => [p.id, p.nombre]));

  const completadas = auditorias.filter(
    (auditoria) => auditoria.estado === "completada"
  );
  const promedio =
    completadas.length > 0
      ? completadas.reduce(
          (suma, auditoria) => suma + auditoria.cumplimiento,
          0
        ) / completadas.length
      : 0;

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="etiqueta-tecnica text-[9px] text-acento">
            Auditorías / Seguridad
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-texto">
            Auditorías de seguridad
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-tenue">
            Evalúa actos y condiciones inseguras, calcula el cumplimiento y el
            índice de riesgo por laboratorio.
          </p>
          {esAdmin && (
            <Link
              href="/panel/auditorias/seguridad/catalogo"
              className="mt-2 inline-flex text-sm font-medium text-acento hover:underline"
            >
              Editar catálogo de riesgos
            </Link>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 text-right sm:grid-cols-3">
          <div className="rounded-lg border border-borde bg-tarjeta px-3 py-2">
            <p className="etiqueta-tecnica text-[8px] text-tenue">Total</p>
            <p className="text-lg font-semibold text-texto">
              {auditorias.length}
            </p>
          </div>
          <div className="rounded-lg border border-borde bg-tarjeta px-3 py-2">
            <p className="etiqueta-tecnica text-[8px] text-tenue">
              Completadas
            </p>
            <p className="text-lg font-semibold text-texto">
              {completadas.length}
            </p>
          </div>
          <div className="rounded-lg border border-borde bg-tarjeta px-3 py-2">
            <p className="etiqueta-tecnica text-[8px] text-tenue">
              Cumplimiento
            </p>
            <p className="text-lg font-semibold text-texto">
              {formatearPorcentaje(promedio)}
            </p>
          </div>
        </div>
      </section>

      {errorCarga && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          No se pudieron cargar las auditorías: {errorCarga}
        </p>
      )}

      {puedeEditar && (
        <NuevaAuditoriaSeguridad
          laboratorios={laboratorios.filter((lab) => lab.activo)}
        />
      )}

      {!puedeEditar && (
        <p className="rounded-xl border border-borde bg-tarjeta px-4 py-3 text-sm text-tenue">
          Estás viendo las auditorías en modo solo lectura.
        </p>
      )}

      <section className="rounded-xl border border-borde bg-tarjeta">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borde px-4 py-3">
          <h2 className="text-base font-semibold text-texto">
            Auditorías registradas
          </h2>
          <p className="text-xs text-tenue">{auditorias.length} registro(s)</p>
        </div>

        {auditorias.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-tenue">
            Todavía no hay auditorías de seguridad registradas.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem] border-collapse text-sm">
              <thead className="bg-superficie-clara text-left">
                <tr>
                  {[
                    "Número",
                    "Laboratorio",
                    "Fecha",
                    "Auditor",
                    "Estado",
                    "Cumplimiento",
                    "Índice",
                    "",
                  ].map((titulo) => (
                    <th
                      key={titulo}
                      className="border-b border-borde px-3 py-2 text-xs font-semibold text-tenue"
                    >
                      {titulo}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {auditorias.map((auditoria) => {
                  const lab = labsPorId.get(auditoria.laboratorio_id);
                  const nivel = nivelSeguridad(auditoria.cumplimiento);
                  return (
                    <tr
                      key={auditoria.id}
                      className="border-b border-borde/70 last:border-0"
                    >
                      <td className="px-3 py-2 font-medium text-texto">
                        {auditoria.numero}
                      </td>
                      <td className="px-3 py-2 text-texto">
                        {lab?.nombre ?? "Laboratorio"}
                      </td>
                      <td className="px-3 py-2 text-tenue">
                        {formatearFecha(auditoria.fecha)}
                      </td>
                      <td className="px-3 py-2 text-tenue">
                        {auditoria.auditores ??
                          (auditoria.auditor_id
                            ? perfilesPorId.get(auditoria.auditor_id)
                            : null) ??
                          "—"}
                      </td>
                      <td className="px-3 py-2">
                        <BadgeEstadoAuditoria estado={auditoria.estado} />
                      </td>
                      <td className="px-3 py-2">
                        <span className="font-semibold text-texto">
                          {formatearPorcentaje(auditoria.cumplimiento)}
                        </span>
                        <span className={`ml-2 text-xs ${nivel.clase}`}>
                          {nivel.nivel}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-tenue">
                        {formatearPorcentaje(auditoria.indice_riesgo)}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <Link
                          href={`/panel/auditorias/seguridad/${auditoria.id}`}
                          className="inline-flex items-center gap-1 text-sm font-medium text-acento hover:underline"
                        >
                          Abrir
                          <FiArrowRight className="size-4" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
