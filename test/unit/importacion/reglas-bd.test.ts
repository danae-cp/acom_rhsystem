import { describe, expect, it } from "vitest";
import { plazaDesdeTexto } from "../../../lib/importacion/plazas";
import type { HojaLeida } from "../../../lib/importacion/parser-xlsx";
import { construirFilaSaneada } from "../../../lib/importacion/promotor";
import { parsearFecha } from "../../../lib/importacion/saneamiento/fechas";
import { normalizarNoEmpleadoOficial } from "../../../lib/nomina/no-empleado-oficial";
import {
  aplicarSdiPorDefecto,
  filasDeHoja,
  marcarSinNoEmpleado,
  analizarColumnas,
  mapeoDesdeAnalisis,
} from "../../../lib/importacion/servicio";

const ENCABEZADOS = [
  "NOMBRE COMPLETO",
  "NO. EMPLEADO",
  "CURP",
  "RFC",
  "NSS",
  "FECHA ALTA",
  "FECHA ALTA INTELA",
  "FECHA BAJA",
  "FFM",
  "CIUDAD",
  "DISTRITO",
  "ESTATUS",
];

const HOJA: HojaLeida = { nombre: "BD", encabezados: ENCABEZADOS, filas: [] };
const MAAA = [
  "MARTINEZ ALVAREZ ALEXIS JAIR",
  "",
  "MAAA960510HCMRLL06",
  "MAAA9605108F2",
  "52139600838",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
];

function fila(sobrescribir: Partial<Record<string, string>>): string[] {
  const base = [...MAAA];
  for (const [encabezado, valor] of Object.entries(sobrescribir)) {
    base[ENCABEZADOS.indexOf(encabezado)] = valor ?? "";
  }
  return base;
}

describe("No. empleado oficial en el archivo", () => {
  it("un número oficial se guarda como oficial y no como código original", () => {
    const f = construirFilaSaneada(HOJA, fila({ "NO. EMPLEADO": "115-00002" }));
    expect(f.noEmpleadoOficial).toBe("115-00002");
    expect(f.noEmpleadoOriginal).toBeNull();
    expect(f.errores).toEqual([]);
  });

  it("normaliza el estado con cero a la izquierda (207-00001 -> 27-00001)", () => {
    expect(normalizarNoEmpleadoOficial("207-00001")).toBe("27-00001");
    expect(normalizarNoEmpleadoOficial("109-00019")).toBe("19-00019");
    expect(normalizarNoEmpleadoOficial("MEGE3COLT0149")).toBeNull();
  });

  it("un código original (no oficial) sigue tratándose como código de la fuente", () => {
    const f = construirFilaSaneada(
      HOJA,
      fila({ "NO. EMPLEADO": "MEGE3COLT0149" }),
    );
    expect(f.noEmpleadoOficial).toBeNull();
    expect(f.noEmpleadoOriginal).toBe("MEGE3COLT0149");
  });
});

describe("antigüedad (fecha de alta)", () => {
  it("toma la fecha histórica más antigua, no la pagadora actual", () => {
    const f = construirFilaSaneada(
      HOJA,
      fila({ "FECHA ALTA": "01/10/2025", "FECHA ALTA INTELA": "15/03/2019" }),
    );
    expect(f.datosLaborales.fechaAlta).toBe("2019-03-15");
  });

  it("la fecha genérica no desplaza una fecha histórica de pagadora", () => {
    const f = construirFilaSaneada(
      HOJA,
      fila({ "FECHA ALTA": "15/03/2018", "FECHA ALTA INTELA": "01/10/2025" }),
    );
    expect(f.datosLaborales.fechaAlta).toBe("2025-10-01");
  });
});

describe("estatus operativo", () => {
  it("sin fecha de baja es ACTIVO", () => {
    expect(
      construirFilaSaneada(HOJA, fila({})).datosLaborales.estatusOperativo,
    ).toBe("ACTIVO");
  });

  it("con fecha de baja es BAJA", () => {
    const f = construirFilaSaneada(HOJA, fila({ "FECHA BAJA": "09/10/2023" }));
    expect(f.datosLaborales.estatusOperativo).toBe("BAJA");
    expect(f.datosLaborales.fechaBaja).toBe("2023-10-09");
  });

  it("la fecha de baja con hora de Excel se acepta", () => {
    const f = construirFilaSaneada(
      HOJA,
      fila({ "FECHA BAJA": "9/10/2023 12:00 AM" }),
    );
    expect(f.errores).toEqual([]);
    expect(f.datosLaborales.estatusOperativo).toBe("BAJA");
  });

  it("FFM se usa como fecha de baja cuando no hay FECHA BAJA", () => {
    const f = construirFilaSaneada(HOJA, fila({ FFM: "4/8/2023" }));
    expect(f.datosLaborales.fechaBaja).toBe("2023-08-04");
    expect(f.datosLaborales.estatusOperativo).toBe("BAJA");
  });

  it("un FFM que no es fecha no bloquea la fila", () => {
    const f = construirFilaSaneada(HOJA, fila({ FFM: "PENDIENTE DE REVISAR" }));
    expect(f.errores).toEqual([]);
    expect(f.datosLaborales.fechaBaja).toBeNull();
  });

  it("un estatus escrito en el archivo (ESPERA BAJA) gana sobre la fecha de baja", () => {
    const f = construirFilaSaneada(
      HOJA,
      fila({ ESTATUS: "ESPERA BAJA", "FECHA BAJA": "09/10/2023" }),
    );
    expect(f.datosLaborales.estatusOperativo).toBe("ESPERA_BAJA");
  });
});

describe("nombre obligatorio", () => {
  it("una fila sin nombre se bloquea (p. ej. la leyenda de formato de la hoja BD)", () => {
    const f = construirFilaSaneada(HOJA, fila({ "NOMBRE COMPLETO": "" }));
    expect(f.errores).toContain("nombre:sin_nombre");
  });
});

describe("plaza y distrito", () => {
  it("la plaza sale de CIUDAD cuando no hay columna PLAZA", () => {
    expect(
      construirFilaSaneada(HOJA, fila({ CIUDAD: "VERACRUZ" })).plazaCodigo,
    ).toBe("VER");
    expect(
      construirFilaSaneada(HOJA, fila({ CIUDAD: "LEÓN" })).plazaCodigo,
    ).toBe("LEON");
  });

  it("el distrito se normaliza a código (LOPEZ MATEOS -> LOPEZ_MATEOS)", () => {
    expect(
      construirFilaSaneada(HOJA, fila({ DISTRITO: "LOPEZ MATEOS" }))
        .distritoCodigo,
    ).toBe("LOPEZ_MATEOS");
  });

  it("plazaDesdeTexto reconoce las plazas y sus variantes", () => {
    expect(plazaDesdeTexto("Guadalajara")).toBe("GDL");
    expect(plazaDesdeTexto("VERACRUZ")).toBe("VER");
    expect(plazaDesdeTexto("BD")).toBeNull();
    expect(plazaDesdeTexto(null)).toBeNull();
  });
});

describe("nombre en una sola columna rotulada APELLIDO PATERNO", () => {
  const ENCABEZADOS_NOMBRE = [
    "APELLIDO PATERNO",
    "APELLIDO MATERNO",
    "NOMBRE (S)",
    "CURP",
    "RFC",
    "NSS",
  ];
  const HOJA_NOMBRE: HojaLeida = {
    nombre: "BD",
    encabezados: ENCABEZADOS_NOMBRE,
    filas: [],
  };

  it("separa el nombre completo cuando no hay más partes", () => {
    const f = construirFilaSaneada(HOJA_NOMBRE, [
      "MARTINEZ ALVAREZ ALEXIS JAIR",
      "",
      "",
      "MAAA960510HCMRLL06",
      "MAAA9605108F2",
      "52139600838",
    ]);
    expect(f.apellidoPaterno).toBe("MARTINEZ");
    expect(f.apellidoMaterno).toBe("ALVAREZ");
    expect(f.nombres).toBe("ALEXIS JAIR");
    expect(f.nombreCompleto).toBe("MARTINEZ ALVAREZ ALEXIS JAIR");
    expect(f.errores).toEqual([]);
  });

  it("respeta las partes cuando sí vienen separadas", () => {
    const f = construirFilaSaneada(HOJA_NOMBRE, [
      "MARTINEZ",
      "ALVAREZ",
      "ALEXIS JAIR",
      "MAAA960510HCMRLL06",
      "MAAA9605108F2",
      "52139600838",
    ]);
    expect(f.apellidoPaterno).toBe("MARTINEZ");
    expect(f.apellidoMaterno).toBe("ALVAREZ");
    expect(f.nombres).toBe("ALEXIS JAIR");
    expect(f.nombreCompleto).toBe("MARTINEZ ALVAREZ ALEXIS JAIR");
  });
});

describe("fechas con hora de Excel", () => {
  it("una hora sin fecha es un valor vacío, no un error", () => {
    const r = parsearFecha("12:00 AM");
    expect(r.valido).toBe(true);
    expect(r.valor).toBeNull();
  });
});

describe("reglas del lote (SDI por defecto y No. empleado)", () => {
  const hoja: HojaLeida = {
    nombre: "BD",
    encabezados: ENCABEZADOS,
    filas: [
      fila({ "NO. EMPLEADO": "115-00002" }),
      fila({ "NOMBRE COMPLETO": "" }),
      fila({ "SDI IDSE": "" }),
    ],
  };
  const mapeoBase = mapeoDesdeAnalisis(analizarColumnas(ENCABEZADOS));

  it("el SDI por defecto rellena solo las filas que no traen SDI", () => {
    const filas = filasDeHoja(hoja, mapeoBase);
    aplicarSdiPorDefecto(filas, "450.00");
    expect(filas[0].fila.datosLaborales.sdi).toBe("450.0000");
    expect(filas[0].fila.datosLaborales.sdiIdse).toBe("450.0000");
  });

  it("sin SDI por defecto no se modifica nada", () => {
    const filas = filasDeHoja(hoja, mapeoBase);
    aplicarSdiPorDefecto(filas, null);
    expect(filas[0].fila.datosLaborales.sdi).toBeNull();
  });

  it("marca advertencia en filas sin No. oficial y sin plaza para generarlo", () => {
    const filas = filasDeHoja(hoja, mapeoBase);
    marcarSinNoEmpleado(filas, null);
    const sinPlaza = filas[2].fila;
    expect(sinPlaza.advertencias).toContain(
      "no_empleado:sin_plaza_para_generar",
    );
    expect(filas[0].fila.advertencias).not.toContain(
      "no_empleado:sin_plaza_para_generar",
    );
  });

  it("con plaza del wizard no hay advertencia de No. oficial", () => {
    const filas = filasDeHoja(hoja, mapeoBase);
    marcarSinNoEmpleado(filas, "COLIMA");
    expect(filas[2].fila.advertencias).not.toContain(
      "no_empleado:sin_plaza_para_generar",
    );
  });
});
