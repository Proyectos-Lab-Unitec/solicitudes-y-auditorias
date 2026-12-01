import "server-only";

import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  ImageRun,
  PageNumber,
  Packer,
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
import {
  ETIQUETA_ESTADO_COMPRA,
  formatearCantidad,
  formatearFechaHora,
  totalCantidad,
} from "@/lib/compras";
import type { SolicitudCompra } from "@/lib/tipos-compra";
import { LOGO_UNITEC_BASE64 } from "./logo-unitec";

const AZUL = "1F3864";
const AZUL_CLARO = "2F5597";
const GRIS = "5A6B7B";
const BORDE = "C9D2DC";
const FONDO = "EEF3F8";

const BORDES = {
  top: { style: BorderStyle.SINGLE, size: 4, color: BORDE },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDE },
  left: { style: BorderStyle.SINGLE, size: 4, color: BORDE },
  right: { style: BorderStyle.SINGLE, size: 4, color: BORDE },
};

const ROL_SOLICITANTE = {
  admin: "Administrador",
  usuario: "Jefe de Área",
  consultor: "Consultor",
  checklist: "Checklist",
} as const;

export function nombreArchivoSolicitud(codigo: string) {
  const limpio = codigo.replace(/[^A-Za-z0-9-]/g, "");
  return `${limpio || "solicitud-de-compra"}.docx`;
}

export async function generarDocumentoSolicitud(
  solicitud: SolicitudCompra
): Promise<Buffer> {
  const rol = solicitud.solicitante?.rol;
  const etiquetaRol = rol ? ROL_SOLICITANTE[rol] : "Jefe de Área";
  const totalPiezas = totalCantidad(solicitud.lineas);
  const generado = formatearFechaHora(new Date().toISOString());

  const documento = new Document({
    styles: {
      default: {
        document: {
          run: { font: "Arial", size: 20, color: "222222" },
          paragraph: { spacing: { line: 260, after: 60 } },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 720, right: 720, bottom: 720, left: 720 },
          },
        },
        footers: {
          default: new Footer({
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
                  new TextRun({ children: [PageNumber.CURRENT], size: 15, color: GRIS }),
                  new TextRun({ text: " de ", size: 15, color: GRIS }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 15, color: GRIS }),
                ],
              }),
            ],
          }),
        },
        children: [
          encabezado(solicitud),
          new Paragraph({ spacing: { after: 120 } }),
          seccion("A. DATOS DE LA SOLICITUD"),
          tablaDatos(solicitud, etiquetaRol),
          new Paragraph({ spacing: { after: 140 } }),
          seccion("B. DETALLE DE ARTÍCULOS"),
          tablaItems(solicitud),
          new Paragraph({
            spacing: { before: 80, after: 140 },
            children: [
              new TextRun({
                text: `Total de líneas: ${solicitud.lineas.length}   ·   Total de piezas: ${formatearCantidad(totalPiezas)}`,
                size: 18,
                color: GRIS,
              }),
            ],
          }),
          seccion("C. REVISIÓN Y APROBACIÓN"),
          tablaRevision(solicitud),
          new Paragraph({ spacing: { after: 140 } }),
          seccion("D. DECLARACIÓN DEL SOLICITANTE"),
          new Paragraph({
            spacing: { after: 120 },
            children: [
              new TextRun({
                text:
                  "Declaro que los artículos solicitados son necesarios para la operación del laboratorio y que la información proporcionada es correcta.",
                size: 19,
              }),
            ],
          }),
          new Paragraph({
            spacing: { before: 260 },
            children: [
              new TextRun({ text: "Nombre y firma: ______________________________", size: 19 }),
              new TextRun({ text: "        Fecha: ____ / ____ / ________", size: 19 }),
            ],
          }),
          new Paragraph({ spacing: { before: 220 } }),
          new Paragraph({
            children: [
              new TextRun({
                text:
                  "Este documento refleja los datos de la solicitud al momento de generarse y se adjunta a las notificaciones por correo.",
                italics: true,
                size: 16,
                color: GRIS,
              }),
            ],
          }),
        ],
      },
    ],
  });

  return Packer.toBuffer(documento);
}

function encabezado(solicitud: SolicitudCompra) {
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
                    text: "FORMULARIO DE SOLICITUD DE COMPRA",
                    bold: true,
                    size: 30,
                    color: AZUL,
                  }),
                ],
              }),
              new Paragraph({
                spacing: { before: 40 },
                children: [
                  new TextRun({
                    text: `Código: F-SC-01   ·   Versión: 1.0   ·   ${solicitud.codigo}`,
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

function tablaDatos(solicitud: SolicitudCompra, etiquetaRol: string) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [
      filaDato("No. de solicitud", solicitud.codigo, "Fecha", formatearFechaHora(solicitud.creado_en)),
      filaDato(
        "Solicitante",
        solicitud.solicitante?.nombre ?? "—",
        "Correo",
        solicitud.solicitante?.correo ?? "—"
      ),
      filaDato(
        "Área",
        solicitud.solicitante?.area || "—",
        "Rol",
        etiquetaRol
      ),
      filaDato(
        "Laboratorio",
        solicitud.laboratorio_nombre,
        "Estado",
        ETIQUETA_ESTADO_COMPRA[solicitud.estado]
      ),
      new TableRow({
        children: [
          celda(
            [texto("Justificación", { negrita: true, color: GRIS, tamano: 17 })],
            { ancho: 22, fondo: FONDO }
          ),
          new TableCell({
            columnSpan: 3,
            borders: BORDES,
            margins: { top: 80, bottom: 80, left: 100, right: 100 },
            children: textoLargo(solicitud.justificacion),
          }),
        ],
      }),
    ],
  });
}

function tablaItems(solicitud: SolicitudCompra) {
  const encabezados = [
    { texto: "#", ancho: 6 },
    { texto: "Artículo", ancho: 46 },
    { texto: "Proveedor", ancho: 21 },
    { texto: "Unidad", ancho: 12 },
    { texto: "Cantidad", ancho: 15 },
  ];

  const filas = solicitud.lineas.map(
    (linea, indice) =>
      new TableRow({
        children: [
          celda([texto(String(indice + 1), { alineacion: AlignmentType.CENTER })], {
            ancho: 6,
          }),
          celda(
            [
              texto(linea.item_nombre),
              ...(linea.es_libre
                ? [texto("Ítem no registrado en el catálogo", { tamano: 15, color: GRIS })]
                : []),
            ],
            { ancho: 46 }
          ),
          celda([texto(linea.proveedor || "—")], { ancho: 21 }),
          celda([texto(linea.unidad || "—")], { ancho: 12 }),
          celda(
            [texto(formatearCantidad(linea.cantidad), { alineacion: AlignmentType.RIGHT })],
            { ancho: 15 }
          ),
        ],
      })
  );

  if (filas.length === 0) {
    filas.push(
      new TableRow({
        children: [
          new TableCell({
            columnSpan: 5,
            borders: BORDES,
            margins: { top: 100, bottom: 100 },
            children: [texto("La solicitud no tiene ítems.", { color: GRIS })],
          }),
        ],
      })
    );
  }

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({
        tableHeader: true,
        children: encabezados.map(({ texto: valor, ancho }) =>
          celda([texto(valor, { negrita: true, color: "FFFFFF" })], {
            ancho,
            fondo: AZUL_CLARO,
          })
        ),
      }),
      ...filas,
    ],
  });
}

function tablaRevision(solicitud: SolicitudCompra) {
  const revisor = solicitud.revisor?.nombre
    ? `${solicitud.revisor.nombre} · ${formatearFechaHora(solicitud.revisado_en)}`
    : "Sin revisión registrada";

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [
      filaDato(
        "Recibido por",
        revisor,
        "Estado final",
        ETIQUETA_ESTADO_COMPRA[solicitud.estado]
      ),
      new TableRow({
        children: [
          celda(
            [texto("Motivo / comentarios", { negrita: true, color: GRIS, tamano: 17 })],
            { ancho: 22, fondo: FONDO }
          ),
          new TableCell({
            columnSpan: 3,
            borders: BORDES,
            margins: { top: 80, bottom: 80, left: 100, right: 100 },
            children: textoLargo(solicitud.comentario_admin || " "),
          }),
        ],
      }),
      filaDato("No. de cotización", " ", "Proveedor(es)", " "),
      filaDato("Fecha estimada de compra", " ", "Firma de aprobación", " "),
    ],
  });
}

function filaDato(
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

function seccion(titulo: string) {
  return new Paragraph({
    spacing: { before: 100, after: 80 },
    children: [new TextRun({ text: titulo, bold: true, size: 20, color: AZUL })],
  });
}

function celda(
  children: Paragraph[],
  opciones?: { ancho?: number; fondo?: string }
) {
  return new TableCell({
    width: opciones?.ancho
      ? { size: opciones.ancho, type: WidthType.PERCENTAGE }
      : undefined,
    shading: opciones?.fondo
      ? { type: ShadingType.CLEAR, fill: opciones.fondo }
      : undefined,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    verticalAlign: VerticalAlign.CENTER,
    borders: BORDES,
    children,
  });
}

function texto(
  valor: string,
  opciones?: {
    negrita?: boolean;
    tamano?: number;
    color?: string;
    alineacion?: (typeof AlignmentType)[keyof typeof AlignmentType];
  }
) {
  return new Paragraph({
    alignment: opciones?.alineacion,
    spacing: { after: 40 },
    children: [
      new TextRun({
        text: valor,
        bold: opciones?.negrita,
        size: opciones?.tamano ?? 19,
        color: opciones?.color ?? "222222",
        font: "Arial",
      }),
    ],
  });
}

function textoLargo(valor: string) {
  const lineas = valor.split(/\r?\n/);
  return (lineas.length > 0 ? lineas : [" "]).map((linea) => texto(linea || " "));
}

function sinBordes() {
  return {
    top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  };
}
