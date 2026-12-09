import type { ResultadoSaneamiento } from "../tipos";
import { aString, limpiarIdentificadorNumero } from "../util";

/**
 * Saneamiento de Código Postal (5 dígitos, ceros a la izquierda preservados).
 *
 *  - Quitar espacios, comillas y sufijo ".0".
 *  - Validar 5 dígitos.
 *  - Si vienen 4 dígitos, se completa con cero a la izquierda (WARNING).
 */

export function sanitizarCP(v: unknown): ResultadoSaneamiento<string> {
  const original = aString(v);
  const limpio = limpiarIdentificadorNumero(v);

  if (limpio === "") {
    return { valor: null, valido: false, errores: ["cp_vacio"], advertencias: [] };
  }

  // Algunas plantillas rellenan el CP vacío con "0": es un hueco, no un error.
  if (/^0+$/.test(limpio)) {
    return { valor: null, valido: true, errores: [], advertencias: [] };
  }

  if (!/^\d+$/.test(limpio)) {
    return { valor: limpio, valido: false, errores: ["cp_caracteres_invalidos"], advertencias: [] };
  }

  if (limpio.length === 5) {
    return { valor: limpio, valido: true, errores: [], advertencias: [] };
  }

  if (limpio.length === 4) {
    return {
      valor: `0${limpio}`,
      valido: true,
      errores: [],
      advertencias: ["cp_completado_cero_izquierda"],
    };
  }

  return { valor: limpio, valido: false, errores: ["cp_longitud_invalida"], advertencias: [] };
}
