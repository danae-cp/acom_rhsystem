import type { ResultadoSaneamiento } from "../tipos";
import { aString, quitarAcentos, quitarComillas } from "../util";

/**
 * Saneamiento y validación de CURP (18 caracteres).
 *
 * Estructura: 4 letras + 6 dígitos (YYMMDD) + sexo [HM] + 2 letras (entidad)
 * + 3 letras (consonantes) + 1 [0-9A-Z] (siglo) + 1 dígito verificador.
 *
 * Dígito verificador (algoritmo oficial RENAPO):
 *  - Valores: dígitos -> 0..9; letras -> A=10, B=11, ..., N=23, Ñ=24,
 *    O=25, ..., Z=36 (el abecedario incluye Ñ, por eso O-Z se recorren +1).
 *  - Pesos descendentes: 18, 17, ..., 2.
 *  - dígito = (10 - (suma % 10)) % 10.
 */

const ABECEDARIO = "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ";

function valorCaracter(c: string): number {
  if (c >= "0" && c <= "9") return c.charCodeAt(0) - 48;
  const idx = ABECEDARIO.indexOf(c);
  return idx === -1 ? 0 : idx + 10;
}

const PESOS = [18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2];

export function calcularDigitoVerificadorCURP(curp17: string): number {
  let suma = 0;
  for (let i = 0; i < 17; i++) {
    suma += valorCaracter(curp17[i]) * PESOS[i];
  }
  return (10 - (suma % 10)) % 10;
}

function limpiarCURP(v: unknown): string {
  let s = aString(v).trim();
  s = quitarComillas(s);
  s = s.replace(/\s+/g, "");
  s = quitarAcentos(s);
  return s.toUpperCase();
}

export function sanitizarCURP(v: unknown): ResultadoSaneamiento<string> {
  const original = aString(v);
  const limpio = limpiarCURP(v);

  if (limpio === "") {
    return { valor: null, valido: false, errores: ["curp_vacio"], advertencias: [] };
  }

  if (limpio.length !== 18) {
    return { valor: limpio, valido: false, errores: ["curp_longitud_invalida"], advertencias: [] };
  }

  if (!/^[A-Z]{4}\d{6}[HM][A-Z]{2}[A-Z]{3}[0-9A-Z]\d$/.test(limpio)) {
    return { valor: limpio, valido: false, errores: ["curp_formato_invalido"], advertencias: [] };
  }

  const esperado = calcularDigitoVerificadorCURP(limpio.slice(0, 17));
  const real = Number(limpio[17]);
  if (esperado !== real) {
    return { valor: limpio, valido: false, errores: ["curp_digito_verificador_invalido"], advertencias: [] };
  }

  return { valor: limpio, valido: true, errores: [], advertencias: [] };
}
