import type { CampoCanonico } from "./diccionario-canonico";
import { mapearColumnas, type Confianza } from "./mapeador";
import type { HojaLeida } from "./parser-xlsx";
import { construirFilaSaneada, normalizarMonto, type FilaSaneada } from "./promotor";
import { aString } from "./util";

/**
 * Lógica del wizard de importación (sin UI ni acceso directo a la BD).
 * Las Server Actions de `app/importar/actions.ts` la orquestan.
 */

export type MapeoColumnas = Record<number, CampoCanonico | null>;

export interface ColumnaAnalizada {
  columna: number;
  encabezado: string;
  campo: CampoCanonico | null;
  confianza: Confianza;
}

export interface FilaDeHoja {
  /** Número de registro dentro de la hoja (1 = primer registro con datos). */
  registro: number;
  fila: FilaSaneada;
}

export type EstadoFila = "OK" | "ADVERTENCIA" | "ERROR";

export interface ClasificacionFila {
  estado: EstadoFila;
  mensajes: string[];
}

export function filaVacia(valores: string[]): boolean {
  return valores.every((celda) => aString(celda).trim() === "");
}

export function analizarColumnas(encabezados: string[]): ColumnaAnalizada[] {
  return mapearColumnas(encabezados).map((m) => ({
    columna: m.columna,
    encabezado: m.encabezado,
    campo: m.campoCanonico,
    confianza: m.confianza,
  }));
}

export function mapeoDesdeAnalisis(columnas: ColumnaAnalizada[]): MapeoColumnas {
  const mapeo: MapeoColumnas = {};
  for (const c of columnas) mapeo[c.columna] = c.campo;
  return mapeo;
}

export function contarRegistros(hoja: HojaLeida): number {
  return hoja.filas.filter((valores) => !filaVacia(valores)).length;
}

export function filasDeHoja(hoja: HojaLeida, mapeo: MapeoColumnas): FilaDeHoja[] {
  const salida: FilaDeHoja[] = [];
  let registro = 0;

  for (const valores of hoja.filas) {
    if (filaVacia(valores)) continue;
    registro++;
    salida.push({
      registro,
      fila: construirFilaSaneada(hoja, valores, { filaOrigen: registro, mapeo }),
    });
  }

  return salida;
}

/**
 * SDI por defecto del lote: solo rellena filas sin SDI en el archivo; nunca
 * sobrescribe un valor del archivo.
 */
export function aplicarSdiPorDefecto(filas: FilaDeHoja[], sdiPorDefecto: string | null): void {
  const monto = normalizarMonto(sdiPorDefecto);
  if (!monto) return;
  for (const { fila } of filas) {
    if (fila.errores.length > 0) continue;
    if (fila.datosLaborales.sdi === null) fila.datosLaborales.sdi = monto;
    if (fila.datosLaborales.sdiIdse === null) fila.datosLaborales.sdiIdse = monto;
  }
}

/**
 * Filas que no tendrán No. oficial: ni viene en el archivo ni hay plaza para
 * generarlo (la plaza del wizard o la de la fila).
 */
export function marcarSinNoEmpleado(filas: FilaDeHoja[], plazaBatch: string | null): void {
  for (const { fila } of filas) {
    if (fila.errores.length > 0 || fila.noEmpleadoOficial) continue;
    if (!plazaBatch && !fila.plazaCodigo) {
      fila.advertencias.push("no_empleado:sin_plaza_para_generar");
    }
  }
}

/** Advertencias informativas que no deben marcar la fila como ADVERTENCIA. */
const INFORMATIVAS = ["derivada_de_curp"];

/**
 * ERROR: la fila no se importa. ADVERTENCIA: se importa, pero conviene revisar.
 * OK: sin observaciones. `cpsSepomex` = null significa catálogo SEPOMEX no cargado.
 */
export function clasificarFila(fila: FilaSaneada, cpsSepomex: Set<string> | null): ClasificacionFila {
  if (fila.errores.length > 0) {
    return { estado: "ERROR", mensajes: fila.errores };
  }

  const mensajes = fila.advertencias.filter((a) => !INFORMATIVAS.some((i) => a.endsWith(i)));
  const cp = fila.domicilio?.codigoPostal;
  if (cp && cpsSepomex && !cpsSepomex.has(cp)) {
    mensajes.push(`cp:no_existe_en_sepomex (${cp})`);
  }

  return { estado: mensajes.length > 0 ? "ADVERTENCIA" : "OK", mensajes };
}
