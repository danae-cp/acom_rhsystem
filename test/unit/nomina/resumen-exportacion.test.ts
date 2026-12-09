import { describe, expect, it } from "vitest";
import { consolidarEmpleadoDesdeDatos } from "../../../lib/nomina/consolidar-empleado";
import { resumirExportacion } from "../../../lib/nomina/resumen-exportacion";
import { empleadoConErrores, empleadoPerfecto } from "./factories";

describe("resumirExportacion", () => {
  const empleados = [
    ...consolidarEmpleadoDesdeDatos(empleadoPerfecto()),
    ...consolidarEmpleadoDesdeDatos(empleadoConErrores()),
  ];

  it("cuenta exportables y no exportables por pagadora", () => {
    const resumen = resumirExportacion(empleados, {
      anaya_intela: "Intela (Anaya)",
      megon: "Megon",
    });

    expect(resumen.totalExportables).toBe(1);
    expect(resumen.totalNoExportables).toBe(1);
    expect(resumen.pagadoras.map((p) => p.pagadora)).toEqual(["anaya_intela", "megon"]);

    const anaya = resumen.pagadoras[0];
    expect(anaya.nombre).toBe("Intela (Anaya)");
    expect(anaya.exportables).toBe(1);
    expect(anaya.noExportables).toBe(0);

    const megon = resumen.pagadoras[1];
    expect(megon.exportables).toBe(0);
    expect(megon.noExportables).toBe(1);
    expect(megon.detalleNoExportables[0].motivos).toContain("curp_invalida");
    expect(megon.detalleNoExportables[0].motivos).toContain("rfc_invalido");
  });

  it("usa el código como nombre si no hay catálogo y etiqueta SIN_PAGADORA", () => {
    const sinPagadora = consolidarEmpleadoDesdeDatos({
      ...empleadoPerfecto(),
      contextosPorId: {},
    });
    const resumen = resumirExportacion(sinPagadora);
    expect(resumen.pagadoras[0].pagadora).toBe("SIN_PAGADORA");
    expect(resumen.pagadoras[0].nombre).toBe("Sin pagadora");
    expect(resumen.totalExportables).toBe(1);
  });
});
