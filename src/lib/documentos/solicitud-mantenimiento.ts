import "server-only";

import {
  AlignmentType,
  Document,
  Packer,
  Paragraph,
  Table,
  TableLayoutType,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import {
  DECLARACION_SOLICITANTE,
  ETIQUETA_ACTIVIDAD,
  ETIQUETA_ESTADO_EJECUCION,
  ETIQUETA_ESTADO_EQUIPO,
  ETIQUETA_GARANTIA,
  ETIQUETA_PERIODICIDAD,
  ETIQUETA_PRIORIDAD,
  ETIQUETA_RESULTADO_ORDEN,
  ETIQUETA_SI_NO,
  ETIQUETA_TIPO_MANTENIMIENTO,
  formatearCantidad,
  formatearFechaDocumento,
  formatearFechaHora,
  formatearLempiras,
  type EstadoMantenimiento,
} from "@/lib/mantenimiento";
import { ETIQUETA_ROL } from "@/lib/roles";
import type { SolicitudMantenimiento } from "@/lib/tipos-mantenimiento";
import {
  AZUL_CLARO,
  FONDO,
  GRIS,
  celda,
  encabezadoDocumento,
  filaDato,
  pieDocumento,
  seccion,
  texto,
  textoLargo,
} from "./base";

const ESTADO_DOCUMENTO: Record<EstadoMantenimiento, string> = {
  pendiente: "Enviada (pendiente de revisión)",
  devuelta: "Requiere más información",
  aprobada: "Aprobada",
  rechazada: "Rechazada",
  cancelada: "Cancelada",
};

export function nombreArchivoSolicitudMantenimiento(codigo: string) {
  const limpio = codigo.replace(/[^A-Za-z0-9-]/g, "");
  return `${limpio || "solicitud-de-mantenimiento"}.docx`;
}

export async function generarDocumentoSolicitudMantenimiento(
  solicitud: SolicitudMantenimiento
): Promise<Buffer> {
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
          default: pieDocumento(generado),
        },
        children: [
          encabezadoDocumento({
            titulo: "FORMULARIO DE SOLICITUD DE MANTENIMIENTO",
            codigo: "F-SM-01",
            version: "1.0",
            solicitudCodigo: solicitud.codigo,
          }),
          new Paragraph({ spacing: { after: 120 } }),

          seccion("A. DATOS DE LA SOLICITUD"),
          tablaA(solicitud),
          new Paragraph({ spacing: { after: 140 } }),

          seccion("B. TIPO DE SOLICITUD Y PRIORIDAD"),
          tablaB(solicitud),
          new Paragraph({ spacing: { after: 140 } }),

          seccion("C. DATOS DEL EQUIPO O INSTALACIÓN"),
          tablaC(solicitud),
          new Paragraph({ spacing: { after: 140 } }),

          seccion("D. DETALLE DEL MANTENIMIENTO"),
          new Paragraph({
            spacing: { after: 100 },
            children: [
              new TextRun({
                text:
                  "Se completa únicamente el bloque que corresponde al tipo de mantenimiento seleccionado en la sección B.",
                italics: true,
                size: 17,
                color: GRIS,
              }),
            ],
          }),
          solicitud.tipo === "preventivo"
            ? tablaPreventivo(solicitud)
            : tablaCorrectivo(solicitud),
          new Paragraph({ spacing: { after: 140 } }),

          seccion("E. JUSTIFICACIÓN Y MATERIALES"),
          ...tablaE(solicitud),
          new Paragraph({ spacing: { after: 140 } }),

          seccion("F. REVISIÓN Y APROBACIÓN"),
          tablaF(solicitud),
          new Paragraph({ spacing: { after: 140 } }),

          seccion("G. ORDEN DE MANTENIMIENTO Y ESTADO DE EJECUCIÓN"),
          tablaG(solicitud),
          new Paragraph({ spacing: { after: 140 } }),

          seccion("H. DECLARACIÓN DEL SOLICITANTE"),
          new Paragraph({
            spacing: { after: 120 },
            children: [
              new TextRun({ text: DECLARACION_SOLICITANTE, size: 19 }),
            ],
          }),
          new Paragraph({
            spacing: { before: 260 },
            children: [
              new TextRun({
                text: "Nombre y firma: ______________________________",
                size: 19,
              }),
              new TextRun({
                text: "        Fecha: ____ / ____ / ________",
                size: 19,
              }),
            ],
          }),
          new Paragraph({
            spacing: { before: 220 },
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

function tablaA(solicitud: SolicitudMantenimiento) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [
      filaDato(
        "No. de solicitud",
        solicitud.codigo,
        "Fecha",
        formatearFechaHora(solicitud.creado_en)
      ),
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
        solicitud.solicitante ? ETIQUETA_ROL[solicitud.solicitante.rol] : "—"
      ),
      filaDato(
        "Laboratorio",
        solicitud.laboratorio_nombre,
        "Estado",
        ESTADO_DOCUMENTO[solicitud.estado]
      ),
    ],
  });
}

function tablaB(solicitud: SolicitudMantenimiento) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [
      filaDato(
        "Tipo de mantenimiento",
        ETIQUETA_TIPO_MANTENIMIENTO[solicitud.tipo],
        "Prioridad sugerida",
        ETIQUETA_PRIORIDAD[solicitud.prioridad_sugerida]
      ),
    ],
  });
}

function tablaC(solicitud: SolicitudMantenimiento) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [
      filaDato(
        "Equipo / instalación",
        solicitud.equipo,
        "Código de inventario",
        solicitud.codigo_inventario || "—"
      ),
      filaDato(
        "Marca",
        solicitud.marca || "—",
        "Modelo",
        solicitud.modelo || "—"
      ),
      filaDato(
        "No. de serie",
        solicitud.numero_serie || "—",
        "Ubicación en el laboratorio",
        solicitud.ubicacion || "—"
      ),
      filaDato(
        "Estado actual",
        ETIQUETA_ESTADO_EQUIPO[solicitud.estado_equipo],
        "Último mantenimiento",
        solicitud.ultimo_mantenimiento
          ? formatearFechaDocumento(solicitud.ultimo_mantenimiento)
          : "No registrado"
      ),
      filaDato(
        "En garantía",
        ETIQUETA_GARANTIA[solicitud.en_garantia],
        "",
        ""
      ),
    ],
  });
}

function tablaPreventivo(solicitud: SolicitudMantenimiento) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [
      filaDato(
        "Periodicidad",
        solicitud.periodicidad
          ? ETIQUETA_PERIODICIDAD[solicitud.periodicidad]
          : "—",
        "Fecha sugerida",
        formatearFechaDocumento(solicitud.fecha_sugerida)
      ),
      filaDato(
        "Horario preferido",
        solicitud.horario_preferido || "—",
        "",
        ""
      ),
      new TableRow({
        children: [
          celda(
            [
              texto("Actividades solicitadas", {
                negrita: true,
                color: GRIS,
                tamano: 17,
              }),
            ],
            { ancho: 22, fondo: FONDO }
          ),
          celda([texto(opcionesActividades(solicitud))], {
            ancho: 78,
            columnSpan: 3,
          }),
        ],
      }),
    ],
  });
}

function tablaCorrectivo(solicitud: SolicitudMantenimiento) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [
      filaDato(
        "Fecha de la falla",
        formatearFechaDocumento(solicitud.fecha_falla),
        "Equipo en uso al fallar",
        solicitud.equipo_en_uso === null
          ? "—"
          : solicitud.equipo_en_uso
            ? "Sí"
            : "No"
      ),
      filaDato(
        "Riesgo de seguridad",
        solicitud.riesgo_seguridad === null
          ? "—"
          : solicitud.riesgo_seguridad
            ? "Sí"
            : "No",
        "",
        ""
      ),
      filaTexto(
        "Descripción de la falla",
        solicitud.descripcion_falla || "—"
      ),
      filaTexto("Causa probable", solicitud.causa_probable || "—"),
      filaTexto(
        "Acciones ya realizadas",
        solicitud.acciones_realizadas || "—"
      ),
    ],
  });
}

function tablaE(solicitud: SolicitudMantenimiento) {
  const filas: TableRow[] = [
    filaTexto("Justificación / observaciones", solicitud.justificacion),
    filaDato(
      "Requiere repuestos",
      ETIQUETA_SI_NO[solicitud.requiere_repuestos],
      "Requiere proveedor externo",
      ETIQUETA_SI_NO[solicitud.requiere_proveedor_externo]
    ),
  ];

  const repuestos = solicitud.repuestos.length
    ? solicitud.repuestos.map(
        (repuesto, indice) =>
          new TableRow({
            children: [
              celda(
                [texto(String(indice + 1), { alineacion: AlignmentType.CENTER })],
                { ancho: 6 }
              ),
              celda([texto(repuesto.nombre)], { ancho: 38 }),
              celda([texto(formatearCantidad(repuesto.cantidad))], {
                ancho: 14,
              }),
              celda([texto(repuesto.unidad || "—")], { ancho: 14 }),
              celda([texto(repuesto.observacion || "—")], { ancho: 28 }),
            ],
          })
      )
    : [
        new TableRow({
          children: [
            celda(
              [texto("Sin repuestos registrados", { color: GRIS })],
              { columnSpan: 5 }
            ),
          ],
        }),
      ];

  return [
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      rows: filas,
    }),
    new Paragraph({
      spacing: { before: 120, after: 60 },
      children: [
        new TextRun({
          text: "Repuestos o materiales estimados (si aplica):",
          bold: true,
          size: 18,
          color: GRIS,
        }),
      ],
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      rows: [
        new TableRow({
          tableHeader: true,
          children: [
            celda([texto("#", { negrita: true, color: "FFFFFF" })], {
              ancho: 6,
              fondo: AZUL_CLARO,
            }),
            celda(
              [
                texto("Repuesto / material", {
                  negrita: true,
                  color: "FFFFFF",
                }),
              ],
              { ancho: 38, fondo: AZUL_CLARO }
            ),
            celda(
              [texto("Cantidad", { negrita: true, color: "FFFFFF" })],
              { ancho: 14, fondo: AZUL_CLARO }
            ),
            celda(
              [texto("Unidad", { negrita: true, color: "FFFFFF" })],
              { ancho: 14, fondo: AZUL_CLARO }
            ),
            celda(
              [texto("Observación", { negrita: true, color: "FFFFFF" })],
              { ancho: 28, fondo: AZUL_CLARO }
            ),
          ],
        }),
        ...repuestos,
      ],
    }),
  ];
}

function tablaF(solicitud: SolicitudMantenimiento) {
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
        "Decisión",
        ESTADO_DOCUMENTO[solicitud.estado]
      ),
      filaDato(
        "Tipo confirmado",
        solicitud.tipo_confirmado
          ? ETIQUETA_TIPO_MANTENIMIENTO[solicitud.tipo_confirmado]
          : "—",
        "Prioridad asignada",
        solicitud.prioridad_asignada
          ? ETIQUETA_PRIORIDAD[solicitud.prioridad_asignada]
          : "—"
      ),
      filaDato(
        "Responsable asignado",
        solicitud.responsable_asignado || "—",
        "Fecha estimada de ejecución",
        formatearFechaDocumento(solicitud.fecha_estimada_ejecucion)
      ),
      filaDato(
        "Costo estimado",
        formatearLempiras(solicitud.costo_estimado),
        "Firma de aprobación",
        " "
      ),
      filaTexto(
        "Motivo / comentarios",
        solicitud.comentario_admin || " "
      ),
    ],
  });
}

function tablaG(solicitud: SolicitudMantenimiento) {
  const orden = solicitud.orden;

  if (!orden) {
    return new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      rows: [
        filaDato(
          "No. de orden",
          "Se asigna al aprobar",
          "Solicitud origen",
          solicitud.codigo
        ),
        filaDato(
          "Estado de ejecución",
          "Se asigna al aprobar",
          "Resultado",
          "—"
        ),
        filaDato("Fecha de inicio", "—", "Fecha de finalización", "—"),
        filaDato("Técnico ejecutor", "—", "Tiempo invertido", "—"),
        filaDato("Recibido conforme por", "—", "Firma / fecha", "—"),
        filaTexto("Trabajo realizado", " "),
        filaTexto("Repuestos utilizados", " "),
        filaTexto("Observaciones de cierre", " "),
      ],
    });
  }

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [
      filaDato(
        "No. de orden",
        orden.codigo,
        "Solicitud origen",
        solicitud.codigo
      ),
      filaDato(
        "Estado de ejecución",
        ETIQUETA_ESTADO_EJECUCION[orden.estado_ejecucion],
        "Resultado",
        orden.resultado
          ? ETIQUETA_RESULTADO_ORDEN[orden.resultado]
          : "Pendiente"
      ),
      filaDato(
        "Fecha de inicio",
        formatearFechaDocumento(orden.fecha_inicio),
        "Fecha de finalización",
        formatearFechaDocumento(orden.fecha_fin)
      ),
      filaDato(
        "Técnico ejecutor",
        orden.tecnico_ejecutor || "—",
        "Tiempo invertido",
        orden.tiempo_invertido || "—"
      ),
      filaDato(
        "Recibido conforme por",
        orden.recibido_conforme_por || "—",
        "Firma / fecha",
        formatearFechaDocumento(orden.firma_fecha)
      ),
      filaTexto("Trabajo realizado", orden.trabajo_realizado || " "),
      filaTexto("Repuestos utilizados", orden.repuestos_utilizados || " "),
      filaTexto(
        "Observaciones de cierre",
        orden.observaciones_cierre || " "
      ),
    ],
  });
}

function filaTexto(etiqueta: string, valor: string) {
  return new TableRow({
    children: [
      celda(
        [texto(etiqueta, { negrita: true, color: GRIS, tamano: 17 })],
        { ancho: 22, fondo: FONDO }
      ),
      celda(textoLargo(valor), { ancho: 78, columnSpan: 3 }),
    ],
  });
}

function opcionesActividades(solicitud: SolicitudMantenimiento) {
  const etiquetas = Object.entries(ETIQUETA_ACTIVIDAD)
    .filter(([clave]) => clave !== "otra")
    .map(([clave, etiqueta]) => {
      const activa = solicitud.actividades.includes(
        clave as keyof typeof ETIQUETA_ACTIVIDAD
      );
      return `${activa ? "☑" : "☐"} ${etiqueta}`;
    });

  const textoOpciones = etiquetas.join("    ");
  const otra = solicitud.actividades.includes("otra")
    ? `    ☑ Otra: ${solicitud.actividad_otra || "—"}`
    : "    ☐ Otra";

  return `${textoOpciones}${otra}`;
}
