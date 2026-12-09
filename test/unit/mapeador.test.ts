import { describe, expect, it } from "vitest";
import {
  mapearColumnas,
  mapearEncabezado,
  normalizarEncabezado,
} from "../../lib/importacion/mapeador";

describe("normalizarEncabezado", () => {
  it("mayúsculas + sin acentos + colapsa espacios", () => {
    expect(normalizarEncabezado("código postal")).toBe("CODIGO POSTAL");
    expect(normalizarEncabezado("  CODIGO   POSTAL ")).toBe("CODIGO POSTAL");
    expect(normalizarEncabezado("CORREO ELECTRÓNICO")).toBe("CORREO ELECTRONICO");
  });

  it("maneja saltos de línea (caso real 'No.\\r\\nEMPLEADO')", () => {
    expect(normalizarEncabezado("No.\r\nEMPLEADO")).toBe("NO. EMPLEADO");
  });
});

describe("mapearEncabezado", () => {
  it("sinónimo exacto -> ALTA", () => {
    expect(mapearEncabezado("USUARIO")).toEqual({ campo: "no_empleado_original", confianza: "ALTA" });
    expect(mapearEncabezado("CORREO PERSONAL")).toEqual({ campo: "email", confianza: "ALTA" });
    expect(mapearEncabezado("CODIGO POSTAL")).toEqual({ campo: "cp", confianza: "ALTA" });
    expect(mapearEncabezado("CURP")).toEqual({ campo: "curp", confianza: "ALTA" });
    expect(mapearEncabezado("NSS")).toEqual({ campo: "nss", confianza: "ALTA" });
  });

  it("sinónimo con salto de línea (CLABE INTERBANCARIA)", () => {
    expect(mapearEncabezado("CLABE \r\nINTERBANCARIA")).toEqual({ campo: "clabe", confianza: "ALTA" });
  });

  it("No. EMPLEADO -> no_empleado_original", () => {
    expect(mapearEncabezado("No.\r\nEMPLEADO")).toEqual({ campo: "no_empleado_original", confianza: "ALTA" });
  });

  it("NOMBRE (S) -> nombres", () => {
    expect(mapearEncabezado("NOMBRE (S)")).toEqual({ campo: "nombres", confianza: "ALTA" });
  });

  it("NOMBRE COMPLETO -> nombre_completo", () => {
    expect(mapearEncabezado("NOMBRE COMPLETO")).toEqual({ campo: "nombre_completo", confianza: "ALTA" });
  });

  it("encabezado desconocido -> NINGUNA", () => {
    expect(mapearEncabezado("XYZ NO EXISTE")).toEqual({ campo: null, confianza: "NINGUNA" });
  });

  it("coincidencia parcial en clave larga -> MEDIA", () => {
    // "CORREO ELECTRONIC" (falta la O final) vs "CORREO ELECTRONICO".
    expect(mapearEncabezado("CORREO ELECTRONIC")).toEqual({ campo: "email", confianza: "MEDIA" });
  });

  it("NO confunde claves cortas (regresión 'N DF' vs 'NSS')", () => {
    expect(mapearEncabezado("N DF")).toEqual({ campo: null, confianza: "NINGUNA" });
    expect(mapearEncabezado("N DT")).toEqual({ campo: null, confianza: "NINGUNA" });
    expect(mapearEncabezado("SD")).toEqual({ campo: null, confianza: "NINGUNA" });
  });

  it("vacío -> NINGUNA", () => {
    expect(mapearEncabezado("")).toEqual({ campo: null, confianza: "NINGUNA" });
  });
});

describe("mapearColumnas", () => {
  it("mapea un arreglo de encabezados (hoja LEON)", () => {
    const encabezados = ["NOMBRE COMPLETO", "RFC", "NSS", "CURP", "CODIGO POSTAL"];
    const result = mapearColumnas(encabezados);
    expect(result).toHaveLength(5);
    expect(result.map((r) => r.campoCanonico)).toEqual([
      "nombre_completo",
      "rfc",
      "nss",
      "curp",
      "cp",
    ]);
    expect(result.every((r) => r.confianza === "ALTA")).toBe(true);
  });
});
