import { readFileSync } from "node:fs";
import * as XLSX from "xlsx";

/**
 * Lectura de archivos XLSX (SheetJS) forzando que TODO se lea como string.
 *
 * Claves para no perder ceros a la izquierda:
 *  - `cellText: true`  -> lee el texto "tal cual" de cada celda.
 *  - `raw: false`      -> `sheet_to_json` devuelve el texto formateado (`cell.w`),
 *                         no el valor numérico crudo (`cell.v`).
 */

export interface HojaLeida {
  nombre: string;
  /** Encabezados de la primera fila (crudos, como string). */
  encabezados: string[];
  /** Filas de datos (excluyendo el encabezado). Cada celda es string. */
  filas: string[][];
}

export interface LibroLeido {
  nombreArchivo?: string;
  hojas: HojaLeida[];
}

/**
 * Hoja con valores crudos: los números siguen siendo números y las fechas
 * (con `cellDates: true`) llegan como `Date`. Se usa para archivos donde la
 * ambigüedad de `MM/DD` vs `DD/MM` importa, como el desglose de nómina.
 */
export interface HojaCruda {
  nombre: string;
  encabezados: unknown[];
  filas: unknown[][];
}

export function leerXlsxCrudo(data: Buffer): HojaCruda[] {
  const wb = XLSX.read(data, { type: "buffer", cellDates: true });
  return wb.SheetNames.map((nombre) => {
    const filas = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[nombre], {
      header: 1,
      raw: true,
      defval: null,
      blankrows: false,
    });
    return {
      nombre,
      encabezados: filas[0] ?? [],
      filas: filas.slice(1),
    };
  });
}

export function leerLibroXlsx(data: Buffer): XLSX.WorkBook {
  return XLSX.read(data, { type: "buffer", cellText: true, cellDates: false });
}

export function hojaAFilas(ws: XLSX.WorkSheet): string[][] {
  return XLSX.utils
    .sheet_to_json<unknown[]>(ws, {
      header: 1,
      raw: false,
      defval: "",
      blankrows: false,
    })
    .map((fila) => fila.map((celda) => (celda === null || celda === undefined ? "" : String(celda))));
}

/** Lee un buffer XLSX y devuelve sus hojas (encabezados + filas como string). */
export function leerXlsx(data: Buffer): HojaLeida[] {
  const wb = leerLibroXlsx(data);
  return wb.SheetNames.map((nombre) => {
    const filas = hojaAFilas(wb.Sheets[nombre]);
    const encabezados = filas.length > 0 ? filas[0] : [];
    return { nombre, encabezados, filas: filas.slice(1) };
  });
}

/** Lee un archivo XLSX desde disco (útil en CLI y tests). */
export function leerArchivoXlsx(ruta: string): LibroLeido {
  return { nombreArchivo: ruta, hojas: leerXlsx(readFileSync(ruta)) };
}
