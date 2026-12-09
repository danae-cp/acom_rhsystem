import type { ResultadoSaneamiento } from "../tipos";
import { aString, quitarAcentos, quitarComillas } from "../util";

/**
 * Saneamiento del RFC (Registro Federal de Contribuyentes, persona física).
 *
 * Formato: 4 letras + 6 dígitos (fecha YYMMDD) + 3 homoclave alfanumérica = 13.
 * NOTA: el RFC de persona física NO tiene dígito de control (a diferencia de
 * CURP y CLABE); se valida longitud + estructura + fecha embebida válida.
 */

function limpiarRFC(v: unknown): string {
  let s = aString(v).trim();
  s = quitarComillas(s);
  s = s.replace(/\s+/g, "");
  s = quitarAcentos(s);
  return s.toUpperCase();
}

function esFechaValida(yymmdd: string): boolean {
  const yy = Number(yymmdd.slice(0, 2));
  const mm = Number(yymmdd.slice(2, 4));
  const dd = Number(yymmdd.slice(4, 6));
  const year = yy >= 30 ? 1900 + yy : 2000 + yy;
  const dt = new Date(year, mm - 1, dd);
  return dt.getFullYear() === year && dt.getMonth() === mm - 1 && dt.getDate() === dd;
}

export function sanitizarRFC(v: unknown): ResultadoSaneamiento<string> {
  const original = aString(v);
  const limpio = limpiarRFC(v);

  if (limpio === "") {
    return { valor: null, valido: false, errores: ["rfc_vacio"], advertencias: [] };
  }

  if (limpio.length !== 13) {
    return { valor: limpio, valido: false, errores: ["rfc_longitud_invalida"], advertencias: [] };
  }

  if (!/^[A-ZÑ&]{4}\d{6}[A-Z0-9]{3}$/.test(limpio)) {
    return { valor: limpio, valido: false, errores: ["rfc_formato_invalido"], advertencias: [] };
  }

  const fecha = limpio.slice(4, 10);
  if (!esFechaValida(fecha)) {
    return { valor: limpio, valido: false, errores: ["rfc_fecha_invalida"], advertencias: [] };
  }

  return { valor: limpio, valido: true, errores: [], advertencias: [] };
}
