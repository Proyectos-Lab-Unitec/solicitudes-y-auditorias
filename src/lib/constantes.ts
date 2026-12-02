/**
 * Dominios institucionales permitidos para el registro.
 *
 * Los dominios base siempre están habilitados. Se pueden agregar más con
 * NEXT_PUBLIC_DOMINIO_INSTITUCIONAL usando una lista separada por comas,
 * por ejemplo: "unitec.edu,unitec.edu.hn".
 */
const DOMINIOS_BASE = ["unitec.edu", "unitec.edu.hn"];

function normalizarDominio(dominio: string) {
  return dominio
    .trim()
    .toLowerCase()
    .replace(/^@/, "");
}

function leerDominios() {
  const configurados = (process.env.NEXT_PUBLIC_DOMINIO_INSTITUCIONAL ?? "")
    .split(",")
    .map(normalizarDominio)
    .filter(Boolean);

  return [...new Set([...DOMINIOS_BASE, ...configurados])];
}

/** Dominios aceptados, sin @. */
export const DOMINIOS_INSTITUCIONALES = leerDominios();

/** Dominio principal, para placeholders y ejemplos. */
export const DOMINIO_INSTITUCIONAL = DOMINIOS_INSTITUCIONALES[0];

/** Lista legible para mensajes: "@unitec.edu o @unitec.edu.hn". */
export const DOMINIOS_INSTITUCIONALES_TEXTO =
  DOMINIOS_INSTITUCIONALES.map((dominio) => `@${dominio}`).join(" o ");

export function esCorreoInstitucional(correo: string) {
  const [usuario, dominio, ...resto] = correo.trim().toLowerCase().split("@");

  if (!usuario || !dominio || resto.length > 0) {
    return false;
  }

  return DOMINIOS_INSTITUCIONALES.includes(dominio);
}
