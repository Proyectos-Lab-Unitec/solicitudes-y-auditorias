import "server-only";

import ExcelJS from "exceljs";
import {
  ETIQUETA_CATEGORIA_SEGURIDAD,
  ETIQUETA_EVALUACION_SEGURIDAD,
  formatearFecha,
  nivelSeguridad,
  type AuditoriaSeguridadFila,
  type LaboratorioAuditoria,
  type RespuestaSeguridadFila,
} from "@/lib/auditorias";

const AZUL = "FF1F3864";
const GRIS = "FFF2F2F2";
const BORDE = "FF9CA3AF";

function borde() {
  const lado = { style: "thin" as const, color: { argb: BORDE } };
  return { top: lado, bottom: lado, left: lado, right: lado };
}

export function nombreArchivoAuditoriaSeguridad(numero: string) {
  const limpio = numero.replace(/[^A-Za-z0-9-]/g, "");
  return `${limpio || "auditoria-seguridad"}.xlsx`;
}

export async function generarAuditoriaSeguridadExcel({
  auditoria,
  laboratorio,
  respuestas,
}: {
  auditoria: AuditoriaSeguridadFila;
  laboratorio: LaboratorioAuditoria;
  respuestas: RespuestaSeguridadFila[];
}): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Solicitudes y Auditorías";
  workbook.created = new Date();

  const hoja = workbook.addWorksheet("Auditoría de seguridad");
  hoja.columns = [
    { width: 22 },
    { width: 52 },
    { width: 9 },
    { width: 14 },
    { width: 42 },
    { width: 34 },
    { width: 20 },
    { width: 16 },
  ];

  hoja.mergeCells("A1:H1");
  const titulo = hoja.getCell("A1");
  titulo.value = "AUDITORÍA DE SEGURIDAD";
  titulo.font = { name: "Arial", size: 16, bold: true, color: { argb: "FFFFFFFF" } };
  titulo.fill = { type: "pattern", pattern: "solid", fgColor: { argb: AZUL } };
  titulo.alignment = { horizontal: "center", vertical: "middle" };
  hoja.getRow(1).height = 26;

  hoja.mergeCells("A2:H2");
  const subtitulo = hoja.getCell("A2");
  subtitulo.value = "Coordinación de Laboratorios · UNITEC";
  subtitulo.font = { name: "Arial", size: 11, bold: true, color: { argb: "FF374151" } };
  subtitulo.alignment = { horizontal: "center" };

  const datos = [
    ["Laboratorio", laboratorio.nombre, "Fecha", formatearFecha(auditoria.fecha)],
    ["Número", auditoria.numero, "Estado", auditoria.estado === "completada" ? "Completada" : "Borrador"],
    ["Auditor", auditoria.auditores ?? "—", "Cumplimiento", `${auditoria.cumplimiento.toFixed(2)}%`],
    ["Índice de riesgo", `${auditoria.indice_riesgo.toFixed(2)}%`, "Nivel", nivelSeguridad(auditoria.cumplimiento).nivel],
    ["Peso aplicable", String(auditoria.peso_total_aplicable), "Peso detectado", String(auditoria.peso_detectado)],
  ];

  let fila = 4;
  for (const [etiquetaA, valorA, etiquetaB, valorB] of datos) {
    hoja.getCell(fila, 1).value = etiquetaA;
    hoja.mergeCells(fila, 2, fila, 3);
    hoja.getCell(fila, 2).value = valorA;
    hoja.getCell(fila, 4).value = etiquetaB;
    hoja.mergeCells(fila, 5, fila, 8);
    hoja.getCell(fila, 5).value = valorB;

    for (const columna of [1, 2, 4, 5]) {
      const celda = hoja.getCell(fila, columna);
      celda.font = { name: "Arial", size: 10, bold: columna === 1 || columna === 4 };
      celda.alignment = { vertical: "middle", wrapText: true };
      celda.border = borde();
      if (columna === 1 || columna === 4) {
        celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: GRIS } };
      }
    }
    fila += 1;
  }

  fila += 1;
  const encabezados = [
    "Categoría",
    "Riesgo",
    "Peso",
    "Evaluación",
    "Hallazgo",
    "Acción",
    "Responsable",
    "Fecha compromiso",
  ];

  encabezados.forEach((texto, indice) => {
    const celda = hoja.getCell(fila, indice + 1);
    celda.value = texto;
    celda.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    celda.fill = { type: "pattern", pattern: "solid", fgColor: { argb: AZUL } };
    celda.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    celda.border = borde();
  });
  fila += 1;

  const ordenadas = [...respuestas].sort((a, b) => {
    if (a.categoria !== b.categoria) {
      return a.categoria === "acto_inseguro" ? -1 : 1;
    }
    return a.orden - b.orden;
  });

  for (const respuesta of ordenadas) {
    const hallazgos =
      Array.isArray(respuesta.hallazgos) && respuesta.hallazgos.length > 0
        ? respuesta.hallazgos
        : [
            {
              hallazgo: respuesta.hallazgo ?? "",
              accion: respuesta.accion ?? "",
              responsable: respuesta.responsable ?? "",
              fechaCompromiso: respuesta.fecha_compromiso ?? "",
            },
          ];

    for (const hallazgo of hallazgos) {
      const valores = [
        ETIQUETA_CATEGORIA_SEGURIDAD[respuesta.categoria],
        respuesta.descripcion,
        respuesta.peso_aplicado,
        ETIQUETA_EVALUACION_SEGURIDAD[respuesta.evaluacion],
        hallazgo.hallazgo ?? "",
        hallazgo.accion ?? "",
        hallazgo.responsable ?? "",
        hallazgo.fechaCompromiso
          ? formatearFecha(hallazgo.fechaCompromiso)
          : "",
      ];

      valores.forEach((valor, indice) => {
        const celda = hoja.getCell(fila, indice + 1);
        celda.value = valor;
        celda.font = { name: "Arial", size: 10 };
        celda.alignment = {
          vertical: "top",
          horizontal: indice === 2 ? "center" : "left",
          wrapText: true,
        };
        celda.border = borde();
        if (respuesta.evaluacion === "no_cumple") {
          celda.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFFEF2F2" },
          };
        }
      });

      fila += 1;
    }
  }

  if (respuestas.length === 0) {
    hoja.mergeCells(fila, 1, fila, 8);
    hoja.getCell(fila, 1).value = "Sin riesgos evaluados.";
    hoja.getCell(fila, 1).alignment = { horizontal: "center" };
    hoja.getCell(fila, 1).border = borde();
  }

  hoja.pageSetup = {
    orientation: "landscape",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    paperSize: 9,
    margins: {
      left: 0.3,
      right: 0.3,
      top: 0.5,
      bottom: 0.5,
      header: 0.2,
      footer: 0.2,
    },
  };

  return Buffer.from(await workbook.xlsx.writeBuffer());
}
