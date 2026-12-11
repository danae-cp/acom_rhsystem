import { describe, expect, it } from "vitest";
import { consolidarEmpleadoDesdeDatos } from "../../../lib/nomina/consolidar-empleado";
import {
  construirLayoutNomipaq,
  encabezadosLayout,
  esExportable,
  motivosNoExportable,
} from "../../../lib/nomina/layout-nomipaq";
import {
  empleadoConErrores,
  empleadoIncompleto,
  empleadoPerfecto,
} from "./factories";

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

  it("exporta los cuatro eventos IMSS desde los campos específicos de la relación", () => {
    const entrada = empleadoPerfecto();
    Object.assign(entrada.relacionesLaborales[0], {
      folioAlta: "FOLIO-ALTA",
      fechaMovimientoAlta: "2021-10-02",
      fechaModificacionSalario: "2024-01-01",
      nuevoSdi: "525.7500",
      folioModificacion: "FOLIO-MOD",
      fechaMovimientoModificacion: "2024-01-03",
      fechaBaja: "2025-02-10",
      folioBaja: "FOLIO-BAJA",
      fechaMovimientoBaja: "2025-02-11",
      sdiActual: "600.2500",
      fechaReingreso: "2025-03-01",
      folioReingreso: "FOLIO-REINGRESO",
      fechaMovimientoReingreso: "2025-03-02",
    });

    const [empleado] = consolidarEmpleadoDesdeDatos(entrada);
    const fila = construirLayoutNomipaq(empleado);

    expect(fila).toMatchObject({
      folio_alta: "FOLIO-ALTA",
      fecha_movimiento_alta: "02/10/2021",
      fecha_modificacion_salario: "01/01/2024",
      nuevo_sdi: "525.75",
      folio_modificacion_salario: "FOLIO-MOD",
      fecha_movimiento_modificacion_salario: "03/01/2024",
      folio_baja: "FOLIO-BAJA",
      fecha_movimiento_baja: "11/02/2025",
      sdi_reingreso: "600.25",
      folio_reingreso: "FOLIO-REINGRESO",
      fecha_movimiento_reingreso: "02/03/2025",
    });
    expect(
      encabezadosLayout().filter((encabezado) => encabezado === "FOLIO"),
    ).toHaveLength(4);
    expect(
      encabezadosLayout().filter(
        (encabezado) => encabezado === "FECHA MOVIMIENTO",
      ),
    ).toHaveLength(4);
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
