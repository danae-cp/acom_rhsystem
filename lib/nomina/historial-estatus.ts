import {
  ETIQUETA_ESTATUS_EMPLEADO,
  type EstatusEmpleado,
} from "./estatus-empleado";

/**
 * Reglas de lectura del historial de estatus.
 *
 * El estatus INCAPACIDAD se conserva como valor propio (no se sobrescribe con
 * INACTIVO), pero no cuenta como activo: el empleado no está disponible para
 * operación mientras dure la incapacidad. Lo mismo aplica a INACTIVO.
 */
export function estatusCuentaComoActivo(estatus: EstatusEmpleado): boolean {
  return estatus === "ACTIVO";
}

export const MOTIVO_ESTATUS_INICIAL =
  "Estatus inicial al crear la relación laboral";

const formatoFechaHora = new Intl.DateTimeFormat("es-MX", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "America/Mexico_City",
});

const formatoFecha = new Intl.DateTimeFormat("es-MX", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "America/Mexico_City",
});

/** Formatea una fecha ISO/Date como "01 dic 2026, 10:30" (hora de México). */
export function formatearFechaCambio(fecha: string | Date | null): string {
  if (!fecha) return "—";
  const valor = fecha instanceof Date ? fecha : new Date(fecha);
  if (Number.isNaN(valor.getTime())) return "—";
  return formatoFechaHora.format(valor);
}

/** Formatea solo el día del cambio como "01 dic 2026" (hora de México). */
export function formatearFechaCorta(fecha: string | Date | null): string {
  if (!fecha) return "—";
  const valor = fecha instanceof Date ? fecha : new Date(fecha);
  if (Number.isNaN(valor.getTime())) return "—";
  return formatoFecha.format(valor);
}

/** Describe el cambio como "Activo → Incapacidad" (o "Registro inicial"). */
export function etiquetaCambioEstatus(
  anterior: EstatusEmpleado | null,
  nuevo: EstatusEmpleado,
): string {
  const destino = ETIQUETA_ESTATUS_EMPLEADO[nuevo];
  if (!anterior) return `Registro inicial · ${destino}`;
  return `${ETIQUETA_ESTATUS_EMPLEADO[anterior]} → ${destino}`;
}
