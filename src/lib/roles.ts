import { ROLES, type Rol } from "./types";

/** Valida un rol recibido como texto suelto (formularios, query params). */
export function esRol(valor: unknown): valor is Rol {
  return (
    typeof valor === "string" && (ROLES as readonly string[]).includes(valor)
  );
}

export type Modulo =
  | "usuarios"
  | "solicitudes"
  | "compras"
  | "mantenimiento"
  | "descarte"
  | "auditorias-5s"
  | "auditorias-seguridad"
  | "auditorias-computo"
  | "configuracion-trimestres"
  | "configuracion-laboratorios"
  | "configuracion-correos";

export const ETIQUETA_ROL: Record<Rol, string> = {
  admin: "Administrador",
  usuario: "Usuario",
  consultor: "Consultor",
  checklist: "Checklist",
};

export const DESCRIPCION_ROL: Record<Rol, string> = {
  admin:
    "Administración, catálogos, revisión de solicitudes y auditorías 5S, de seguridad y de cómputo",
  usuario:
    "Jefe de área / Instructor: compras, mantenimiento, descarte y auditorías 5S y de seguridad",
  consultor: "Consulta de solo lectura",
  checklist: "Auditorías de cómputo",
};

/**
 * Módulos visibles por rol.
 *
 * El admin administra usuarios, catálogos y el flujo de aprobación de
 * solicitudes. El usuario operativo genera las solicitudes y también ejecuta
 * auditorías 5S y de seguridad. Checklist solo trabaja con auditorías de
 * cómputo. El consultor ve todo en modo lectura.
 */
export const MODULOS_POR_ROL: Record<Rol, Modulo[]> = {
  admin: [
    "usuarios",
    "solicitudes",
    "auditorias-5s",
    "auditorias-seguridad",
    "auditorias-computo",
    "configuracion-trimestres",
    "configuracion-laboratorios",
    "configuracion-correos",
  ],
  usuario: [
    "compras",
    "mantenimiento",
    "descarte",
    "auditorias-5s",
    "auditorias-seguridad",
  ],
  checklist: ["auditorias-computo", "configuracion-trimestres"],
  consultor: [
    "compras",
    "mantenimiento",
    "descarte",
    "auditorias-5s",
    "auditorias-seguridad",
    "auditorias-computo",
  ],
};

export function puedeVerModulo(rol: Rol, modulo: Modulo) {
  return MODULOS_POR_ROL[rol].includes(modulo);
}

/** Admin y checklist son los únicos que pueden editar el calendario. */
export function puedeConfigurarTrimestres(rol: Rol) {
  return rol === "admin" || rol === "checklist";
}
