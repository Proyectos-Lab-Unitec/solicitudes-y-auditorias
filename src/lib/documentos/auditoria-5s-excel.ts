import "server-only";

import ExcelJS from "exceljs";
import JSZip from "jszip";
import {
  etiquetaPaso5S,
  formatearFecha,
  nombreHojaExcel,
  type Auditoria5SFila,
  type LaboratorioAuditoria,
  type Paso5S,
  type Respuesta5SFila,
} from "@/lib/auditorias";
import { AUDITORIA_5S_ORIGINAL_BASE64 } from "./auditoria-5s-original";
import { AUDITORIA_5S_PLANTILLA_BASE64 } from "./auditoria-5s-plantilla";
import { LOGO_UNITEC_WEB_BASE64 } from "./logo-unitec-web";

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

const LOGO_ANCHO_EMU = 3826867;
const LOGO_ALTO_EMU = Math.round((LOGO_ANCHO_EMU * 140) / 521);

type PerfilPaso = {
  paso: number;
  nombre: string;
  porcentaje: number;
};

function escaparXml(valor: string) {
  return valor
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function asegurarContentTypes(xml: string) {
  const overrides: Array<[string, string]> = [
    [
      "/xl/drawings/drawing1.xml",
      "application/vnd.openxmlformats-officedocument.drawing+xml",
    ],
    [
      "/xl/charts/chart1.xml",
      "application/vnd.openxmlformats-officedocument.drawingml.chart+xml",
    ],
    ["/xl/charts/style1.xml", "application/vnd.ms-office.chartstyle+xml"],
    ["/xl/charts/colors1.xml", "application/vnd.ms-office.chartcolorstyle+xml"],
  ];

  let salida = xml;

  for (const [parte, tipo] of overrides) {
    if (!salida.includes(`PartName="${parte}"`)) {
      salida = salida.replace(
        "</Types>",
        `<Override PartName="${parte}" ContentType="${tipo}"/></Types>`
      );
    }
  }

  if (!salida.includes('Extension="png"')) {
    salida = salida.replace(
      "</Types>",
      '<Default Extension="png" ContentType="image/png"/></Types>'
    );
  }

  return salida;
}

function asegurarDibujoHoja(hoja: string, rels: string | null) {
  let hojaSalida = hoja;
  let relsSalida = rels;

  const relacionDibujo = relsSalida?.match(
    /<Relationship[^>]*\/drawing[^>]*>/
  )?.[0];
  const idDibujo =
    relacionDibujo?.match(/Id="([^"]+)"/)?.[1] ?? "rId1";

  if (!/<drawing\s/.test(hojaSalida)) {
    hojaSalida = hojaSalida.replace(
      "</worksheet>",
      `<drawing r:id="${idDibujo}"/></worksheet>`
    );
  }

  if (!relsSalida || !relsSalida.includes("relationships/drawing")) {
    const base =
      relsSalida ??
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>';

    relsSalida = base.replace(
      "</Relationships>",
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/></Relationships>'
    );
  }

  return { hoja: hojaSalida, rels: relsSalida };
}

function actualizarDibujo(
  xml: string,
  {
    laboratorio,
    auditoria,
  }: {
    laboratorio: LaboratorioAuditoria;
    auditoria: Auditoria5SFila;
  }
) {
  const nombre = laboratorio.nombre.replace(/^Laboratorio de /i, "");
  let salida = xml;

  salida = salida.replace(
    /<a:t>[^<]*F[ií]sica[^<]*<\/a:t>/,
    `<a:t> ${escaparXml(nombre)}</a:t>`
  );

  salida = salida.replace(
    /<a:t>\s*\d{1,2}\/\d{1,2}\/\d{4}\s*<\/a:t>/,
    `<a:t>${formatearFecha(auditoria.fecha)}</a:t>`
  );

  // Ajusta el alto del nuevo logo para conservar su proporción.
  salida = salida.replace(
    /<xdr:oneCellAnchor[\s\S]*?<\/xdr:oneCellAnchor>/g,
    (bloque) => {
      if (!bloque.includes('r:embed="rId2"')) return bloque;

      return bloque
        .replace(
          /<xdr:ext cx="\d+" cy="\d+"\s*\/>/,
          `<xdr:ext cx="${LOGO_ANCHO_EMU}" cy="${LOGO_ALTO_EMU}" />`
        )
        .replace(
          /<a:ext cx="\d+" cy="\d+"\s*\/>/,
          `<a:ext cx="${LOGO_ANCHO_EMU}" cy="${LOGO_ALTO_EMU}" />`
        );
    }
  );

  return salida;
}

function actualizarChart(
  xml: string,
  {
    hoja,
    laboratorio,
    perfil,
  }: {
    hoja: string;
    laboratorio: LaboratorioAuditoria;
    perfil: PerfilPaso[];
  }
) {
  const nombreHoja = hoja.replace(/'/g, "''");
  const nombre = laboratorio.nombre.replace(/^Laboratorio de /i, "");
  let salida = xml;

  salida = salida.replace(/'[^']+'!/g, `'${nombreHoja}'!`);

  const categorias = perfil
    .map(
      (paso, indice) =>
        `<c:pt idx="${indice}"><c:v>${escaparXml(paso.nombre)}</c:v></c:pt>`
    )
    .join("");

  salida = salida.replace(
    /(<c:cat>[\s\S]*?<c:strCache>[\s\S]*?<c:ptCount val="\d+"\s*\/>)([\s\S]*?)(<\/c:strCache>)/,
    (_bloque, inicio: string, _medio: string, fin: string) =>
      `${inicio}${categorias}${fin}`
  );

  const valores = perfil
    .map(
      (paso, indice) =>
        `<c:pt idx="${indice}"><c:v>${(paso.porcentaje / 100).toFixed(
          6
        )}</c:v></c:pt>`
    )
    .join("");

  salida = salida.replace(
    /(<c:val>[\s\S]*?<c:numCache>[\s\S]*?<c:ptCount val="\d+"\s*\/>)([\s\S]*?)(<\/c:numCache>)/,
    (_bloque, inicio: string, _medio: string, fin: string) =>
      `${inicio}${valores}${fin}`
  );

  salida = salida.replace(
    /<a:t>[^<]*5['’]?s en Laboratorio[^<]*<\/a:t>/,
    `<a:t> 5&apos;s en Laboratorio de ${escaparXml(nombre)}</a:t>`
  );

  return salida;
}

async function aplicarCapaOriginal(
  buffer: Buffer,
  {
    hoja,
    laboratorio,
    auditoria,
    perfil,
  }: {
    hoja: string;
    laboratorio: LaboratorioAuditoria;
    auditoria: Auditoria5SFila;
    perfil: PerfilPaso[];
  }
) {
  const zip = await JSZip.loadAsync(buffer);
  const original = await JSZip.loadAsync(
    Buffer.from(AUDITORIA_5S_ORIGINAL_BASE64, "base64")
  );

  const copiar = async (ruta: string) => {
    const archivo = original.file(ruta);
    if (!archivo) return;
    zip.file(ruta, await archivo.async("uint8array"));
  };

  await Promise.all([
    copiar("xl/drawings/drawing1.xml"),
    copiar("xl/drawings/_rels/drawing1.xml.rels"),
    copiar("xl/charts/chart1.xml"),
    copiar("xl/charts/_rels/chart1.xml.rels"),
    copiar("xl/charts/colors1.xml"),
    copiar("xl/charts/style1.xml"),
    copiar("xl/media/image1.png"),
  ]);

  zip.file("xl/media/image2.png", Buffer.from(LOGO_UNITEC_WEB_BASE64, "base64"));

  const contentTypes = await zip.file("[Content_Types].xml")?.async("string");
  if (contentTypes) {
    zip.file("[Content_Types].xml", asegurarContentTypes(contentTypes));
  }

  const hojaRuta = "xl/worksheets/sheet1.xml";
  const relsRuta = "xl/worksheets/_rels/sheet1.xml.rels";
  const hojaXml = await zip.file(hojaRuta)?.async("string");
  const relsXml = (await zip.file(relsRuta)?.async("string")) ?? null;

  if (hojaXml) {
    const ajustada = asegurarDibujoHoja(hojaXml, relsXml);
    zip.file(hojaRuta, ajustada.hoja);
    if (ajustada.rels) zip.file(relsRuta, ajustada.rels);
  }

  const dibujo = await zip.file("xl/drawings/drawing1.xml")?.async("string");
  if (dibujo) {
    zip.file(
      "xl/drawings/drawing1.xml",
      actualizarDibujo(dibujo, { laboratorio, auditoria })
    );
  }

  const chart = await zip.file("xl/charts/chart1.xml")?.async("string");
  if (chart) {
    zip.file(
      "xl/charts/chart1.xml",
      actualizarChart(chart, { hoja, laboratorio, perfil })
    );
  }

  return Buffer.from(
    await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" })
  );
}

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
  const perfil: PerfilPaso[] = [];

  for (const paso of [...pasos].sort((a, b) => a.orden - b.orden || a.paso - b.paso)) {
    const filas = FILAS_POR_PASO[paso.paso] ?? [];
    const propias = respuestas
      .filter((respuesta) => respuesta.paso === paso.paso)
      .sort((a, b) => a.orden - b.orden);

    let maximo = 0;
    let perdidos = 0;

    if (filas[0]) {
      hoja.getCell(filas[0], 3).value = etiquetaPaso5S(paso.paso);
      hoja.getCell(filas[0], 4).value = paso.nombre;
    }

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
    perfil.push({
      paso: paso.paso,
      nombre: paso.nombre,
      porcentaje: maximo > 0 ? ((maximo - perdidos) / maximo) * 100 : 0,
    });

    const filaPuntaje = FILAS_PUNTAJE[paso.paso];
    if (filaPuntaje) {
      hoja.getCell(filaPuntaje, 5).value = `Puntaje evaluación ${etiquetaPaso5S(
        paso.paso
      )}`;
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

    if (perfil[indice]) {
      hoja.getCell(fila, 7).value = perfil[indice].nombre;
    }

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

  const salida = Buffer.from(await workbook.xlsx.writeBuffer());

  return aplicarCapaOriginal(salida, {
    hoja: hoja.name,
    laboratorio,
    auditoria,
    perfil,
  });
}
