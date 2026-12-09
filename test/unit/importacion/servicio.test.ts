import { describe, expect, it } from "vitest";
import { faltantesObligatorios } from "../../../lib/importacion/diccionario-canonico";
import type { HojaLeida } from "../../../lib/importacion/parser-xlsx";
import {
  analizarColumnas,
  clasificarFila,
  contarRegistros,
  filasDeHoja,
  mapeoDesdeAnalisis,
} from "../../../lib/importacion/servicio";
import { configImportacionSchema } from "../../../lib/importacion/esquemas";
import { construirFilaSaneada } from "../../../lib/importacion/promotor";

const HOJA: HojaLeida = {
  nombre: "COLIMA",
  encabezados: ["NOMBRE COMPLETO", "USUARIO", "CUENTA BANCO", "NSS", "RFC", "CURP", "CODIGO POSTAL"],
  filas: [
    ["MARTINEZ ALVAREZ ALEXIS JAIR", "MEGE3COLT0149", "127180016902079421", "52139600838", "MAAA9605108F2", "MAAA960510HCMRLL06", "28869"],
    ["", "", "", "", "", "", ""],
    ["RODRIGUEZ HERNANDEZ JUAN JOSE", "MEGE3LEOT0515", "", "55089102903", "MEQ1950916HM2", "RIAM861006HCMCGN05", "28869"],
  ],
};

describe("análisis de hojas", () => {
  it("detecta el mapeo por sinónimos y lo convierte en mapeo editable", () => {
    const columnas = analizarColumnas(HOJA.encabezados);
    const mapeo = mapeoDesdeAnalisis(columnas);
    expect(mapeo[0]).toBe("nombre_completo");
    expect(mapeo[2]).toBe("clabe");
    expect(faltantesObligatorios(mapeo)).toEqual([]);
  });

  it("reporta obligatorios faltantes (ADR-003) cuando la hoja no los tiene", () => {
    const mapeo = { 0: "nombre_completo", 1: "no_empleado_original" } as const;
    expect(faltantesObligatorios({ ...mapeo })).toEqual(["nss", "rfc", "curp"]);
  });

  it("el nombre obligatorio se satisface con las partes por separado", () => {
    const mapeo = {
      0: "apellido_paterno",
      1: "apellido_materno",
      2: "nombres",
      3: "nss",
      4: "rfc",
      5: "curp",
    } as const;
    expect(faltantesObligatorios({ ...mapeo })).toEqual([]);
    const sinNombre = { 3: "nss", 4: "rfc", 5: "curp" } as const;
    expect(faltantesObligatorios({ ...sinNombre })).toEqual(["nombre_completo"]);
  });

  it("cuenta solo registros con datos", () => {
    expect(contarRegistros(HOJA)).toBe(2);
  });
});

describe("filasDeHoja", () => {
  it("omite filas vacías y numera los registros reales", () => {
    const mapeo = mapeoDesdeAnalisis(analizarColumnas(HOJA.encabezados));
    const filas = filasDeHoja(HOJA, mapeo);
    expect(filas.map((f) => f.registro)).toEqual([1, 2]);
    expect(filas[0].fila.noEmpleadoOriginal).toBe("MEGE3COLT0149");
  });

  it("respeta el mapeo editado por el usuario", () => {
    const mapeo = mapeoDesdeAnalisis(analizarColumnas(HOJA.encabezados));
    mapeo[2] = "cuenta"; // el usuario decide que es cuenta, no CLABE
    const [primera] = filasDeHoja(HOJA, mapeo);
    expect(primera.fila.datosBancarios?.cuenta).toBe("127180016902079421");
    expect(primera.fila.datosBancarios?.clabe).toBeNull();
  });
});

describe("clasificarFila", () => {
  const base = (valores: string[]) =>
    construirFilaSaneada(HOJA, valores, {
      mapeo: mapeoDesdeAnalisis(analizarColumnas(HOJA.encabezados)),
    });

  it("una fila válida con CP existente es OK", () => {
    const fila = base(HOJA.filas[0]);
    expect(clasificarFila(fila, new Set(["28869"]))).toEqual({ estado: "OK", mensajes: [] });
  });

  it("una CURP inválida es ERROR y la fila no se importa", () => {
    const fila = base(HOJA.filas[2]);
    const r = clasificarFila(fila, new Set(["28869"]));
    expect(r.estado).toBe("ERROR");
    expect(r.mensajes.join(" ")).toContain("curp:");
  });

  it("un CP que no existe en SEPOMEX es ADVERTENCIA", () => {
    const fila = base(HOJA.filas[0]);
    const r = clasificarFila(fila, new Set(["01000"]));
    expect(r.estado).toBe("ADVERTENCIA");
    expect(r.mensajes).toContain("cp:no_existe_en_sepomex (28869)");
  });

  it("sin catálogo SEPOMEX cargado no se valida el CP", () => {
    const fila = base(HOJA.filas[0]);
    expect(clasificarFila(fila, null).estado).toBe("OK");
  });
});

describe("configImportacionSchema", () => {
  it("acepta una configuración válida", () => {
    const r = configImportacionSchema.safeParse({
      hoja: "COLIMA",
      mapeo: { "0": "nombre_completo", "1": null },
      pagadora: "MEGON",
      plaza: "COLIMA",
      sdiPorDefecto: "450.00",
      linea: 1,
    });
    expect(r.success).toBe(true);
  });

  it("rechaza campos canónicos inventados y códigos fuera de formato", () => {
    expect(
      configImportacionSchema.safeParse({ hoja: "X", mapeo: { "0": "tabla_inventada" }, pagadora: "MEGON", plaza: null })
        .success,
    ).toBe(false);
    expect(
      configImportacionSchema.safeParse({ hoja: "X", mapeo: {}, pagadora: "megon; DROP", plaza: null }).success,
    ).toBe(false);
    expect(
      configImportacionSchema.safeParse({ hoja: "X", mapeo: { abc: "curp" }, pagadora: "MEGON", plaza: null }).success,
    ).toBe(false);
  });
});
