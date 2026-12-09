import { describe, expect, it } from "vitest";
import { hashPassword, verificarPassword } from "../../../lib/auth/password";

describe("hash de contraseñas (scrypt)", () => {
  it("verifica la contraseña correcta y rechaza la incorrecta", async () => {
    const hash = await hashPassword("ClaveSegura123");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(hash).not.toContain("ClaveSegura123");

    expect(await verificarPassword("ClaveSegura123", hash)).toBe(true);
    expect(await verificarPassword("ClaveSegura124", hash)).toBe(false);
  });

  it("genera un salt distinto en cada hash del mismo valor", async () => {
    const [a, b] = await Promise.all([hashPassword("mismaClave1"), hashPassword("mismaClave1")]);
    expect(a).not.toBe(b);
    expect(await verificarPassword("mismaClave1", a)).toBe(true);
    expect(await verificarPassword("mismaClave1", b)).toBe(true);
  });

  it("rechaza hashes malformados sin lanzar", async () => {
    expect(await verificarPassword("x", "")).toBe(false);
    expect(await verificarPassword("x", "bcrypt$abc")).toBe(false);
    expect(await verificarPassword("x", "scrypt$16384$8$1$$")).toBe(false);
  });
});
