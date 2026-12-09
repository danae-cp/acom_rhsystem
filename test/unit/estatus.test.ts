import { describe, expect, it } from "vitest";
import {
  clasificarEstatus,
  esCodigoEmpleado,
  normalizarEstatusOperativo,
  splitEstatus,
} from "../../lib/importacion/saneamiento/estatus";

describe("splitEstatus", () => {
  it("divide por '//' (caso real ADR 'MEGM4OCCT0102 //MEGE3COLT0181')", () => {
    expect(splitEstatus("MEGM4OCCT0102 //MEGE3COLT0181")).toEqual([
      "MEGM4OCCT0102",
      "MEGE3COLT0181",
    ]);
  });

  it("divide por ' // ' con espacios (caso real)", () => {
    expect(splitEstatus("MEGM4OCCT0101 // MEGE3COLT0180")).toEqual([
      "MEGM4OCCT0101",
      "MEGE3COLT0180",
    ]);
  });

  it("sin separador devuelve un solo token", () => {
    expect(splitEstatus("MEGE3COLT0165")).toEqual(["MEGE3COLT0165"]);
  });

  it("vacío devuelve arreglo vacío", () => {
    expect(splitEstatus("")).toEqual([]);
  });
});

describe("esCodigoEmpleado", () => {
  it("reconoce códigos de empleado reales", () => {
    expect(esCodigoEmpleado("MEGE3COLT0165")).toBe(true);
    expect(esCodigoEmpleado("MEG04GDLT0198")).toBe(true);
    expect(esCodigoEmpleado("MEGE3TEPT0140")).toBe(true);
  });

  it("rechaza estatus operativos (sin dígitos)", () => {
    expect(esCodigoEmpleado("INCAPACITADO")).toBe(false);
    expect(esCodigoEmpleado("ESPERA BAJA")).toBe(false);
  });
});

describe("normalizarEstatusOperativo", () => {
  it("normaliza espacios y acentos", () => {
    expect(normalizarEstatusOperativo("espera auditoria")).toBe("ESPERA_AUDITORIA");
    expect(normalizarEstatusOperativo("Baja Pendiente")).toBe("BAJA_PENDIENTE");
  });
});

describe("clasificarEstatus", () => {
  it("clasifica código de empleado", () => {
    expect(clasificarEstatus("MEGE3COLT0165")).toEqual({
      tipo: "codigo_empleado",
      codigo: "MEGE3COLT0165",
    });
  });

  it("clasifica estatus operativo exacto", () => {
    expect(clasificarEstatus("INCAPACITADO")).toEqual({
      tipo: "estatus_operativo",
      estatus: "INCAPACITADO",
    });
    expect(clasificarEstatus("ESPERA BAJA")).toEqual({
      tipo: "estatus_operativo",
      estatus: "ESPERA_BAJA",
    });
  });

  it("clasifica texto libre que contiene un estatus (caso real 'BAJA PENDIENTE ESTA AUXILIAR')", () => {
    expect(clasificarEstatus("BAJA PENDIENTE ESTA AUXILIAR")).toEqual({
      tipo: "estatus_operativo",
      estatus: "BAJA_PENDIENTE",
    });
  });

  it("texto desconocido", () => {
    expect(clasificarEstatus("XYZ RANDOM")).toEqual({
      tipo: "desconocido",
      valor: "XYZ RANDOM",
    });
  });
});
