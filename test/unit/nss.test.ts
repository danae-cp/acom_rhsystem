import { describe, expect, it } from "vitest";
import { sanitizarNSS } from "../../lib/importacion/saneamiento/nss";

describe("sanitizarNSS", () => {
  it("limpieza: espacios, comillas y sufijo .0", () => {
    expect(sanitizarNSS(" 52028512268 ").valor).toBe("52028512268");
    expect(sanitizarNSS("52028512268.0").valor).toBe("52028512268");
    expect(sanitizarNSS('"52028512268"').valor).toBe("52028512268");
    expect(sanitizarNSS(" 52 028 512 268 ").valor).toBe("52028512268");
  });

  it("NSS válido de 11 dígitos (caso real COLIMA/GDL)", () => {
    const r = sanitizarNSS("52139600838");
    expect(r.valido).toBe(true);
    expect(r.valor).toBe("52139600838");
    expect(r.errores).toHaveLength(0);
  });

  it("NSS con cero a la izquierda presente se conserva", () => {
    const r = sanitizarNSS("01137966402");
    expect(r.valido).toBe(true);
    expect(r.valor).toBe("01137966402");
  });

  it("NSS de 10 dígitos -> completa cero a la izquierda (WARNING, caso real NOMINA)", () => {
    const r = sanitizarNSS("3168697591");
    expect(r.valido).toBe(true);
    expect(r.valor).toBe("03168697591");
    expect(r.advertencias).toContain("nss_completado_cero_izquierda");
  });

  it("NSS vacío -> ERROR", () => {
    const r = sanitizarNSS("");
    expect(r.valido).toBe(false);
    expect(r.errores).toContain("nss_vacio");
    expect(r.valor).toBeNull();
  });

  it("NSS con longitud distinta -> ERROR", () => {
    expect(sanitizarNSS("12345").errores).toContain("nss_longitud_invalida");
    expect(sanitizarNSS("123456789012").errores).toContain("nss_longitud_invalida");
  });

  it("NSS con caracteres no numéricos -> ERROR", () => {
    expect(sanitizarNSS("52ABC512268").errores).toContain("nss_caracteres_invalidos");
  });

  it("acepta entrada numérica (sin perder dígitos)", () => {
    const r = sanitizarNSS(52028512268);
    expect(r.valor).toBe("52028512268");
  });
});
