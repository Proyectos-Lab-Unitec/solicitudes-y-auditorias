import {
  AlignmentType,
  BorderStyle,
  Footer,
  ImageRun,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from "docx";
import { LOGO_UNITEC_BASE64 } from "./logo-unitec";

export const AZUL = "1F3864";
export const AZUL_CLARO = "2F5597";
export const GRIS = "5A6B7B";
export const BORDE = "C9D2DC";
export const FONDO = "EEF3F8";

export const BORDES = {
  top: { style: BorderStyle.SINGLE, size: 4, color: BORDE },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDE },
  left: { style: BorderStyle.SINGLE, size: 4, color: BORDE },
  right: { style: BorderStyle.SINGLE, size: 4, color: BORDE },
};

export function sinBordes() {
  return {
    top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  };
}

export function encabezadoDocumento({
  titulo,
  codigo,
  version,
  solicitudCodigo,
}: {
  titulo: string;
  codigo: string;
  version: string;
  solicitudCodigo: string;
}) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: {
      top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      bottom: { style: BorderStyle.SINGLE, size: 12, color: AZUL },
      left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 12, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            borders: sinBordes(),
            children: [
              new Paragraph({
                children: [
                  new ImageRun({
                    type: "png",
                    data: Buffer.from(LOGO_UNITEC_BASE64, "base64"),
                    transformation: { width: 52, height: 52 },
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 88, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            borders: sinBordes(),
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: "UNITEC · COORDINACIÓN DE LABORATORIOS DE INGENIERÍA",
                    bold: true,
                    size: 16,
                    color: GRIS,
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 40 },
                children: [
                  new TextRun({
                    text: titulo,
                    bold: true,
                    size: 28,
                    color: AZUL,
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 40 },
                children: [
                  new TextRun({
                    text: `Código: ${codigo}   ·   Versión: ${version}   ·   ${solicitudCodigo}`,
                    size: 16,
                    color: GRIS,
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

export function pieDocumento(generado: string) {
  return new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        border: {
          top: { style: BorderStyle.SINGLE, size: 4, color: BORDE },
        },
        spacing: { before: 120 },
        children: [
          new TextRun({
            text: `Documento generado automáticamente · ${generado} · Página `,
            size: 15,
            color: GRIS,
          }),
          new TextRun({
            children: [PageNumber.CURRENT],
            size: 15,
            color: GRIS,
          }),
          new TextRun({ text: " de ", size: 15, color: GRIS }),
          new TextRun({
            children: [PageNumber.TOTAL_PAGES],
            size: 15,
            color: GRIS,
          }),
        ],
      }),
    ],
  });
}

export function seccion(titulo: string) {
  return new Paragraph({
    spacing: { before: 100, after: 80 },
    children: [new TextRun({ text: titulo, bold: true, size: 20, color: AZUL })],
  });
}

export function filaDato(
  etiquetaA: string,
  valorA: string,
  etiquetaB: string,
  valorB: string
) {
  return new TableRow({
    children: [
      celda([texto(etiquetaA, { negrita: true, color: GRIS, tamano: 17 })], {
        ancho: 22,
        fondo: FONDO,
      }),
      celda([texto(valorA)], { ancho: 28 }),
      celda([texto(etiquetaB, { negrita: true, color: GRIS, tamano: 17 })], {
        ancho: 22,
        fondo: FONDO,
      }),
      celda([texto(valorB)], { ancho: 28 }),
    ],
  });
}

export function celda(
  children: Paragraph[],
  opciones?: { ancho?: number; fondo?: string; columnSpan?: number }
) {
  return new TableCell({
    width: opciones?.ancho
      ? { size: opciones.ancho, type: WidthType.PERCENTAGE }
      : undefined,
    columnSpan: opciones?.columnSpan,
    shading: opciones?.fondo
      ? { type: ShadingType.CLEAR, fill: opciones.fondo }
      : undefined,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    verticalAlign: VerticalAlign.CENTER,
    borders: BORDES,
    children,
  });
}

export function texto(
  valor: string,
  opciones?: {
    negrita?: boolean;
    tamano?: number;
    color?: string;
    alineacion?: (typeof AlignmentType)[keyof typeof AlignmentType];
    italica?: boolean;
  }
) {
  return new Paragraph({
    alignment: opciones?.alineacion,
    spacing: { after: 40 },
    children: [
      new TextRun({
        text: valor,
        bold: opciones?.negrita,
        italics: opciones?.italica,
        size: opciones?.tamano ?? 19,
        color: opciones?.color ?? "222222",
        font: "Arial",
      }),
    ],
  });
}

export function textoLargo(valor: string) {
  const lineas = valor.split(/\r?\n/);
  return (lineas.length > 0 ? lineas : [" "]).map((linea) =>
    texto(linea || " ")
  );
}

export function tablaDatos(
  filas: Array<{ etiqueta: string; valor: string }>
) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: filas.map(
      (fila) =>
        new TableRow({
          children: [
            celda([texto(fila.etiqueta, { negrita: true, color: GRIS, tamano: 17 })], {
              ancho: 26,
              fondo: FONDO,
            }),
            celda([texto(fila.valor)], { ancho: 74 }),
          ],
        })
    ),
  });
}
