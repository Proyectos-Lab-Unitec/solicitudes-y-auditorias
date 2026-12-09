import "server-only";

import ExcelJS from "exceljs";
import {
  nombreHojaExcel,
  type Auditoria5SFila,
  type LaboratorioAuditoria,
  type Paso5S,
  type Respuesta5SFila,
} from "@/lib/auditorias";
import { AUDITORIA_5S_PLANTILLA_BASE64 } from "./auditoria-5s-plantilla";

const FILAS_POR_PASO: Record<number, number[]> = {
  1: [17, 18, 19, 20],
  2: [24, 25, 26, 27, 28],
  3: [32, 33, 34],
  4: [38, 39, 40],
  5: [44, 45, 46],
};

const FILAS_PUNTAJE: Record<number, number> = {
  1: 21,
  2: 29,
  3: 35,
  4: 41,
  5: 47,
};

const RANGOS_PUNTOS: Record<number, string> = {
  1: "H17:H20",
  2: "H24:H28",
  3: "H32:H34",
  4: "H38:H40",
  5: "H44:H46",
};

const FILAS_PESO: Record<number, number> = {
  1: 51,
  2: 52,
  3: 53,
  4: 54,
  5: 55,
};

const FILAS_RESUMEN = [60, 61, 62, 63, 64];
const FILAS_PUNTAJE_RESUMEN = [21, 29, 35, 41, 47];

export function nombreArchivoAuditoria5s(numero: string) {
  const limpio = numero.replace(/[^A-Za-z0-9-]/g, "");
  return `${limpio || "auditoria-5s"}.xlsx`;
}

export async function generarAuditoria5sExcel({
  auditoria,
  laboratorio,
  respuestas,
  pasos,
}: {
  auditoria: Auditoria5SFila;
  laboratorio: LaboratorioAuditoria;
  respuestas: Respuesta5SFila[];
  pasos: Paso5S[];
}): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const plantilla = Buffer.from(AUDITORIA_5S_PLANTILLA_BASE64, "base64");
  await workbook.xlsx.load(plantilla.buffer as ArrayBuffer);
  workbook.calcProperties.fullCalcOnLoad = true;

  const hoja = workbook.worksheets[0];
  hoja.name = nombreHojaExcel(`${laboratorio.nombre} ${auditoria.fecha}`);

  let total = 0;
  let totalMaximo = 0;
  const resumen: Array<{ puntaje: number; maximo: number }> = [];

  for (const paso of [...pasos].sort((a, b) => a.orden - b.orden || a.paso - b.paso)) {
    const filas = FILAS_POR_PASO[paso.paso] ?? [];
    const propias = respuestas
      .filter((respuesta) => respuesta.paso === paso.paso)
      .sort((a, b) => a.orden - b.orden);

    let maximo = 0;
    let perdidos = 0;

    filas.forEach((fila, indice) => {
      const respuesta = propias[indice];
      if (!respuesta) return;

      const max = Number(respuesta.puntaje_maximo);
      const perdido = Math.max(0, max - Number(respuesta.puntaje));
      maximo += max;
      perdidos += perdido;

      hoja.getCell(fila, 5).value = `${respuesta.criterio_orden}- ${respuesta.criterio_texto}`;
      hoja.getCell(fila, 7).value = respuesta.hallazgos;
      hoja.getCell(fila, 8).value = perdido;
      hoja.getCell(fila, 10).value = respuesta.observacion ?? "";
    });

    total += maximo - perdidos;
    totalMaximo += maximo;
    resumen.push({ puntaje: maximo - perdidos, maximo });

    const filaPuntaje = FILAS_PUNTAJE[paso.paso];
    if (filaPuntaje) {
      hoja.getCell(filaPuntaje, 8).value = {
        formula: `${maximo}-SUM(${RANGOS_PUNTOS[paso.paso]})`,
        result: maximo - perdidos,
      };
    }

    const filaPeso = FILAS_PESO[paso.paso];
    if (filaPeso) hoja.getCell(filaPeso, 12).value = maximo;
  }

  hoja.getCell("H49").value = {
    formula: "+SUM(H21,H29,H35,H41,H47)",
    result: total,
  };
  hoja.getCell("H56").value = {
    formula: "H49/L56",
    result: totalMaximo > 0 ? total / totalMaximo : 0,
  };

  resumen.forEach((item, indice) => {
    const fila = FILAS_RESUMEN[indice];
    const filaPuntaje = FILAS_PUNTAJE_RESUMEN[indice];
    if (!fila || !filaPuntaje) return;

    hoja.getCell(fila, 8).value = {
      formula: `H${filaPuntaje}`,
      result: item.puntaje,
    };
    hoja.getCell(fila, 9).value = {
      formula: `H${fila}/L${51 + indice}`,
      result: item.maximo > 0 ? item.puntaje / item.maximo : 0,
    };
  });

  hoja.getCell("K56").value = {
    formula: "SUM(H60:H64)",
    result: total,
  };
  hoja.getCell("L56").value = {
    formula: "SUM(L51:L55)",
    result: totalMaximo,
  };
  hoja.getCell("K57").value = {
    formula: "K56/L56",
    result: totalMaximo > 0 ? total / totalMaximo : 0,
  };

  return Buffer.from(await workbook.xlsx.writeBuffer());
}
