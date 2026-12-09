import { describe, expect, it } from "vitest";
import { maskPII } from "../../../lib/auth/mask-pii";

describe("maskPII", () => {
  const curp = "MEHD690915HJCNRV00";
  const clabe = "012345678901234567";

  it("enmascara para LECTURA dejando los últimos cuatro caracteres", () => {
    expect(maskPII(curp, "LECTURA")).toBe("****RV00");
    expect(maskPII(clabe, "LECTURA")).toBe("****4567");
    expect(maskPII("1234", "LECTURA")).toBe("****");
  });

  it("muestra el dato completo para ADMIN, CAPTURISTA y AUDITOR", () => {
    for (const rol of ["ADMIN", "CAPTURISTA", "AUDITOR"] as const) {
      expect(maskPII(curp, rol)).toBe(curp);
      expect(maskPII(clabe, rol)).toBe(clabe);
    }
  });

  it("preserva nulos, vacíos y recorta espacios", () => {
    expect(maskPII(null, "ADMIN")).toBeNull();
    expect(maskPII(undefined, "ADMIN")).toBeNull();
    expect(maskPII("   ", "ADMIN")).toBe("");
    expect(maskPII(`  ${curp}  `, "ADMIN")).toBe(curp);
  });
});
