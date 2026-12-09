import { describe, expect, it } from "vitest";
import type { HojaLeida } from "../../../lib/importacion/parser-xlsx";
import { construirFilaSaneada } from "../../../lib/importacion/promotor";
import { aplicarCorreccionesRevision } from "../../../lib/revision/corregir";

const HOJA: HojaLeida = {
  nombre: "BD",
  encabezados: ["NOMBRE COMPLETO", "NO. EMPLEADO", "CURP", "RFC", "NSS", "CIUDAD", "DISTRITO"],
  filas: [],
};

function fila(valores: Partial<Record<string, string>>): string[] {
  const base = ["", "", "", "", "", "", ""];
  for (const [encabezado, valor] of Object.entries(valores)) {
    base[HOJA.encabezados.indexOf(encabezado)] = valor ?? "";
  }
  return base;
}

const VALIDOS = {
  "NOMBRE COMPLETO": "MARTINEZ ALVAREZ ALEXIS JAIR",
  CURP: "MAAA960510HCMRLL06",
  RFC: "MAAA9605108F2",
  NSS: "52139600838",
};

describe("aplicarCorreccionesRevision", () => {
  it("corrige un NSS inválido y la fila queda sin errores", () => {
    const original = construirFilaSaneada(
      HOJA,
      fila({ ...VALIDOS, NSS: "5213960083A" }),
    );
    expect(original.errores.some((e) => e.startsWith("nss:"))).toBe(true);

    const corregida = aplicarCorreccionesRevision(original, { nss: "52139600838" });

    expect(corregida.nss).toBe("52139600838");
    expect(corregida.errores).toEqual([]);
  });

  it("agrega identidad cuando el usuario captura CURP", () => {
    const original = construirFilaSaneada(HOJA, fila({ "NOMBRE COMPLETO": "CANO AGUIRRE GILBERTO" }));
    expect(original.errores.some((e) => e.startsWith("identidad:"))).toBe(true);

    const corregida = aplicarCorreccionesRevision(original, { curp: "MAAA960510HCMRLL06" });

    expect(corregida.curp).toBe("MAAA960510HCMRLL06");
    expect(corregida.errores).toEqual([]);
  });

  it("mantiene el error si la corrección sigue siendo inválida", () => {
    const original = construirFilaSaneada(HOJA, fila({ ...VALIDOS, NSS: "5213960083A" }));
    const corregida = aplicarCorreccionesRevision(original, { nss: "123" });

    expect(corregida.errores).toContain("nss:nss_longitud_invalida");
  });

  it("permite asignar plaza y la normaliza a mayúsculas", () => {
    const original = construirFilaSaneada(HOJA, fila(VALIDOS));
    const corregida = aplicarCorreccionesRevision(original, { plazaCodigo: "gdl" });
    expect(corregida.plazaCodigo).toBe("GDL");
  });

  it("una plaza vacía se guarda como null", () => {
    const original = construirFilaSaneada(HOJA, fila({ ...VALIDOS, CIUDAD: "GDL" }));
    const corregida = aplicarCorreccionesRevision(original, { plazaCodigo: "" });
    expect(corregida.plazaCodigo).toBeNull();
  });
});
