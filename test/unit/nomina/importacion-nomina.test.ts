import { describe, expect, it } from "vitest";
import {
  clavePeriodoNomina,
  deduplicarPorPeriodo,
  fechaNomina,
  parsearHojaNomina,
} from "../../../lib/nomina/importacion-nomina";

const ENCABEZADOS = [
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

const FILA = [
  "COLIMA",
  "BARAJAS REYES ANGEL GUADALUPE",
  "BARA850724TD1",
  "52028512268",
  "Q22",
  new Date(Date.UTC(2026, 10, 16)),
  new Date(Date.UTC(2026, 10, 30)),
  15,
  0,
  0,
  0,
  6000,
  0,
  0,
  0,
  1007.1327160493827,
  0,
  0,
  7007.1327160493829,
  400,
  0,
  0,
  0,
  0,
  1718.2449999999999,
  0,
  418.2,
  0,
  0,
  0,
  0,
  0,
  2136.4449999999997,
  4870.6877160493832,
  "",
];

describe("fechaNomina", () => {
  it("interpreta MM/DD/YY del desglose de nómina", () => {
    expect(fechaNomina("11/16/26")).toBe("2026-11-16");
    expect(fechaNomina("11/30/26")).toBe("2026-11-30");
    // Si el primer segmento no puede ser mes, se asume DD/MM.
    expect(fechaNomina("16/11/26")).toBe("2026-11-16");
  });

  it("acepta Date de SheetJS y fechas ISO", () => {
    expect(fechaNomina(new Date(Date.UTC(2026, 10, 16)))).toBe("2026-11-16");
    expect(fechaNomina("2026-11-16")).toBe("2026-11-16");
  });

  it("rechaza texto no parseable", () => {
    expect(fechaNomina("SIN FECHA")).toBeNull();
    expect(fechaNomina("13/45/26")).toBeNull();
  });
});

describe("deduplicarPorPeriodo", () => {
  it("usa relación + periodo como llave y conserva la última captura", () => {
    const base = {
      relacionLaboralId: "relacion-1",
      periodoDe: "2026-11-16",
      periodoA: "2026-11-30",
    };
    const registros = [
      { ...base, total: "100.0000" },
      { ...base, total: "125.0000" },
      { ...base, relacionLaboralId: "relacion-2", total: "200.0000" },
      { ...base, periodoA: "2026-12-15", total: "300.0000" },
    ];

    expect(clavePeriodoNomina(base)).toBe("relacion-1|2026-11-16|2026-11-30");
    expect(deduplicarPorPeriodo(registros)).toEqual([
      { ...base, total: "125.0000" },
      { ...base, relacionLaboralId: "relacion-2", total: "200.0000" },
      { ...base, periodoA: "2026-12-15", total: "300.0000" },
    ]);
  });
});

describe("parsearHojaNomina", () => {
  it("mapea las 34 columnas del desglose y normaliza montos a 4 decimales", () => {
    const resultado = parsearHojaNomina(ENCABEZADOS, [FILA]);

    expect(resultado.columnasFaltantes).toEqual([]);
    expect(resultado.errores).toEqual([]);
    expect(resultado.filas).toHaveLength(1);

    const fila = resultado.filas[0]!;
    expect(fila.identidad).toMatchObject({
      rfc: "BARA850724TD1",
      nss: "52028512268",
      nombreCompleto: "BARAJAS REYES ANGEL GUADALUPE",
      plaza: "COLIMA",
    });
    expect(fila.datos.periodoDe).toBe("2026-11-16");
    expect(fila.datos.periodoA).toBe("2026-11-30");
    expect(fila.datos.periodicidadPago).toBe("Q22");
    expect(fila.datos.diasPagados).toBe("15.0000");
    expect(fila.datos.salarioReal).toBe("6000.0000");
    expect(fila.datos.totalPercepcion).toBe("7007.1327");
    expect(fila.datos.totalDeduccion).toBe("2136.4450");
    expect(fila.datos.total).toBe("4870.6877");
  });

  it("reporta columnas faltantes sin intentar parsear filas", () => {
    const resultado = parsearHojaNomina(
      ["PLAZA", "RFC"],
      [["COLIMA", "BARA850724TD1"]],
    );

    expect(resultado.filas).toEqual([]);
    expect(resultado.columnasFaltantes).toEqual(
      expect.arrayContaining([
        "PERIODO DE",
        "PERIODO A",
        "PERIODICIDAD DE PAGO",
      ]),
    );
  });

  it("omite filas sin RFC, NSS ni nombre", () => {
    const filaSinIdentidad = FILA.map((valor, indice) =>
      [1, 2, 3].includes(indice) ? "" : valor,
    );
    const resultado = parsearHojaNomina(ENCABEZADOS, [filaSinIdentidad]);

    expect(resultado.filas).toEqual([]);
    expect(resultado.errores[0]?.motivo).toContain("Sin RFC, NSS ni nombre");
  });

  it("ignora filas vacías", () => {
    const resultado = parsearHojaNomina(ENCABEZADOS, [
      new Array(ENCABEZADOS.length).fill(""),
    ]);
    expect(resultado.filas).toEqual([]);
    expect(resultado.errores).toEqual([]);
  });
});
