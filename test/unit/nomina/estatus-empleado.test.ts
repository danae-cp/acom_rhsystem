import { describe, expect, it } from "vitest";
import {
  ESTATUS_EMPLEADO,
  mapearEstatusEmpleado,
} from "../../../lib/nomina/estatus-empleado";
import {
  actualizarEstatusEmpleadoSchema,
  estatusEmpleadoSchema,
} from "../../../lib/nomina/esquemas";

const RELACION_ID = "22222222-2222-2222-2222-222222222222";

describe("estatus editable del empleado", () => {
  it("acepta exactamente los cuatro valores permitidos", () => {
    expect(ESTATUS_EMPLEADO).toEqual(["ACTIVO", "INACTIVO", "INCAPACIDAD", "VACACIONES"]);
    for (const estatus of ESTATUS_EMPLEADO) {
      expect(estatusEmpleadoSchema.safeParse(estatus).success).toBe(true);
    }
  });

  it("rechaza estatus fuera del catálogo (incluye el catálogo operativo viejo)", () => {
    for (const valor of ["BAJA", "ESPERA_AUDITORIA", "INCAPACITADO", "activo", "", null]) {
      expect(estatusEmpleadoSchema.safeParse(valor).success).toBe(false);
    }
  });

  it("valida relación + estatus en la entrada de la Server Action", () => {
    expect(
      actualizarEstatusEmpleadoSchema.safeParse({ relacionId: RELACION_ID, estatus: "VACACIONES" })
        .success,
    ).toBe(true);
    expect(
      actualizarEstatusEmpleadoSchema.safeParse({ relacionId: "no-es-uuid", estatus: "ACTIVO" })
        .success,
    ).toBe(false);
    expect(
      actualizarEstatusEmpleadoSchema.safeParse({ relacionId: RELACION_ID, estatus: "BAJA" })
        .success,
    ).toBe(false);
  });

  it("mapea el catálogo operativo histórico al nuevo estatus", () => {
    expect(mapearEstatusEmpleado("ACTIVO")).toBe("ACTIVO");
    expect(mapearEstatusEmpleado("INCAPACITADO")).toBe("INCAPACIDAD");
    expect(mapearEstatusEmpleado(" VACACIONES ")).toBe("VACACIONES");
    expect(mapearEstatusEmpleado("ESPERA_BAJA")).toBe("INACTIVO");
    expect(mapearEstatusEmpleado("BAJA_PENDIENTE")).toBe("INACTIVO");
    expect(mapearEstatusEmpleado(null)).toBe("INACTIVO");
  });
});
