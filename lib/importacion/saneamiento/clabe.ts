import type { ResultadoSaneamiento } from "../tipos";
import { aString, limpiarIdentificadorNumero } from "../util";

/**
 * Saneamiento y validación de CLABE (Clave Bancaria Estandarizada, 18 dígitos).
 *
 * Dígito de control (posición 18):
 *  - Pesos: [3,7,1] repetidos (17 pesos).
 *  - Para cada uno de los 17 primeros dígitos: (dígito * peso) % 10, sumar.
 *  - dígito = (10 - (suma % 10)) % 10.
 */

const PESOS_CLABE = [3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7];

export function calcularDigitoControlCLABE(clabe17: string): number {
  let suma = 0;
  for (let i = 0; i < 17; i++) {
    suma += (Number(clabe17[i]) * PESOS_CLABE[i]) % 10;
  }
  return (10 - (suma % 10)) % 10;
}

export function sanitizarCLABE(v: unknown): ResultadoSaneamiento<string> {
  const original = aString(v);
  const limpio = limpiarIdentificadorNumero(v);

  if (limpio === "") {
    return { valor: null, valido: false, errores: ["clabe_vacio"], advertencias: [] };
  }

  if (!/^\d+$/.test(limpio)) {
    return { valor: limpio, valido: false, errores: ["clabe_caracteres_invalidos"], advertencias: [] };
  }

  if (limpio.length !== 18) {
    return { valor: limpio, valido: false, errores: ["clabe_longitud_invalida"], advertencias: [] };
  }

  const esperado = calcularDigitoControlCLABE(limpio.slice(0, 17));
  const real = Number(limpio[17]);
  if (esperado !== real) {
    return { valor: limpio, valido: false, errores: ["clabe_digito_control_invalido"], advertencias: [] };
  }

  return { valor: limpio, valido: true, errores: [], advertencias: [] };
}
