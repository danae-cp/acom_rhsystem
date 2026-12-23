import { describe, expect, it } from "vitest";
import {
  estatusCuentaComoActivo,
  etiquetaCambioEstatus,
  formatearFechaCambio,
  formatearFechaCorta,
} from "../../../lib/nomina/historial-estatus";

describe("historial de estatus del empleado", () => {
  it("solo ACTIVO cuenta como activo; incapacidad e inactivo no", () => {
    expect(estatusCuentaComoActivo("ACTIVO")).toBe(true);
    expect(estatusCuentaComoActivo("INCAPACIDAD")).toBe(false);
    expect(estatusCuentaComoActivo("INACTIVO")).toBe(false);
    expect(estatusCuentaComoActivo("VACACIONES")).toBe(false);
  });

  it("describe el movimiento con estatus anterior y nuevo", () => {
    expect(etiquetaCambioEstatus(null, "ACTIVO")).toBe("Registro inicial · Activo");
    expect(etiquetaCambioEstatus("ACTIVO", "INCAPACIDAD")).toBe(
      "Activo → Incapacidad",
    );
    expect(etiquetaCambioEstatus("INCAPACIDAD", "ACTIVO")).toBe(
      "Incapacidad → Activo",
    );
  });

  it("formatea la fecha del cambio en hora de México", () => {
    expect(formatearFechaCambio("2026-12-01T16:30:00.000Z")).toBe(
      "01 dic 2026, 10:30",
    );
    expect(formatearFechaCorta("2026-12-01T16:30:00.000Z")).toBe("01 dic 2026");
    expect(formatearFechaCambio(null)).toBe("—");
    expect(formatearFechaCambio("fecha-invalida")).toBe("—");
  });
});
