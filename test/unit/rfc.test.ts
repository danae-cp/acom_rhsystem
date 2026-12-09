import { describe, expect, it } from "vitest";
import { sanitizarRFC } from "../../lib/importacion/saneamiento/rfc";

describe("sanitizarRFC", () => {
  it("RFC válido de 13 caracteres (casos reales)", () => {
    expect(sanitizarRFC("VACJ8311143E9").valido).toBe(true);
    expect(sanitizarRFC("GURJ900228DE7").valido).toBe(true);
    expect(sanitizarRFC("MAAA9605108F2").valido).toBe(true);
    expect(sanitizarRFC("BARA850724TD1").valido).toBe(true);
  });

  it("normaliza a mayúsculas y quita espacios/comillas", () => {
    expect(sanitizarRFC(" vacj8311143e9 ").valor).toBe("VACJ8311143E9");
    expect(sanitizarRFC('"VACJ8311143E9"').valor).toBe("VACJ8311143E9");
  });

  it("RFC truncado de 12 caracteres -> ERROR longitud", () => {
    // "VACJ8311143E" es un RFC de 13 truncado (le falta la homoclave final).
    const r = sanitizarRFC("VACJ8311143E");
    expect(r.valido).toBe(false);
    expect(r.errores).toContain("rfc_longitud_invalida");
  });

  it("RFC vacío -> ERROR", () => {
    const r = sanitizarRFC("");
    expect(r.valido).toBe(false);
    expect(r.errores).toContain("rfc_vacio");
  });

  it("RFC con fecha embebida inválida -> ERROR", () => {
    // mes 13 inválido
    expect(sanitizarRFC("VACJ991330XXX").errores).toContain("rfc_fecha_invalida");
  });

  it("RFC con estructura inválida -> ERROR (caso real 'MEQ1950916HM2')", () => {
    expect(sanitizarRFC("MEQ1950916HM2").errores).toContain("rfc_formato_invalido");
  });
});
