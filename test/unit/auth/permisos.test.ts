import { describe, expect, it } from "vitest";
import {
  esRolValido,
  normalizarRol,
  puedeAcceder,
  puedeEditar,
  puedeImportar,
  puedeGestionarUsuarios,
  puedeVerRevision,
  ROLES_USUARIO,
} from "../../../lib/auth/permisos";

describe("permisos por rol", () => {
  it("reconoce solo los cuatro roles definidos", () => {
    expect(ROLES_USUARIO).toEqual([
      "ADMIN",
      "CAPTURISTA",
      "AUDITOR",
      "LECTURA",
    ]);
    expect(esRolValido("ADMIN")).toBe(true);
    expect(esRolValido("admin")).toBe(false);
    expect(esRolValido("ROOT")).toBe(false);
    expect(normalizarRol("desconocido")).toBe("LECTURA");
  });

  it("solo ADMIN gestiona usuarios", () => {
    expect(puedeGestionarUsuarios("ADMIN")).toBe(true);
    expect(puedeGestionarUsuarios("CAPTURISTA")).toBe(false);
  });

  it("solo ADMIN y CAPTURISTA editan o importan", () => {
    expect(puedeEditar("ADMIN")).toBe(true);
    expect(puedeEditar("CAPTURISTA")).toBe(true);
    expect(puedeEditar("AUDITOR")).toBe(false);
    expect(puedeEditar("LECTURA")).toBe(false);

    expect(puedeImportar("AUDITOR")).toBe(false);
    expect(puedeImportar("LECTURA")).toBe(false);
  });

  it("AUDITOR consulta revisión pero LECTURA no", () => {
    expect(puedeVerRevision("AUDITOR")).toBe(true);
    expect(puedeVerRevision("LECTURA")).toBe(false);
  });

  it("aplica las reglas de ruta del ADR-005", () => {
    expect(puedeAcceder("ADMIN", "/importar")).toBe(true);
    expect(puedeAcceder("CAPTURISTA", "/importar")).toBe(true);
    expect(puedeAcceder("AUDITOR", "/importar")).toBe(false);
    expect(puedeAcceder("CAPTURISTA", "/nomina")).toBe(true);
    expect(puedeAcceder("AUDITOR", "/nomina")).toBe(false);
    expect(puedeAcceder("LECTURA", "/nomina/descargar")).toBe(false);
    expect(puedeAcceder("AUDITOR", "/revision")).toBe(true);
    expect(puedeAcceder("LECTURA", "/revision")).toBe(false);
    expect(puedeAcceder("LECTURA", "/empleados")).toBe(true);
    expect(puedeAcceder("LECTURA", "/")).toBe(true);
    expect(puedeAcceder("ADMIN", "/admin/usuarios")).toBe(true);
    expect(puedeAcceder("AUDITOR", "/admin/usuarios")).toBe(false);
    // El login y la página de aviso nunca se bloquean (evita bucles).
    expect(puedeAcceder("LECTURA", "/login")).toBe(true);
    expect(puedeAcceder("LECTURA", "/sin-acceso")).toBe(true);
  });
});
