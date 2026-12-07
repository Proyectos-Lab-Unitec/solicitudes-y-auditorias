import {
  ETIQUETA_ESTADO_DESCARTE,
  type EstadoDescarte,
} from "@/lib/descarte";

const ESTILOS: Record<EstadoDescarte, string> = {
  pendiente: "bg-amber-50 text-amber-700 ring-amber-100",
  devuelta: "bg-blue-50 text-blue-700 ring-blue-100",
  aprobada: "bg-green-50 text-green-700 ring-green-100",
  rechazada: "bg-red-50 text-red-700 ring-red-100",
  cancelada: "bg-slate-100 text-slate-600 ring-slate-200",
};

export function BadgeEstadoDescarte({ estado }: { estado: EstadoDescarte }) {
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-1 text-[10px] font-semibold tracking-[0.08em] uppercase ring-1 ring-inset ${ESTILOS[estado]}`}
    >
      {ETIQUETA_ESTADO_DESCARTE[estado]}
    </span>
  );
}
