import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { FiArrowLeft, FiPlus, FiSave, FiTrash2 } from "react-icons/fi";
import { BotonEnviar } from "@/components/boton-enviar";
import { requireModulo } from "@/lib/auth";
import {
  CATEGORIAS_SEGURIDAD,
  ETIQUETA_CATEGORIA_SEGURIDAD,
  ETIQUETA_PESO_SEGURIDAD,
  type LaboratorioAuditoria,
  type RiesgoSeguridad,
} from "@/lib/auditorias";
import { CLASE_INPUT } from "@/lib/estilos";
import { createAdminClient } from "@/lib/supabase/admin";
import { primerError } from "@/lib/supabase/errores";
import {
  eliminarRiesgoSeguridad,
  guardarRiesgoSeguridad,
} from "../actions";

export const instant = false;

export const metadata = {
  title: "Catálogo de riesgos | Gestión de Laboratorios",
};

export default async function CatalogoSeguridadPage({
  searchParams,
}: {
  searchParams: Promise<{ lab?: string; ok?: string; error?: string }>;
}) {
  await connection();
  const perfil = await requireModulo("auditorias-seguridad");
  if (perfil.rol !== "admin") redirect("/panel/auditorias/seguridad");
  const avisos = await searchParams;

  const supabase = createAdminClient();
  const { data: labs } = await supabase
    .from("laboratorios")
    .select("id, codigo, nombre, ubicacion, activo")
    .order("nombre");

  const laboratorios = (labs ?? []) as LaboratorioAuditoria[];
  const laboratorio =
    laboratorios.find((lab) => lab.id === avisos.lab) ??
    laboratorios.find((lab) => lab.activo) ??
    laboratorios[0];

  const { data: riesgos, error } = laboratorio
    ? await supabase
        .from("catalogo_riesgos_seguridad")
        .select("id, laboratorio_id, categoria, descripcion, peso, orden, activo")
        .eq("laboratorio_id", laboratorio.id)
        .order("categoria")
        .order("orden")
    : { data: [], error: null };

  const errorCarga = primerError([error]);
  const lista = (riesgos ?? []) as RiesgoSeguridad[];

  return (
    <div className="space-y-5">
      <Link
        href="/panel/auditorias/seguridad"
        className="inline-flex items-center gap-2 text-sm font-medium text-tenue transition hover:text-acento"
      >
        <FiArrowLeft className="size-4" />
        Volver a auditorías de seguridad
      </Link>

      <section>
        <p className="etiqueta-tecnica text-[9px] text-acento">
          Auditorías / Seguridad / Catálogo
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-texto">
          Catálogo de riesgos por laboratorio
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-tenue">
          Los cambios aplican a las auditorías nuevas. Las auditorías ya creadas
          conservan la copia de los riesgos con los que se evaluaron.
        </p>
      </section>

      {avisos.ok && (
        <p className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          Catálogo actualizado.
        </p>
      )}

      {avisos.error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {avisos.error}
        </p>
      )}

      {errorCarga && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          No se pudo cargar el catálogo: {errorCarga}
        </p>
      )}

      <form
        method="get"
        className="flex flex-wrap items-end gap-3 rounded-xl border border-borde bg-tarjeta p-4"
      >
        <label className="block max-w-sm flex-1">
          <span className="mb-1 block text-[11px] font-medium text-tenue">
            Laboratorio
          </span>
          <select name="lab" defaultValue={laboratorio?.id ?? ""} className={CLASE_INPUT}>
            {laboratorios.map((lab) => (
              <option key={lab.id} value={lab.id}>
                {lab.codigo} · {lab.nombre}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="rounded-lg border border-borde bg-white px-4 py-2.5 text-sm font-medium text-tenue transition hover:bg-superficie-clara"
        >
          Ver catálogo
        </button>
      </form>

      {laboratorio && (
        <div className="space-y-4">
          {CATEGORIAS_SEGURIDAD.map((categoria) => {
            const propios = lista
              .filter((riesgo) => riesgo.categoria === categoria)
              .sort((a, b) => a.orden - b.orden);

            return (
              <section
                key={categoria}
                className="rounded-xl border border-borde bg-tarjeta"
              >
                <div className="border-b border-borde px-4 py-3">
                  <h2 className="text-base font-semibold text-texto">
                    {ETIQUETA_CATEGORIA_SEGURIDAD[categoria]}
                  </h2>
                  <p className="text-xs text-tenue">
                    {propios.length} riesgo(s) configurado(s)
                  </p>
                </div>

                <div className="divide-y divide-borde">
                  {propios.map((riesgo) => (
                    <form
                      key={riesgo.id}
                      action={guardarRiesgoSeguridad}
                      className="grid gap-3 p-4 sm:grid-cols-[1fr_0.5fr_auto_auto] sm:items-end"
                    >
                      <input type="hidden" name="id" value={riesgo.id} />
                      <input
                        type="hidden"
                        name="laboratorio_id"
                        value={laboratorio.id}
                      />
                      <input
                        type="hidden"
                        name="categoria"
                        value={categoria}
                      />
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-medium text-tenue">
                          Riesgo
                        </span>
                        <input
                          type="text"
                          name="descripcion"
                          defaultValue={riesgo.descripcion}
                          maxLength={500}
                          className={CLASE_INPUT}
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-medium text-tenue">
                          Peso
                        </span>
                        <select
                          name="peso"
                          defaultValue={riesgo.peso}
                          className={CLASE_INPUT}
                        >
                          {[1, 2, 3, 4, 5].map((peso) => (
                            <option key={peso} value={peso}>
                              {peso} · {ETIQUETA_PESO_SEGURIDAD[peso]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="flex items-center gap-2 pb-2 text-sm text-tenue">
                        <input
                          type="checkbox"
                          name="activo"
                          defaultChecked={riesgo.activo}
                          className="size-4"
                        />
                        Activo
                      </label>
                      <div className="flex gap-2">
                        <BotonEnviar
                          ariaLabel="Guardar riesgo"
                          pendingText=""
                          className="rounded-lg border border-borde bg-white p-2.5 text-tenue transition hover:bg-superficie-clara disabled:opacity-60"
                        >
                          <FiSave className="size-4" />
                        </BotonEnviar>
                        <BotonEnviar
                          formAction={eliminarRiesgoSeguridad}
                          ariaLabel="Eliminar riesgo"
                          pendingText=""
                          className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-red-700 transition hover:bg-red-100 disabled:opacity-60"
                        >
                          <FiTrash2 className="size-4" />
                        </BotonEnviar>
                      </div>
                    </form>
                  ))}

                  <form
                    action={guardarRiesgoSeguridad}
                    className="grid gap-3 bg-superficie-clara/40 p-4 sm:grid-cols-[1fr_0.5fr_auto_auto] sm:items-end"
                  >
                    <input
                      type="hidden"
                      name="laboratorio_id"
                      value={laboratorio.id}
                    />
                    <input type="hidden" name="categoria" value={categoria} />
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-medium text-tenue">
                        Nuevo riesgo
                      </span>
                      <input
                        type="text"
                        name="descripcion"
                        required
                        maxLength={500}
                        placeholder="Describe el acto o condición insegura."
                        className={CLASE_INPUT}
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-medium text-tenue">
                        Peso
                      </span>
                      <select name="peso" defaultValue={1} className={CLASE_INPUT}>
                        {[1, 2, 3, 4, 5].map((peso) => (
                          <option key={peso} value={peso}>
                            {peso} · {ETIQUETA_PESO_SEGURIDAD[peso]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex items-center gap-2 pb-2 text-sm text-tenue">
                      <input
                        type="checkbox"
                        name="activo"
                        defaultChecked
                        className="size-4"
                      />
                      Activo
                    </label>
                    <BotonEnviar
                      className="inline-flex items-center gap-2 rounded-lg border border-borde bg-white px-3 py-2.5 text-sm font-medium text-tenue transition hover:bg-superficie-clara disabled:opacity-60"
                      pendingText="Agregando…"
                    >
                      <FiPlus className="size-4" />
                      Agregar
                    </BotonEnviar>
                  </form>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
