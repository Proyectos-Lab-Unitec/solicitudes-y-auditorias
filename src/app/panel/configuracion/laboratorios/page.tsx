import { redirect } from "next/navigation";
import { connection } from "next/server";
import { requireModulo } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { primerError } from "@/lib/supabase/errores";
import type { LaboratorioConUso } from "@/lib/tipos-compra";
import { FormLaboratorio } from "./components/form-laboratorio";
import { ListaLaboratorios } from "./components/lista-laboratorios";

export const instant = false;

export const metadata = {
  title: "Laboratorios | Gestión de Laboratorios",
};

export default async function LaboratoriosPage() {
  await connection();
  const perfil = await requireModulo("configuracion-laboratorios");

  // El módulo es solo para admin; la comprobación evita depender solo del menú.
  if (perfil.rol !== "admin") redirect("/panel");

  const supabase = createAdminClient();

  const [labsRes, solicitudesRes] = await Promise.all([
    supabase
      .from("laboratorios")
      .select("id, codigo, nombre, ubicacion, activo")
      .order("nombre"),
    supabase.from("solicitudes_compra").select("laboratorio_id"),
  ]);

  const errorCarga = primerError([labsRes.error, solicitudesRes.error]);

  const uso = new Map<string, number>();
  for (const solicitud of solicitudesRes.data ?? []) {
    if (!solicitud.laboratorio_id) continue;
    uso.set(
      solicitud.laboratorio_id,
      (uso.get(solicitud.laboratorio_id) ?? 0) + 1
    );
  }

  const laboratorios: LaboratorioConUso[] = (labsRes.data ?? []).map(
    (laboratorio) => ({
      ...laboratorio,
      solicitudes: uso.get(laboratorio.id) ?? 0,
    })
  );

  const resumen = {
    total: laboratorios.length,
    activos: laboratorios.filter((laboratorio) => laboratorio.activo).length,
    conSolicitudes: laboratorios.filter(
      (laboratorio) => laboratorio.solicitudes > 0
    ).length,
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="etiqueta-tecnica text-[9px] text-acento">
            Configuración / Laboratorios
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-texto">
            Catálogo global de laboratorios
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-tenue">
            Una sola lista para compras, 5S, seguridad, mantenimiento y
            descarte. Las auditorías de cómputo conservan sus propios
            laboratorios.
          </p>
        </div>
      </section>

      <section className="grid grid-cols-3 overflow-hidden rounded-xl border border-borde bg-tarjeta">
        {[
          { etiqueta: "Total", valor: resumen.total },
          { etiqueta: "Activos", valor: resumen.activos },
          { etiqueta: "Con solicitudes", valor: resumen.conSolicitudes },
        ].map((item, indice) => (
          <div
            key={item.etiqueta}
            className={`p-4 ${indice > 0 ? "border-l border-borde" : ""}`}
          >
            <p className="etiqueta-tecnica text-[9px] text-tenue">
              {item.etiqueta}
            </p>
            <p className="mt-1 text-2xl font-semibold text-texto">
              {item.valor}
            </p>
          </div>
        ))}
      </section>

      {errorCarga && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          No se pudieron cargar los laboratorios: {errorCarga}
        </p>
      )}

      <FormLaboratorio />
      <ListaLaboratorios laboratorios={laboratorios} />
    </div>
  );
}
