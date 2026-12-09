/**
 * Generación del No. Empleado oficial (spec §2 / glosario):
 *   `<Línea><Estado 1..32>-<Consecutivo 5>`  (ej. `115-00001`).
 *   - Línea: 1 dígito.
 *   - Estado: 1..32 (código numérico oficial del estado).
 *   - Consecutivo: 5 dígitos con ceros a la izquierda.
 */

export function generarNoEmpleadoOficial(
  linea: number,
  estadoNumerico: number,
  consecutivo: number,
): string {
  if (linea < 0 || linea > 9) throw new Error("La línea debe ser un dígito (0..9).");
  if (estadoNumerico < 1 || estadoNumerico > 32) {
    throw new Error("El estado debe estar en el rango 1..32.");
  }
  if (consecutivo < 0) throw new Error("El consecutivo no puede ser negativo.");
  return `${linea}${estadoNumerico}-${String(consecutivo).padStart(5, "0")}`;
}

const PATRON_OFICIAL_FLEXIBLE = /^([0-9])0?([1-9]|[12][0-9]|3[0-2])-([0-9]{5})$/;

/**
 * Normaliza un No. oficial leído de un archivo. Acepta el estado con cero a la
 * izquierda (`207-00001` -> `27-00001`). Devuelve null si no es un No. oficial.
 */
export function normalizarNoEmpleadoOficial(valor: string): string | null {
  const m = PATRON_OFICIAL_FLEXIBLE.exec(valor.trim());
  return m ? `${m[1]}${Number(m[2])}-${m[3]}` : null;
}

export interface PartesNoEmpleadoOficial {
  linea: number;
  /** Código numérico oficial del estado (1..32) codificado en el número. */
  estado: number;
  consecutivo: number;
}

/**
 * Descompone un No. oficial ya normalizado (`115-00007`) en línea, estado y
 * consecutivo. Devuelve null si el formato no es oficial.
 */
export function descomponerNoEmpleadoOficial(
  valor: string | null,
): PartesNoEmpleadoOficial | null {
  if (!valor) return null;
  const m = /^([0-9])([1-9]|[12][0-9]|3[0-2])-([0-9]{5})$/.exec(valor.trim());
  if (!m) return null;
  return {
    linea: Number(m[1]),
    estado: Number(m[2]),
    consecutivo: Number(m[3]),
  };
}

/** Validador del formato oficial `^[0-9]([1-9]|[12][0-9]|3[0-2])-[0-9]{5}$`. */
export function esNoEmpleadoOficialValido(valor: string): boolean {
  return /^[0-9]([1-9]|[12][0-9]|3[0-2])-[0-9]{5}$/.test(valor);
}

/**
 * Asignador simple de consecutivos (en memoria). En producción, la asignación
 * atómica se hará con una secuencia/lock en BD (transacción) para evitar
 * duplicados en concurrencia (ADR-007).
 */
export function crearAsignadorConsecutivo(inicial = 0): () => number {
  let actual = inicial;
  return () => {
    actual += 1;
    return actual;
  };
}
