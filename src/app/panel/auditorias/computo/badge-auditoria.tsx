import {
  CLASE_AUDITORIA,
  ETIQUETA_AUDITORIA,
  type EstadoAuditoria,
} from "@/lib/computo";

/** Etiqueta de estado de una auditoría semanal (borrador / completada). */
export function BadgeAuditoria({ estado }: { estado: EstadoAuditoria }) {
  return (
    <span
      className={`inline-flex rounded-md px-2 py-1 text-[10px] font-semibold tracking-[0.08em] uppercase ring-1 ring-inset ${CLASE_AUDITORIA[estado]}`}
    >
      {ETIQUETA_AUDITORIA[estado]}
    </span>
  );
}
