import type { EntradaEmpleado } from "../../../lib/nomina/tipos";

const AHORA = new Date("2026-12-07T00:00:00Z");

/**
 * Empleado "perfecto": todos los campos obligatorios presentes y válidos.
 * CURP/RFC/NSS/CLABE reales y válidos (verificados contra los fixtures).
 */
export function empleadoPerfecto(): EntradaEmpleado {
  return {
    persona: {
      id: "11111111-1111-1111-1111-111111111111",
      curp: "MAAA960510HCMRLL06",
      rfc: "MAAA9605108F2",
      nss: "52139600838",
      apellidoPaterno: "MARTINEZ",
      apellidoMaterno: "ALVAREZ",
      nombres: "ALEXIS JAIR",
      nombreCompleto: "MARTINEZ ALVAREZ ALEXIS JAIR",
      nombreNormalizado: "ALEXIS ALVAREZ JAIR MARTINEZ",
      fechaNacimiento: "1996-05-10",
      sexo: "H",
      lugarNacimiento: "COLIMA",
      estadoIdentidad: "CONFIRMADA",
      fusionadaEn: null,
      createdAt: AHORA,
      updatedAt: AHORA,
    },
    relacionesLaborales: [
      {
        id: "22222222-2222-2222-2222-222222222222",
        personaId: "11111111-1111-1111-1111-111111111111",
        contextoId: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
        plazaId: null,
        distritoId: null,
        noEmpleadoOriginal: "MEGE3COLT0149",
        noEmpleadoOficial: "115-00001",
        sdi: "450.00",
        sdiIdse: "450.00",
        puesto: "INSTALADOR",
        fechaAlta: "2021-10-01",
        fechaBaja: null,
        fechaReingreso: null,
        estatusOperativo: "ACTIVO",
        estatusEmpleado: "ACTIVO",
        folioAlta: null,
        fechaMovimientoAlta: null,
        fechaModificacionSalario: null,
        nuevoSdi: null,
        folioModificacion: null,
        fechaMovimientoModificacion: null,
        folioBaja: null,
        fechaMovimientoBaja: null,
        sdiActual: null,
        folioReingreso: null,
        fechaMovimientoReingreso: null,
        fuente: "megon_ingreso_cliente",
        createdAt: AHORA,
        updatedAt: AHORA,
      },
    ],
    domicilios: [
      {
        id: "33333333-3333-3333-3333-333333333333",
        personaId: "11111111-1111-1111-1111-111111111111",
        tipo: "PARTICULAR",
        calle: "MAR DE BEAUFORT",
        numeroExterior: "57",
        numeroInterior: null,
        colonia: "SAN VICENTE DEL MAR",
        codigoPostal: "28869",
        ciudad: "MANZANILLO",
        municipio: "MANZANILLO",
        estado: "COLIMA",
        createdAt: AHORA,
        updatedAt: AHORA,
      },
      {
        id: "44444444-4444-4444-4444-444444444444",
        personaId: "11111111-1111-1111-1111-111111111111",
        tipo: "FISCAL",
        calle: null,
        numeroExterior: null,
        numeroInterior: null,
        colonia: null,
        codigoPostal: "28869",
        ciudad: null,
        municipio: null,
        estado: null,
        createdAt: AHORA,
        updatedAt: AHORA,
      },
    ],
    datosBancarios: {
      id: "55555555-5555-5555-5555-555555555555",
      personaId: "11111111-1111-1111-1111-111111111111",
      banco: "BANCO AZTECA",
      clabe: "127180016902079421",
      cuenta: "127180016902079421",
      createdAt: AHORA,
      updatedAt: AHORA,
    },
    datosContacto: {
      id: "66666666-6666-6666-6666-666666666666",
      personaId: "11111111-1111-1111-1111-111111111111",
      telefonoPrincipal: "3121981313",
      telefonoSecundario: null,
      email: "alexisjair492@gmail.com",
      emailSecundario: null,
      createdAt: AHORA,
      updatedAt: AHORA,
    },
    identificaciones: [],
    movimientosImss: [],
    contextosPorId: { "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa": "anaya_intela" },
  };
}

/**
 * Empleado con errores: CURP inválida (dígito verificador), RFC inválido
 * (formato) y CLABE inválida (dígito de control). Todo lo demás es válido.
 */
export function empleadoConErrores(): EntradaEmpleado {
  const base = empleadoPerfecto();
  return {
    ...base,
    persona: {
      ...base.persona,
      id: "77777777-7777-7777-7777-777777777777",
      curp: "RIAM861006HCMCGN05", // dígito verificador inválido (real)
      rfc: "MEQ1950916HM2", // formato inválido (real)
      nss: "55089102903",
      apellidoPaterno: "RODRIGUEZ",
      apellidoMaterno: "HERNANDEZ",
      nombres: "JUAN JOSE",
      nombreCompleto: "RODRIGUEZ HERNANDEZ JUAN JOSE",
    },
    relacionesLaborales: base.relacionesLaborales.map((r) => ({
      ...r,
      id: "88888888-8888-8888-8888-888888888888",
      personaId: "77777777-7777-7777-7777-777777777777",
      contextoId: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
      noEmpleadoOriginal: "MEGE3LEOT0515",
      noEmpleadoOficial: "112-00002",
    })),
    contextosPorId: { "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb": "megon" },
    datosBancarios: {
      ...base.datosBancarios!,
      personaId: "77777777-7777-7777-7777-777777777777",
      clabe: "012560015596926150", // dígito de control inválido (real)
      cuenta: "012560015596926150",
    },
  };
}

/** Empleado con campos obligatorios faltantes (sin NSS y sin SDI IDSE). */
export function empleadoIncompleto(): EntradaEmpleado {
  const base = empleadoPerfecto();
  return {
    ...base,
    persona: { ...base.persona, nss: null },
    relacionesLaborales: base.relacionesLaborales.map((r) => ({ ...r, sdiIdse: null })),
  };
}
