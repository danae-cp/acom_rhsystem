/**
 * Diccionario canónico de mapeo de columnas (ADR-003).
 *
 * Mapea la "clave normalizada" de un encabezado (uppercase, sin acentos,
 * sin espacios ni puntuación) al campo canónico destino.
 *
 * Fuente de los sinónimos: encabezados reales observados en
 * `test/fixtures/` (LEON, COLIMA, GDL, TEPIC, VERACRUZ, GENERAL, HC ANAYA,
 * BD EMPLEADOS, CLAVES INTERBANCARIAS).
 *
 * Este módulo no depende de la base de datos: puede usarse desde componentes
 * cliente (wizard de importación).
 */

export const CAMPOS_CANONICOS = [
  "no_empleado_original",
  "nombre_completo",
  "apellido_paterno",
  "apellido_materno",
  "nombres",
  "nss",
  "rfc",
  "curp",
  "fecha_nacimiento",
  "sexo",
  "lugar_nacimiento",
  "cp",
  "cp_fiscal",
  "estado_civil",
  "estado",
  "municipio",
  "ciudad",
  "colonia",
  "calle",
  "domicilio",
  "puesto",
  "fecha_alta",
  "fecha_alta_megon",
  "fecha_alta_intela",
  "fecha_alta_anaya",
  "fecha_alta_vizcaya",
  "fecha_baja",
  "fecha_reingreso",
  "fecha_vencimiento",
  "fecha_movimiento",
  "fecha_modificacion_salario",
  "folio",
  "sdi",
  "sdi_idse",
  "nuevo_sdi",
  "cuenta",
  "clabe",
  "banco",
  "email",
  "telefono_principal",
  "telefono_emergencia",
  "contacto_emergencia",
  "parentesco",
  "plaza",
  "distrito",
  "tipo_operador",
  "identificacion_numero",
  "ffm",
  "contrato",
  "sueldo",
] as const;

export type CampoCanonico = (typeof CAMPOS_CANONICOS)[number];

export const SINONIMOS: Record<string, CampoCanonico> = {
  // No. Empleado original (código operativo de la fuente)
  USUARIO: "no_empleado_original",
  ESTATUS: "no_empleado_original",
  USUARIOESTATUS: "no_empleado_original",
  NOEMPLEADO: "no_empleado_original",

  // Nombre
  NOMBRECOMPLETO: "nombre_completo",
  NOMBRE: "nombre_completo",
  APELLIDOPATERNO: "apellido_paterno",
  APELLIDOMATERNO: "apellido_materno",
  NOMBRES: "nombres",

  // Identificadores
  NSS: "nss",
  RFC: "rfc",
  CURP: "curp",

  // Persona
  FECHADENACIMIENTO: "fecha_nacimiento",
  FECHANACIMIENTO: "fecha_nacimiento",
  SEXO: "sexo",
  LUGARDENACIMIENTO: "lugar_nacimiento",

  // Domicilio
  CODIGOPOSTAL: "cp",
  CP: "cp",
  CPCSF: "cp_fiscal",
  ESTADOCIVIL: "estado_civil",
  ESTADO: "estado",
  MUNICIPIO: "municipio",
  CIUDAD: "ciudad",
  COLONIA: "colonia",
  CALLE: "calle",
  DOMICILIO: "domicilio",

  // Relación laboral
  PUESTO: "puesto",
  FECHAALTA: "fecha_alta",
  FECHAINGRESO: "fecha_alta",
  FECHAINGRESOMEGON: "fecha_alta_megon",
  FECHAALTAINTELA: "fecha_alta_intela",
  FECHAALTAANAYA: "fecha_alta_anaya",
  FECHAALTAVIZCAYA: "fecha_alta_vizcaya",
  FECHAINGRESOVIZCAYA: "fecha_alta_vizcaya",
  FECHABAJA: "fecha_baja",
  FECHAREINGRESO: "fecha_reingreso",
  FECHAVENCIMIENTO: "fecha_vencimiento",
  FECHAMOVIMIENTO: "fecha_movimiento",
  FECHAMODIFICACIONDESALARIO: "fecha_modificacion_salario",
  FOLIO: "folio",
  SDI: "sdi",
  SDIIDSE: "sdi_idse",
  NUEVOSDI: "nuevo_sdi",

  // Bancarios
  // NOTA: en los archivos operativos "CUENTA BANCO" contiene la CLABE (18 díg).
  CUENTA: "cuenta",
  CUENTABANCO: "clabe",
  CLABE: "clabe",
  CLABEINTERBANCARIA: "clabe",
  CLAVEINTERBANCARIA: "clabe",
  BANCO: "banco",

  // Contacto
  CORREOELECTRONICO: "email",
  CORREOPERSONAL: "email",
  CORREO: "email",
  EMAIL: "email",
  TELEFONOPERSONAL: "telefono_principal",
  TELEFONO: "telefono_principal",
  CELULAR: "telefono_principal",
  TELEFONOEMERGENCIA: "telefono_emergencia",
  CONTACTOEMERGENCIA: "contacto_emergencia",
  PARENTESCO: "parentesco",

  // Contexto operativo
  PLAZA: "plaza",
  DISTRITO: "distrito",
  TIPO: "tipo_operador",
  LICENCIA: "identificacion_numero",
  FFM: "ffm",
  CONTRATO: "contrato",
  CONTRATOS: "contrato",
  SUELDO: "sueldo",
};

/** Campos obligatorios para importar (ADR-003): bloquean el Wizard si faltan. */
export const CAMPOS_OBLIGATORIOS: CampoCanonico[] = ["nombre_completo", "nss", "rfc", "curp"];

/**
 * Columnas que, en conjunto, satisfacen el nombre obligatorio. Un archivo puede
 * traer `NOMBRE COMPLETO` o las tres partes por separado; cualquiera de las
 * partes ya permite componer el nombre.
 */
const CAMPOS_NOMBRE: CampoCanonico[] = ["nombre_completo", "apellido_paterno", "apellido_materno", "nombres"];

/** Obligatorios que no aparecen en un mapeo (el wizard no permite continuar si hay alguno). */
export function faltantesObligatorios(mapeo: Record<number, CampoCanonico | null>): CampoCanonico[] {
  const presentes = new Set(Object.values(mapeo).filter((c): c is CampoCanonico => c !== null));

  const faltantes = CAMPOS_OBLIGATORIOS.filter(
    (campo) => campo !== "nombre_completo" && !presentes.has(campo),
  );
  if (!CAMPOS_NOMBRE.some((campo) => presentes.has(campo))) {
    faltantes.unshift("nombre_completo");
  }
  return faltantes;
}

/** Etiqueta legible para la UI (ej. `fecha_alta` -> `FECHA ALTA`). */
export function etiquetaCampo(campo: CampoCanonico): string {
  return campo.replaceAll("_", " ").toUpperCase();
}
