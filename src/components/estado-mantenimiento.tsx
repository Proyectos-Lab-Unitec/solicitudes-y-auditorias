import {
  ETIQUETA_ESTADO_EJECUCION,
  ETIQUETA_ESTADO_MANTENIMIENTO,
  type EstadoEjecucion,
  type EstadoMantenimiento,
} from "@/lib/mantenimiento";

const ESTILOS_SOLICITUD: Record<EstadoMantenimiento, string> = {
  pendiente: "bg-amber-50 text-amber-700 ring-amber-100",
  devuelta: "bg-blue-50 text-blue-700 ring-blue-100",
  aprobada: "bg-green-50 text-green-700 ring-green-100",
  rechazada: "bg-red-50 text-red-700 ring-red-100",
  cancelada: "bg-slate-100 text-slate-600 ring-slate-200",
};

const ESTILOS_EJECUCION: Record<EstadoEjecucion, string> = {
  pendiente: "bg-amber-50 text-amber-700 ring-amber-100",
  en_proceso: "bg-blue-50 text-blue-700 ring-blue-100",
  en_espera_repuesto: "bg-orange-50 text-orange-700 ring-orange-100",
  completada: "bg-green-50 text-green-700 ring-green-100",
  cancelada: "bg-slate-100 text-slate-600 ring-slate-200",
};

export function BadgeEstadoMantenimiento({
  estado,
}: {
  estado: EstadoMantenimiento;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-1 text-[10px] font-semibold tracking-[0.08em] uppercase ring-1 ring-inset ${ESTILOS_SOLICITUD[estado]}`}
    >
      {ETIQUETA_ESTADO_MANTENIMIENTO[estado]}
    </span>
  );
}

export function BadgeEstadoEjecucion({
  estado,
}: {
  estado: EstadoEjecucion;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-1 text-[10px] font-semibold tracking-[0.08em] uppercase ring-1 ring-inset ${ESTILOS_EJECUCION[estado]}`}
    >
      {ETIQUETA_ESTADO_EJECUCION[estado]}
    </span>
  );
}
