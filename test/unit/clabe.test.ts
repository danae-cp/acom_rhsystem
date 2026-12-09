import { describe, expect, it } from "vitest";
import { sanitizarCLABE } from "../../lib/importacion/saneamiento/clabe";

describe("sanitizarCLABE", () => {
  it("CLABE válida de 18 dígitos (caso real)", () => {
    const r = sanitizarCLABE("127225001076010503");
    expect(r.valido).toBe(true);
    expect(r.valor).toBe("127225001076010503");
  });

  it("CLABE válida con cero a la izquierda (caso real)", () => {
    expect(sanitizarCLABE("012180015370781538").valido).toBe(true);
  });

  it("limpieza: espacios, comillas y sufijo .0", () => {
    expect(sanitizarCLABE(" 127225001076010503 ").valor).toBe("127225001076010503");
    expect(sanitizarCLABE("127225001076010503.0").valor).toBe("127225001076010503");
  });

  it("CLABE con dígito de control inválido -> ERROR (caso real)", () => {
    const r = sanitizarCLABE("012560015596926150");
    expect(r.valido).toBe(false);
    expect(r.errores).toContain("clabe_digito_control_invalido");
  });

  it("CLABE de 16 dígitos (tarjeta, no cuenta) -> ERROR (caso real GDL)", () => {
    const r = sanitizarCLABE("4027665793044331");
    expect(r.valido).toBe(false);
    expect(r.errores).toContain("clabe_longitud_invalida");
  });

  it("CLABE vacía -> ERROR", () => {
    const r = sanitizarCLABE("");
    expect(r.valido).toBe(false);
    expect(r.errores).toContain("clabe_vacio");
  });

  it("CLABE con caracteres no numéricos -> ERROR", () => {
    expect(sanitizarCLABE("12722500107601050A").errores).toContain("clabe_caracteres_invalidos");
  });
});
