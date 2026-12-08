import "server-only";

import ExcelJS from "exceljs";
import { formatearFechaDocumento } from "@/lib/descarte";
import type { SolicitudDescarte } from "@/lib/tipos-descarte";
import { AF02_PLANTILLA_BASE64 } from "./af02-plantilla";

/** Primera fila de datos de activos en la plantilla original. */
const FILA_INICIO_ACTIVOS = 21;
/** Filas de activos que trae la plantilla original. */
const FILAS_ACTIVOS_PLANTILLA = 8;
/** Fila en blanco que separa los activos de los documentos de soporte. */
const FILA_SEPARACION = 29;
/** Columnas amarillas de cada fila de activo: D:E, F:G, H, I. */
const COLUMNAS_ACTIVO = [4, 5, 6, 7, 8, 9];
/** Columnas combinadas de la fecha de requerimiento (E11:O11). */
const COLUMNAS_FECHA = Array.from({ length: 11 }, (_, indice) => indice + 5);

export function nombreArchivoAf02Descarte(codigo: string) {
  const limpio = codigo.replace(/[^A-Za-z0-9-]/g, "");
  return `${limpio || "solicitud-de-descarte"}-AF-02.xlsx`;
}

export async function generarAf02Descarte(
  solicitud: SolicitudDescarte
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const plantilla = Buffer.from(AF02_PLANTILLA_BASE64, "base64");
  await workbook.xlsx.load(plantilla.buffer as ArrayBuffer);

  const hoja = workbook.getWorksheet("AF-02") ?? workbook.worksheets[0];

  agregarFilasNecesarias(hoja, solicitud.activos.length);
  llenarFecha(hoja, solicitud.fecha_requerimiento);
  llenarActivos(hoja, solicitud);
  await protegerHoja(hoja, solicitud.activos.length);

  return Buffer.from(await workbook.xlsx.writeBuffer());
}

function agregarFilasNecesarias(
  hoja: ExcelJS.Worksheet,
  totalActivos: number
) {
  const filasExtra = Math.max(0, totalActivos - FILAS_ACTIVOS_PLANTILLA);
  if (filasExtra === 0) return;

  const combinaciones = (hoja.model.merges ?? []).slice();
  const combinacionesMover = combinaciones.filter((rango) => {
    const filaInicial = Number(rango.match(/\d+/)?.[0] ?? 0);
    return filaInicial >= FILA_SEPARACION;
  });

  for (const rango of combinacionesMover) hoja.unMergeCells(rango);

  hoja.spliceRows(
    FILA_SEPARACION,
    0,
    ...Array.from({ length: filasExtra }, () => [])
  );

  for (const rango of combinacionesMover) {
    hoja.mergeCells(desplazarRango(rango, filasExtra));
  }

  for (let indice = 0; indice < filasExtra; indice += 1) {
    const fila = FILA_SEPARACION + indice;

    hoja.mergeCells(fila, 2, fila, 3);
    hoja.mergeCells(fila, 4, fila, 5);
    hoja.mergeCells(fila, 6, fila, 7);
    hoja.mergeCells(fila, 10, fila, 12);
    hoja.mergeCells(fila, 13, fila, 14);

    for (let columna = 2; columna <= 15; columna += 1) {
      hoja.getCell(fila, columna).style = hoja.getCell(28, columna).style;
    }

    const alto = hoja.getRow(28).height;
    if (alto) hoja.getRow(fila).height = alto;
  }
}

function desplazarRango(rango: string, filas: number) {
  return rango.replace(/([A-Z]+)(\d+)/g, (_todo, columna, fila) => {
    return `${columna}${Number(fila) + filas}`;
  });
}

function llenarFecha(hoja: ExcelJS.Worksheet, fecha: string) {
  const celda = hoja.getCell("E11");
  celda.value = formatearFechaDocumento(fecha);
}

function llenarActivos(
  hoja: ExcelJS.Worksheet,
  solicitud: SolicitudDescarte
) {
  // Solo se llenan las celdas amarillas del AF-02 (D:E, F:G, H e I). El resto
  // del formato queda igual que la plantilla original.
  solicitud.activos.forEach((activo, indice) => {
    const fila = FILA_INICIO_ACTIVOS + indice;

    hoja.getCell(fila, 4).value = activo.descripcion;
    hoja.getCell(fila, 6).value = activo.motivo_baja || solicitud.motivo;
    hoja.getCell(fila, 8).value = activo.cantidad;
    hoja.getCell(fila, 9).value = activo.etiqueta || "";
  });
}

async function protegerHoja(
  hoja: ExcelJS.Worksheet,
  totalActivos: number
) {
  for (const columna of COLUMNAS_FECHA) {
    hoja.getCell(11, columna).protection = { locked: false };
  }

  for (let indice = 0; indice < totalActivos; indice += 1) {
    const fila = FILA_INICIO_ACTIVOS + indice;
    for (const columna of COLUMNAS_ACTIVO) {
      hoja.getCell(fila, columna).protection = { locked: false };
    }
  }

  await hoja.protect("", {
    selectLockedCells: false,
    selectUnlockedCells: true,
    formatCells: false,
    formatColumns: false,
    formatRows: false,
    insertColumns: false,
    insertRows: false,
    insertHyperlinks: false,
    deleteColumns: false,
    deleteRows: false,
    sort: false,
    autoFilter: false,
    pivotTables: false,
    objects: false,
    scenarios: false,
  });
}
