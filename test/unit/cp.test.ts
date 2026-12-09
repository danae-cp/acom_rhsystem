import { describe, expect, it } from "vitest";
import { sanitizarCP } from "../../lib/importacion/saneamiento/cp";

describe("sanitizarCP", () => {
  it("CP válido de 5 dígitos (casos reales)", () => {
    expect(sanitizarCP("37555").valido).toBe(true);
    expect(sanitizarCP("28984").valido).toBe(true);
    expect(sanitizarCP("63173").valido).toBe(true);
  });

  it("CP de 4 dígitos -> completa cero a la izquierda (WARNING, caso real CP CSF '2770')", () => {
    const r = sanitizarCP("2770");
    expect(r.valido).toBe(true);
    expect(r.valor).toBe("02770");
    expect(r.advertencias).toContain("cp_completado_cero_izquierda");
  });

  it("CP vacío o placeholder -> ERROR", () => {
    expect(sanitizarCP("").errores).toContain("cp_vacio");
  });

  it("el relleno '0' se trata como vacío, no como error", () => {
    const r = sanitizarCP("0");
    expect(r.valor).toBeNull();
    expect(r.errores).toEqual([]);
  });

  it("CP con caracteres no numéricos -> ERROR", () => {
    expect(sanitizarCP("28A84").errores).toContain("cp_caracteres_invalidos");
  });

  it("CP con longitud distinta -> ERROR", () => {
    expect(sanitizarCP("123456").errores).toContain("cp_longitud_invalida");
    expect(sanitizarCP("123").errores).toContain("cp_longitud_invalida");
  });

  it("limpia espacios y sufijo .0", () => {
    expect(sanitizarCP(" 28984 ").valor).toBe("28984");
    expect(sanitizarCP("28984.0").valor).toBe("28984");
  });
});
