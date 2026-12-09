import { describe, expect, it } from "vitest";
import { validarPersona } from "../../../lib/revision/validar-persona";

const PERFECTA = {
  curp: "MAAA960510HCMRLL06",
  rfc: "MAAA9605108F2",
  nss: "52139600838",
  fechaNacimiento: "1996-05-10",
};

describe("validarPersona", () => {
  it("una persona completa y válida no tiene hallazgos", () => {
    expect(validarPersona(PERFECTA)).toEqual([]);
  });

  it("CURP con dígito verificador inválido es ERROR", () => {
    const h = validarPersona({ ...PERFECTA, curp: "RIAM861006HCMCGN05" });
    expect(h).toContainEqual(expect.objectContaining({ nivel: "ERROR", campo: "curp" }));
  });

  it("RFC con formato inválido es ERROR", () => {
    const h = validarPersona({ ...PERFECTA, rfc: "MEQ1950916HM2" });
    expect(h.some((x) => x.nivel === "ERROR" && x.campo === "rfc")).toBe(true);
  });

  it("NSS con caracteres inválidos es ERROR", () => {
    const h = validarPersona({ ...PERFECTA, nss: "5213960083A" });
    expect(h.some((x) => x.nivel === "ERROR" && x.campo === "nss")).toBe(true);
  });

  it("sin CURP pero con RFC + fecha de nacimiento es solo WARNING", () => {
    const h = validarPersona({ ...PERFECTA, curp: null });
    expect(h).toEqual([{ nivel: "WARNING", campo: "curp", codigo: "curp_vacia" }]);
  });

  it("sin CURP y sin fecha de nacimiento no tiene llave de identidad: ERROR", () => {
    const h = validarPersona({ ...PERFECTA, curp: null, fechaNacimiento: null });
    expect(h.some((x) => x.nivel === "ERROR" && x.codigo === "sin_llave")).toBe(true);
  });

  it("RFC y NSS ausentes son WARNING, no ERROR", () => {
    const h = validarPersona({ ...PERFECTA, rfc: null, nss: null });
    expect(h.every((x) => x.nivel === "WARNING")).toBe(true);
    expect(h.map((x) => x.codigo)).toEqual(expect.arrayContaining(["rfc_vacio", "nss_vacio"]));
  });
});
