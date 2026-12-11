import { normalizarEncabezado } from "../importacion/mapeador";
import { normalizarMonto, normalizarNombre } from "../importacion/promotor";
import { parsearFecha } from "../importacion/saneamiento/fechas";
import { aString, normalizarTexto } from "../importacion/util";
import {
  registroNominaDatosSchema,
  type RegistroNominaDatos,
} from "./esquemas";

/**
 * Parser del desglose de nómina (hoja DESGLOSE de NOMINA ANAYA).
 *
 * Es deliberadamente puro: no toca la base de datos. La Server Action resuelve
 * la relación laboral con RFC / NSS / nombre y luego persiste `nomina_registros`.
 *
 * Regla de fechas: el desglose operativo exporta `MM/DD/YY` (formato de Excel
 * en inglés). Por eso los slash se interpretan primero como mes/día; si el
 * primer segmento es mayor a 12 se asume día/mes.
 */

type CampoNomina =
  | "plaza"
  | "nombre_completo"
  | "rfc"
  | "nss"
  | "periodicidad_pago"
  | "periodo_de"
  | "periodo_a"
  | "dias_pagados"
  | "n_df"
  | "n_dt"
  | "n_faltas"
  | "salario_real"
  | "descanso_trabajado"
  | "dia_festivo"
  | "rally"
  | "ventas"
  | "bono_tp_qiora"
  | "referido"
  | "total_percepcion"
  | "sd"
  | "faltas"
  | "medio_dia"
  | "incapacidad_enfermedad"
  | "incapacidad_accidente"
  | "infonavit"
  | "ajuste_infonavit"
  | "fonacot"
  | "pronto_pago"
  | "herramienta"
  | "vehiculo"
  | "almacen"
  | "prestamos"
  | "total_deduccion"
  | "total";

const COLUMNAS: Record<string, CampoNomina> = {
  PLAZA: "plaza",
  NOMBRECOMPLETO: "nombre_completo",
  RFC: "rfc",
  NSS: "nss",
  PERIODICIDADDEPAGO: "periodicidad_pago",
  PERIODODE: "periodo_de",
  PERIODOA: "periodo_a",
  DIASPAGADOS: "dias_pagados",
  NDF: "n_df",
  NDT: "n_dt",
  NFALTAS: "n_faltas",
  SALARIOREAL: "salario_real",
  DESCANSOTRABAJADO: "descanso_trabajado",
  DIAFESTIVO: "dia_festivo",
  RALLY: "rally",
  VENTAS: "ventas",
  BONOTPQIORA: "bono_tp_qiora",
  REFERIDO: "referido",
  TOTALPERCEPCION: "total_percepcion",
  SD: "sd",
  FALTAS: "faltas",
  MEDIODIA: "medio_dia",
  INCAPACIDADENFERMEDAD: "incapacidad_enfermedad",
  INCAPACIDADACCIDENTE: "incapacidad_accidente",
  INFONAVIT: "infonavit",
  AJUSTEINFONAVIT: "ajuste_infonavit",
  FONACOT: "fonacot",
  PRONTOPAGO: "pronto_pago",
  HERRAMIENTA: "herramienta",
  VEHICULO: "vehiculo",
  ALMACEN: "almacen",
  PRESTAMOS: "prestamos",
  // "TOTAL DE DEDUCCION" -> TOTAL + DE + DEDUCCION
  TOTALDEDEDUCCION: "total_deduccion",
  TOTAL: "total",
};

const CAMPOS_NUMERICOS: Array<[CampoNomina, keyof RegistroNominaDatos]> = [
  ["dias_pagados", "diasPagados"],
  ["n_df", "nDf"],
  ["n_dt", "nDt"],
  ["n_faltas", "nFaltas"],
  ["salario_real", "salarioReal"],
  ["descanso_trabajado", "descansoTrabajado"],
  ["dia_festivo", "diaFestivo"],
  ["rally", "rally"],
  ["ventas", "ventas"],
  ["bono_tp_qiora", "bonoTpQiora"],
  ["referido", "referido"],
  ["total_percepcion", "totalPercepcion"],
  ["sd", "sd"],
  ["faltas", "faltas"],
  ["medio_dia", "medioDia"],
  ["incapacidad_enfermedad", "incapacidadEnfermedad"],
  ["incapacidad_accidente", "incapacidadAccidente"],
  ["infonavit", "infonavit"],
  ["ajuste_infonavit", "ajusteInfonavit"],
  ["fonacot", "fonacot"],
  ["pronto_pago", "prontoPago"],
  ["herramienta", "herramienta"],
  ["vehiculo", "vehiculo"],
  ["almacen", "almacen"],
  ["prestamos", "prestamos"],
  ["total_deduccion", "totalDeduccion"],
  ["total", "total"],
];

export interface IdentidadNomina {
  rfc: string | null;
  nss: string | null;
  nombreCompleto: string | null;
  nombreNormalizado: string | null;
  plaza: string | null;
}

export interface FilaNominaImportada {
  fila: number;
  identidad: IdentidadNomina;
  datos: RegistroNominaDatos;
}

export interface ErrorFilaNomina {
  fila: number;
  motivo: string;
}

export interface ResultadoParseoNomina {
  filas: FilaNominaImportada[];
  errores: ErrorFilaNomina[];
  columnasFaltantes: string[];
}

export interface ClavePeriodoNomina {
  relacionLaboralId: string;
  periodoDe: string;
  periodoA: string;
}

export function clavePeriodoNomina(registro: ClavePeriodoNomina): string {
  return `${registro.relacionLaboralId}|${registro.periodoDe}|${registro.periodoA}`;
}

/**
 * Deja una sola fila por relación + periodo antes del UPSERT. Si el Excel trae
 * el mismo periodo repetido, gana la última captura y PostgreSQL no intenta
 * actualizar dos veces la misma fila dentro de un solo INSERT.
 */
export function deduplicarPorPeriodo<T extends ClavePeriodoNomina>(
  registros: T[],
): T[] {
  const porPeriodo = new Map<string, T>();
  for (const registro of registros) {
    porPeriodo.set(clavePeriodoNomina(registro), registro);
  }
  return [...porPeriodo.values()];
}

function claveNomina(valor: unknown): string {
  return normalizarEncabezado(valor).replace(/[^A-Z0-9]/g, "");
}

function indiceColumnas(encabezados: unknown[]): Map<CampoNomina, number> {
  const indice = new Map<CampoNomina, number>();
  encabezados.forEach((encabezado, columna) => {
    const campo = COLUMNAS[claveNomina(encabezado)];
    if (campo && !indice.has(campo)) indice.set(campo, columna);
  });
  return indice;
}

function textoONull(valor: unknown): string | null {
  const texto = aString(valor).trim();
  return texto === "" ? null : texto;
}

function normalizarRfc(valor: unknown): string | null {
  const texto = textoONull(valor);
  return texto ? normalizarTexto(texto).replace(/\s+/g, "") : null;
}

function normalizarNss(valor: unknown): string | null {
  const digitos = aString(valor).replace(/\D/g, "");
  if (digitos === "") return null;
  return digitos.length < 11 ? digitos.padStart(11, "0") : digitos;
}

function normalizarNombreNomina(valor: unknown): {
  nombreCompleto: string | null;
  nombreNormalizado: string | null;
} {
  const texto = textoONull(valor);
  if (!texto) return { nombreCompleto: null, nombreNormalizado: null };
  const normalizado = normalizarTexto(texto);
  return {
    nombreCompleto: normalizado,
    nombreNormalizado: normalizarNombre(texto),
  };
}

function dosDigitos(n: number): string {
  return String(n).padStart(2, "0");
}

function construirIso(anio: number, mes: number, dia: number): string | null {
  if (anio < 1900 || anio > 2100 || mes < 1 || mes > 12 || dia < 1 || dia > 31)
    return null;
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  if (
    fecha.getUTCFullYear() !== anio ||
    fecha.getUTCMonth() !== mes - 1 ||
    fecha.getUTCDate() !== dia
  ) {
    return null;
  }
  return `${anio}-${dosDigitos(mes)}-${dosDigitos(dia)}`;
}

/** Convierte Date de SheetJS, serial de Excel o texto MM/DD/YY a ISO. */
export function fechaNomina(valor: unknown): string | null {
  if (valor instanceof Date) {
    if (Number.isNaN(valor.getTime())) return null;
    return construirIso(
      valor.getUTCFullYear(),
      valor.getUTCMonth() + 1,
      valor.getUTCDate(),
    );
  }

  const texto = aString(valor).trim();
  if (texto === "") return null;

  if (/^\d{5}(\.\d+)?$/.test(texto)) {
    const serial = Number(texto);
    const fecha = new Date(
      Date.UTC(1899, 11, 30) + Math.round(serial * 86_400_000),
    );
    return construirIso(
      fecha.getUTCFullYear(),
      fecha.getUTCMonth() + 1,
      fecha.getUTCDate(),
    );
  }

  const slash = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(texto);
  if (slash) {
    let mes = Number(slash[1]);
    let dia = Number(slash[2]);
    if (mes > 12) [mes, dia] = [dia, mes];
    const anioCrudo = Number(slash[3]);
    const anio =
      slash[3].length === 2
        ? (anioCrudo >= 30 ? 1900 : 2000) + anioCrudo
        : anioCrudo;
    return construirIso(anio, mes, dia);
  }

  const resultado = parsearFecha(texto);
  return resultado.valido ? resultado.valor : null;
}

function montoNomina(valor: unknown): string {
  if (valor instanceof Date) return "0.0000";
  const limpio = typeof valor === "number" ? valor : aString(valor);
  return normalizarMonto(limpio) ?? "0.0000";
}

function filaVacia(fila: unknown[]): boolean {
  return fila.every((celda) => aString(celda).trim() === "");
}

/** Parsea encabezados + filas crudas y devuelve únicamente filas válidas. */
export function parsearHojaNomina(
  encabezados: unknown[],
  filas: unknown[][],
): ResultadoParseoNomina {
  const indice = indiceColumnas(encabezados);
  const columnasFaltantes: string[] = [];

  for (const [campo, etiqueta] of [
    ["periodo_de", "PERIODO DE"],
    ["periodo_a", "PERIODO A"],
    ["periodicidad_pago", "PERIODICIDAD DE PAGO"],
  ] as const) {
    if (!indice.has(campo)) columnasFaltantes.push(etiqueta);
  }
  if (
    !indice.has("rfc") &&
    !indice.has("nss") &&
    !indice.has("nombre_completo")
  ) {
    columnasFaltantes.push("RFC / NSS / NOMBRE COMPLETO");
  }

  const resultado: ResultadoParseoNomina = {
    filas: [],
    errores: [],
    columnasFaltantes,
  };
  if (columnasFaltantes.length > 0) return resultado;

  filas.forEach((fila, posicion) => {
    if (filaVacia(fila)) return;
    const numeroFila = posicion + 1;
    const valor = (campo: CampoNomina): unknown => {
      const columna = indice.get(campo);
      return columna === undefined ? null : fila[columna];
    };

    const { nombreCompleto, nombreNormalizado } = normalizarNombreNomina(
      valor("nombre_completo"),
    );
    const identidad: IdentidadNomina = {
      rfc: normalizarRfc(valor("rfc")),
      nss: normalizarNss(valor("nss")),
      nombreCompleto,
      nombreNormalizado,
      plaza: textoONull(valor("plaza"))
        ? normalizarTexto(textoONull(valor("plaza"))!)
        : null,
    };

    if (!identidad.rfc && !identidad.nss && !identidad.nombreNormalizado) {
      resultado.errores.push({
        fila: numeroFila,
        motivo: "Sin RFC, NSS ni nombre para identificar al empleado",
      });
      return;
    }

    const datos: RegistroNominaDatos = {
      periodoDe: fechaNomina(valor("periodo_de")) ?? "",
      periodoA: fechaNomina(valor("periodo_a")) ?? "",
      periodicidadPago: textoONull(valor("periodicidad_pago")) ?? "",
      diasPagados: "0.0000",
      nDf: "0.0000",
      nDt: "0.0000",
      nFaltas: "0.0000",
      salarioReal: "0.0000",
      descansoTrabajado: "0.0000",
      diaFestivo: "0.0000",
      rally: "0.0000",
      ventas: "0.0000",
      bonoTpQiora: "0.0000",
      referido: "0.0000",
      totalPercepcion: "0.0000",
      sd: "0.0000",
      faltas: "0.0000",
      medioDia: "0.0000",
      incapacidadEnfermedad: "0.0000",
      incapacidadAccidente: "0.0000",
      infonavit: "0.0000",
      ajusteInfonavit: "0.0000",
      fonacot: "0.0000",
      prontoPago: "0.0000",
      herramienta: "0.0000",
      vehiculo: "0.0000",
      almacen: "0.0000",
      prestamos: "0.0000",
      totalDeduccion: "0.0000",
      total: "0.0000",
    };

    for (const [campo, destino] of CAMPOS_NUMERICOS) {
      datos[destino] = montoNomina(valor(campo));
    }

    const validacion = registroNominaDatosSchema.safeParse(datos);
    if (!validacion.success) {
      resultado.errores.push({
        fila: numeroFila,
        motivo:
          validacion.error.issues[0]?.message ?? "Datos de nómina inválidos",
      });
      return;
    }

    resultado.filas.push({
      fila: numeroFila,
      identidad,
      datos: validacion.data,
    });
  });

  return resultado;
}
