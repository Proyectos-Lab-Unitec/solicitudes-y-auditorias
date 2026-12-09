import {
  CLASE_ESTADO_AUDITORIA,
  ETIQUETA_ESTADO_AUDITORIA,
  type EstadoAuditoria,
} from "@/lib/auditorias";

export function BadgeEstadoAuditoria({ estado }: { estado: EstadoAuditoria }) {
  return (
    <span
      className={`inline-flex rounded-md px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.08em] uppercase ring-1 ring-inset ${CLASE_ESTADO_AUDITORIA[estado]}`}
    >
      {ETIQUETA_ESTADO_AUDITORIA[estado]}
    </span>
  );
}
