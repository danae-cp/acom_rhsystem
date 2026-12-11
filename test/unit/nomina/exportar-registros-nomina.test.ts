import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import {
  ENCABEZADOS_DESGLOSE_NOMINA,
  generarXlsxDesgloseNomina,
  type FilaExportacionNomina,
} from "../../../lib/nomina/exportar-registros-nomina";
import { fechaNomina } from "../../../lib/nomina/importacion-nomina";
import type { RegistroNomina } from "../../../lib/nomina/tipos";

function registroCompleto(): RegistroNomina {
  return {
    id: "7e462d92-94be-4f35-a81a-f20aa7e44389",
    relacionLaboralId: "c75e7d68-4d9a-4e3f-b6a9-cb90a84226b0",
    periodoDe: "2026-11-16",
    periodoA: "2026-11-30",
    periodicidadPago: "Q22",
    diasPagados: "15.00",
    nDf: "1.00",
    nDt: "2.00",
    nFaltas: "0.00",
    salarioReal: "6000.0000",
    descansoTrabajado: "125.5000",
    diaFestivo: "250.0000",
    rally: "0.0000",
    ventas: "1007.1327",
    bonoTpQiora: "50.0000",
    referido: "25.0000",
    totalPercepcion: "7707.6327",
    sd: "400.0000",
    faltas: "0.0000",
    medioDia: "12.5000",
    incapacidadEnfermedad: "0.0000",
    incapacidadAccidente: "0.0000",
    infonavit: "1718.2450",
    ajusteInfonavit: "0.0000",
    fonacot: "418.2000",
    prontoPago: "0.0000",
    herramienta: "0.0000",
    vehiculo: "0.0000",
    almacen: "0.0000",
    prestamos: "0.0000",
    totalDeduccion: "2136.4450",
    total: "5571.1877",
  };
}

function filaCompleta(): FilaExportacionNomina {
  return {
    plaza: "COLIMA",
    nombreCompleto: "BARAJAS REYES ANGEL GUADALUPE",
    rfc: "BARA850724TD1",
    nss: "05202851226",
    registro: registroCompleto(),
  };
}

function leerDesglose(buffer: Buffer): unknown[][] {
  const libro = XLSX.read(buffer, { type: "buffer", cellDates: true });
  expect(libro.SheetNames).toEqual(["DESGLOSE"]);
  return XLSX.utils.sheet_to_json<unknown[]>(libro.Sheets.DESGLOSE!, {
    header: 1,
    raw: true,
    defval: null,
  });
}

describe("generarXlsxDesgloseNomina", () => {
  it("genera un XLSX con los 34 encabezados y una fila completa", () => {
    const buffer = generarXlsxDesgloseNomina([filaCompleta()]);

    expect([...buffer.subarray(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);

    const filas = leerDesglose(buffer);
    expect(filas).toHaveLength(2);
    expect(filas[0]).toEqual(ENCABEZADOS_DESGLOSE_NOMINA);
    expect(ENCABEZADOS_DESGLOSE_NOMINA).toHaveLength(34);

    const fila = filas[1]!;
    expect(fila).toHaveLength(34);
    expect(fila.slice(0, 5)).toEqual([
      "COLIMA",
      "BARAJAS REYES ANGEL GUADALUPE",
      "BARA850724TD1",
      "05202851226",
      "Q22",
    ]);
    expect(fila[2]).toBeTypeOf("string");
    expect(fila[3]).toBeTypeOf("string");
    expect(fila.slice(7)).toEqual([
      15, 1, 2, 0, 6000, 125.5, 250, 0, 1007.1327, 50, 25, 7707.6327, 400, 0,
      12.5, 0, 0, 1718.245, 0, 418.2, 0, 0, 0, 0, 0, 2136.445, 5571.1877,
    ]);
    expect(fila.slice(7).every((valor) => typeof valor === "number")).toBe(
      true,
    );
  });

  it("relee los periodos como Date UTC compatibles con fechaNomina", () => {
    const filas = leerDesglose(generarXlsxDesgloseNomina([filaCompleta()]));
    const fila = filas[1]!;

    expect(fila[5]).toBeInstanceOf(Date);
    expect(fila[6]).toBeInstanceOf(Date);
    expect((fila[5] as Date).toISOString()).toBe("2026-11-16T00:00:00.000Z");
    expect((fila[6] as Date).toISOString()).toBe("2026-11-30T00:00:00.000Z");
    expect(fechaNomina(fila[5])).toBe("2026-11-16");
    expect(fechaNomina(fila[6])).toBe("2026-11-30");
  });

  it("conserva los encabezados en un libro sin registros", () => {
    const filas = leerDesglose(generarXlsxDesgloseNomina([]));

    expect(filas).toEqual([ENCABEZADOS_DESGLOSE_NOMINA]);
  });
});
