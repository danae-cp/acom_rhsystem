import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import iconv from "iconv-lite";
import { consolidarEmpleadoDesdeDatos } from "../../lib/nomina/consolidar-empleado";
import {
  generarCsvBaseMaestra,
  generarTxtNomipaqWindows1252,
  generarXlsxBaseMaestra,
  reporteNoExportablesCsv,
  separarEmpleados,
} from "../../lib/nomina/exportar-nomipaq";
import { encabezadosLayout } from "../../lib/nomina/layout-nomipaq";
import { empleadoConErrores, empleadoPerfecto } from "../unit/nomina/factories";

const dir = mkdtempSync(join(tmpdir(), "nomipaq-export-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("Integración — exportación a Nomipaq de punta a punta", () => {
  const empleados = [
    ...consolidarEmpleadoDesdeDatos(empleadoPerfecto()),
    ...consolidarEmpleadoDesdeDatos(empleadoConErrores()),
  ];
  const { exportables, noExportables } = separarEmpleados(empleados);
  const filas = exportables.map((e) => e.fila);

  it("separa 1 exportable y 1 no exportable con los motivos reales", () => {
    expect(exportables).toHaveLength(1);
    expect(noExportables).toHaveLength(1);
    expect(noExportables[0].motivos.sort()).toEqual(
      ["clabe_invalida", "curp_invalida", "rfc_invalido"].sort(),
    );
  });

  it("escribe el .xlsx en disco y se relee con 38 columnas y 1 fila de datos", () => {
    const ruta = join(dir, "base_maestra.xlsx");
    writeFileSync(ruta, generarXlsxBaseMaestra(filas));

    const wb = XLSX.readFile(ruta);
    const ws = wb.Sheets[wb.SheetNames[0]];
    const aoa = XLSX.utils.sheet_to_json<string[]>(ws, { header: 1, raw: false });

    expect(aoa).toHaveLength(2); // encabezado + 1 exportable
    expect(aoa[0]).toEqual(encabezadosLayout());
    expect(aoa[0]).toHaveLength(38);
    expect(aoa[1][0]).toBe("115-00001");
    expect(aoa[1][5]).toBe("MAAA9605108F2");
    expect(aoa[1][6]).toBe("MAAA960510HCMRLL06");
    expect(aoa[1][37]).toBe("MEGE3COLT0149");
  });

  it("escribe el .csv y el .txt Windows-1252 preservando Ñ/acentos en 1 byte", () => {
    const csv = generarCsvBaseMaestra(filas);
    writeFileSync(join(dir, "nomipaq.csv"), csv, "utf8");

    const txt = generarTxtNomipaqWindows1252(filas);
    writeFileSync(join(dir, "nomipaq_win1252.txt"), txt);

    const releido = readFileSync(join(dir, "nomipaq_win1252.txt"));
    expect(iconv.decode(releido, "win1252")).toBe(csv);

    // Ñ y acentos ocupan 1 byte en Windows-1252 (no 2 como en UTF-8).
    const muestra = iconv.encode("MUÑOZ ÁÉÍÓÚ", "win1252");
    expect(iconv.decode(muestra, "win1252")).toBe("MUÑOZ ÁÉÍÓÚ");
    expect(muestra).toHaveLength(11);
    expect(Buffer.byteLength("MUÑOZ ÁÉÍÓÚ", "utf8")).toBe(17);
  });

  it("escribe el reporte de no exportables y lo relee íntegro", () => {
    const ruta = join(dir, "empleados_no_exportables.csv");
    writeFileSync(ruta, reporteNoExportablesCsv(noExportables), "utf8");

    const lineas = readFileSync(ruta, "utf8").split("\r\n");
    expect(lineas).toHaveLength(2);
    expect(lineas[0]).toBe("fila,no_empleado,nombre,motivos");
    expect(lineas[1]).toContain('"112-00002"');
    expect(lineas[1]).toContain("RODRIGUEZ HERNANDEZ JUAN JOSE");
    expect(lineas[1]).toContain("curp_invalida");
    expect(lineas[1]).toContain("rfc_invalido");
    expect(lineas[1]).toContain("clabe_invalida");
  });
});
