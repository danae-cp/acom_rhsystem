import { aString, quitarAcentos } from "../util";

/**
 * Regla de la columna "ESTATUS" (ADR + Prompt Maestro): separa el código de
 * empleado del estado operativo.
 *
 * - `splitEstatus`: divide por `//` (ej. `MEGM4OCCT0102 //MEGE3COLT0181`) en
 *   dos (o más) códigos de empleado -> dos relaciones laborales.
 * - `clasificarEstatus`: decide si un token es un código de empleado o un
 *   estatus operativo del catálogo cerrado.
 */

/** Catálogo cerrado de estatus operativos (glosario + seed). */
export const ESTATUS_OPERATIVOS = [
  "ACTIVO",
  "ESPERA_AUDITORIA",
  "ESPERA_BAJA",
  "INCAPACITADO",
  "INDETERMINADO",
  "DETERMINADO",
  "DE_TERCERO_ESPERA_CURSO",
  "BAJA_PENDIENTE",
  "PROVISIONAL",
  // Al final: el texto libre se busca en orden, y "BAJA" no debe ganar a "BAJA_PENDIENTE".
  "BAJA",
] as const;

export type EstatusOperativo = (typeof ESTATUS_OPERATIVOS)[number];

/** Divide el campo ESTATUS por `//` y devuelve los tokens no vacíos. */
export function splitEstatus(raw: unknown): string[] {
  return aString(raw)
    .split("//")
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
}

/** Normaliza un estatus operativo: uppercase, sin acentos, espacios -> `_`. */
export function normalizarEstatusOperativo(token: string): string {
  return quitarAcentos(token)
    .toUpperCase()
    .replace(/\s+/g, "_")
    .replace(/[^A-Z0-9_]/g, "")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
}

/**
 * Heurística de "código de empleado" (No. Empleado original):
 * alfanumérico sin espacios, con al menos una letra y un dígito, longitud 8-20.
 * (Los estatus operativos no contienen dígitos.)
 */
export function esCodigoEmpleado(token: string): boolean {
  return (
    /^[A-Z0-9]+$/.test(token) &&
    /[A-Z]/.test(token) &&
    /\d/.test(token) &&
    token.length >= 8 &&
    token.length <= 20
  );
}

export type ClasificacionEstatus =
  | { tipo: "codigo_empleado"; codigo: string }
  | { tipo: "estatus_operativo"; estatus: EstatusOperativo }
  | { tipo: "desconocido"; valor: string };

/** Clasifica un token como código de empleado o estatus operativo. */
export function clasificarEstatus(token: string): ClasificacionEstatus {
  const t = token.trim();
  if (t === "") return { tipo: "desconocido", valor: t };

  if (esCodigoEmpleado(t)) {
    return { tipo: "codigo_empleado", codigo: t };
  }

  const normalizado = normalizarEstatusOperativo(t);
  if ((ESTATUS_OPERATIVOS as readonly string[]).includes(normalizado)) {
    return { tipo: "estatus_operativo", estatus: normalizado as EstatusOperativo };
  }

  // Texto libre que contiene un estatus (ej. "BAJA PENDIENTE ESTA AUXILIAR").
  for (const estatus of ESTATUS_OPERATIVOS) {
    if (normalizado.includes(estatus)) {
      return { tipo: "estatus_operativo", estatus };
    }
  }

  return { tipo: "desconocido", valor: t };
}

/**
 * Procesa el campo ESTATUS completo: divide por `//` y clasifica cada token.
 * Devuelve la lista de códigos de empleado (relaciones) encontrados.
 */
export function procesarEstatus(raw: unknown): ClasificacionEstatus[] {
  return splitEstatus(raw).map((token) => clasificarEstatus(token));
}
