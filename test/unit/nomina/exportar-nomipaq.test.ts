import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import iconv from "iconv-lite";
import {
  agruparPorPagadora,
  exportarBaseMaestraPorPagadora,
  generarCsvBaseMaestra,
  generarTxtNomipaqWindows1252,
  generarXlsxBaseMaestra,
  nombreArchivoPagadora,
  reporteNoExportablesCsv,
  separarEmpleados,
} from "../../../lib/nomina/exportar-nomipaq";
import { consolidarEmpleadoDesdeDatos } from "../../../lib/nomina/consolidar-empleado";
import { empleadoConErrores, empleadoPerfecto } from "./factories";

describe("separarEmpleados", () => {
  it("separa el empleado perfecto (exportable) del de errores (no exportable)", () => {
    const empleados = [
      ...consolidarEmpleadoDesdeDatos(empleadoPerfecto()),
      ...consolidarEmpleadoDesdeDatos(empleadoConErrores()),
    ];
    const { exportables, noExportables } = separarEmpleados(empleados);

    expect(exportables).toHaveLength(1);
    expect(noExportables).toHaveLength(1);

    expect(exportables[0].empleado.curp).toBe("MAAA960510HCMRLL06");
    expect(noExportables[0].noEmpleado).toBe("112-00002");
    expect(noExportables[0].motivos).toContain("curp_invalida");
    expect(noExportables[0].motivos).toContain("rfc_invalido");
    expect(noExportables[0].motivos).toContain("clabe_invalida");
  });
});

describe("generación de archivos", () => {
  const empleados = consolidarEmpleadoDesdeDatos(empleadoPerfecto());
  const { exportables } = separarEmpleados(empleados);
  const filas = exportables.map((e) => e.fila);

  it("genera un XLSX válido con encabezados y una fila de datos", () => {
    const buffer = generarXlsxBaseMaestra(filas);
    // Firma ZIP (PK)
    expect(buffer[0]).toBe(0x50);
    expect(buffer[1]).toBe(0x4b);

    const wb = XLSX.read(buffer, { type: "buffer" });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const aoa = XLSX.utils.sheet_to_json<string[]>(ws, { header: 1, raw: false });
    expect(aoa[0][0]).toBe("No. EMPLEADO");
    expect(aoa[1][0]).toBe("115-00001");
    expect(aoa[1][4]).toBe("52139600838"); // NSS
    expect(aoa[1][6]).toBe("MAAA960510HCMRLL06"); // CURP
    expect(aoa[1][7]).toBe("10/05/1996"); // fecha DD/MM/YYYY
    expect(aoa[1][8]).toBe("450.00"); // SDI IDSE
  });

  it("genera CSV con los encabezados del layout", () => {
    const csv = generarCsvBaseMaestra(filas);
    const lineas = csv.trim().split("\n");
    expect(lineas[0]).toContain("No. EMPLEADO");
    expect(lineas[0]).toContain("CURP");
    expect(lineas[1]).toContain("115-00001");
  });

  it("genera TXT en Windows-1252 (round-trip con iconv)", () => {
    const buffer = generarTxtNomipaqWindows1252(filas);
    const decodificado = iconv.decode(buffer, "win1252");
    expect(decodificado).toContain("MAAA960510HCMRLL06");
    expect(decodificado).toContain("115-00001");
  });
});

describe("reporteNoExportablesCsv", () => {
  it("incluye fila, no_empleado, nombre y motivos", () => {
    const empleados = [
      ...consolidarEmpleadoDesdeDatos(empleadoPerfecto()),
      ...consolidarEmpleadoDesdeDatos(empleadoConErrores()),
    ];
    const { noExportables } = separarEmpleados(empleados);
    const csv = reporteNoExportablesCsv(noExportables);

    const lineas = csv.split("\r\n");
    expect(lineas[0]).toBe("fila,no_empleado,nombre,motivos");
    expect(lineas[1]).toContain("112-00002");
    expect(lineas[1]).toContain("curp_invalida");
    expect(lineas[1]).toContain("rfc_invalido");
    expect(lineas[1]).toContain("clabe_invalida");
  });
});

describe("agrupación por pagadora", () => {
  const empleados = [
    ...consolidarEmpleadoDesdeDatos(empleadoPerfecto()),
    ...consolidarEmpleadoDesdeDatos(empleadoConErrores()),
  ];

  it("agrupa por código de pagadora conservando el orden", () => {
    const grupos = agruparPorPagadora(empleados);
    expect([...grupos.keys()]).toEqual(["anaya_intela", "megon"]);
    expect(grupos.get("anaya_intela")).toHaveLength(1);
    expect(grupos.get("megon")).toHaveLength(1);
  });

  it("usa SIN_PAGADORA cuando el código está vacío", () => {
    const sinPagadora = consolidarEmpleadoDesdeDatos({
      ...empleadoPerfecto(),
      contextosPorId: {},
    });
    expect([...agruparPorPagadora(sinPagadora).keys()]).toEqual(["SIN_PAGADORA"]);
  });

  it("genera nombres de archivo seguros (sin acentos ni espacios)", () => {
    expect(nombreArchivoPagadora("ANAYA INTELA", "2026-12-07", "xlsx")).toBe(
      "nomipaq_anaya_intela_2026-12-07.xlsx",
    );
    expect(nombreArchivoPagadora("MEGÓN", "2026-12-07", ".csv")).toBe(
      "nomipaq_megon_2026-12-07.csv",
    );
    expect(nombreArchivoPagadora(null as unknown as string, "2026-12-07", "txt")).toBe(
      "nomipaq_sin_pagadora_2026-12-07.txt",
    );
  });

  it("exportarBaseMaestraPorPagadora separa artefactos por pagadora", () => {
    const paquetes = exportarBaseMaestraPorPagadora(empleados, "2026-12-07");
    expect(paquetes.map((p) => p.pagadora)).toEqual(["anaya_intela", "megon"]);

    const anaya = paquetes[0];
    expect(anaya.nombreBase).toBe("nomipaq_anaya_intela_2026-12-07");
    expect(anaya.exportables).toHaveLength(1);
    expect(anaya.noExportables).toHaveLength(0);
    expect(anaya.archivos.xlsx[0]).toBe(0x50); // firma ZIP

    const megon = paquetes[1];
    expect(megon.exportables).toHaveLength(0);
    expect(megon.noExportables).toHaveLength(1);
    expect(megon.reporteNoExportables).toContain("curp_invalida");
  });
});
