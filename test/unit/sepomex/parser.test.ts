import { describe, expect, it } from "vitest";
import { parsearCatalogoSepomex } from "../../../lib/sepomex/parser";

const CABECERA =
  "d_codigo|d_asenta|d_tipo_asenta|D_mnpio|d_estado|d_ciudad|d_CP|c_estado|c_oficina|c_CP|c_tipo_asenta|c_mnpio|id_asenta_cpcons|d_zona|c_cve_ciudad";

const CATALOGO = [
  "El Catálogo Nacional de Códigos Postales es elaborado por Correos de México.",
  CABECERA,
  "01000|San Ángel|Colonia|Álvaro Obregón|Ciudad de México|Ciudad de México|01001|09|01001||09|010|0001|Urbano|01",
  "28869|San Vicente del Mar|Fraccionamiento|Manzanillo|Colima|Manzanillo|28869|06|28869||06|007|0001|Urbano|01",
  "2886|Incompleto|Colonia|Manzanillo|Colima|Manzanillo|2886|06|2886||06|007|0002|Urbano|01",
].join("\r\n");

describe("parsearCatalogoSepomex", () => {
  it("lee los registros válidos resolviendo columnas por nombre", () => {
    const registros = parsearCatalogoSepomex(CATALOGO);
    expect(registros).toHaveLength(2);
    expect(registros[0]).toEqual({
      cp: "01000",
      estado: "Ciudad de México",
      municipio: "Álvaro Obregón",
      asentamiento: "San Ángel",
    });
  });

  it("conserva el cero a la izquierda del CP", () => {
    const registros = parsearCatalogoSepomex(CATALOGO);
    expect(registros.map((r) => r.cp)).toContain("01000");
  });

  it("descarta CP que no tienen 5 dígitos", () => {
    const registros = parsearCatalogoSepomex(CATALOGO);
    expect(registros.some((r) => r.cp === "2886")).toBe(false);
  });

  it("rechaza un archivo que no es el catálogo SEPOMEX", () => {
    expect(() => parsearCatalogoSepomex("columna1|columna2\n1|2")).toThrow(/d_codigo/);
  });
});
