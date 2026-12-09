import type { ResultadoSaneamiento } from "../tipos";
import { aString, limpiarIdentificadorNumero } from "../util";

/**
 * Saneamiento del NSS (Número de Seguridad Social, 11 dígitos).
 *
 * Reglas:
 *  - Quitar espacios, comillas y el sufijo ".0" (coerción numérica de Excel).
 *  - Validar longitud 11.
 *  - Si vienen 10 dígitos, se asume pérdida del cero a la izquierda y se
 *    completa a 11 (WARNING, no bloquea; queda visible para revisión).
 */

export function limpiarNSS(v: unknown): string {
  return limpiarIdentificadorNumero(v);
}

export function sanitizarNSS(v: unknown): ResultadoSaneamiento<string> {
  const original = aString(v);
  const limpio = limpiarIdentificadorNumero(v);

  if (limpio === "") {
    return { valor: null, valido: false, errores: ["nss_vacio"], advertencias: [] };
  }

  if (!/^\d+$/.test(limpio)) {
    return { valor: limpio, valido: false, errores: ["nss_caracteres_invalidos"], advertencias: [] };
  }

  if (limpio.length === 11) {
    return { valor: limpio, valido: true, errores: [], advertencias: [] };
  }

  if (limpio.length === 10) {
    return {
      valor: `0${limpio}`,
      valido: true,
      errores: [],
      advertencias: ["nss_completado_cero_izquierda"],
    };
  }

  return { valor: limpio, valido: false, errores: ["nss_longitud_invalida"], advertencias: [] };
}
