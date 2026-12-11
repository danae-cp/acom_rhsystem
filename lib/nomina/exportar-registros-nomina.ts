import * as XLSX from "xlsx";
import type { RegistroNomina } from "./tipos";

export interface FilaExportacionNomina {
  plaza: string | null;
  nombreCompleto: string | null;
  rfc: string | null;
  nss: string | null;
  registro: RegistroNomina;
}

export const ENCABEZADOS_DESGLOSE_NOMINA = [
  "PLAZA",
  "NOMBRE COMPLETO",
  "RFC",
  "NSS",
  "PERIODICIDAD DE PAGO",
  "PERIODO DE",
  "PERIODO A",
  "DIAS PAGADOS",
  "N DF",
  "N DT",
  "N FALTAS",
  "SALARIO REAL",
  "DESCANSO TRABAJADO",
  "DIA FESTIVO",
  "RALLY",
  "VENTAS",
  "BONO TP/QIORA",
  "REFERIDO",
  "TOTAL PERCEPCION",
  "SD",
  "FALTAS",
  "MEDIO DIA",
  "INCAPACIDAD ENFERMEDAD",
  "INCAPACIDAD ACCIDENTE",
  "INFONAVIT",
  "AJUSTE INFONAVIT",
  "FONACOT",
  "PRONTO PAGO",
  "HERRAMIENTA",
  "VEHICULO",
  "ALMACEN",
  "PRESTAMOS",
  "TOTAL DE DEDUCCION",
  "TOTAL",
];

function fechaUtc(fecha: string): Date {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  return new Date(Date.UTC(anio!, mes! - 1, dia));
}

function filaAArreglo({
  plaza,
  nombreCompleto,
  rfc,
  nss,
  registro,
}: FilaExportacionNomina): Array<string | number | Date | null> {
  return [
    plaza,
    nombreCompleto,
    rfc,
    nss,
    registro.periodicidadPago,
    fechaUtc(registro.periodoDe),
    fechaUtc(registro.periodoA),
    Number(registro.diasPagados),
    Number(registro.nDf),
    Number(registro.nDt),
    Number(registro.nFaltas),
    Number(registro.salarioReal),
    Number(registro.descansoTrabajado),
    Number(registro.diaFestivo),
    Number(registro.rally),
    Number(registro.ventas),
    Number(registro.bonoTpQiora),
    Number(registro.referido),
    Number(registro.totalPercepcion),
    Number(registro.sd),
    Number(registro.faltas),
    Number(registro.medioDia),
    Number(registro.incapacidadEnfermedad),
    Number(registro.incapacidadAccidente),
    Number(registro.infonavit),
    Number(registro.ajusteInfonavit),
    Number(registro.fonacot),
    Number(registro.prontoPago),
    Number(registro.herramienta),
    Number(registro.vehiculo),
    Number(registro.almacen),
    Number(registro.prestamos),
    Number(registro.totalDeduccion),
    Number(registro.total),
  ];
}

/** Genera en memoria la hoja DESGLOSE del archivo Nómina. */
export function generarXlsxDesgloseNomina(
  filas: FilaExportacionNomina[],
): Buffer {
  const hoja = XLSX.utils.aoa_to_sheet(
    [ENCABEZADOS_DESGLOSE_NOMINA, ...filas.map(filaAArreglo)],
    { cellDates: true },
  );
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, hoja, "DESGLOSE");
  return XLSX.write(libro, { type: "buffer", bookType: "xlsx" }) as Buffer;
}
