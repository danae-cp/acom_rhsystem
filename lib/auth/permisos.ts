/**
 * Roles y permisos de Nomipaq Hub (Fase 5).
 *
 * Este módulo es deliberadamente puro (sin imports de BD ni de Node) porque lo
 * consumen el middleware (Edge), componentes cliente y Server Actions.
 *
 * Reglas aprobadas:
 *  - ADMIN: acceso total y gestión de usuarios.
 *  - CAPTURISTA: importa, edita SDI/Plaza y resuelve revisiones.
 *  - AUDITOR: ve todo, pero no edita ni importa.
 *  - LECTURA: solo Dashboard y Empleados; PII enmascarada.
 */

export const ROLES_USUARIO = [
  "ADMIN",
  "CAPTURISTA",
  "AUDITOR",
  "LECTURA",
] as const;

export type RolUsuario = (typeof ROLES_USUARIO)[number];

export const ROL_POR_DEFECTO: RolUsuario = "LECTURA";

export function esRolValido(valor: unknown): valor is RolUsuario {
  return (
    typeof valor === "string" &&
    (ROLES_USUARIO as readonly string[]).includes(valor)
  );
}

export function normalizarRol(valor: unknown): RolUsuario {
  return esRolValido(valor) ? valor : ROL_POR_DEFECTO;
}

export const ETIQUETA_ROL: Record<RolUsuario, string> = {
  ADMIN: "Administrador",
  CAPTURISTA: "Capturista",
  AUDITOR: "Auditor",
  LECTURA: "Solo lectura",
};

/** Roles con permiso de escritura (importar, editar, resolver revisiones). */
export const ROLES_ESCRITURA: readonly RolUsuario[] = ["ADMIN", "CAPTURISTA"];

/** Roles con permiso para importar archivos fuente. */
export const ROLES_IMPORTACION: readonly RolUsuario[] = ["ADMIN", "CAPTURISTA"];

/** Roles con permiso para exportar la Base Maestra. */
export const ROLES_EXPORTACION: readonly RolUsuario[] = ["ADMIN", "CAPTURISTA"];

/** Roles que pueden consultar la bandeja de revisión (solo ADMIN/CAPTURISTA editan). */
export const ROLES_REVISION: readonly RolUsuario[] = [
  "ADMIN",
  "CAPTURISTA",
  "AUDITOR",
];

export function puedeEditar(rol: RolUsuario): boolean {
  return ROLES_ESCRITURA.includes(rol);
}

export function puedeImportar(rol: RolUsuario): boolean {
  return ROLES_IMPORTACION.includes(rol);
}

export function puedeExportar(rol: RolUsuario): boolean {
  return ROLES_EXPORTACION.includes(rol);
}

export function puedeVerRevision(rol: RolUsuario): boolean {
  return ROLES_REVISION.includes(rol);
}

export function puedeGestionarUsuarios(rol: RolUsuario): boolean {
  return rol === "ADMIN";
}

interface ReglaRuta {
  prefijo: string;
  roles: readonly RolUsuario[];
}

/**
 * Reglas por prefijo. Las rutas no listadas quedan disponibles para cualquier
 * usuario autenticado (p. ej. Dashboard y Empleados).
 */
const REGLAS_RUTAS: readonly ReglaRuta[] = [
  { prefijo: "/admin", roles: ["ADMIN"] },
  { prefijo: "/importar", roles: ROLES_IMPORTACION },
  { prefijo: "/nomina", roles: ROLES_IMPORTACION },
  { prefijo: "/exportar", roles: ROLES_EXPORTACION },
  { prefijo: "/revision", roles: ROLES_REVISION },
];

export function reglaDeRuta(pathname: string): ReglaRuta | undefined {
  return REGLAS_RUTAS.find(
    (regla) =>
      pathname === regla.prefijo || pathname.startsWith(`${regla.prefijo}/`),
  );
}

/** true si el rol puede abrir la ruta. Las rutas públicas se resuelven aparte. */
export function puedeAcceder(rol: RolUsuario, pathname: string): boolean {
  if (pathname === "/login" || pathname.startsWith("/api/auth")) return true;
  // Página de aviso accesible para cualquier usuario autenticado (evita bucles).
  if (pathname === "/sin-acceso") return true;

  const regla = reglaDeRuta(pathname);
  return regla ? regla.roles.includes(rol) : true;
}
