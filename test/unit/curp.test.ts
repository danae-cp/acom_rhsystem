import { describe, expect, it } from "vitest";
import {
  calcularDigitoVerificadorCURP,
  sanitizarCURP,
} from "../../lib/importacion/saneamiento/curp";

describe("sanitizarCURP", () => {
  it("CURP válida (caso real, dígito verificador correcto)", () => {
    const r = sanitizarCURP("MAAA960510HCMRLL06");
    expect(r.valido).toBe(true);
    expect(r.valor).toBe("MAAA960510HCMRLL06");
  });

  it("CURP válida de nacimiento < 2000 (posición 17 numérica)", () => {
    expect(sanitizarCURP("VACJ831114HMNLNR08").valido).toBe(true);
    expect(sanitizarCURP("BARA850724HJCRYN04").valido).toBe(true);
  });

  it("CURP válida de nacimiento >= 2000 (posición 17 letra)", () => {
    // Sintético: "AAAA010101HDFXXXA2" (verificador calculado = 2).
    expect(sanitizarCURP("AAAA010101HDFXXXA2").valido).toBe(true);
  });

  it("normaliza a mayúsculas", () => {
    expect(sanitizarCURP(" maaa960510hcmrll06 ").valor).toBe("MAAA960510HCMRLL06");
  });

  it("dígito verificador inválido -> ERROR (caso real 'RIAM861006HCMCGN05')", () => {
    const r = sanitizarCURP("RIAM861006HCMCGN05");
    expect(r.valido).toBe(false);
    expect(r.errores).toContain("curp_digito_verificador_invalido");
  });

  it("dígito verificador inválido -> ERROR (caso real 'LOGH020821HJCOLCA2')", () => {
    expect(sanitizarCURP("LOGH020821HJCOLCA2").errores).toContain("curp_digito_verificador_invalido");
  });

  it("CURP vacía -> ERROR", () => {
    const r = sanitizarCURP("");
    expect(r.valido).toBe(false);
    expect(r.errores).toContain("curp_vacio");
  });

  it("CURP de longitud incorrecta -> ERROR", () => {
    expect(sanitizarCURP("MAAA960510HCMRLL0").errores).toContain("curp_longitud_invalida");
    expect(sanitizarCURP("MAAA960510HCMRLL061").errores).toContain("curp_longitud_invalida");
  });

  it("CURP con estructura inválida -> ERROR", () => {
    expect(sanitizarCURP("MAA1960510HCMRLL06").errores).toContain("curp_formato_invalido");
  });

  it("el dígito verificador se calcula con el abecedario que incluye Ñ", () => {
    // Regresión del mapeo Ñ: O-Z valen +1 respecto al ASCII.
    expect(calcularDigitoVerificadorCURP("MAAA960510HCMRLL0")).toBe(6);
  });
});
