"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { getPerfilActual } from "@/lib/auth";
import {
  CANTIDAD_MAXIMA,
  CANTIDAD_MINIMA,
  COSTO_MAXIMO,
  DESCRIPCION_ACTIVO_MAXIMA,
  DESCRIPCION_ACTIVO_MINIMA,
  DOCUMENTO_DETALLE_MAXIMO,
  DOCUMENTO_NUMERO_MAXIMO,
  DOCUMENTO_TIPO_MAXIMO,
  ETIQUETA_MAXIMA,
  esFechaISO,
  esTipoBaja,
  MARCA_MAXIMA,
  MAX_ACTIVOS,
  MAX_DOCUMENTOS,
  MOTIVO_BAJA_MAXIMO,
  MOTIVO_MAXIMO,
  MOTIVO_MINIMO,
  NUMERO_ACTIVO_MAXIMO,
  NUMERO_INVENTARIO_MAXIMO,
  parsearNumero,
  SERIE_MAXIMA,
  type TipoBaja,
} from "@/lib/descarte";
import { leerTexto } from "@/lib/formularios";
import { notificarSolicitudDescarteCreada } from "@/lib/notificaciones-descarte";
import { createAdminClient } from "@/lib/supabase/admin";
import type { EstadoAccion } from "@/lib/types";

export type ResultadoSolicitudDescarte = EstadoAccion & { id?: string };

type ActivoEntrada = {
  cantidad: number;
  descripcion: string;
  marca: string | null;
  serie: string | null;
  numero_inventario: string | null;
  numero_activo_jde: string | null;
  etiqueta: string | null;
  costo_original: number | null;
  valor_en_libros: number | null;
  valor_venta: number | null;
  motivo_baja: string | null;
};

type DocumentoEntrada = {
  tipo_documento: string;
  numero_documento: string | null;
  detalle: string | null;
};

async function exigirSolicitante() {
  const perfil = await getPerfilActual();

  if (
    !perfil ||
    !perfil.activo ||
    (perfil.rol !== "usuario" && perfil.rol !== "admin")
  ) {
    return null;
  }

  return perfil;
}

function revalidar(id?: string) {
  revalidatePath("/panel/descarte");
  revalidatePath("/panel/solicitudes");
  revalidatePath("/panel/solicitudes/descarte");

  if (id) {
    revalidatePath(`/panel/descarte/${id}`);
    revalidatePath(`/panel/solicitudes/descarte/${id}`);
  }
}

function opcional(
  valor: string,
  maximo: number,
  etiqueta: string
): { error?: string; valor: string | null } {
  if (valor.length > maximo) {
    return {
      error: `${etiqueta} no puede superar ${maximo} caracteres.`,
      valor: null,
    };
  }

  return { valor: valor || null };
}

function monto(
  valor: string,
  etiqueta: string
): { error?: string; valor: number | null } {
  if (!valor) return { valor: null };

  const numero = parsearNumero(valor);

  if (
    numero === null ||
    !Number.isFinite(numero) ||
    numero < 0 ||
    numero > COSTO_MAXIMO
  ) {
    return { error: `${etiqueta} no es un monto válido.`, valor: null };
  }

  return { valor: numero };
}

function leerDatos(formData: FormData) {
  const laboratorioId = leerTexto(formData, "laboratorio_id");
  const tipoValor = leerTexto(formData, "tipo_baja");
  const fechaRequerimiento = leerTexto(formData, "fecha_requerimiento");
  const motivo = leerTexto(formData, "motivo");

  if (!laboratorioId) return { error: "Selecciona un laboratorio." };
  if (!esTipoBaja(tipoValor)) {
    return { error: "Selecciona el tipo de baja." };
  }
  if (!fechaRequerimiento || !esFechaISO(fechaRequerimiento)) {
    return { error: "Selecciona una fecha de requerimiento válida." };
  }
  if (motivo.length < MOTIVO_MINIMO || motivo.length > MOTIVO_MAXIMO) {
    return {
      error: `El motivo debe tener entre ${MOTIVO_MINIMO} y ${MOTIVO_MAXIMO} caracteres.`,
    };
  }

  return {
    datos: {
      laboratorio_id: laboratorioId,
      tipo_baja: tipoValor as TipoBaja,
      fecha_requerimiento: fechaRequerimiento,
      motivo,
    },
  };
}

function leerActivos(
  formData: FormData
): { error: string } | { activos: ActivoEntrada[] } {
  const cantidades = formData
    .getAll("activo_cantidad")
    .map((valor) => String(valor).trim());
  const descripciones = formData
    .getAll("activo_descripcion")
    .map((valor) => String(valor).trim());
  const marcas = formData
    .getAll("activo_marca")
    .map((valor) => String(valor).trim());
  const series = formData
    .getAll("activo_serie")
    .map((valor) => String(valor).trim());
  const inventarios = formData
    .getAll("activo_numero_inventario")
    .map((valor) => String(valor).trim());
  const jde = formData
    .getAll("activo_numero_activo_jde")
    .map((valor) => String(valor).trim());
  const etiquetas = formData
    .getAll("activo_etiqueta")
    .map((valor) => String(valor).trim());
  const costos = formData
    .getAll("activo_costo_original")
    .map((valor) => String(valor).trim());
  const libros = formData
    .getAll("activo_valor_en_libros")
    .map((valor) => String(valor).trim());
  const ventas = formData
    .getAll("activo_valor_venta")
    .map((valor) => String(valor).trim());
  const motivos = formData
    .getAll("activo_motivo_baja")
    .map((valor) => String(valor).trim());

  const total = cantidades.length;

  if (
    descripciones.length !== total ||
    marcas.length !== total ||
    series.length !== total ||
    inventarios.length !== total ||
    jde.length !== total ||
    etiquetas.length !== total ||
    costos.length !== total ||
    libros.length !== total ||
    ventas.length !== total ||
    motivos.length !== total
  ) {
    return { error: "Las filas de activos están incompletas." };
  }

  const activos: ActivoEntrada[] = [];

  for (let indice = 0; indice < total; indice += 1) {
    const cantidadTexto = cantidades[indice];
    const descripcion = descripciones[indice];
    const marca = marcas[indice];
    const serie = series[indice];
    const inventario = inventarios[indice];
    const activoJde = jde[indice];
    const etiqueta = etiquetas[indice];
    const costoTexto = costos[indice];
    const libroTexto = libros[indice];
    const ventaTexto = ventas[indice];
    const motivo = motivos[indice];

    const vacia =
      !cantidadTexto &&
      !descripcion &&
      !marca &&
      !serie &&
      !inventario &&
      !activoJde &&
      !etiqueta &&
      !costoTexto &&
      !libroTexto &&
      !ventaTexto &&
      !motivo;

    if (vacia) continue;

    const cantidad = parsearNumero(cantidadTexto);

    if (
      cantidad === null ||
      !Number.isInteger(cantidad) ||
      cantidad < CANTIDAD_MINIMA ||
      cantidad > CANTIDAD_MAXIMA
    ) {
      return {
        error: `La cantidad debe ser un número entero entre ${CANTIDAD_MINIMA} y ${CANTIDAD_MAXIMA}.`,
      };
    }

    if (
      descripcion.length < DESCRIPCION_ACTIVO_MINIMA ||
      descripcion.length > DESCRIPCION_ACTIVO_MAXIMA
    ) {
      return {
        error: `La descripción del activo debe tener entre ${DESCRIPCION_ACTIVO_MINIMA} y ${DESCRIPCION_ACTIVO_MAXIMA} caracteres.`,
      };
    }

    const marcaValidada = opcional(marca, MARCA_MAXIMA, "La marca");
    if (marcaValidada.error) return { error: marcaValidada.error };

    const serieValidada = opcional(serie, SERIE_MAXIMA, "La serie");
    if (serieValidada.error) return { error: serieValidada.error };

    const inventarioValidado = opcional(
      inventario,
      NUMERO_INVENTARIO_MAXIMO,
      "El número de inventario"
    );
    if (inventarioValidado.error) return { error: inventarioValidado.error };

    const jdeValidado = opcional(
      activoJde,
      NUMERO_ACTIVO_MAXIMO,
      "El número de activo"
    );
    if (jdeValidado.error) return { error: jdeValidado.error };

    const etiquetaValidada = opcional(
      etiqueta,
      ETIQUETA_MAXIMA,
      "La etiqueta"
    );
    if (etiquetaValidada.error) return { error: etiquetaValidada.error };

    const costo = monto(costoTexto, "El costo original");
    if (costo.error) return { error: costo.error };

    const libro = monto(libroTexto, "El valor en libros");
    if (libro.error) return { error: libro.error };

    const venta = monto(ventaTexto, "El valor de venta");
    if (venta.error) return { error: venta.error };

    const motivoValidado = opcional(
      motivo,
      MOTIVO_BAJA_MAXIMO,
      "El motivo del activo"
    );
    if (motivoValidado.error) return { error: motivoValidado.error };

    activos.push({
      cantidad,
      descripcion,
      marca: marcaValidada.valor,
      serie: serieValidada.valor,
      numero_inventario: inventarioValidado.valor,
      numero_activo_jde: jdeValidado.valor,
      etiqueta: etiquetaValidada.valor,
      costo_original: costo.valor ?? null,
      valor_en_libros: libro.valor ?? null,
      valor_venta: venta.valor ?? null,
      motivo_baja: motivoValidado.valor,
    });
  }

  if (activos.length === 0) {
    return { error: "Agrega al menos un activo a la solicitud." };
  }

  if (activos.length > MAX_ACTIVOS) {
    return {
      error: `Una solicitud no puede tener más de ${MAX_ACTIVOS} activos.`,
    };
  }

  return { activos };
}

function leerDocumentos(
  formData: FormData
): { error: string } | { documentos: DocumentoEntrada[] } {
  const tipos = formData
    .getAll("documento_tipo")
    .map((valor) => String(valor).trim());
  const numeros = formData
    .getAll("documento_numero")
    .map((valor) => String(valor).trim());
  const detalles = formData
    .getAll("documento_detalle")
    .map((valor) => String(valor).trim());

  if (tipos.length !== numeros.length || tipos.length !== detalles.length) {
    return { error: "Las filas de documentos están incompletas." };
  }

  const documentos: DocumentoEntrada[] = [];

  for (let indice = 0; indice < tipos.length; indice += 1) {
    const tipo = tipos[indice];
    const numero = numeros[indice];
    const detalle = detalles[indice];

    if (!tipo && !numero && !detalle) continue;

    if (tipo.length < 2 || tipo.length > DOCUMENTO_TIPO_MAXIMO) {
      return {
        error: `El tipo de documento debe tener entre 2 y ${DOCUMENTO_TIPO_MAXIMO} caracteres.`,
      };
    }

    const numeroValidado = opcional(
      numero,
      DOCUMENTO_NUMERO_MAXIMO,
      "El número de documento"
    );
    if (numeroValidado.error) return { error: numeroValidado.error };

    const detalleValidado = opcional(
      detalle,
      DOCUMENTO_DETALLE_MAXIMO,
      "El detalle del documento"
    );
    if (detalleValidado.error) return { error: detalleValidado.error };

    documentos.push({
      tipo_documento: tipo,
      numero_documento: numeroValidado.valor,
      detalle: detalleValidado.valor,
    });
  }

  if (documentos.length > MAX_DOCUMENTOS) {
    return {
      error: `Una solicitud no puede tener más de ${MAX_DOCUMENTOS} documentos.`,
    };
  }

  return { documentos };
}

export async function crearSolicitudDescarte(
  _estado: EstadoAccion,
  formData: FormData
): Promise<ResultadoSolicitudDescarte> {
  const perfil = await exigirSolicitante();
  if (!perfil) return { ok: false, error: "No autorizado." };

  const datos = leerDatos(formData);
  if ("error" in datos) return { ok: false, error: datos.error };

  const activos = leerActivos(formData);
  if ("error" in activos) return { ok: false, error: activos.error };

  const documentos = leerDocumentos(formData);
  if ("error" in documentos) return { ok: false, error: documentos.error };

  let creada: { id: string; codigo: string } | null = null;

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase.rpc("crear_solicitud_descarte", {
      p_solicitante_id: perfil.id,
      p_datos: datos.datos,
      p_activos: activos.activos,
      p_documentos: documentos.documentos,
    });

    if (error) return { ok: false, error: error.message };

    creada = Array.isArray(data)
      ? ((data[0] as { id: string; codigo: string } | undefined) ?? null)
      : ((data as { id: string; codigo: string } | null) ?? null);
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo crear la solicitud.",
    };
  }

  if (!creada) return { ok: false, error: "No se pudo crear la solicitud." };

  const solicitudCreada = creada;

  revalidar(solicitudCreada.id);
  after(() => notificarSolicitudDescarteCreada(solicitudCreada.id));

  return {
    ok: true,
    mensaje: `Solicitud ${solicitudCreada.codigo} creada.`,
    id: solicitudCreada.id,
  };
}

export async function actualizarSolicitudDescarte(
  _estado: EstadoAccion,
  formData: FormData
): Promise<ResultadoSolicitudDescarte> {
  const perfil = await exigirSolicitante();
  if (!perfil) return { ok: false, error: "No autorizado." };

  const id = leerTexto(formData, "id");
  if (!id) return { ok: false, error: "Solicitud inválida." };

  const datos = leerDatos(formData);
  if ("error" in datos) return { ok: false, error: datos.error };

  const activos = leerActivos(formData);
  if ("error" in activos) return { ok: false, error: activos.error };

  const documentos = leerDocumentos(formData);
  if ("error" in documentos) return { ok: false, error: documentos.error };

  try {
    const supabase = createAdminClient();
    const { error } = await supabase.rpc("actualizar_solicitud_descarte", {
      p_solicitud_id: id,
      p_solicitante_id: perfil.id,
      p_datos: datos.datos,
      p_activos: activos.activos,
      p_documentos: documentos.documentos,
    });

    if (error) return { ok: false, error: error.message };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo actualizar la solicitud.",
    };
  }

  revalidar(id);
  return { ok: true, mensaje: "Solicitud actualizada.", id };
}

export async function cancelarSolicitudDescarte(
  id: string
): Promise<EstadoAccion> {
  const perfil = await exigirSolicitante();
  if (!perfil) return { ok: false, error: "No autorizado." };
  if (!id) return { ok: false, error: "Solicitud inválida." };

  try {
    const supabase = createAdminClient();
    const { data: actual, error: lecturaError } = await supabase
      .from("solicitudes_descarte")
      .select("id, estado, solicitante_id")
      .eq("id", id)
      .maybeSingle();

    if (lecturaError) return { ok: false, error: lecturaError.message };
    if (!actual || actual.solicitante_id !== perfil.id) {
      return { ok: false, error: "La solicitud no existe o no te pertenece." };
    }

    if (actual.estado !== "pendiente" && actual.estado !== "devuelta") {
      return {
        ok: false,
        error: "Solo puedes cancelar solicitudes pendientes o devueltas.",
      };
    }

    const { error } = await supabase
      .from("solicitudes_descarte")
      .update({
        estado: "cancelada",
        actualizado_en: new Date().toISOString(),
      })
      .eq("id", id);

    if (error) return { ok: false, error: error.message };

    revalidar(id);
    return { ok: true, mensaje: "Solicitud cancelada." };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo cancelar la solicitud.",
    };
  }
}
