import "server-only";

import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  Table,
  TableLayoutType,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { formatearCantidad, formatearFechaHora } from "@/lib/descarte";
import type { SolicitudDescarte } from "@/lib/tipos-descarte";
import {
  AZUL_CLARO,
  GRIS,
  celda,
  encabezadoDocumento,
  pieDocumento,
  texto,
  textoLargo,
} from "./base";

export function nombreArchivoCartaDescarte(codigo: string) {
  const limpio = codigo.replace(/[^A-Za-z0-9-]/g, "");
  return `${limpio || "solicitud-de-descarte"}-carta.docx`;
}

export async function generarCartaDescarte(
  solicitud: SolicitudDescarte
): Promise<Buffer> {
  const generado = formatearFechaHora(new Date().toISOString());

  const documento = new Document({
    styles: {
      default: {
        document: {
          run: { font: "Arial", size: 20, color: "222222" },
          paragraph: { spacing: { line: 260, after: 80 } },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 800, right: 800, bottom: 800, left: 800 },
          },
        },
        footers: {
          default: pieDocumento(generado),
        },
        children: [
          encabezadoDocumento({
            titulo: "CARTA DE SOLICITUD DE BAJA DE ACTIVOS",
            codigo: "F-SD-01",
            version: "1.0",
            solicitudCodigo: solicitud.codigo,
          }),
          new Paragraph({ spacing: { after: 160 } }),
          new Paragraph({
            children: [
              new TextRun({
                text: `San Pedro Sula, Cortés, ${fechaLarga(
                  solicitud.fecha_requerimiento
                )}`,
                size: 19,
              }),
            ],
          }),
          new Paragraph({
            spacing: { before: 240, after: 120 },
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: "CARTA DE SOLICITUD DE BAJA DE ACTIVOS",
                bold: true,
                size: 26,
                color: "1F3864",
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 140 },
            children: [
              new TextRun({
                text: "Por este medio se solicita el descarte de los siguientes activos:",
                size: 19,
              }),
            ],
          }),
          tablaActivos(solicitud),
          new Paragraph({ spacing: { before: 180, after: 80 } }),
          new Paragraph({
            children: [
              new TextRun({
                text: "Se solicita este descarte debido a:",
                bold: true,
                size: 19,
              }),
            ],
          }),
          ...textoLargo(solicitud.motivo),
          new Paragraph({ spacing: { before: 180, after: 80 } }),
          new Paragraph({
            children: [
              new TextRun({
                text:
                  "Por lo que se determinó que los activos antes mencionados no se encuentran en condiciones para seguir siendo utilizados por nuestro departamento.",
                size: 19,
              }),
            ],
          }),
          new Paragraph({ spacing: { before: 360 } }),
          tablaFirmas(),
          new Paragraph({
            spacing: { before: 240 },
            children: [
              new TextRun({
                text:
                  "Documento generado automáticamente desde el sistema de Gestión de Laboratorios.",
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

function tablaActivos(solicitud: SolicitudDescarte) {
  const encabezados = [
    { texto: "Cant.", ancho: 8 },
    { texto: "Descripción", ancho: 40 },
    { texto: "Marca", ancho: 17 },
    { texto: "Serie", ancho: 17 },
    { texto: "No. inventario", ancho: 18 },
  ];

  const filas = solicitud.activos.map(
    (activo) =>
      new TableRow({
        children: [
          celda(
            [
              texto(formatearCantidad(activo.cantidad), {
                alineacion: AlignmentType.CENTER,
              }),
            ],
            { ancho: 8 }
          ),
          celda([texto(activo.descripcion)], { ancho: 40 }),
          celda([texto(activo.marca || "—")], { ancho: 17 }),
          celda([texto(activo.serie || "—")], { ancho: 17 }),
          celda([texto(activo.numero_inventario || "—")], { ancho: 18 }),
        ],
      })
  );

  if (filas.length === 0) {
    filas.push(
      new TableRow({
        children: [
          celda([texto("La solicitud no tiene activos registrados.", { color: GRIS })], {
            columnSpan: 5,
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

function tablaFirmas() {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: {
      top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
    },
    rows: [
      new TableRow({
        children: [
          celda(
            [
              texto("______________________________", {
                alineacion: AlignmentType.CENTER,
              }),
              texto("Coordinador de Laboratorio", {
                alineacion: AlignmentType.CENTER,
                tamano: 18,
              }),
              texto("UNITEC SPS", {
                alineacion: AlignmentType.CENTER,
                tamano: 17,
                color: GRIS,
              }),
            ],
            { ancho: 50 }
          ),
          celda(
            [
              texto("______________________________", {
                alineacion: AlignmentType.CENTER,
              }),
              texto("Coordinación de Carrera", {
                alineacion: AlignmentType.CENTER,
                tamano: 18,
              }),
              texto("UNITEC SPS", {
                alineacion: AlignmentType.CENTER,
                tamano: 17,
                color: GRIS,
              }),
            ],
            { ancho: 50 }
          ),
        ],
      }),
    ],
  });
}

function fechaLarga(valor: string) {
  const fecha = new Date(`${valor}T12:00:00`);

  return new Intl.DateTimeFormat("es-SV", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "America/El_Salvador",
  }).format(fecha);
}
