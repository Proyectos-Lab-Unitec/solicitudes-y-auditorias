"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { getPerfilActual } from "@/lib/auth";
import { leerTexto } from "@/lib/formularios";
import {
  ACCIONES_MAXIMAS,
  ACTIVIDAD_OTRA_MAXIMA,
  CAUSA_MAXIMA,
  CODIGO_INVENTARIO_MAXIMO,
  DESCRIPCION_FALLA_MAXIMA,
  DESCRIPCION_FALLA_MINIMA,
  EQUIPO_MAXIMO,
  EQUIPO_MINIMO,
  esActividadPreventiva,
  esEstadoEquipo,
  esFechaISO,
  esGarantia,
  esPeriodicidad,
  esPrioridadMantenimiento,
  esRespuestaSiNo,
  esTipoMantenimiento,
  HORARIO_MAXIMO,
  JUSTIFICACION_MAXIMA,
  JUSTIFICACION_MINIMA,
  MARCA_MAXIMA,
  MODELO_MAXIMO,
  parsearNumero,
  REPUESTO_NOMBRE_MAXIMO,
  REPUESTO_OBSERVACION_MAXIMA,
  REPUESTO_UNIDAD_MAXIMA,
  REPUESTOS_MAXIMOS,
  SERIE_MAXIMA,
  UBICACION_MAXIMA,
  type ActividadPreventiva,
  type EstadoEquipo,
  type Garantia,
  type Periodicidad,
  type PrioridadMantenimiento,
  type RespuestaSiNo,
  type TipoMantenimiento,
} from "@/lib/mantenimiento";
import { notificarSolicitudMantenimientoCreada } from "@/lib/notificaciones-mantenimiento";
import { createAdminClient } from "@/lib/supabase/admin";
import type { EstadoAccion } from "@/lib/types";

export type ResultadoSolicitudMantenimiento = EstadoAccion & { id?: string };

type RepuestoEntrada = {
  nombre: string;
  cantidad: number;
  unidad: string | null;
  observacion: string | null;
};

type DatosSolicitud = {
  laboratorio_id: string;
  tipo: TipoMantenimiento;
  prioridad_sugerida: PrioridadMantenimiento;
  equipo: string;
  codigo_inventario: string | null;
  marca: string | null;
  modelo: string | null;
  numero_serie: string | null;
  ubicacion: string | null;
  estado_equipo: EstadoEquipo;
  ultimo_mantenimiento: string | null;
  en_garantia: Garantia;
  periodicidad: Periodicidad | null;
  fecha_sugerida: string | null;
  horario_preferido: string | null;
  actividades: ActividadPreventiva[];
  actividad_otra: string | null;
  fecha_falla: string | null;
  equipo_en_uso: boolean | null;
  descripcion_falla: string | null;
  causa_probable: string | null;
  riesgo_seguridad: boolean | null;
  acciones_realizadas: string | null;
  justificacion: string;
  requiere_repuestos: RespuestaSiNo;
  requiere_proveedor_externo: RespuestaSiNo;
};

/** Usuarios y administradores pueden crear solicitudes de mantenimiento. */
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
  revalidatePath("/panel/mantenimiento");
  revalidatePath("/panel/solicitudes");
  revalidatePath("/panel/solicitudes/mantenimiento");

  if (id) {
    revalidatePath(`/panel/mantenimiento/${id}`);
    revalidatePath(`/panel/solicitudes/mantenimiento/${id}`);
  }
}

function opcional(
  valor: string,
  maximo: number,
  etiqueta: string
): { error?: string; valor: string | null } {
  if (valor.length > maximo) {
    return { error: `${etiqueta} no puede superar ${maximo} caracteres.`, valor: null };
  }

  return { valor: valor || null };
}

function leerActividades(
  formData: FormData,
  tipo: TipoMantenimiento
):
  | { error: string }
  | { actividades: ActividadPreventiva[]; otra: string | null } {
  if (tipo !== "preventivo") {
    return { actividades: [] as ActividadPreventiva[], otra: null };
  }

  const valores = formData
    .getAll("actividades")
    .map((valor) => String(valor).trim())
    .filter(Boolean);

  const invalidas = valores.filter((valor) => !esActividadPreventiva(valor));

  if (invalidas.length > 0) {
    return {
      error: "Una de las actividades seleccionadas no es válida.",
    };
  }

  const actividades = [...new Set(valores)] as ActividadPreventiva[];

  if (actividades.length === 0) {
    return {
      error: "Selecciona al menos una actividad para el mantenimiento preventivo.",
    };
  }

  const otra = actividades.includes("otra")
    ? leerTexto(formData, "actividad_otra")
    : "";

  if (actividades.includes("otra")) {
    if (otra.length < 2 || otra.length > ACTIVIDAD_OTRA_MAXIMA) {
      return {
        error: `Describe la actividad "Otra" (2 a ${ACTIVIDAD_OTRA_MAXIMA} caracteres).`,
      };
    }
  }

  return { actividades, otra: otra || null };
}

function leerDatos(
  formData: FormData
): { error: string } | { datos: DatosSolicitud } {
  const laboratorioId = leerTexto(formData, "laboratorio_id");
  const tipoValor = leerTexto(formData, "tipo");
  const prioridadValor = leerTexto(formData, "prioridad_sugerida");
  const equipo = leerTexto(formData, "equipo");
  const estadoEquipoValor = leerTexto(formData, "estado_equipo");
  const garantiaValor = leerTexto(formData, "en_garantia");
  const justificacion = leerTexto(formData, "justificacion");
  const requiereRepuestosValor = leerTexto(formData, "requiere_repuestos");
  const requiereProveedorValor = leerTexto(
    formData,
    "requiere_proveedor_externo"
  );

  if (!laboratorioId) return { error: "Selecciona un laboratorio." };
  if (!esTipoMantenimiento(tipoValor)) {
    return { error: "Selecciona el tipo de mantenimiento." };
  }
  if (!esPrioridadMantenimiento(prioridadValor)) {
    return { error: "Selecciona la prioridad sugerida." };
  }
  if (equipo.length < EQUIPO_MINIMO || equipo.length > EQUIPO_MAXIMO) {
    return {
      error: `El equipo o instalación debe tener entre ${EQUIPO_MINIMO} y ${EQUIPO_MAXIMO} caracteres.`,
    };
  }
  if (!esEstadoEquipo(estadoEquipoValor)) {
    return { error: "Selecciona el estado actual del equipo." };
  }
  if (!esGarantia(garantiaValor)) {
    return { error: "Indica si el equipo está en garantía." };
  }
  if (
    justificacion.length < JUSTIFICACION_MINIMA ||
    justificacion.length > JUSTIFICACION_MAXIMA
  ) {
    return {
      error: `La justificación debe tener entre ${JUSTIFICACION_MINIMA} y ${JUSTIFICACION_MAXIMA} caracteres.`,
    };
  }
  if (!esRespuestaSiNo(requiereRepuestosValor)) {
    return { error: "Indica si se requieren repuestos." };
  }
  if (!esRespuestaSiNo(requiereProveedorValor)) {
    return { error: "Indica si se requiere proveedor externo." };
  }

  const codigoInventario = opcional(
    leerTexto(formData, "codigo_inventario"),
    CODIGO_INVENTARIO_MAXIMO,
    "El código de inventario"
  );
  if (codigoInventario.error) return { error: codigoInventario.error };

  const marca = opcional(
    leerTexto(formData, "marca"),
    MARCA_MAXIMA,
    "La marca"
  );
  if (marca.error) return { error: marca.error };

  const modelo = opcional(
    leerTexto(formData, "modelo"),
    MODELO_MAXIMO,
    "El modelo"
  );
  if (modelo.error) return { error: modelo.error };

  const serie = opcional(
    leerTexto(formData, "numero_serie"),
    SERIE_MAXIMA,
    "El número de serie"
  );
  if (serie.error) return { error: serie.error };

  const ubicacion = opcional(
    leerTexto(formData, "ubicacion"),
    UBICACION_MAXIMA,
    "La ubicación"
  );
  if (ubicacion.error) return { error: ubicacion.error };

  const ultimoMantenimiento = leerTexto(formData, "ultimo_mantenimiento");
  if (ultimoMantenimiento && !esFechaISO(ultimoMantenimiento)) {
    return { error: "La fecha del último mantenimiento no es válida." };
  }

  const tipo = tipoValor;
  const actividades = leerActividades(formData, tipo);
  if ("error" in actividades) return { error: actividades.error };

  let periodicidad: Periodicidad | null = null;
  let fechaSugerida: string | null = null;
  let horarioPreferido: string | null = null;

  if (tipo === "preventivo") {
    const periodicidadValor = leerTexto(formData, "periodicidad");

    if (!esPeriodicidad(periodicidadValor)) {
      return { error: "Selecciona la periodicidad del mantenimiento." };
    }

    fechaSugerida = leerTexto(formData, "fecha_sugerida");

    if (!fechaSugerida || !esFechaISO(fechaSugerida)) {
      return { error: "Selecciona una fecha sugerida válida." };
    }

    const horario = opcional(
      leerTexto(formData, "horario_preferido"),
      HORARIO_MAXIMO,
      "El horario preferido"
    );
    if (horario.error) return { error: horario.error };

    periodicidad = periodicidadValor;
    horarioPreferido = horario.valor;
  }

  let fechaFalla: string | null = null;
  let equipoEnUso: boolean | null = null;
  let descripcionFalla: string | null = null;
  let causaProbable: string | null = null;
  let riesgoSeguridad: boolean | null = null;
  let accionesRealizadas: string | null = null;

  if (tipo === "correctivo") {
    fechaFalla = leerTexto(formData, "fecha_falla");

    if (!fechaFalla || !esFechaISO(fechaFalla)) {
      return { error: "Selecciona una fecha de falla válida." };
    }

    const equipoEnUsoValor = leerTexto(formData, "equipo_en_uso");
    if (equipoEnUsoValor !== "si" && equipoEnUsoValor !== "no") {
      return { error: "Indica si el equipo estaba en uso al fallar." };
    }
    equipoEnUso = equipoEnUsoValor === "si";

    descripcionFalla = leerTexto(formData, "descripcion_falla");
    if (
      descripcionFalla.length < DESCRIPCION_FALLA_MINIMA ||
      descripcionFalla.length > DESCRIPCION_FALLA_MAXIMA
    ) {
      return {
        error: `La descripción de la falla debe tener entre ${DESCRIPCION_FALLA_MINIMA} y ${DESCRIPCION_FALLA_MAXIMA} caracteres.`,
      };
    }

    const causa = opcional(
      leerTexto(formData, "causa_probable"),
      CAUSA_MAXIMA,
      "La causa probable"
    );
    if (causa.error) return { error: causa.error };
    causaProbable = causa.valor;

    const riesgoValor = leerTexto(formData, "riesgo_seguridad");
    if (riesgoValor !== "si" && riesgoValor !== "no") {
      return { error: "Indica si existe riesgo de seguridad." };
    }
    riesgoSeguridad = riesgoValor === "si";

    const acciones = opcional(
      leerTexto(formData, "acciones_realizadas"),
      ACCIONES_MAXIMAS,
      "Las acciones ya realizadas"
    );
    if (acciones.error) return { error: acciones.error };
    accionesRealizadas = acciones.valor;
  }

  return {
    datos: {
      laboratorio_id: laboratorioId,
      tipo,
      prioridad_sugerida: prioridadValor,
      equipo,
      codigo_inventario: codigoInventario.valor,
      marca: marca.valor,
      modelo: modelo.valor,
      numero_serie: serie.valor,
      ubicacion: ubicacion.valor,
      estado_equipo: estadoEquipoValor,
      ultimo_mantenimiento: ultimoMantenimiento || null,
      en_garantia: garantiaValor,
      periodicidad,
      fecha_sugerida: fechaSugerida,
      horario_preferido: horarioPreferido,
      actividades: actividades.actividades,
      actividad_otra: actividades.otra,
      fecha_falla: fechaFalla,
      equipo_en_uso: equipoEnUso,
      descripcion_falla: descripcionFalla,
      causa_probable: causaProbable,
      riesgo_seguridad: riesgoSeguridad,
      acciones_realizadas: accionesRealizadas,
      justificacion,
      requiere_repuestos: requiereRepuestosValor,
      requiere_proveedor_externo: requiereProveedorValor,
    },
  };
}

function leerRepuestos(
  formData: FormData
): { error: string } | { repuestos: RepuestoEntrada[] } {
  const nombres = formData
    .getAll("repuesto_nombre")
    .map((valor) => String(valor).trim());
  const cantidades = formData
    .getAll("repuesto_cantidad")
    .map((valor) => String(valor).trim());
  const unidades = formData
    .getAll("repuesto_unidad")
    .map((valor) => String(valor).trim());
  const observaciones = formData
    .getAll("repuesto_observacion")
    .map((valor) => String(valor).trim());

  if (
    nombres.length !== cantidades.length ||
    nombres.length !== unidades.length ||
    nombres.length !== observaciones.length
  ) {
    return { error: "Las filas de repuestos están incompletas." };
  }

  const repuestos: RepuestoEntrada[] = [];

  for (let indice = 0; indice < nombres.length; indice += 1) {
    const nombre = nombres[indice];
    const cantidadTexto = cantidades[indice];
    const unidad = unidades[indice];
    const observacion = observaciones[indice];

    if (!nombre && !cantidadTexto && !unidad && !observacion) continue;

    if (nombre.length < 2 || nombre.length > REPUESTO_NOMBRE_MAXIMO) {
      return {
        error: `El nombre del repuesto debe tener entre 2 y ${REPUESTO_NOMBRE_MAXIMO} caracteres.`,
      };
    }

    const cantidad = parsearNumero(cantidadTexto);

    if (
      cantidad === null ||
      !Number.isFinite(cantidad) ||
      cantidad <= 0 ||
      cantidad > 999999
    ) {
      return {
        error: `La cantidad de "${nombre}" debe ser un número mayor que cero.`,
      };
    }

    if (unidad.length > REPUESTO_UNIDAD_MAXIMA) {
      return {
        error: `La unidad de "${nombre}" no puede superar ${REPUESTO_UNIDAD_MAXIMA} caracteres.`,
      };
    }

    if (observacion.length > REPUESTO_OBSERVACION_MAXIMA) {
      return {
        error: `La observación de "${nombre}" no puede superar ${REPUESTO_OBSERVACION_MAXIMA} caracteres.`,
      };
    }

    repuestos.push({
      nombre,
      cantidad,
      unidad: unidad || null,
      observacion: observacion || null,
    });
  }

  if (repuestos.length > REPUESTOS_MAXIMOS) {
    return {
      error: `Una solicitud no puede tener más de ${REPUESTOS_MAXIMOS} repuestos.`,
    };
  }

  return { repuestos };
}

export async function crearSolicitudMantenimiento(
  _estado: EstadoAccion,
  formData: FormData
): Promise<ResultadoSolicitudMantenimiento> {
  const perfil = await exigirSolicitante();
  if (!perfil) return { ok: false, error: "No autorizado." };

  const datos = leerDatos(formData);
  if ("error" in datos) return { ok: false, error: datos.error };

  const repuestos = leerRepuestos(formData);
  if ("error" in repuestos) return { ok: false, error: repuestos.error };

  let creada: { id: string; codigo: string } | null = null;

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase.rpc(
      "crear_solicitud_mantenimiento",
      {
        p_solicitante_id: perfil.id,
        p_datos: datos.datos,
        p_repuestos: repuestos.repuestos,
      }
    );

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

  if (!creada) {
    return { ok: false, error: "No se pudo crear la solicitud." };
  }

  const solicitudCreada = creada;

  revalidar(solicitudCreada.id);

  // La respuesta sale de inmediato; el correo se envía después.
  after(() => notificarSolicitudMantenimientoCreada(solicitudCreada.id));

  return {
    ok: true,
    mensaje: `Solicitud ${solicitudCreada.codigo} creada.`,
    id: solicitudCreada.id,
  };
}

export async function actualizarSolicitudMantenimiento(
  _estado: EstadoAccion,
  formData: FormData
): Promise<ResultadoSolicitudMantenimiento> {
  const perfil = await exigirSolicitante();
  if (!perfil) return { ok: false, error: "No autorizado." };

  const id = leerTexto(formData, "id");
  if (!id) return { ok: false, error: "Solicitud inválida." };

  const datos = leerDatos(formData);
  if ("error" in datos) return { ok: false, error: datos.error };

  const repuestos = leerRepuestos(formData);
  if ("error" in repuestos) return { ok: false, error: repuestos.error };

  try {
    const supabase = createAdminClient();
    const { error } = await supabase.rpc(
      "actualizar_solicitud_mantenimiento",
      {
        p_solicitud_id: id,
        p_solicitante_id: perfil.id,
        p_datos: datos.datos,
        p_repuestos: repuestos.repuestos,
      }
    );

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

export async function cancelarSolicitudMantenimiento(
  id: string
): Promise<EstadoAccion> {
  const perfil = await exigirSolicitante();
  if (!perfil) return { ok: false, error: "No autorizado." };
  if (!id) return { ok: false, error: "Solicitud inválida." };

  try {
    const supabase = createAdminClient();
    const { data: actual, error: lecturaError } = await supabase
      .from("solicitudes_mantenimiento")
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
      .from("solicitudes_mantenimiento")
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

