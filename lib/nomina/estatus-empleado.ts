/**
 * Estatus laboral editable del empleado.
 *
 * Es deliberadamente independiente de `estatus_operativo` (el catálogo heredado
 * de la plantilla). Este conjunto es el que se expone en la Ficha 360 y el que
 * controla la operación diaria.
 */

export const ESTATUS_EMPLEADO = [
  "ACTIVO",
  "INACTIVO",
  "INCAPACIDAD",
  "VACACIONES",
] as const;

export type EstatusEmpleado = (typeof ESTATUS_EMPLEADO)[number];

export const ETIQUETA_ESTATUS_EMPLEADO: Record<EstatusEmpleado, string> = {
  ACTIVO: "Activo",
  INACTIVO: "Inactivo",
  INCAPACIDAD: "Incapacidad",
  VACACIONES: "Vacaciones",
};

export function esEstatusEmpleado(valor: unknown): valor is EstatusEmpleado {
  return typeof valor === "string" && (ESTATUS_EMPLEADO as readonly string[]).includes(valor);
}

/**
 * Traduce el catálogo operativo histórico (`ACTIVO`, `INCAPACITADO`,
 * `ESPERA_BAJA`, `BAJA`, ...) al estatus editable nuevo.
 *
 * Regla conservadora: solo los estados explícitos se conservan; cualquier otro
 * (auditoría, baja pendiente, indeterminado, etc.) queda como INACTIVO.
 */
export function mapearEstatusEmpleado(estatusOperativo: string | null | undefined): EstatusEmpleado {
  const normalizado = String(estatusOperativo ?? "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "_");

  if (normalizado === "ACTIVO") return "ACTIVO";
  if (normalizado === "INCAPACITADO" || normalizado === "INCAPACIDAD") return "INCAPACIDAD";
  if (normalizado === "VACACIONES") return "VACACIONES";
  return "INACTIVO";
}
