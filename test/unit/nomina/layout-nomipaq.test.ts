import { describe, expect, it } from "vitest";
import { consolidarEmpleadoDesdeDatos } from "../../../lib/nomina/consolidar-empleado";
import { construirLayoutNomipaq, esExportable, motivosNoExportable } from "../../../lib/nomina/layout-nomipaq";
import { empleadoConErrores, empleadoIncompleto, empleadoPerfecto } from "./factories";

describe("consolidarEmpleadoDesdeDatos", () => {
  it("consolida una fila por relación laboral", () => {
    const filas = consolidarEmpleadoDesdeDatos(empleadoPerfecto());
    expect(filas).toHaveLength(1);
    expect(filas[0].curp).toBe("MAAA960510HCMRLL06");
    expect(filas[0].noEmpleadoOficial).toBe("115-00001");
    expect(filas[0].cpFiscal).toBe("28869");
    expect(filas[0].clabe).toBe("127180016902079421");
  });
});

describe("construirLayoutNomipaq", () => {
  it("formatea fechas como DD/MM/YYYY y montos con 2 decimales", () => {
    const [e] = consolidarEmpleadoDesdeDatos(empleadoPerfecto());
    const fila = construirLayoutNomipaq(e);
    expect(fila.fecha_nacimiento).toBe("10/05/1996");
    expect(fila.fecha_alta).toBe("01/10/2021");
    expect(fila.sdi_idse).toBe("450.00");
    expect(fila.no_empleado).toBe("115-00001");
    expect(fila.no_empleado_original).toBe("MEGE3COLT0149");
  });
});

describe("esExportable / motivosNoExportable", () => {
  it("el empleado perfecto es exportable (sin motivos)", () => {
    const [e] = consolidarEmpleadoDesdeDatos(empleadoPerfecto());
    expect(motivosNoExportable(e)).toHaveLength(0);
    expect(esExportable(e)).toBe(true);
  });

  it("el empleado con errores NO es exportable (CURP, RFC y CLABE)", () => {
    const [e] = consolidarEmpleadoDesdeDatos(empleadoConErrores());
    const motivos = motivosNoExportable(e).map((m) => m.codigo);
    expect(esExportable(e)).toBe(false);
    expect(motivos).toContain("curp_invalida");
    expect(motivos).toContain("rfc_invalido");
    expect(motivos).toContain("clabe_invalida");
  });

  it("rechaza campos obligatorios faltantes (NSS y SDI IDSE)", () => {
    const [e] = consolidarEmpleadoDesdeDatos(empleadoIncompleto());
    const motivos = motivosNoExportable(e).map((m) => m.codigo);
    expect(motivos).toContain("falta_nss");
    expect(motivos).toContain("sdi_idse_invalido");
  });
});
