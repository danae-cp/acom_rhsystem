import { describe, expect, it } from "vitest";
import {
  crearAsignadorConsecutivo,
  esNoEmpleadoOficialValido,
  generarNoEmpleadoOficial,
} from "../../../lib/nomina/no-empleado-oficial";

describe("generarNoEmpleadoOficial", () => {
  it("formato <Línea><Estado>-<Consecutivo 5>", () => {
    expect(generarNoEmpleadoOficial(1, 15, 1)).toBe("115-00001");
    expect(generarNoEmpleadoOficial(1, 9, 42)).toBe("19-00042");
    expect(generarNoEmpleadoOficial(2, 5, 7)).toBe("25-00007");
  });

  it("valida el formato oficial", () => {
    expect(esNoEmpleadoOficialValido("115-00001")).toBe(true);
    expect(esNoEmpleadoOficialValido("19-00042")).toBe(true);
    expect(esNoEmpleadoOficialValido("MEGE3COLT0149")).toBe(false);
  });

  it("lanza si el estado está fuera de rango", () => {
    expect(() => generarNoEmpleadoOficial(1, 33, 1)).toThrow();
    expect(() => generarNoEmpleadoOficial(1, 0, 1)).toThrow();
  });
});

describe("crearAsignadorConsecutivo", () => {
  it("asigna consecutivos únicos e incrementales", () => {
    const siguiente = crearAsignadorConsecutivo(0);
    const numeros = Array.from({ length: 100 }, () => generarNoEmpleadoOficial(1, 15, siguiente()));
    const unicos = new Set(numeros);
    expect(unicos.size).toBe(100);
    expect(numeros[0]).toBe("115-00001");
    expect(numeros[99]).toBe("115-00100");
  });
});
