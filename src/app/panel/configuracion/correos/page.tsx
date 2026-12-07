import { redirect } from "next/navigation";
import { connection } from "next/server";
import { requireModulo } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { primerError } from "@/lib/supabase/errores";
import type { CorreoCompra } from "@/lib/tipos-compra";
import { FormCorreo } from "./components/form-correo";
import { ListaCorreos } from "./components/lista-correos";

export const instant = false;

export const metadata = {
  title: "Correos de notificación | Gestión de Laboratorios",
};

export default async function CorreosPage() {
  await connection();
  const perfil = await requireModulo("configuracion-correos");

  if (perfil.rol !== "admin") redirect("/panel");

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("correos_compra")
    .select("id, correo, activo, creado_en")
    .order("activo", { ascending: false })
    .order("correo");

  const errorCarga = primerError([error]);
  const correos = (data ?? []) as CorreoCompra[];

  const resumen = {
    total: correos.length,
    activos: correos.filter((correo) => correo.activo).length,
    inactivos: correos.filter((correo) => !correo.activo).length,
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="etiqueta-tecnica text-[9px] text-acento">
            Configuración / Correos
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-texto">
            Correos de notificación
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-tenue">
            Cada vez que se crea una solicitud de compra, mantenimiento o
            descarte, se notifica a los correos activos de esta lista. Los
            documentos se descargan desde el detalle de la solicitud y el
            solicitante recibe además una confirmación en su correo
            institucional.
          </p>
        </div>
      </section>

      <section className="grid grid-cols-3 overflow-hidden rounded-xl border border-borde bg-tarjeta">
        {[
          { etiqueta: "Total", valor: resumen.total },
          { etiqueta: "Activos", valor: resumen.activos },
          { etiqueta: "Inactivos", valor: resumen.inactivos },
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
          No se pudieron cargar los correos: {errorCarga}
        </p>
      )}

      <FormCorreo />
      <ListaCorreos correos={correos} />
    </div>
  );
}
