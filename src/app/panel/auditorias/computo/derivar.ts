import {
  SEMANAS_POR_TRIMESTRE,
  TRIMESTRES,
  contarProblemas,
  inicioTrimestre,
  sumarDias,
  type ConfigTrimestre,
  type EstadoAuditoria,
  type Trimestre,
} from "@/lib/computo";
import type {
  AuditoriaFila,
  LaboratorioFila,
  RespuestaFila,
} from "@/lib/tipos-computo";

/** Configuración de trimestres indexada por año y trimestre. */
export function agruparConfigPorAnio(configuraciones: ConfigTrimestre[]) {
  const porAnio = new Map<number, Map<Trimestre, ConfigTrimestre>>();

  for (const config of configuraciones) {
    const delAnio = porAnio.get(config.anio) ?? new Map();
    delAnio.set(config.trimestre, config);
    porAnio.set(config.anio, delAnio);
  }

  return porAnio;
}

/** Configuración que consume el asistente de semanas (con fallback al calendario). */
export function configuracionWizard(
  configDelAnio: Map<Trimestre, ConfigTrimestre>,
  anio: number
) {
  const configuracion: Record<
    string,
    { fecha_inicio: string; configurado: boolean }
  > = {};

  for (const trimestre of TRIMESTRES) {
    const config = configDelAnio.get(trimestre);
    configuracion[trimestre] = config
      ? { fecha_inicio: config.fecha_inicio, configurado: true }
      : {
          fecha_inicio: inicioTrimestre(trimestre, anio),
          configurado: false,
        };
  }

  return configuracion;
}

/** Configuración con la forma que espera la descarga de Excel. */
export function configuracionParaExcel(configuraciones: ConfigTrimestre[]) {
  const salida: Record<string, Record<string, string>> = {};

  for (const config of configuraciones) {
    const delAnio = salida[String(config.anio)] ?? {};
    delAnio[config.trimestre] = config.fecha_inicio;
    salida[String(config.anio)] = delAnio;
  }

  return salida;
}

/** Cuenta de respuestas OK por auditoría. */
export function progresoPorAuditoria(respuestas: RespuestaFila[]) {
  const progreso = new Map<string, number>();

  for (const respuesta of respuestas) {
    if (respuesta.estado === "ok") {
      progreso.set(
        respuesta.auditoria_id,
        (progreso.get(respuesta.auditoria_id) ?? 0) + 1
      );
    }
  }

  return progreso;
}

export type AuditoriaConResumen = AuditoriaFila & {
  lab: LaboratorioFila | undefined;
  respondidas: number;
  total: number;
  problemas: number;
};

/** Une cada auditoría con su laboratorio, avance y problemas. */
export function resumirAuditorias({
  auditorias,
  labsPorId,
  computadorasActivasPorLab,
  itemsActivos,
  progreso,
}: {
  auditorias: AuditoriaFila[];
  labsPorId: Map<string, LaboratorioFila>;
  computadorasActivasPorLab: Map<string, number>;
  itemsActivos: number;
  progreso: Map<string, number>;
}): AuditoriaConResumen[] {
  return auditorias.map((auditoria) => {
    const computadorasActivas =
      computadorasActivasPorLab.get(auditoria.laboratorio_id) ?? 0;
    const respondidas = progreso.get(auditoria.id) ?? 0;

    return {
      ...auditoria,
      lab: labsPorId.get(auditoria.laboratorio_id),
      respondidas,
      total: computadorasActivas * itemsActivos,
      problemas:
        auditoria.estado === "completada"
          ? (auditoria.problemas ?? 0)
          : contarProblemas(computadorasActivas, itemsActivos, respondidas),
    };
  });
}

export type SemanaWizard = {
  numero: number;
  inicio: string;
  auditoria: { id: string; estado: EstadoAuditoria } | null;
};

/** Diez semanas del trimestre con la auditoría registrada, si existe. */
export function construirSemanasWizard({
  laboratorio,
  trimestre,
  anio,
  auditorias,
  configDelAnio,
  resumenPorId,
}: {
  laboratorio: LaboratorioFila | null;
  trimestre: Trimestre | null;
  anio: number;
  auditorias: AuditoriaFila[];
  configDelAnio: Map<Trimestre, ConfigTrimestre>;
  resumenPorId: Map<string, { id: string; estado: EstadoAuditoria }>;
}): SemanaWizard[] {
  if (!laboratorio || !trimestre) return [];

  const propias = auditorias.filter(
    (auditoria) =>
      auditoria.laboratorio_id === laboratorio.id &&
      auditoria.trimestre === trimestre
  );

  const ancla = propias.find(
    (auditoria) => auditoria.anio === anio && auditoria.numero_semana === 1
  );
  const inicio =
    ancla?.semana_inicio ??
    configDelAnio.get(trimestre)?.fecha_inicio ??
    inicioTrimestre(trimestre, anio);

  return Array.from({ length: SEMANAS_POR_TRIMESTRE }, (_, indice) => {
    const numero = indice + 1;
    const auditoria = propias.find(
      (semana) => semana.anio === anio && semana.numero_semana === numero
    );
    const resumen = auditoria ? resumenPorId.get(auditoria.id) : undefined;

    return {
      numero,
      inicio: sumarDias(inicio, indice * 7),
      auditoria: resumen
        ? {
            id: resumen.id,
            estado: resumen.estado,
          }
        : null,
    };
  });
}
