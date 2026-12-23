import { describe, expect, it } from "vitest";
import {
  construirQuery,
  escaparLike,
  leerFiltros,
  totalPaginas,
} from "../../../lib/empleados/paginacion";

describe("leerFiltros", () => {
  it("normaliza y acepta filtros válidos", () => {
    expect(
      leerFiltros({ q: "  juan ", plaza: "COLIMA", estatus: "ACTIVO", pagina: "3" }),
    ).toEqual({ q: "juan", plaza: "COLIMA", estatus: "ACTIVO", pagina: 3 });
  });

  it("descarta estatus fuera del catálogo cerrado", () => {
    expect(leerFiltros({ estatus: "ACTIVO'; DROP TABLE" }).estatus).toBe("");
  });

  it("acepta los cuatro estatus editables del empleado", () => {
    for (const estatus of ["ACTIVO", "INACTIVO", "INCAPACIDAD", "VACACIONES"]) {
      expect(leerFiltros({ estatus }).estatus).toBe(estatus);
    }
    expect(leerFiltros({ estatus: "INCAPACITADO" }).estatus).toBe("");
  });

  it("descarta plazas con caracteres no permitidos", () => {
    expect(leerFiltros({ plaza: "colima" }).plaza).toBe("");
    expect(leerFiltros({ plaza: "A B" }).plaza).toBe("");
  });

  it("página inválida o no positiva vuelve a 1", () => {
    expect(leerFiltros({ pagina: "abc" }).pagina).toBe(1);
    expect(leerFiltros({ pagina: "-2" }).pagina).toBe(1);
    expect(leerFiltros({}).pagina).toBe(1);
  });

  it("usa el primer valor cuando el parámetro se repite", () => {
    expect(leerFiltros({ q: ["uno", "dos"] }).q).toBe("uno");
  });

  it("limita la longitud de la búsqueda", () => {
    expect(leerFiltros({ q: "x".repeat(200) }).q).toHaveLength(80);
  });
});

describe("escaparLike", () => {
  it("escapa comodines de LIKE y la barra invertida", () => {
    expect(escaparLike("50%_x\\")).toBe("50\\%\\_x\\\\");
  });
});

describe("construirQuery", () => {
  it("omite parámetros predeterminados", () => {
    expect(construirQuery({ q: "", plaza: "", estatus: "", pagina: 1 })).toBe("");
  });

  it("conserva filtros y página en orden estable", () => {
    expect(construirQuery({ estatus: "ACTIVO", pagina: 2 })).toBe("?estatus=ACTIVO&pagina=2");
    expect(construirQuery({ q: "a b", plaza: "LEON", pagina: 1 })).toBe("?q=a+b&plaza=LEON");
  });
});

describe("totalPaginas", () => {
  it("siempre devuelve al menos 1 página", () => {
    expect(totalPaginas(0)).toBe(1);
    expect(totalPaginas(25)).toBe(1);
    expect(totalPaginas(26)).toBe(2);
  });
});
