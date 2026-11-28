export const ROLES = ["admin", "usuario", "consultor", "checklist"] as const;

export type Rol = (typeof ROLES)[number];

export type Perfil = {
  id: string;
  nombre: string;
  correo: string;
  rol: Rol;
  activo: boolean;
  area: string | null;
};

export type EstadoAccion = {
  ok: boolean;
  error?: string;
  mensaje?: string;
};
