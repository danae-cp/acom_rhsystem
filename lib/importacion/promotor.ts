import { and, eq, isNull } from "drizzle-orm";
import * as schema from "../db/schema";
import type { Ejecutor } from "../db/ejecutor";
import type { CampoCanonico } from "./diccionario-canonico";
import { mapearColumnas } from "./mapeador";
import { plazaDesdeTexto } from "./plazas";
import { mapearEstatusEmpleado } from "../nomina/estatus-empleado";
import { MOTIVO_ESTATUS_INICIAL } from "../nomina/historial-estatus";
import { normalizarNoEmpleadoOficial } from "../nomina/no-empleado-oficial";
import type { HojaLeida } from "./parser-xlsx";
import {
  parsearFecha,
  procesarEstatus,
  sanitizarCLABE,
  sanitizarCP,
  sanitizarCURP,
  sanitizarNSS,
  sanitizarRFC,
} from "./saneamiento";
import type { ResultadoSaneamiento } from "./tipos";
import { aString, limpiarIdentificadorNumero, normalizarTexto } from "./util";

/**
 * ============================================================================
 * PROMOTOR (Fase 3.5): datos saneados -> tablas relacionales
 * ============================================================================
 * - Toma una fila ya saneada (o la construye desde una hoja XLSX + mapeo).
 * - Hace UPSERT de persona (CURP como llave; fallback RFC+fecha / NSS+nombre).
 * - Hace UPSERT de relación laboral, domicilio, datos bancarios y contacto.
 * - Todo ocurre dentro de `dbTransaccional.transaction`: si falla cualquier
 *   insert/update, no queda una persona a medias.
 */

// ---------------------------------------------------------------------------
// Tipos de entrada / salida
// ---------------------------------------------------------------------------

export interface DomicilioSaneado {
  calle: string | null;
  numeroExterior: string | null;
  numeroInterior: string | null;
  colonia: string | null;
  codigoPostal: string | null;
  ciudad: string | null;
  municipio: string | null;
  estado: string | null;
}

export interface DatosBancariosSaneados {
  banco: string | null;
  clabe: string | null;
  cuenta: string | null;
}

export interface DatosContactoSaneados {
  telefonoPrincipal: string | null;
  telefonoSecundario: string | null;
  email: string | null;
  emailSecundario: string | null;
}

export interface DatosLaboralesSaneados {
  sdi: string | null;
  sdiIdse: string | null;
  puesto: string | null;
  fechaAlta: string | null;
  fechaBaja: string | null;
  fechaReingreso: string | null;
  estatusOperativo: string;
  folioAlta: string | null;
  fechaMovimientoAlta: string | null;
  fechaModificacionSalario: string | null;
  nuevoSdi: string | null;
  folioModificacion: string | null;
  fechaMovimientoModificacion: string | null;
  folioBaja: string | null;
  fechaMovimientoBaja: string | null;
  sdiActual: string | null;
  folioReingreso: string | null;
  fechaMovimientoReingreso: string | null;
}

/** Datos que no vienen en la plantilla y captura la aplicación (nómina). */
export interface DatosLaboralesImportados {
  sdi?: string | number | null;
  sdiIdse?: string | number | null;
  puesto?: string | null;
  fechaAlta?: string | null;
  fechaBaja?: string | null;
  fechaReingreso?: string | null;
  estatusOperativo?: string | null;
  folioAlta?: string | null;
  fechaMovimientoAlta?: string | null;
  fechaModificacionSalario?: string | null;
  nuevoSdi?: string | number | null;
  folioModificacion?: string | null;
  fechaMovimientoModificacion?: string | null;
  folioBaja?: string | null;
  fechaMovimientoBaja?: string | null;
  sdiActual?: string | number | null;
  folioReingreso?: string | null;
  fechaMovimientoReingreso?: string | null;
}

/** Fila lista para persistir. `errores` bloquea la promoción. */
export interface FilaSaneada {
  filaOrigen: number;
  noEmpleadoOriginal: string | null;
  /** No. empleado oficial ya presente en el archivo (ej. 115-00002). */
  noEmpleadoOficial: string | null;
  /** Plaza resuelta desde las columnas PLAZA o CIUDAD. */
  plazaCodigo: string | null;
  /** Distrito tal como viene en la columna DISTRITO (código normalizado). */
  distritoCodigo: string | null;
  codigosEmpleado: string[];
  nombreCompleto: string | null;
  nombreNormalizado: string | null;
  apellidoPaterno: string | null;
  apellidoMaterno: string | null;
  nombres: string | null;
  curp: string | null;
  rfc: string | null;
  nss: string | null;
  fechaNacimiento: string | null;
  sexo: string | null;
  lugarNacimiento: string | null;
  domicilio: DomicilioSaneado | null;
  datosBancarios: DatosBancariosSaneados | null;
  datosContacto: DatosContactoSaneados | null;
  datosLaborales: DatosLaboralesSaneados;
  errores: string[];
  advertencias: string[];
}

export interface OpcionesFilaSaneada {
  filaOrigen?: number;
  datosLaborales?: DatosLaboralesImportados | null;
  /** Mapeo confirmado por el usuario (columna -> campo). Si se omite, se detecta solo. */
  mapeo?: Record<number, CampoCanonico | null>;
}

function asignacionesColumnas(
  hoja: HojaLeida,
  mapeo?: Record<number, CampoCanonico | null>,
): { columna: number; campoCanonico: CampoCanonico | null }[] {
  if (!mapeo) return mapearColumnas(hoja.encabezados);
  return Object.entries(mapeo).map(([columna, campoCanonico]) => ({
    columna: Number(columna),
    campoCanonico,
  }));
}

export interface ContextoPromocion {
  contextoId?: string | null;
  contextoCodigo?: string | null;
  plazaId?: string | null;
  /** Plaza elegida en el wizard; tiene prioridad sobre la plaza de la fila. */
  plazaCodigo?: string | null;
  distritoId?: string | null;
  distritoCodigo?: string | null;
  fuente?: string | null;
  /** Genera el No. oficial solo cuando la relación no lo trae y hay plaza. */
  generarNoEmpleado?: (
    plazaCodigo: string,
    ejecutor: Ejecutor,
  ) => Promise<string>;
}

export interface ResultadoPromocion {
  personaId: string;
  personaCreada: boolean;
  relacionLaboralIds: string[];
  relacionesCreadas: number;
  relacionesActualizadas: number;
  advertencias: string[];
}

export class ErrorPromocion extends Error {
  readonly filaOrigen: number;
  readonly errores: string[];

  constructor(filaOrigen: number, errores: string[]) {
    super(`Fila ${filaOrigen} no promovible: ${errores.join(", ")}`);
    this.name = "ErrorPromocion";
    this.filaOrigen = filaOrigen;
    this.errores = errores;
  }
}

// ---------------------------------------------------------------------------
// Helpers de texto / normalización
// ---------------------------------------------------------------------------

const PARTICULAS = new Set([
  "DE",
  "DEL",
  "LA",
  "LAS",
  "LOS",
  "Y",
  "MC",
  "MAC",
  "VAN",
  "DA",
  "DAS",
  "DER",
  "SAN",
  "SANTA",
]);

/**
 * Divide un nombre completo mexicano en apellidos + nombres.
 * Heurística: 1er apellido, 2º apellido, resto nombres; absorbe partículas
 * (`DE LA CRUZ`, `DEL VALLE`, ...). No es perfecta para nombres compuestos
 * atípicos, pero cubre los datos operativos reales.
 */
export function dividirNombreCompleto(nombre: string | null | undefined): {
  apellidoPaterno: string | null;
  apellidoMaterno: string | null;
  nombres: string | null;
} {
  const tokens = normalizarTexto(aString(nombre)).split(" ").filter(Boolean);
  if (tokens.length === 0)
    return { apellidoPaterno: null, apellidoMaterno: null, nombres: null };
  if (tokens.length === 1)
    return { apellidoPaterno: null, apellidoMaterno: null, nombres: tokens[0] };
  if (tokens.length === 2) {
    return {
      apellidoPaterno: tokens[0],
      apellidoMaterno: null,
      nombres: tokens[1],
    };
  }

  const tomarApellido = (inicio: number): { valor: string; fin: number } => {
    let fin = inicio + 1;
    while (fin < tokens.length && PARTICULAS.has(tokens[fin - 1])) {
      fin++;
    }
    return { valor: tokens.slice(inicio, fin).join(" "), fin };
  };

  const paterno = tomarApellido(0);
  if (paterno.fin >= tokens.length - 1) {
    return {
      apellidoPaterno: tokens.slice(0, tokens.length - 1).join(" "),
      apellidoMaterno: null,
      nombres: tokens[tokens.length - 1],
    };
  }

  const materno = tomarApellido(paterno.fin);
  const nombres = tokens.slice(materno.fin).join(" ");
  if (!nombres) {
    return {
      apellidoPaterno: paterno.valor,
      apellidoMaterno: tokens.slice(paterno.fin).join(" "),
      nombres: null,
    };
  }

  return {
    apellidoPaterno: paterno.valor,
    apellidoMaterno: materno.valor,
    nombres,
  };
}

/** Tokens ordenados alfabéticamente (comparación de identidad, ADR-004). */
export function normalizarNombre(nombre: string): string {
  return normalizarTexto(nombre).split(" ").filter(Boolean).sort().join(" ");
}

function normalizarSexo(valor: string | null): string | null {
  if (!valor) return null;
  const v = normalizarTexto(valor);
  if (["H", "HOMBRE", "MASCULINO", "M"].includes(v) && v !== "M") return "H";
  if (["M", "MUJER", "FEMENINO"].includes(v)) return "M";
  return null;
}

/** Convierte "$1,234.56" / "1234.5" a "1234.5600" (NUMERIC(12,4)). */
export function normalizarMonto(
  valor: string | number | null | undefined,
): string | null {
  if (valor === null || valor === undefined || valor === "") return null;
  const limpio = String(valor).replace(/[$,\s]/g, "");
  if (limpio === "") return null;
  const n = Number(limpio);
  if (!Number.isFinite(n)) return null;
  return n.toFixed(4);
}

/**
 * Devuelve la fecha válida más antigua de la lista recibida. El llamador define
 * qué pagadoras participan en la antigüedad; no depende del orden de columnas.
 */
export function fechaAltaMasAntigua(
  valores: (string | null | undefined)[],
): string | null {
  let masAntigua: string | null = null;
  for (const valor of valores) {
    if (!valor) continue;
    const resultado = parsearFecha(valor);
    if (!resultado.valido || !resultado.valor) continue;
    if (masAntigua === null || resultado.valor < masAntigua) {
      masAntigua = resultado.valor;
    }
  }
  return masAntigua;
}

function limpiarTelefono(valor: string | null): string | null {
  if (!valor) return null;
  const limpio = valor.replace(/[^\d+]/g, "");
  return limpio === "" ? null : limpio.slice(0, 20);
}

// ---------------------------------------------------------------------------
// Construcción de la fila saneada desde una hoja XLSX
// ---------------------------------------------------------------------------

export function construirFilaSaneada(
  hoja: HojaLeida,
  fila: string[],
  opciones: OpcionesFilaSaneada = {},
): FilaSaneada {
  const errores: string[] = [];
  const advertencias: string[] = [];

  const columnas = new Map<CampoCanonico, number[]>();
  for (const m of asignacionesColumnas(hoja, opciones.mapeo)) {
    if (!m.campoCanonico) continue;
    const lista = columnas.get(m.campoCanonico) ?? [];
    lista.push(m.columna);
    columnas.set(m.campoCanonico, lista);
  }

  const valores = (campo: CampoCanonico): string[] =>
    (columnas.get(campo) ?? [])
      .map((col) => aString(fila[col]).trim())
      .filter((v) => v !== "");

  const valor = (campo: CampoCanonico): string | null =>
    valores(campo)[0] ?? null;

  const sanear = (
    campo: string,
    raw: string | null,
    fn: (v: unknown) => ResultadoSaneamiento<string>,
    bloqueante = true,
  ): string | null => {
    if (raw === null || raw.trim() === "") return null;
    const r = fn(raw);
    const destino = bloqueante ? errores : advertencias;
    for (const e of r.errores) destino.push(`${campo}:${e}`);
    for (const a of r.advertencias) advertencias.push(`${campo}:${a}`);
    // Campos no bloqueantes (ej. CP): si es inválido se omite el valor.
    return r.valido ? r.valor : bloqueante ? r.valor : null;
  };

  const sanearFecha = (
    campo: string,
    raw: string | null,
    bloqueante = true,
  ): string | null => {
    if (raw === null || raw.trim() === "") return null;
    const r = parsearFecha(raw);
    if (!r.valido) {
      const destino = bloqueante ? errores : advertencias;
      destino.push(`${campo}:${r.errores.join(",")}`);
      return null;
    }
    for (const a of r.advertencias) {
      if (a !== "fecha_vacia_o_no_aplica") advertencias.push(`${campo}:${a}`);
    }
    return r.valor;
  };

  // --- Identidad -----------------------------------------------------------
  const curp = sanear("curp", valor("curp"), sanitizarCURP);
  const rfc = sanear("rfc", valor("rfc"), sanitizarRFC);
  const nss = sanear("nss", valor("nss"), sanitizarNSS);
  let fechaNacimiento = sanearFecha(
    "fecha_nacimiento",
    valor("fecha_nacimiento"),
  );

  // La plantilla operativa no siempre trae fecha de nacimiento; la CURP la
  // codifica (posiciones 5-10 = YYMMDD, posición 17 = siglo 0/1).
  if (
    !fechaNacimiento &&
    curp &&
    curp.length === 18 &&
    /^\d{6}$/.test(curp.slice(4, 10))
  ) {
    const siglo = curp[16] === "0" ? 1900 : 2000;
    const derivada = parsearFecha(
      `${siglo + Number(curp.slice(4, 6))}-${curp.slice(6, 8)}-${curp.slice(8, 10)}`,
    );
    if (derivada.valido && derivada.valor) {
      fechaNacimiento = derivada.valor;
      advertencias.push("fecha_nacimiento:derivada_de_curp");
    }
  }

  if (!curp && !(rfc && fechaNacimiento)) {
    errores.push(
      "identidad:sin_llave (se requiere CURP o RFC + fecha de nacimiento)",
    );
  } else if (!curp) {
    advertencias.push("curp:curp_vacia (se usa RFC + fecha de nacimiento)");
  }
  if (!rfc) advertencias.push("rfc:rfc_vacia");
  if (!nss) advertencias.push("nss:nss_vacia");

  // --- Nombre --------------------------------------------------------------
  const nombreCompletoRaw = valor("nombre_completo");
  let apellidoPaterno = valor("apellido_paterno");
  let apellidoMaterno = valor("apellido_materno");
  let nombres = valor("nombres");

  if (!apellidoPaterno && !nombres && nombreCompletoRaw) {
    const partes = dividirNombreCompleto(nombreCompletoRaw);
    apellidoPaterno = partes.apellidoPaterno;
    apellidoMaterno = partes.apellidoMaterno;
    nombres = partes.nombres;
  } else if (
    // Algunas plantillas rotulan "APELLIDO PATERNO" pero escriben el nombre
    // completo en esa única columna. Si tiene 3+ palabras y no hay más partes,
    // se reinterpreta como nombre completo (misma heurística que arriba).
    apellidoPaterno &&
    !apellidoMaterno &&
    !nombres &&
    apellidoPaterno.trim().split(/\s+/).length >= 3
  ) {
    const partes = dividirNombreCompleto(apellidoPaterno);
    apellidoPaterno = partes.apellidoPaterno;
    apellidoMaterno = partes.apellidoMaterno;
    nombres = partes.nombres;
  }

  apellidoPaterno = apellidoPaterno ? normalizarTexto(apellidoPaterno) : null;
  apellidoMaterno = apellidoMaterno ? normalizarTexto(apellidoMaterno) : null;
  nombres = nombres ? normalizarTexto(nombres) : null;

  const nombreCompleto = nombreCompletoRaw
    ? normalizarTexto(nombreCompletoRaw)
    : [apellidoPaterno, apellidoMaterno, nombres].filter(Boolean).join(" ") ||
      null;

  if (!nombreCompleto && !apellidoPaterno && !nombres) {
    errores.push("nombre:sin_nombre");
  }

  // --- Sexo (fallback: posición 10 de la CURP) -----------------------------
  let sexo = normalizarSexo(valor("sexo"));
  if (!sexo && curp && curp.length >= 11) sexo = curp[10] === "M" ? "M" : "H";

  // --- Domicilio (CP no bloqueante: se omite si es inválido) ---------------
  const cp = sanear(
    "cp",
    valor("cp") ?? valor("cp_fiscal"),
    sanitizarCP,
    false,
  );
  const calle = valor("calle") ?? valor("domicilio");
  const colonia = valor("colonia");
  const ciudad = valor("ciudad");
  const municipio = valor("municipio");
  const estado = valor("estado");

  const domicilio: DomicilioSaneado | null =
    calle || colonia || cp || ciudad || municipio || estado
      ? {
          calle: calle ? normalizarTexto(calle) : null,
          numeroExterior: null,
          numeroInterior: null,
          colonia: colonia ? normalizarTexto(colonia) : null,
          codigoPostal: cp,
          ciudad: ciudad ? normalizarTexto(ciudad) : null,
          municipio: municipio ? normalizarTexto(municipio) : null,
          estado: estado ? normalizarTexto(estado) : null,
        }
      : null;

  // --- Bancarios -----------------------------------------------------------
  // La CLABE no bloquea la fila: la exportación solo la exige si el pago es por
  // transferencia. Una CLABE inválida se descarta con advertencia para revisión.
  const clabe = sanear("clabe", valor("clabe"), sanitizarCLABE, false);
  const cuentaRaw = valor("cuenta");
  const cuenta = cuentaRaw ? limpiarIdentificadorNumero(cuentaRaw) : null;
  const bancoRaw = valor("banco");
  const banco = bancoRaw ? normalizarTexto(bancoRaw) : null;
  const datosBancarios: DatosBancariosSaneados | null =
    banco || clabe || cuenta ? { banco, clabe, cuenta: cuenta || clabe } : null;

  // --- Contacto ------------------------------------------------------------
  const telefonoPrincipal = limpiarTelefono(valor("telefono_principal"));
  const telefonoSecundario = limpiarTelefono(valor("telefono_emergencia"));
  const emailRaw = valor("email");
  const email = emailRaw ? emailRaw.toLowerCase() : null;
  const datosContacto: DatosContactoSaneados | null =
    telefonoPrincipal || telefonoSecundario || email
      ? { telefonoPrincipal, telefonoSecundario, email, emailSecundario: null }
      : null;

  // --- Estatus / códigos de empleado --------------------------------------
  const rawEstatus = valor("no_empleado_original");
  const noEmpleadoOficial = rawEstatus
    ? normalizarNoEmpleadoOficial(rawEstatus)
    : null;
  const clasificaciones =
    rawEstatus && !noEmpleadoOficial ? procesarEstatus(rawEstatus) : [];
  const codigosEmpleado = clasificaciones
    .filter(
      (c): c is { tipo: "codigo_empleado"; codigo: string } =>
        c.tipo === "codigo_empleado",
    )
    .map((c) => c.codigo);
  const estatusDetectado = clasificaciones.reduce<string | undefined>(
    (acc, c) => {
      if (acc) return acc;
      return c.tipo === "estatus_operativo" ? c.estatus : undefined;
    },
    undefined,
  );

  const noEmpleadoOriginal = noEmpleadoOficial
    ? null
    : (codigosEmpleado[0] ??
      (estatusDetectado || !rawEstatus ? null : rawEstatus.trim()) ??
      null);

  // --- Plaza y distrito ------------------------------------------------------
  const plazaCodigo =
    plazaDesdeTexto(valor("plaza")) ?? plazaDesdeTexto(valor("ciudad"));
  const distritoCodigo = valor("distrito")
    ? normalizarTexto(valor("distrito")!).replace(/\s+/g, "_")
    : null;

  // --- Laborales -----------------------------------------------------------
  const sdi =
    normalizarMonto(valor("sdi")) ?? normalizarMonto(valor("nuevo_sdi"));
  const sdiIdse =
    normalizarMonto(valor("sdi_idse")) ??
    normalizarMonto(valor("sdi")) ??
    normalizarMonto(valor("nuevo_sdi"));

  // Antigüedad real (regla final): la fecha MÁS ANTIGUA entre Megon, Intela y
  // Anaya. La fecha genérica es respaldo solo si ninguna de esas pagadoras trae
  // dato. Vizcaya se conserva como campo canónico, pero no entra en esta regla.
  const fechasPagadoras = [
    valor("fecha_alta_megon"),
    valor("fecha_alta_intela"),
    valor("fecha_alta_anaya"),
  ].filter((fecha): fecha is string => Boolean(fecha));
  const fechaGenerica = valor("fecha_alta");
  const fechasAlta =
    fechasPagadoras.length > 0
      ? fechasPagadoras
      : fechaGenerica
        ? [fechaGenerica]
        : [];
  const fechaAlta = fechaAltaMasAntigua(fechasAlta);
  if (fechasAlta.length > 0 && fechaAlta === null) {
    errores.push("fecha_alta:fecha_formato_invalido");
  }

  const fechaBaja = valor("fecha_baja")
    ? sanearFecha("fecha_baja", valor("fecha_baja"))
    : sanearFecha("ffm", valor("ffm"), false);
  const fechaReingreso = sanearFecha(
    "fecha_reingreso",
    valor("fecha_reingreso"),
  );

  // Movimientos IDSE del layout. Las columnas FOLIO / FECHA MOVIMIENTO se
  // repiten en la plantilla maestra, por lo que solo se llenan los campos con
  // una fuente canónica inequívoca. El resto queda null hasta definir el layout.
  const datosLaborales: DatosLaboralesSaneados = {
    sdi,
    sdiIdse,
    puesto: valor("puesto") ? normalizarTexto(valor("puesto")!) : null,
    fechaAlta,
    fechaBaja,
    fechaReingreso,
    // Regla: estatus escrito en el archivo > con fecha de baja = BAJA > ACTIVO.
    estatusOperativo: estatusDetectado ?? (fechaBaja ? "BAJA" : "ACTIVO"),
    folioAlta: valor("folio"),
    fechaMovimientoAlta: sanearFecha(
      "fecha_movimiento",
      valor("fecha_movimiento"),
      false,
    ),
    fechaModificacionSalario: sanearFecha(
      "fecha_modificacion_salario",
      valor("fecha_modificacion_salario"),
      false,
    ),
    nuevoSdi: normalizarMonto(valor("nuevo_sdi")),
    folioModificacion: null,
    fechaMovimientoModificacion: null,
    folioBaja: null,
    fechaMovimientoBaja: null,
    sdiActual: sdiIdse ?? sdi,
    folioReingreso: null,
    fechaMovimientoReingreso: null,
  };

  if (opciones.datosLaborales) {
    const ov = opciones.datosLaborales;
    if (ov.sdi !== undefined && ov.sdi !== null) {
      const v = normalizarMonto(ov.sdi);
      if (v === null) errores.push("sdi:sdi_invalido");
      else datosLaborales.sdi = v;
    }
    if (ov.sdiIdse !== undefined && ov.sdiIdse !== null) {
      const v = normalizarMonto(ov.sdiIdse);
      if (v === null) errores.push("sdi_idse:sdi_invalido");
      else datosLaborales.sdiIdse = v;
    }
    if (ov.puesto !== undefined && ov.puesto !== null) {
      datosLaborales.puesto = normalizarTexto(ov.puesto);
    }
    if (ov.fechaAlta !== undefined && ov.fechaAlta !== null) {
      const v = sanearFecha("fecha_alta", ov.fechaAlta);
      if (v !== null) datosLaborales.fechaAlta = v;
    }
    if (ov.fechaBaja !== undefined && ov.fechaBaja !== null) {
      const v = sanearFecha("fecha_baja", ov.fechaBaja);
      if (v !== null) datosLaborales.fechaBaja = v;
    }
    if (ov.fechaReingreso !== undefined && ov.fechaReingreso !== null) {
      const v = sanearFecha("fecha_reingreso", ov.fechaReingreso);
      if (v !== null) datosLaborales.fechaReingreso = v;
    }
    if (ov.estatusOperativo !== undefined && ov.estatusOperativo !== null) {
      datosLaborales.estatusOperativo = normalizarTexto(
        ov.estatusOperativo,
      ).replace(/\s+/g, "_");
    }

    const fechasOverride: Array<
      [keyof DatosLaboralesSaneados, string | null | undefined]
    > = [
      ["fechaMovimientoAlta", ov.fechaMovimientoAlta],
      ["fechaModificacionSalario", ov.fechaModificacionSalario],
      ["fechaMovimientoModificacion", ov.fechaMovimientoModificacion],
      ["fechaMovimientoBaja", ov.fechaMovimientoBaja],
      ["fechaMovimientoReingreso", ov.fechaMovimientoReingreso],
    ];
    for (const [campo, raw] of fechasOverride) {
      if (raw === undefined || raw === null) continue;
      const v = sanearFecha(campo, raw);
      if (v !== null)
        (datosLaborales as unknown as Record<string, string | null>)[campo] = v;
    }

    const montosOverride: Array<
      [keyof DatosLaboralesSaneados, string | number | null | undefined]
    > = [
      ["nuevoSdi", ov.nuevoSdi],
      ["sdiActual", ov.sdiActual],
    ];
    for (const [campo, raw] of montosOverride) {
      if (raw === undefined || raw === null) continue;
      const v = normalizarMonto(raw);
      if (v === null) errores.push(`${campo}:monto_invalido`);
      else
        (datosLaborales as unknown as Record<string, string | null>)[campo] = v;
    }

    const foliosOverride: Array<
      [keyof DatosLaboralesSaneados, string | null | undefined]
    > = [
      ["folioAlta", ov.folioAlta],
      ["folioModificacion", ov.folioModificacion],
      ["folioBaja", ov.folioBaja],
      ["folioReingreso", ov.folioReingreso],
    ];
    for (const [campo, raw] of foliosOverride) {
      if (raw === undefined || raw === null) continue;
      const limpio = normalizarTexto(raw).trim();
      (datosLaborales as unknown as Record<string, string | null>)[campo] =
        limpio === "" ? null : limpio;
    }
  }

  return {
    filaOrigen: opciones.filaOrigen ?? 0,
    noEmpleadoOriginal,
    noEmpleadoOficial,
    plazaCodigo,
    distritoCodigo,
    codigosEmpleado,
    nombreCompleto,
    nombreNormalizado: nombreCompleto ? normalizarNombre(nombreCompleto) : null,
    apellidoPaterno,
    apellidoMaterno,
    nombres,
    curp,
    rfc,
    nss,
    fechaNacimiento,
    sexo,
    lugarNacimiento: valor("lugar_nacimiento")
      ? normalizarTexto(valor("lugar_nacimiento")!)
      : null,
    domicilio,
    datosBancarios,
    datosContacto,
    datosLaborales,
    errores,
    advertencias,
  };
}

// ---------------------------------------------------------------------------
// Resolución de catálogos (contexto / plaza / distrito)
// ---------------------------------------------------------------------------

async function resolverContexto(
  tx: Ejecutor,
  ctx: ContextoPromocion,
): Promise<string | null> {
  if (ctx.contextoId) return ctx.contextoId;
  if (!ctx.contextoCodigo) return null;
  const [row] = await tx
    .select({ id: schema.contextos.id })
    .from(schema.contextos)
    .where(eq(schema.contextos.codigo, ctx.contextoCodigo))
    .limit(1);
  if (!row)
    throw new Error(`Pagadora/contexto no encontrado: ${ctx.contextoCodigo}`);
  return row.id;
}

async function resolverPlaza(
  tx: Ejecutor,
  ctx: ContextoPromocion,
): Promise<string | null> {
  if (ctx.plazaId) return ctx.plazaId;
  if (!ctx.plazaCodigo) return null;
  const [row] = await tx
    .select({ id: schema.plazas.id })
    .from(schema.plazas)
    .where(eq(schema.plazas.codigo, ctx.plazaCodigo))
    .limit(1);
  if (!row) throw new Error(`Plaza no encontrada: ${ctx.plazaCodigo}`);
  return row.id;
}

async function resolverDistrito(
  tx: Ejecutor,
  ctx: ContextoPromocion,
  plazaId: string | null,
): Promise<string | null> {
  if (ctx.distritoId) return ctx.distritoId;
  if (!ctx.distritoCodigo) return null;
  const condiciones = [eq(schema.distritos.codigo, ctx.distritoCodigo)];
  if (plazaId) condiciones.push(eq(schema.distritos.plazaId, plazaId));
  const [row] = await tx
    .select({ id: schema.distritos.id })
    .from(schema.distritos)
    .where(and(...condiciones))
    .limit(1);
  if (!row) throw new Error(`Distrito no encontrado: ${ctx.distritoCodigo}`);
  return row.id;
}

/** Distrito de la fila: si no existe en la plaza, queda null (no bloquea). */
async function resolverDistritoDeFila(
  tx: Ejecutor,
  codigo: string | null,
  plazaId: string | null,
): Promise<string | null> {
  if (!codigo) return null;
  const condiciones = [eq(schema.distritos.codigo, codigo)];
  if (plazaId) condiciones.push(eq(schema.distritos.plazaId, plazaId));
  const [row] = await tx
    .select({ id: schema.distritos.id })
    .from(schema.distritos)
    .where(and(...condiciones))
    .limit(1);
  return row?.id ?? null;
}

// ---------------------------------------------------------------------------
// UPSERT persona
// ---------------------------------------------------------------------------

async function buscarPersonaExistente(tx: Ejecutor, fila: FilaSaneada) {
  if (fila.curp) {
    const [row] = await tx
      .select({ id: schema.personas.id })
      .from(schema.personas)
      .where(eq(schema.personas.curp, fila.curp))
      .limit(1);
    if (row) return row;
  }

  if (fila.rfc && fila.fechaNacimiento) {
    const [row] = await tx
      .select({ id: schema.personas.id })
      .from(schema.personas)
      .where(
        and(
          eq(schema.personas.rfc, fila.rfc),
          eq(schema.personas.fechaNacimiento, fila.fechaNacimiento),
        ),
      )
      .limit(1);
    if (row) return row;
  }

  if (fila.nss && fila.nombreNormalizado) {
    const [row] = await tx
      .select({ id: schema.personas.id })
      .from(schema.personas)
      .where(
        and(
          eq(schema.personas.nss, fila.nss),
          eq(schema.personas.nombreNormalizado, fila.nombreNormalizado),
        ),
      )
      .limit(1);
    if (row) return row;
  }

  return null;
}

async function upsertPersona(
  tx: Ejecutor,
  fila: FilaSaneada,
): Promise<{ personaId: string; creada: boolean }> {
  const existente = await buscarPersonaExistente(tx, fila);

  if (existente) {
    // Actualización parcial: nunca borrar datos existentes con null.
    const set: Partial<typeof schema.personas.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (fila.curp) {
      set.curp = fila.curp;
      set.estadoIdentidad = "CONFIRMADA";
    }
    if (fila.rfc) set.rfc = fila.rfc;
    if (fila.nss) set.nss = fila.nss;
    if (fila.apellidoPaterno) set.apellidoPaterno = fila.apellidoPaterno;
    if (fila.apellidoMaterno) set.apellidoMaterno = fila.apellidoMaterno;
    if (fila.nombres) set.nombres = fila.nombres;
    if (fila.nombreCompleto) set.nombreCompleto = fila.nombreCompleto;
    if (fila.nombreNormalizado) set.nombreNormalizado = fila.nombreNormalizado;
    if (fila.fechaNacimiento) set.fechaNacimiento = fila.fechaNacimiento;
    if (fila.sexo) set.sexo = fila.sexo;
    if (fila.lugarNacimiento) set.lugarNacimiento = fila.lugarNacimiento;

    await tx
      .update(schema.personas)
      .set(set)
      .where(eq(schema.personas.id, existente.id));

    return { personaId: existente.id, creada: false };
  }

  const [nueva] = await tx
    .insert(schema.personas)
    .values({
      curp: fila.curp,
      rfc: fila.rfc,
      nss: fila.nss,
      apellidoPaterno: fila.apellidoPaterno,
      apellidoMaterno: fila.apellidoMaterno,
      nombres: fila.nombres,
      nombreCompleto: fila.nombreCompleto,
      nombreNormalizado: fila.nombreNormalizado,
      fechaNacimiento: fila.fechaNacimiento,
      sexo: fila.sexo,
      lugarNacimiento: fila.lugarNacimiento,
      estadoIdentidad: fila.curp ? "CONFIRMADA" : "EN_REVISION",
    })
    .returning({ id: schema.personas.id });

  return { personaId: nueva.id, creada: true };
}

// ---------------------------------------------------------------------------
// UPSERT relación laboral
// ---------------------------------------------------------------------------

async function upsertRelacion(
  tx: Ejecutor,
  personaId: string,
  noEmpleadoOriginal: string | null,
  fila: FilaSaneada,
  contexto: {
    contextoId: string | null;
    plazaId: string | null;
    distritoId: string | null;
    fuente: string | null;
    noEmpleadoOficial: string | null;
    /** Genera el No. oficial a partir de la plaza efectiva (id) de la relación. */
    generar: ((plazaId: string, ejecutor: Ejecutor) => Promise<string>) | null;
  },
): Promise<{ id: string; creada: boolean }> {
  // Un No. oficial identifica la relación por sí solo; sin él, pagadora + código original.
  const condiciones = contexto.noEmpleadoOficial
    ? [
        eq(
          schema.relacionesLaborales.noEmpleadoOficial,
          contexto.noEmpleadoOficial,
        ),
      ]
    : [
        eq(schema.relacionesLaborales.personaId, personaId),
        contexto.contextoId
          ? eq(schema.relacionesLaborales.contextoId, contexto.contextoId)
          : isNull(schema.relacionesLaborales.contextoId),
        noEmpleadoOriginal
          ? eq(
              schema.relacionesLaborales.noEmpleadoOriginal,
              noEmpleadoOriginal,
            )
          : isNull(schema.relacionesLaborales.noEmpleadoOriginal),
      ];

  const [existente] = await tx
    .select({
      id: schema.relacionesLaborales.id,
      personaId: schema.relacionesLaborales.personaId,
      oficial: schema.relacionesLaborales.noEmpleadoOficial,
      plazaId: schema.relacionesLaborales.plazaId,
    })
    .from(schema.relacionesLaborales)
    .where(and(...condiciones))
    .limit(1);

  if (existente && existente.personaId !== personaId) {
    throw new Error(
      `El No. empleado oficial ${contexto.noEmpleadoOficial} ya pertenece a otra persona`,
    );
  }

  // Un número existente nunca se reasigna; solo se genera si la relación no tiene
  // uno. La plaza efectiva puede venir de la fila o de la relación ya guardada.
  const plazaFinalId = contexto.plazaId ?? existente?.plazaId ?? null;
  const oficialFinal =
    contexto.noEmpleadoOficial ??
    existente?.oficial ??
    (plazaFinalId && contexto.generar
      ? await contexto.generar(plazaFinalId, tx)
      : null);

  const datos = fila.datosLaborales;
  // `estatusEmpleado` NO se actualiza en reimportaciones: es el estatus editable
  // desde la Ficha 360 y una importación no debe pisar una edición manual. Solo
  // se deriva del archivo al crear la relación.
  const set: Partial<typeof schema.relacionesLaborales.$inferInsert> = {
    estatusOperativo: datos.estatusOperativo,
    fuente: contexto.fuente,
    noEmpleadoOficial: oficialFinal,
    updatedAt: new Date(),
  };
  // Un dato vacío en el archivo no borra la plaza, el distrito ni el contexto ya guardados.
  if (contexto.contextoId) set.contextoId = contexto.contextoId;
  if (contexto.plazaId) set.plazaId = contexto.plazaId;
  if (contexto.distritoId) set.distritoId = contexto.distritoId;
  if (datos.sdi !== null) set.sdi = datos.sdi;
  if (datos.sdiIdse !== null) set.sdiIdse = datos.sdiIdse;
  if (datos.puesto !== null) set.puesto = datos.puesto;
  if (datos.fechaAlta !== null) set.fechaAlta = datos.fechaAlta;
  if (datos.fechaBaja !== null) set.fechaBaja = datos.fechaBaja;
  if (datos.fechaReingreso !== null) set.fechaReingreso = datos.fechaReingreso;

  // Layout IDSE: solo se escriben valores capturados; nunca se borran con null.
  if (datos.folioAlta !== null) set.folioAlta = datos.folioAlta;
  if (datos.fechaMovimientoAlta !== null)
    set.fechaMovimientoAlta = datos.fechaMovimientoAlta;
  if (datos.fechaModificacionSalario !== null) {
    set.fechaModificacionSalario = datos.fechaModificacionSalario;
  }
  if (datos.nuevoSdi !== null) set.nuevoSdi = datos.nuevoSdi;
  if (datos.folioModificacion !== null)
    set.folioModificacion = datos.folioModificacion;
  if (datos.fechaMovimientoModificacion !== null) {
    set.fechaMovimientoModificacion = datos.fechaMovimientoModificacion;
  }
  if (datos.folioBaja !== null) set.folioBaja = datos.folioBaja;
  if (datos.fechaMovimientoBaja !== null)
    set.fechaMovimientoBaja = datos.fechaMovimientoBaja;
  if (datos.sdiActual !== null) set.sdiActual = datos.sdiActual;
  if (datos.folioReingreso !== null) set.folioReingreso = datos.folioReingreso;
  if (datos.fechaMovimientoReingreso !== null) {
    set.fechaMovimientoReingreso = datos.fechaMovimientoReingreso;
  }

  if (existente) {
    await tx
      .update(schema.relacionesLaborales)
      .set(set)
      .where(eq(schema.relacionesLaborales.id, existente.id));
    return { id: existente.id, creada: false };
  }

  const estatusInicial = mapearEstatusEmpleado(datos.estatusOperativo);

  const [nueva] = await tx
    .insert(schema.relacionesLaborales)
    .values({
      personaId,
      contextoId: contexto.contextoId,
      plazaId: contexto.plazaId,
      distritoId: contexto.distritoId,
      noEmpleadoOriginal,
      noEmpleadoOficial: oficialFinal,
      estatusOperativo: datos.estatusOperativo,
      estatusEmpleado: estatusInicial,
      fuente: contexto.fuente,
      sdi: datos.sdi,
      sdiIdse: datos.sdiIdse,
      puesto: datos.puesto,
      fechaAlta: datos.fechaAlta,
      fechaBaja: datos.fechaBaja,
      fechaReingreso: datos.fechaReingreso,
      folioAlta: datos.folioAlta,
      fechaMovimientoAlta: datos.fechaMovimientoAlta,
      fechaModificacionSalario: datos.fechaModificacionSalario,
      nuevoSdi: datos.nuevoSdi,
      folioModificacion: datos.folioModificacion,
      fechaMovimientoModificacion: datos.fechaMovimientoModificacion,
      folioBaja: datos.folioBaja,
      fechaMovimientoBaja: datos.fechaMovimientoBaja,
      sdiActual: datos.sdiActual,
      folioReingreso: datos.folioReingreso,
      fechaMovimientoReingreso: datos.fechaMovimientoReingreso,
    })
    .returning({ id: schema.relacionesLaborales.id });

  await tx.insert(schema.historialEstatusEmpleado).values({
    relacionLaboralId: nueva.id,
    estatusAnterior: null,
    estatusNuevo: estatusInicial,
    usuarioEmail: "sistema@nomipaq.local",
    motivo: MOTIVO_ESTATUS_INICIAL,
  });

  return { id: nueva.id, creada: true };
}

// ---------------------------------------------------------------------------
// UPSERT domicilio / banco / contacto
// ---------------------------------------------------------------------------

async function upsertDomicilio(
  tx: Ejecutor,
  personaId: string,
  domicilio: DomicilioSaneado,
): Promise<void> {
  const [existente] = await tx
    .select({ id: schema.domicilios.id })
    .from(schema.domicilios)
    .where(
      and(
        eq(schema.domicilios.personaId, personaId),
        eq(schema.domicilios.tipo, "PARTICULAR"),
      ),
    )
    .limit(1);

  const set: Partial<typeof schema.domicilios.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (domicilio.calle) set.calle = domicilio.calle;
  if (domicilio.numeroExterior) set.numeroExterior = domicilio.numeroExterior;
  if (domicilio.numeroInterior) set.numeroInterior = domicilio.numeroInterior;
  if (domicilio.colonia) set.colonia = domicilio.colonia;
  if (domicilio.codigoPostal) set.codigoPostal = domicilio.codigoPostal;
  if (domicilio.ciudad) set.ciudad = domicilio.ciudad;
  if (domicilio.municipio) set.municipio = domicilio.municipio;
  if (domicilio.estado) set.estado = domicilio.estado;

  if (existente) {
    await tx
      .update(schema.domicilios)
      .set(set)
      .where(eq(schema.domicilios.id, existente.id));
    return;
  }

  await tx.insert(schema.domicilios).values({
    personaId,
    tipo: "PARTICULAR",
    ...set,
  });
}

async function upsertDatosBancarios(
  tx: Ejecutor,
  personaId: string,
  datos: DatosBancariosSaneados,
): Promise<void> {
  const set: Partial<typeof schema.datosBancarios.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (datos.banco) set.banco = datos.banco;
  if (datos.clabe) set.clabe = datos.clabe;
  if (datos.cuenta) set.cuenta = datos.cuenta;

  await tx
    .insert(schema.datosBancarios)
    .values({
      personaId,
      banco: datos.banco,
      clabe: datos.clabe,
      cuenta: datos.cuenta,
    })
    .onConflictDoUpdate({ target: schema.datosBancarios.personaId, set });
}

async function upsertDatosContacto(
  tx: Ejecutor,
  personaId: string,
  datos: DatosContactoSaneados,
): Promise<void> {
  const set: Partial<typeof schema.datosContacto.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (datos.telefonoPrincipal) set.telefonoPrincipal = datos.telefonoPrincipal;
  if (datos.telefonoSecundario)
    set.telefonoSecundario = datos.telefonoSecundario;
  if (datos.email) set.email = datos.email;
  if (datos.emailSecundario) set.emailSecundario = datos.emailSecundario;

  await tx
    .insert(schema.datosContacto)
    .values({
      personaId,
      telefonoPrincipal: datos.telefonoPrincipal,
      telefonoSecundario: datos.telefonoSecundario,
      email: datos.email,
      emailSecundario: datos.emailSecundario,
    })
    .onConflictDoUpdate({ target: schema.datosContacto.personaId, set });
}

// ---------------------------------------------------------------------------
// API principal
// ---------------------------------------------------------------------------

/** Promueve una fila dentro de una transacción existente (componible). */
export async function promoverEmpleadoEn(
  tx: Ejecutor,
  fila: FilaSaneada,
  contexto: ContextoPromocion = {},
): Promise<ResultadoPromocion> {
  if (fila.errores.length > 0) {
    throw new ErrorPromocion(fila.filaOrigen, fila.errores);
  }

  const contextoId = await resolverContexto(tx, contexto);
  // Plaza del wizard (si se eligió) o la de la fila (columna PLAZA / CIUDAD).
  const plazaCodigo = contexto.plazaCodigo ?? fila.plazaCodigo ?? null;
  const plazaId = await resolverPlaza(tx, {
    plazaId: contexto.plazaId,
    plazaCodigo,
  });
  const distritoId =
    contexto.distritoId || contexto.distritoCodigo
      ? await resolverDistrito(tx, contexto, plazaId)
      : await resolverDistritoDeFila(tx, fila.distritoCodigo, plazaId);
  // El generador recibe la plaza efectiva (id) porque la relación ya guardada
  // puede tener una plaza aunque la fila no la traiga.
  const generar = contexto.generarNoEmpleado
    ? async (plazaIdFinal: string, ejecutor: Ejecutor) => {
        const [plaza] = await ejecutor
          .select({ codigo: schema.plazas.codigo })
          .from(schema.plazas)
          .where(eq(schema.plazas.id, plazaIdFinal))
          .limit(1);
        if (!plaza) throw new Error(`Plaza no encontrada: ${plazaIdFinal}`);
        return contexto.generarNoEmpleado!(plaza.codigo, ejecutor);
      }
    : null;

  const { personaId, creada } = await upsertPersona(tx, fila);

  const codigos =
    fila.codigosEmpleado.length > 0
      ? fila.codigosEmpleado
      : [fila.noEmpleadoOriginal];
  const relacionLaboralIds: string[] = [];
  let relacionesCreadas = 0;
  let relacionesActualizadas = 0;

  for (const codigo of codigos) {
    const rel = await upsertRelacion(tx, personaId, codigo, fila, {
      contextoId,
      plazaId,
      distritoId,
      fuente: contexto.fuente ?? null,
      noEmpleadoOficial: codigos.length === 1 ? fila.noEmpleadoOficial : null,
      generar,
    });
    relacionLaboralIds.push(rel.id);
    if (rel.creada) relacionesCreadas++;
    else relacionesActualizadas++;
  }

  if (fila.domicilio) await upsertDomicilio(tx, personaId, fila.domicilio);
  if (fila.datosBancarios)
    await upsertDatosBancarios(tx, personaId, fila.datosBancarios);
  if (fila.datosContacto)
    await upsertDatosContacto(tx, personaId, fila.datosContacto);

  return {
    personaId,
    personaCreada: creada,
    relacionLaboralIds,
    relacionesCreadas,
    relacionesActualizadas,
    advertencias: fila.advertencias,
  };
}

/**
 * Promueve una fila en su propia transacción atómica.
 * Si cualquier insert/update falla, se hace ROLLBACK completo.
 */
export async function promoverEmpleado(
  fila: FilaSaneada,
  contexto: ContextoPromocion = {},
): Promise<ResultadoPromocion> {
  // Import dinámico: mantener este módulo libre de `db` en tiempo de carga
  // permite reutilizar `construirFilaSaneada` en tests/UI sin abrir conexión.
  const { dbTransaccional } = await import("../db");
  return dbTransaccional.transaction((tx) =>
    promoverEmpleadoEn(tx, fila, contexto),
  );
}
