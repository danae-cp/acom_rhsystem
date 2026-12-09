import { describe, expect, it } from "vitest";
import { parsearFecha } from "../../lib/importacion/saneamiento/fechas";

describe("parsearFecha", () => {
  it("DD/MM/YYYY (caso real)", () => {
    expect(parsearFecha("15/12/2025").valor).toBe("2025-12-15");
    expect(parsearFecha("04/10/2023").valor).toBe("2023-10-04");
  });

  it("D/M/YYYY (día/mes sin cero, caso real GDL)", () => {
    expect(parsearFecha("9/10/2023").valor).toBe("2023-10-09");
    expect(parsearFecha("17/7/2023").valor).toBe("2023-07-17");
  });

  it("M/D/YY americano (caso real BD EMPLEADOS '8/27/84')", () => {
    expect(parsearFecha("8/27/84").valor).toBe("1984-08-27");
    expect(parsearFecha("4/21/03").valor).toBe("2003-04-21");
    expect(parsearFecha("3/16/02").valor).toBe("2002-03-16");
  });

  it("YYYY-MM-DD (ISO)", () => {
    expect(parsearFecha("2025-12-15").valor).toBe("2025-12-15");
  });

  it("DD-MM-YYYY", () => {
    expect(parsearFecha("15-12-2025").valor).toBe("2025-12-15");
  });

  it("tolera doble slash '12//05/2029' (caso real)", () => {
    expect(parsearFecha("12//05/2029").valor).toBe("2029-05-12");
    expect(parsearFecha("28/04//2026").valor).toBe("2026-04-28");
  });

  it("ignora placeholders '-' y 'MEGON' (no son error)", () => {
    const guion = parsearFecha("-");
    expect(guion.valor).toBeNull();
    expect(guion.valido).toBe(true);
    expect(guion.errores).toHaveLength(0);

    const megon = parsearFecha("MEGON");
    expect(megon.valor).toBeNull();
    expect(megon.valido).toBe(true);
  });

  it("ignora fecha vacía", () => {
    const r = parsearFecha("");
    expect(r.valor).toBeNull();
    expect(r.valido).toBe(true);
  });

  it("año suelto '2025' -> ERROR (caso real BAJAS)", () => {
    const r = parsearFecha("2025");
    expect(r.valido).toBe(false);
    expect(r.errores).toContain("fecha_formato_invalido");
  });

  it("texto no fecha -> ERROR", () => {
    expect(parsearFecha("ABCDEF").errores).toContain("fecha_formato_invalido");
  });
});
