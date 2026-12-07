import "server-only";

import ExcelJS from "exceljs";
import {
  ETIQUETA_TIPO_BAJA,
  formatearFechaDocumento,
  TIPOS_BAJA,
} from "@/lib/descarte";
import type { SolicitudDescarte } from "@/lib/tipos-descarte";

const ARGB_TEXTO = "FF0A1633";
const ARGB_BLANCO = "FFFFFFFF";
const ARGB_AZUL = "FF0F49B6";
const ARGB_AZUL_CLARO = "FFDCE6F7";
const ARGB_CLARO = "FFF6F8FC";
const ARGB_BORDE = "FF000000";

function borde() {
  const lado = { style: "thin" as const, color: { argb: ARGB_BORDE } };
  return {
    left: lado,
    right: lado,
    top: lado,
    bottom: lado,
  };
}

function relleno(argb: string) {
  return {
    type: "pattern" as const,
    pattern: "solid" as const,
    fgColor: { argb },
    bgColor: { argb },
  };
}

function estilo(
  celda: ExcelJS.Cell,
  opciones?: {
    negrita?: boolean;
    fondo?: string;
    color?: string;
    centrado?: boolean;
    wrap?: boolean;
    tamano?: number;
    borde?: boolean;
  }
) {
  celda.font = {
    name: "Arial",
    size: opciones?.tamano ?? 10,
    bold: opciones?.negrita,
    color: { argb: opciones?.color ?? ARGB_TEXTO },
  };
  celda.alignment = {
    vertical: "middle",
    horizontal: opciones?.centrado ? "center" : "left",
    wrapText: opciones?.wrap ?? false,
  };

  if (opciones?.fondo) {
    celda.fill = relleno(opciones.fondo);
  }

  if (opciones?.borde !== false) {
    celda.border = borde();
  }
}

function titulo(hoja: ExcelJS.Worksheet, fila: number, texto: string) {
  hoja.mergeCells(fila, 1, fila, 8);
  const celda = hoja.getCell(fila, 1);
  celda.value = texto;
  estilo(celda, {
    negrita: true,
    fondo: ARGB_AZUL,
    color: ARGB_BLANCO,
    centrado: true,
    tamano: 12,
  });
}

function subtitulo(hoja: ExcelJS.Worksheet, fila: number, texto: string) {
  hoja.mergeCells(fila, 1, fila, 8);
  const celda = hoja.getCell(fila, 1);
  celda.value = texto;
  estilo(celda, {
    negrita: true,
    fondo: ARGB_AZUL_CLARO,
    centrado: true,
  });
}

export function nombreArchivoAf02Descarte(codigo: string) {
  const limpio = codigo.replace(/[^A-Za-z0-9-]/g, "");
  return `${limpio || "solicitud-de-descarte"}-AF-02.xlsx`;
}

export async function generarAf02Descarte(
  solicitud: SolicitudDescarte
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Solicitudes y Auditorías";
  workbook.created = new Date();

  const hoja = workbook.addWorksheet("AF-02");

  hoja.columns = [
    { width: 15 },
    { width: 34 },
    { width: 28 },
    { width: 10 },
    { width: 16 },
    { width: 16 },
    { width: 16 },
    { width: 18 },
  ];

  titulo(hoja, 1, "FORMATO AF-02");
  subtitulo(hoja, 2, "DEPARTAMENTO DE CONTABILIDAD");
  titulo(hoja, 3, "REQUERIMIENTO DE BAJA DE ACTIVO");

  hoja.getCell("A5").value = "Compañía";
  estilo(hoja.getCell("A5"), { negrita: true, fondo: ARGB_CLARO });
  hoja.getCell("B5").value = "UNITEC";
  estilo(hoja.getCell("B5"));

  hoja.getCell("C5").value = "Fecha de Requerimiento";
  estilo(hoja.getCell("C5"), { negrita: true, fondo: ARGB_CLARO });
  hoja.mergeCells("D5:E5");
  hoja.getCell("D5").value = formatearFechaDocumento(
    solicitud.fecha_requerimiento
  );
  estilo(hoja.getCell("D5"), { centrado: true });

  hoja.getCell("A7").value = "Tipo de Baja";
  estilo(hoja.getCell("A7"), { negrita: true, fondo: ARGB_CLARO });

  TIPOS_BAJA.forEach((tipo, indice) => {
    const columna = indice + 2;
    const celda = hoja.getCell(7, columna);
    celda.value = `${tipo === solicitud.tipo_baja ? "X" : ""} ${ETIQUETA_TIPO_BAJA[tipo]}`;
    estilo(celda, {
      centrado: true,
      fondo: tipo === solicitud.tipo_baja ? ARGB_AZUL_CLARO : undefined,
      negrita: tipo === solicitud.tipo_baja,
    });
  });

  subtitulo(hoja, 9, "Información del Activo fijo sin haber dado de baja");

  const encabezados = [
    "Número de Activo",
    "Descripción del Activo",
    "Motivo de baja",
    "Cantidad",
    "Etiqueta",
    "Costo Original",
    "Valor en libros",
    "Valor de Venta",
  ];

  encabezados.forEach((texto, indice) => {
    const celda = hoja.getCell(10, indice + 1);
    celda.value = texto;
    estilo(celda, { negrita: true, fondo: ARGB_CLARO, wrap: true });
  });

  let fila = 11;

  if (solicitud.activos.length === 0) {
    hoja.mergeCells(fila, 1, fila, 8);
    const celda = hoja.getCell(fila, 1);
    celda.value = "Sin activos registrados.";
    estilo(celda, { centrado: true });
    fila += 1;
  } else {
    for (const activo of solicitud.activos) {
      hoja.getCell(fila, 1).value = activo.numero_activo_jde || "";
      hoja.getCell(fila, 2).value = activo.descripcion;
      hoja.getCell(fila, 3).value =
        activo.motivo_baja || solicitud.motivo;
      hoja.getCell(fila, 4).value = activo.cantidad;
      hoja.getCell(fila, 5).value = activo.etiqueta || "";
      hoja.getCell(fila, 6).value = activo.costo_original;
      hoja.getCell(fila, 7).value = activo.valor_en_libros;
      hoja.getCell(fila, 8).value = activo.valor_venta;

      for (let columna = 1; columna <= 8; columna += 1) {
        estilo(hoja.getCell(fila, columna), {
          centrado: columna === 4 || columna >= 6,
          wrap: columna === 2 || columna === 3,
        });
      }

      for (const columna of [6, 7, 8]) {
        hoja.getCell(fila, columna).numFmt = '"L" #,##0.00';
      }

      fila += 1;
    }
  }

  fila += 1;
  subtitulo(hoja, fila, "Detalle Documentos de Soporte");
  fila += 1;

  const encabezadosDocumentos = [
    "Tipo de Documento",
    "N.º de Documento",
    "Detallar los documentos soporte que serán entregados al equipo de AF",
  ];

  hoja.getCell(fila, 1).value = encabezadosDocumentos[0];
  hoja.getCell(fila, 2).value = encabezadosDocumentos[1];
  hoja.mergeCells(fila, 3, fila, 8);
  hoja.getCell(fila, 3).value = encabezadosDocumentos[2];

  for (let columna = 1; columna <= 8; columna += 1) {
    estilo(hoja.getCell(fila, columna), {
      negrita: true,
      fondo: ARGB_CLARO,
      wrap: true,
    });
  }

  fila += 1;

  if (solicitud.documentos.length === 0) {
    hoja.mergeCells(fila, 1, fila, 8);
    const celda = hoja.getCell(fila, 1);
    celda.value = "Sin documentos de soporte registrados.";
    estilo(celda, { centrado: true });
    fila += 1;
  } else {
    for (const documento of solicitud.documentos) {
      hoja.getCell(fila, 1).value = documento.tipo_documento;
      hoja.getCell(fila, 2).value = documento.numero_documento || "";
      hoja.mergeCells(fila, 3, fila, 8);
      hoja.getCell(fila, 3).value = documento.detalle || "";

      for (let columna = 1; columna <= 8; columna += 1) {
        estilo(hoja.getCell(fila, columna), { wrap: true });
      }

      fila += 1;
    }
  }

  fila += 2;
  firma(
    hoja,
    fila,
    "Solicitado por:",
    solicitud.solicitado_por || solicitud.solicitante?.nombre || "",
    solicitud.fecha_solicitud
  );
  fila += 3;
  firma(
    hoja,
    fila,
    "Autorización 1 (Contraloría)",
    solicitud.autorizacion_1_nombre || "",
    solicitud.autorizacion_1_fecha
  );
  fila += 3;
  firma(
    hoja,
    fila,
    "Autorización 2 (Vicepresidencia Financiera)",
    solicitud.autorizacion_2_nombre || "",
    solicitud.autorizacion_2_fecha
  );

  hoja.pageSetup = {
    orientation: "landscape",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    paperSize: 9,
    horizontalCentered: true,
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

function firma(
  hoja: ExcelJS.Worksheet,
  fila: number,
  etiqueta: string,
  nombre: string,
  fecha: string | null
) {
  hoja.mergeCells(fila, 1, fila, 2);
  hoja.getCell(fila, 1).value = etiqueta;
  estilo(hoja.getCell(fila, 1), {
    negrita: true,
    fondo: ARGB_CLARO,
    wrap: true,
  });

  hoja.getCell(fila, 3).value = "Nombre:";
  estilo(hoja.getCell(fila, 3), { negrita: true });

  hoja.mergeCells(fila, 4, fila, 5);
  hoja.getCell(fila, 4).value = nombre;
  estilo(hoja.getCell(fila, 4));

  hoja.getCell(fila, 6).value = "Fecha de Autorización:";
  estilo(hoja.getCell(fila, 6), { negrita: true, wrap: true });

  hoja.mergeCells(fila, 7, fila, 8);
  hoja.getCell(fila, 7).value = fecha ? formatearFechaDocumento(fecha) : "";
  estilo(hoja.getCell(fila, 7), { centrado: true });
}
