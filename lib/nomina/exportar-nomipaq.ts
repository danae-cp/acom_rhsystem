import * as XLSX from "xlsx";
import iconv from "iconv-lite";
import { construirLayoutNomipaq, encabezadosLayout, filaAArreglo, motivosNoExportable } from "./layout-nomipaq";
import type { EmpleadoConsolidado } from "./tipos";

/**
 * Generación de la Base Maestra (`.xlsx`), el archivo de carga para Nomipaq
 * (`.csv`/`.txt` en Windows-1252) y el reporte de empleados no exportables.
 */

export interface EmpleadoNoExportable {
  fila: number;
  noEmpleado: string;
  nombre: string;
  motivos: string[];
}

export interface ResultadoExportacion {
  exportables: { empleado: EmpleadoConsolidado; fila: string[] }[];
  noExportables: EmpleadoNoExportable[];
}

/** Separa empleados exportables de no exportables y construye sus filas. */
export function separarEmpleados(empleados: EmpleadoConsolidado[]): ResultadoExportacion {
  const exportables: ResultadoExportacion["exportables"] = [];
  const noExportables: EmpleadoNoExportable[] = [];

  empleados.forEach((empleado, idx) => {
    const motivos = motivosNoExportable(empleado);
    if (motivos.length === 0) {
      exportables.push({ empleado, fila: filaAArreglo(construirLayoutNomipaq(empleado)) });
    } else {
      noExportables.push({
        fila: idx + 1,
        noEmpleado: empleado.noEmpleadoOficial ?? empleado.noEmpleadoOriginal ?? "",
        nombre:
          empleado.nombreCompleto ??
          [empleado.nombres, empleado.apellidoPaterno, empleado.apellidoMaterno]
            .filter(Boolean)
            .join(" "),
        motivos: motivos.map((m) => m.codigo),
      });
    }
  });

  return { exportables, noExportables };
}

function aoa(filas: string[][]): string[][] {
  return [encabezadosLayout(), ...filas];
}

/** Genera un libro XLSX (Base Maestra para revisión visual). */
export function generarXlsxBaseMaestra(filas: string[][]): Buffer {
  const ws = XLSX.utils.aoa_to_sheet(aoa(filas));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "BASE MAESTRA");
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}

/** Genera el contenido CSV (texto plano, separado por comas). */
export function generarCsvBaseMaestra(filas: string[][]): string {
  const ws = XLSX.utils.aoa_to_sheet(aoa(filas));
  return XLSX.utils.sheet_to_csv(ws);
}

/** Genera el archivo de carga para Nomipaq codificado en Windows-1252. */
export function generarTxtNomipaqWindows1252(filas: string[][]): Buffer {
  return iconv.encode(generarCsvBaseMaestra(filas), "win1252");
}

/** Genera el CSV del reporte de empleados no exportables. */
export function reporteNoExportablesCsv(items: EmpleadoNoExportable[]): string {
  const encabezado = ["fila", "no_empleado", "nombre", "motivos"];
  const lineas = items.map((i) =>
    [i.fila, i.noEmpleado, i.nombre, i.motivos.join("; ")]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
      .join(","),
  );
  return [encabezado.join(","), ...lineas].join("\r\n");
}

// ---------------------------------------------------------------------------
// Agrupación por pagadora (contexto): un archivo Nomipaq por pagadora.
// ---------------------------------------------------------------------------

export const PAGADORA_SIN_ASIGNAR = "SIN_PAGADORA";

/** Código de pagadora normalizado; vacío => SIN_PAGADORA. */
export function normalizarPagadora(valor: string | null | undefined): string {
  const limpio = (valor ?? "").trim();
  return limpio === "" ? PAGADORA_SIN_ASIGNAR : limpio;
}

/** Slug seguro para nombre de archivo (sin acentos, minúsculas, `_`). */
export function slugPagadora(valor: string): string {
  return (
    normalizarPagadora(valor)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "sin_pagadora"
  );
}

/** `nomipaq_<pagadora>_<YYYY-MM-DD>.<ext>` */
export function nombreArchivoPagadora(
  pagadora: string,
  fecha: Date | string,
  extension: string,
): string {
  const iso = typeof fecha === "string" ? fecha : fecha.toISOString().slice(0, 10);
  return `nomipaq_${slugPagadora(pagadora)}_${iso}.${extension.replace(/^\./, "")}`;
}

/** Agrupa empleados por código de pagadora (conserva el orden de aparición). */
export function agruparPorPagadora(
  empleados: EmpleadoConsolidado[],
): Map<string, EmpleadoConsolidado[]> {
  const grupos = new Map<string, EmpleadoConsolidado[]>();
  for (const empleado of empleados) {
    const clave = normalizarPagadora(empleado.pagadora);
    const lista = grupos.get(clave);
    if (lista) lista.push(empleado);
    else grupos.set(clave, [empleado]);
  }
  return grupos;
}

export interface PaquetePagadora {
  pagadora: string;
  nombreBase: string;
  exportables: ResultadoExportacion["exportables"];
  noExportables: EmpleadoNoExportable[];
  archivos: { xlsx: Buffer; csv: string; txt: Buffer };
  reporteNoExportables: string;
}

/** Genera en memoria los artefactos de cada pagadora (sin tocar el disco). */
export function exportarBaseMaestraPorPagadora(
  empleados: EmpleadoConsolidado[],
  fecha: Date | string,
): PaquetePagadora[] {
  return [...agruparPorPagadora(empleados).entries()].map(([pagadora, lista]) => {
    const { exportables, noExportables } = separarEmpleados(lista);
    const filas = exportables.map((e) => e.fila);
    return {
      pagadora,
      nombreBase: `nomipaq_${slugPagadora(pagadora)}_${
        typeof fecha === "string" ? fecha : fecha.toISOString().slice(0, 10)
      }`,
      exportables,
      noExportables,
      archivos: {
        xlsx: generarXlsxBaseMaestra(filas),
        csv: generarCsvBaseMaestra(filas),
        txt: generarTxtNomipaqWindows1252(filas),
      },
      reporteNoExportables: reporteNoExportablesCsv(noExportables),
    };
  });
}
