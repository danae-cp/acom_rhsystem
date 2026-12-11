import { describe, expect, it } from "vitest";
import type { HojaLeida } from "../../../lib/importacion/parser-xlsx";
import {
  construirFilaSaneada,
  dividirNombreCompleto,
  fechaAltaMasAntigua,
  normalizarMonto,
  normalizarNombre,
} from "../../../lib/importacion/promotor";

/** Hoja sintética con los encabezados reales de la hoja COLIMA. */
const HOJA_COLIMA: HojaLeida = {
  nombre: "COLIMA",
  encabezados: [
    "NOMBRE COMPLETO",
    "USUARIO",
    "FECHA ALTA",
    "CUENTA BANCO",
    "NSS",
    "RFC",
    "CURP",
    "CALLE",
    "COLONIA",
    "MUNICIPIO",
    "ESTADO",
    "CODIGO POSTAL",
    "PUESTO",
    "TELEFONO PERSONAL",
    "CORREO PERSONAL",
    "FECHA VENCIMIENTO",
  ],
  filas: [],
};

const FILA_COLIMA = [
  "MARTINEZ ALVAREZ ALEXIS JAIR",
  "MEGE3COLT0149",
  "01/10/2021",
  "127180016902079421",
  "52139600838",
  "MAAA9605108F2",
  "MAAA960510HCMRLL06",
  "MAR DE BEAUFORT 57",
  "SAN VICENTE DEL MAR",
  "MANZANILLO",
  "COLIMA",
  "28869",
  "INSTALADOR",
  "312 198 1313",
  "alexisjair492@gmail.com",
  "01-203220",
];

describe("dividirNombreCompleto", () => {
  it("separa dos apellidos + nombres", () => {
    expect(dividirNombreCompleto("MARTINEZ ALVAREZ ALEXIS JAIR")).toEqual({
      apellidoPaterno: "MARTINEZ",
      apellidoMaterno: "ALVAREZ",
      nombres: "ALEXIS JAIR",
    });
  });

  it("absorbe partículas en los apellidos", () => {
    expect(dividirNombreCompleto("DE LA CRUZ HERNANDEZ JUAN")).toEqual({
      apellidoPaterno: "DE LA CRUZ",
      apellidoMaterno: "HERNANDEZ",
      nombres: "JUAN",
    });
  });

  it("maneja nombres incompletos", () => {
    expect(dividirNombreCompleto("JUAN PEREZ")).toEqual({
      apellidoPaterno: "JUAN",
      apellidoMaterno: null,
      nombres: "PEREZ",
    });
    expect(dividirNombreCompleto("ANA")).toEqual({
      apellidoPaterno: null,
      apellidoMaterno: null,
      nombres: "ANA",
    });
  });
});

describe("normalizarNombre / normalizarMonto", () => {
  it("ordena los tokens del nombre para comparación de identidad", () => {
    expect(normalizarNombre("Martínez Álvarez Alexis Jair")).toBe(
      "ALEXIS ALVAREZ JAIR MARTINEZ",
    );
  });

  it("normaliza montos a 4 decimales", () => {
    expect(normalizarMonto("$1,234.5")).toBe("1234.5000");
    expect(normalizarMonto("450")).toBe("450.0000");
    expect(normalizarMonto("abc")).toBeNull();
    expect(normalizarMonto(null)).toBeNull();
  });
});

describe("construirFilaSaneada", () => {
  it("sanea la fila real de COLIMA sin errores y deriva la fecha de la CURP", () => {
    const fila = construirFilaSaneada(HOJA_COLIMA, FILA_COLIMA, {
      filaOrigen: 2,
      datosLaborales: { sdi: "450.00", sdiIdse: "450.00" },
    });

    expect(fila.errores).toEqual([]);
    expect(fila.curp).toBe("MAAA960510HCMRLL06");
    expect(fila.rfc).toBe("MAAA9605108F2");
    expect(fila.nss).toBe("52139600838");
    expect(fila.noEmpleadoOriginal).toBe("MEGE3COLT0149");
    expect(fila.apellidoPaterno).toBe("MARTINEZ");
    expect(fila.apellidoMaterno).toBe("ALVAREZ");
    expect(fila.nombres).toBe("ALEXIS JAIR");
    expect(fila.nombreCompleto).toBe("MARTINEZ ALVAREZ ALEXIS JAIR");
    expect(fila.fechaNacimiento).toBe("1996-05-10");
    expect(fila.advertencias).toContain("fecha_nacimiento:derivada_de_curp");
    expect(fila.sexo).toBe("H");
    expect(fila.domicilio?.codigoPostal).toBe("28869");
    expect(fila.domicilio?.calle).toBe("MAR DE BEAUFORT 57");
    expect(fila.datosBancarios?.clabe).toBe("127180016902079421");
    expect(fila.datosBancarios?.cuenta).toBe("127180016902079421");
    expect(fila.datosContacto?.telefonoPrincipal).toBe("3121981313");
    expect(fila.datosContacto?.email).toBe("alexisjair492@gmail.com");
    expect(fila.datosLaborales.sdi).toBe("450.0000");
    expect(fila.datosLaborales.fechaAlta).toBe("2021-10-01");
    expect(fila.datosLaborales.estatusOperativo).toBe("ACTIVO");
  });

  it("separa los códigos de empleado de la columna ESTATUS", () => {
    const hoja: HojaLeida = {
      nombre: "GENERAL",
      encabezados: ["NOMBRE COMPLETO", "ESTATUS", "CURP", "RFC", "NSS"],
      filas: [],
    };
    const fila = construirFilaSaneada(hoja, [
      "PEREZ LOPEZ ANA",
      "MEGM4OCCT0102 //MEGE3COLT0181",
      "MAAA960510HCMRLL06",
      "MAAA9605108F2",
      "52139600838",
    ]);

    expect(fila.errores).toEqual([]);
    expect(fila.codigosEmpleado).toEqual(["MEGM4OCCT0102", "MEGE3COLT0181"]);
    expect(fila.noEmpleadoOriginal).toBe("MEGM4OCCT0102");
  });

  it("marca errores bloqueantes de CURP/RFC inválidos", () => {
    const hoja: HojaLeida = {
      nombre: "X",
      encabezados: ["NOMBRE COMPLETO", "CURP", "RFC", "NSS", "CUENTA BANCO"],
      filas: [],
    };
    const fila = construirFilaSaneada(hoja, [
      "RODRIGUEZ HERNANDEZ JUAN JOSE",
      "RIAM861006HCMCGN05",
      "MEQ1950916HM2",
      "55089102903",
      "012560015596926150",
    ]);

    const errores = fila.errores.join(" ");
    expect(errores).toContain("curp:");
    expect(errores).toContain("rfc:");
  });

  it("una CLABE inválida no bloquea la fila: se descarta con advertencia", () => {
    const hoja: HojaLeida = {
      nombre: "X",
      encabezados: ["NOMBRE COMPLETO", "CURP", "RFC", "NSS", "CUENTA BANCO"],
      filas: [],
    };
    const fila = construirFilaSaneada(hoja, [
      "MARTINEZ ALVAREZ ALEXIS JAIR",
      "MAAA960510HCMRLL06",
      "MAAA9605108F2",
      "52139600838",
      "012560015596926150",
    ]);

    expect(fila.errores).toEqual([]);
    expect(fila.advertencias).toContain("clabe:clabe_digito_control_invalido");
    expect(fila.datosBancarios).toBeNull();
  });

  it("usa el mapeo confirmado por el usuario en lugar del detectado", () => {
    const hoja: HojaLeida = {
      nombre: "X",
      encabezados: ["NOMBRE COMPLETO", "CURP", "RFC", "NSS", "CUENTA BANCO"],
      filas: [],
    };
    // El usuario decide que "CUENTA BANCO" es la cuenta (no la CLABE).
    const fila = construirFilaSaneada(
      hoja,
      [
        "MARTINEZ ALVAREZ ALEXIS JAIR",
        "MAAA960510HCMRLL06",
        "MAAA9605108F2",
        "52139600838",
        "1234567890",
      ],
      {
        mapeo: {
          0: "nombre_completo",
          1: "curp",
          2: "rfc",
          3: "nss",
          4: "cuenta",
        },
      },
    );

    expect(fila.errores).toEqual([]);
    expect(fila.datosBancarios?.cuenta).toBe("1234567890");
    expect(fila.datosBancarios?.clabe).toBeNull();
  });

  it("no bloquea por un CP inválido (solo lo omite y advierte)", () => {
    const fila = construirFilaSaneada(HOJA_COLIMA, [
      ...FILA_COLIMA.slice(0, 11),
      "123", // CP inválido
      ...FILA_COLIMA.slice(12),
    ]);

    expect(fila.errores).toEqual([]);
    expect(fila.domicilio?.codigoPostal).toBeNull();
    expect(fila.advertencias.join(" ")).toContain("cp:cp_longitud_invalida");
  });

  it("exige CURP o RFC + fecha de nacimiento como llave de identidad", () => {
    const hoja: HojaLeida = {
      nombre: "X",
      encabezados: ["NOMBRE COMPLETO", "NSS"],
      filas: [],
    };
    const fila = construirFilaSaneada(hoja, ["PEREZ LOPEZ ANA", "52139600838"]);
    expect(fila.errores.join(" ")).toContain("identidad:sin_llave");
  });
});

describe("antigüedad real (regla de oro)", () => {
  it("elige la más antigua entre Megon, Intela y Anaya; Vizcaya no participa", () => {
    const hoja: HojaLeida = {
      nombre: "PAGADORAS",
      encabezados: [
        "NOMBRE COMPLETO",
        "USUARIO",
        "NSS",
        "RFC",
        "CURP",
        "FECHA ALTA",
        "FECHA ALTA MEGON",
        "FECHA ALTA INTELA",
        "FECHA ALTA ANAYA",
        "FECHA ALTA VIZCAYA",
      ],
      filas: [],
    };
    const fila = construirFilaSaneada(hoja, [
      "MARTINEZ ALVAREZ ALEXIS JAIR",
      "MEGE3COLT0149",
      "52139600838",
      "MAAA9605108F2",
      "MAAA960510HCMRLL06",
      "01/10/2024", // pagadora actual (Anaya)
      "15/03/2019", // Megon
      "01/06/2021", // Intela
      "20/11/2018", // Anaya histórica
      "05/02/2017", // Vizcaya: se captura, pero no participa en la regla final
    ]);

    expect(fila.errores).toEqual([]);
    expect(fila.datosLaborales.fechaAlta).toBe("2018-11-20");
  });

  it("usa la fecha genérica solo como respaldo sin fechas de esas pagadoras", () => {
    const hoja: HojaLeida = {
      nombre: "RESPALDO",
      encabezados: [
        "NOMBRE COMPLETO",
        "CURP",
        "RFC",
        "NSS",
        "FECHA ALTA",
        "FECHA ALTA VIZCAYA",
      ],
      filas: [],
    };
    const fila = construirFilaSaneada(hoja, [
      "MARTINEZ ALVAREZ ALEXIS JAIR",
      "MAAA960510HCMRLL06",
      "MAAA9605108F2",
      "52139600838",
      "01/10/2021",
      "05/02/2017",
    ]);

    expect(fila.datosLaborales.fechaAlta).toBe("2021-10-01");
  });

  it("ignora fechas inválidas y toma la más antigua válida", () => {
    expect(
      fechaAltaMasAntigua(["NO ES FECHA", "2020-05-01", "2018-01-15"]),
    ).toBe("2018-01-15");
    expect(fechaAltaMasAntigua([null, undefined, ""])).toBeNull();
  });
});
