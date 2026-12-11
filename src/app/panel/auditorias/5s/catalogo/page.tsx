import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { FiArrowLeft, FiPlus, FiSave, FiTrash2 } from "react-icons/fi";
import { BotonEnviar } from "@/components/boton-enviar";
import { requireModulo } from "@/lib/auth";
import {
  etiquetaPaso5S,
  type Criterio5S,
  type LaboratorioAuditoria,
  type Paso5S,
} from "@/lib/auditorias";
import { CLASE_INPUT } from "@/lib/estilos";
import { createAdminClient } from "@/lib/supabase/admin";
import { primerError } from "@/lib/supabase/errores";
import {
  eliminarCriterio5S,
  guardarCriterio5S,
  guardarPaso5S,
} from "../actions";

export const instant = false;

export const metadata = {
  title: "Catálogo 5S | Gestión de Laboratorios",
};

export default async function Catalogo5SPage({
  searchParams,
}: {
  searchParams: Promise<{ lab?: string; ok?: string; error?: string }>;
}) {
  await connection();
  const perfil = await requireModulo("auditorias-5s");
  if (perfil.rol !== "admin") redirect("/panel/auditorias/5s");
  const avisos = await searchParams;

  const supabase = createAdminClient();
  const [labsRes, pasosRes] = await Promise.all([
    supabase
      .from("laboratorios")
      .select("id, codigo, nombre, ubicacion, activo")
      .order("nombre"),
    supabase
      .from("catalogo_pasos_5s")
      .select("paso, nombre, peso, orden, activo")
      .order("orden"),
  ]);

  const laboratorios = (labsRes.data ?? []) as LaboratorioAuditoria[];
  const laboratorio =
    laboratorios.find((lab) => lab.id === avisos.lab) ??
    laboratorios.find((lab) => lab.activo) ??
    laboratorios[0];

  const { data: criteriosRes, error: errorCriterios } = laboratorio
    ? await supabase
        .from("catalogo_criterios_5s")
        .select(
          "id, laboratorio_id, paso, texto, puntaje_maximo, ayuda, orden, activo"
        )
        .eq("laboratorio_id", laboratorio.id)
        .order("paso")
        .order("orden")
    : { data: [], error: null };

  const errorCarga = primerError([
    labsRes.error,
    pasosRes.error,
    errorCriterios,
  ]);
  const pasos = (pasosRes.data ?? []) as Paso5S[];
  const criterios = (criteriosRes ?? []) as Criterio5S[];

  return (
    <div className="space-y-5">
      <Link
        href="/panel/auditorias/5s"
        className="inline-flex items-center gap-2 text-sm font-medium text-tenue transition hover:text-acento"
      >
        <FiArrowLeft className="size-4" />
        Volver a auditorías 5S
      </Link>

      <section>
        <p className="etiqueta-tecnica text-[9px] text-acento">
          Auditorías / 5S / Catálogo
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-texto">
          Catálogo de criterios 5S por laboratorio
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-tenue">
          Cada laboratorio tiene sus propios criterios. Los cambios aplican a las
          auditorías nuevas; las auditorías ya creadas conservan la copia de los
          criterios con los que se evaluaron.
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
          <select
            name="lab"
            defaultValue={laboratorio?.id ?? ""}
            className={CLASE_INPUT}
          >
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
          Ver criterios
        </button>
      </form>

      {laboratorio && (
        <div className="space-y-4">
          {pasos.map((paso) => {
            const propios = criterios.filter(
              (criterio) => criterio.paso === paso.paso
            );

            return (
              <section
                key={paso.paso}
                className="rounded-xl border border-borde bg-tarjeta"
              >
                <div className="border-b border-borde p-4">
                  <form
                    action={guardarPaso5S}
                    className="grid gap-3 sm:grid-cols-[0.6fr_1fr_0.5fr_auto_auto] sm:items-end"
                  >
                    <input type="hidden" name="paso" value={paso.paso} />
                    <input
                      type="hidden"
                      name="laboratorio_id"
                      value={laboratorio.id}
                    />
                    <div>
                      <p className="etiqueta-tecnica text-[9px] text-acento">
                        {etiquetaPaso5S(paso.paso)}
                      </p>
                      <p className="text-xs text-tenue">
                        {propios.length} criterio(s)
                      </p>
                    </div>
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-medium text-tenue">
                        Nombre
                      </span>
                      <input
                        type="text"
                        name="nombre"
                        defaultValue={paso.nombre}
                        maxLength={80}
                        className={CLASE_INPUT}
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-medium text-tenue">
                        Peso
                      </span>
                      <input
                        type="number"
                        name="peso"
                        defaultValue={paso.peso}
                        min={0.01}
                        max={100}
                        step="0.01"
                        className={CLASE_INPUT}
                      />
                    </label>
                    <label className="flex items-center gap-2 pb-2 text-sm text-tenue">
                      <input
                        type="checkbox"
                        name="activo"
                        defaultChecked={paso.activo}
                        className="size-4"
                      />
                      Activo
                    </label>
                    <BotonEnviar
                      className="inline-flex items-center gap-2 rounded-lg border border-borde bg-white px-3 py-2.5 text-sm font-medium text-tenue transition hover:bg-superficie-clara disabled:opacity-60"
                      pendingText="Guardando…"
                    >
                      <FiSave className="size-4" />
                      Guardar S
                    </BotonEnviar>
                  </form>
                </div>

                <div className="divide-y divide-borde">
                  {propios.map((criterio) => (
                    <form
                      key={criterio.id}
                      action={guardarCriterio5S}
                      className="grid gap-3 p-4 sm:grid-cols-[1fr_0.4fr_auto_auto] sm:items-end"
                    >
                      <input type="hidden" name="id" value={criterio.id} />
                      <input type="hidden" name="paso" value={paso.paso} />
                      <input
                        type="hidden"
                        name="laboratorio_id"
                        value={laboratorio.id}
                      />
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-medium text-tenue">
                          Criterio
                        </span>
                        <input
                          type="text"
                          name="texto"
                          defaultValue={criterio.texto}
                          maxLength={500}
                          className={CLASE_INPUT}
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-medium text-tenue">
                          Máx.
                        </span>
                        <input
                          type="number"
                          name="puntaje_maximo"
                          defaultValue={criterio.puntaje_maximo}
                          min={0.01}
                          max={100}
                          step="0.01"
                          className={CLASE_INPUT}
                        />
                      </label>
                      <label className="flex items-center gap-2 pb-2 text-sm text-tenue">
                        <input
                          type="checkbox"
                          name="activo"
                          defaultChecked={criterio.activo}
                          className="size-4"
                        />
                        Activo
                      </label>
                      <div className="flex gap-2">
                        <BotonEnviar
                          ariaLabel="Guardar criterio"
                          pendingText=""
                          className="rounded-lg border border-borde bg-white p-2.5 text-tenue transition hover:bg-superficie-clara disabled:opacity-60"
                        >
                          <FiSave className="size-4" />
                        </BotonEnviar>
                        <BotonEnviar
                          formAction={eliminarCriterio5S}
                          ariaLabel="Eliminar criterio"
                          pendingText=""
                          className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-red-700 transition hover:bg-red-100 disabled:opacity-60"
                        >
                          <FiTrash2 className="size-4" />
                        </BotonEnviar>
                      </div>
                    </form>
                  ))}

                  <form
                    action={guardarCriterio5S}
                    className="grid gap-3 bg-superficie-clara/40 p-4 sm:grid-cols-[1fr_0.4fr_auto] sm:items-end"
                  >
                    <input type="hidden" name="paso" value={paso.paso} />
                    <input
                      type="hidden"
                      name="laboratorio_id"
                      value={laboratorio.id}
                    />
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-medium text-tenue">
                        Nuevo criterio
                      </span>
                      <input
                        type="text"
                        name="texto"
                        required
                        maxLength={500}
                        placeholder="Describe el criterio que se evaluará."
                        className={CLASE_INPUT}
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-medium text-tenue">
                        Máx.
                      </span>
                      <input
                        type="number"
                        name="puntaje_maximo"
                        defaultValue={5}
                        min={0.01}
                        max={100}
                        step="0.01"
                        className={CLASE_INPUT}
                      />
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
                      className="inline-flex items-center gap-2 rounded-lg border border-borde bg-white px-3 py-2.5 text-sm font-medium text-tenue transition hover:bg-superficie-clara disabled:opacity-60 sm:col-start-3 sm:justify-self-end"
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
