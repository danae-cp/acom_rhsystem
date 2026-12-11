import { sanitizarCLABE } from "../importacion/saneamiento/clabe";
import { sanitizarCP } from "../importacion/saneamiento/cp";
import { sanitizarCURP } from "../importacion/saneamiento/curp";
import { parsearFecha } from "../importacion/saneamiento/fechas";
import { sanitizarNSS } from "../importacion/saneamiento/nss";
import { sanitizarRFC } from "../importacion/saneamiento/rfc";
import type { EmpleadoConsolidado, MovimientoIMSS } from "./tipos";

/**
 * Layout declarativo de la Base Maestra / exportación a Nomipaq.
 * Basado en docs/context/plantilla-nomipaq-spec.md §3 (37 columnas A–AK)
 * + columna de trazabilidad del código de empleado original.
 *
 * Si luego se proporciona `nomipaq-layout-example.xlsx`, solo hay que
 * ajustar esta constante (orden/encabezados) sin tocar la lógica.
 */

export type TipoColumna = "texto" | "fecha" | "monto" | "numero";

export interface ColumnaLayout {
  clave: string;
  encabezado: string;
  obligatorio: boolean;
  tipo: TipoColumna;
}

export const LAYOUT_NOMIPAQ: ColumnaLayout[] = [
  {
    clave: "no_empleado",
    encabezado: "No. EMPLEADO",
    obligatorio: true,
    tipo: "texto",
  },
  {
    clave: "apellido_paterno",
    encabezado: "APELLIDO PATERNO",
    obligatorio: true,
    tipo: "texto",
  },
  {
    clave: "apellido_materno",
    encabezado: "APELLIDO MATERNO",
    obligatorio: false,
    tipo: "texto",
  },
  {
    clave: "nombres",
    encabezado: "NOMBRE (S)",
    obligatorio: true,
    tipo: "texto",
  },
  { clave: "nss", encabezado: "NSS", obligatorio: true, tipo: "texto" },
  { clave: "rfc", encabezado: "RFC", obligatorio: true, tipo: "texto" },
  { clave: "curp", encabezado: "CURP", obligatorio: true, tipo: "texto" },
  {
    clave: "fecha_nacimiento",
    encabezado: "FECHA DE NACIMIENTO",
    obligatorio: true,
    tipo: "fecha",
  },
  {
    clave: "sdi_idse",
    encabezado: "SDI IDSE",
    obligatorio: true,
    tipo: "monto",
  },
  { clave: "sexo", encabezado: "SEXO", obligatorio: false, tipo: "texto" },
  {
    clave: "lugar_nacimiento",
    encabezado: "LUGAR DE NACIMIENTO",
    obligatorio: false,
    tipo: "texto",
  },
  {
    clave: "cp_fiscal",
    encabezado: "CODIGO POSTAL",
    obligatorio: false,
    tipo: "texto",
  },
  {
    clave: "estado_civil",
    encabezado: "ESTADO CIVIL",
    obligatorio: false,
    tipo: "texto",
  },
  // Bloque ALTA
  {
    clave: "fecha_alta",
    encabezado: "FECHA ALTA",
    obligatorio: false,
    tipo: "fecha",
  },
  {
    clave: "folio_alta",
    encabezado: "FOLIO",
    obligatorio: false,
    tipo: "texto",
  },
  {
    clave: "fecha_movimiento_alta",
    encabezado: "FECHA MOVIMIENTO",
    obligatorio: false,
    tipo: "fecha",
  },
  // Bloque MODIFICACION_SALARIO
  {
    clave: "fecha_modificacion_salario",
    encabezado: "FECHA MODIFICACION DE SALARIO",
    obligatorio: false,
    tipo: "fecha",
  },
  {
    clave: "nuevo_sdi",
    encabezado: "NUEVO SDI",
    obligatorio: false,
    tipo: "monto",
  },
  {
    clave: "folio_modificacion_salario",
    encabezado: "FOLIO",
    obligatorio: false,
    tipo: "texto",
  },
  {
    clave: "fecha_movimiento_modificacion_salario",
    encabezado: "FECHA MOVIMIENTO",
    obligatorio: false,
    tipo: "fecha",
  },
  // Bloque BAJA
  {
    clave: "fecha_baja",
    encabezado: "FECHA BAJA",
    obligatorio: false,
    tipo: "fecha",
  },
  {
    clave: "folio_baja",
    encabezado: "FOLIO",
    obligatorio: false,
    tipo: "texto",
  },
  {
    clave: "fecha_movimiento_baja",
    encabezado: "FECHA MOVIMIENTO",
    obligatorio: false,
    tipo: "fecha",
  },
  // Bloque REINGRESO
  {
    clave: "sdi_reingreso",
    encabezado: "SDI",
    obligatorio: false,
    tipo: "monto",
  },
  {
    clave: "fecha_reingreso",
    encabezado: "FECHA REINGRESO",
    obligatorio: false,
    tipo: "fecha",
  },
  {
    clave: "folio_reingreso",
    encabezado: "FOLIO",
    obligatorio: false,
    tipo: "texto",
  },
  {
    clave: "fecha_movimiento_reingreso",
    encabezado: "FECHA MOVIMIENTO",
    obligatorio: false,
    tipo: "fecha",
  },
  // Domicilio, banco, puesto
  {
    clave: "domicilio",
    encabezado: "DOMICILIO",
    obligatorio: false,
    tipo: "texto",
  },
  { clave: "cp", encabezado: "CP", obligatorio: false, tipo: "texto" },
  {
    clave: "credito_infonavit",
    encabezado: "CREDITO INFONAVIT",
    obligatorio: false,
    tipo: "texto",
  },
  {
    clave: "vsm_cuota_fija",
    encabezado: "V.S.M CUOTA FIJA",
    obligatorio: false,
    tipo: "numero",
  },
  { clave: "cuenta", encabezado: "CUENTA", obligatorio: false, tipo: "texto" },
  {
    clave: "clabe",
    encabezado: "CLABE INTERBANCARIA",
    obligatorio: false,
    tipo: "texto",
  },
  { clave: "banco", encabezado: "BANCO", obligatorio: false, tipo: "texto" },
  { clave: "puesto", encabezado: "PUESTO", obligatorio: false, tipo: "texto" },
  { clave: "ciudad", encabezado: "CIUDAD", obligatorio: false, tipo: "texto" },
  { clave: "estado", encabezado: "ESTADO", obligatorio: false, tipo: "texto" },
  {
    clave: "no_empleado_original",
    encabezado: "NO. EMPLEADO ORIGINAL",
    obligatorio: false,
    tipo: "texto",
  },
];

/** Encabezados del layout, en orden. */
export function encabezadosLayout(): string[] {
  return LAYOUT_NOMIPAQ.map((c) => c.encabezado);
}

// ---------------------------------------------------------------------------
// Formatos (spec §4): fechas DD/MM/YYYY, montos con 2 decimales sin $ ni comas.
// ---------------------------------------------------------------------------

function formatearFecha(iso: string | null): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return "";
  return `${d.padStart(2, "0")}/${m.padStart(2, "0")}/${y}`;
}

function formatearMonto(valor: string | null): string {
  if (valor === null || valor === "") return "";
  const n = Number(valor);
  if (!Number.isFinite(n)) return "";
  return n.toFixed(2);
}

function texto(valor: string | null): string {
  return (valor ?? "").trim();
}

// ---------------------------------------------------------------------------
// Construcción de la fila Nomipaq
// ---------------------------------------------------------------------------

export type FilaNomipaq = Record<string, string>;

function ultimoMovimiento(
  movimientos: MovimientoIMSS[],
  tipo: string,
): MovimientoIMSS | null {
  const candidatos = movimientos.filter((m) => m.tipoMovimiento === tipo);
  if (candidatos.length === 0) return null;
  return candidatos[candidatos.length - 1];
}

/** Construye el objeto {clave -> valor formateado} de un empleado. */
export function construirLayoutNomipaq(e: EmpleadoConsolidado): FilaNomipaq {
  const alta = ultimoMovimiento(e.movimientosImss, "ALTA");
  const modSalario = ultimoMovimiento(
    e.movimientosImss,
    "MODIFICACION_SALARIO",
  );
  const baja = ultimoMovimiento(e.movimientosImss, "BAJA");
  const reingreso = ultimoMovimiento(e.movimientosImss, "REINGRESO");

  return {
    no_empleado: texto(e.noEmpleadoOficial),
    apellido_paterno: texto(e.apellidoPaterno),
    apellido_materno: texto(e.apellidoMaterno),
    nombres: texto(e.nombres),
    nss: texto(e.nss),
    rfc: texto(e.rfc),
    curp: texto(e.curp),
    fecha_nacimiento: formatearFecha(e.fechaNacimiento),
    sdi_idse: formatearMonto(e.sdiIdse),
    sexo: texto(e.sexo),
    lugar_nacimiento: texto(e.lugarNacimiento),
    cp_fiscal: texto(e.cpFiscal),
    estado_civil: texto(e.estadoCivil),

    fecha_alta: formatearFecha(alta?.fechaEfectiva ?? e.fechaAlta),
    folio_alta: texto(alta?.folioIdse ?? e.folioAlta),
    fecha_movimiento_alta: formatearFecha(
      alta?.fechaMovimiento ?? e.fechaMovimientoAlta,
    ),

    fecha_modificacion_salario: formatearFecha(
      modSalario?.fechaEfectiva ?? e.fechaModificacionSalario,
    ),
    nuevo_sdi: formatearMonto(modSalario?.sdi ?? e.nuevoSdi),
    folio_modificacion_salario: texto(
      modSalario?.folioIdse ?? e.folioModificacion,
    ),
    fecha_movimiento_modificacion_salario: formatearFecha(
      modSalario?.fechaMovimiento ?? e.fechaMovimientoModificacion,
    ),

    fecha_baja: formatearFecha(baja?.fechaEfectiva ?? e.fechaBaja),
    folio_baja: texto(baja?.folioIdse ?? e.folioBaja),
    fecha_movimiento_baja: formatearFecha(
      baja?.fechaMovimiento ?? e.fechaMovimientoBaja,
    ),

    sdi_reingreso: formatearMonto(reingreso?.sdi ?? e.sdiActual),
    fecha_reingreso: formatearFecha(
      reingreso?.fechaEfectiva ?? e.fechaReingreso,
    ),
    folio_reingreso: texto(reingreso?.folioIdse ?? e.folioReingreso),
    fecha_movimiento_reingreso: formatearFecha(
      reingreso?.fechaMovimiento ?? e.fechaMovimientoReingreso,
    ),

    domicilio: texto(e.domicilio),
    cp: texto(e.cp),
    credito_infonavit: texto(e.creditoInfonavit),
    vsm_cuota_fija: texto(e.vsmCuotaFija),
    cuenta: texto(e.cuenta),
    clabe: texto(e.clabe),
    banco: texto(e.banco),
    puesto: texto(e.puesto),
    ciudad: texto(e.ciudad),
    estado: texto(e.estado),
    no_empleado_original: texto(e.noEmpleadoOriginal),
  };
}

/** Devuelve los valores de la fila en el orden de columnas del layout. */
export function filaAArreglo(fila: FilaNomipaq): string[] {
  return LAYOUT_NOMIPAQ.map((c) => fila[c.clave] ?? "");
}

// ---------------------------------------------------------------------------
// Reglas de exportabilidad (spec §4 y §5)
// ---------------------------------------------------------------------------

export interface MotivoNoExportable {
  codigo: string;
  detalle: string;
}

export function motivosNoExportable(
  e: EmpleadoConsolidado,
): MotivoNoExportable[] {
  const motivos: MotivoNoExportable[] = [];
  const agregar = (codigo: string, detalle: string) =>
    motivos.push({ codigo, detalle });

  if (!e.noEmpleadoOficial)
    agregar("falta_no_empleado_oficial", "No. EMPLEADO oficial no asignado");
  if (!e.apellidoPaterno)
    agregar("falta_apellido_paterno", "APELLIDO PATERNO vacío");
  if (!e.nombres) agregar("falta_nombres", "NOMBRE (S) vacío");

  // NSS
  if (!e.nss) {
    agregar("falta_nss", "NSS vacío");
  } else {
    const nss = sanitizarNSS(e.nss);
    if (!nss.valido)
      agregar("nss_invalido", `NSS inválido: ${nss.errores.join(", ")}`);
  }

  // RFC
  if (!e.rfc) {
    agregar("falta_rfc", "RFC vacío");
  } else {
    const rfc = sanitizarRFC(e.rfc);
    if (!rfc.valido)
      agregar("rfc_invalido", `RFC inválido: ${rfc.errores.join(", ")}`);
  }

  // CURP
  if (!e.curp) {
    agregar("falta_curp", "CURP vacía");
  } else {
    const curp = sanitizarCURP(e.curp);
    if (!curp.valido)
      agregar("curp_invalida", `CURP inválida: ${curp.errores.join(", ")}`);
  }

  // Fecha de nacimiento
  if (!e.fechaNacimiento) {
    agregar("falta_fecha_nacimiento", "FECHA DE NACIMIENTO vacía");
  } else {
    const fn = parsearFecha(e.fechaNacimiento);
    if (!fn.valido || !fn.valor)
      agregar("fecha_nacimiento_invalida", "FECHA DE NACIMIENTO inválida");
  }

  // SDI IDSE (> 0)
  const sdi = e.sdiIdse ? Number(e.sdiIdse) : Number.NaN;
  if (!e.sdiIdse || !Number.isFinite(sdi) || sdi <= 0) {
    agregar("sdi_idse_invalido", "SDI IDSE nulo o menor/igual a 0.00");
  }

  // CP fiscal (5 dígitos; requerido para timbrado CFDI 4.0)
  if (!e.cpFiscal) {
    agregar("cp_fiscal_faltante", "Código Postal fiscal vacío");
  } else {
    const cp = sanitizarCP(e.cpFiscal);
    if (!cp.valido)
      agregar(
        "cp_fiscal_invalido",
        `Código Postal fiscal inválido: ${cp.errores.join(", ")}`,
      );
  }

  // CLABE: solo bloquea si está presente y es inválida (método de pago transferencia).
  if (e.clabe && e.clabe.trim() !== "") {
    const clabe = sanitizarCLABE(e.clabe);
    if (!clabe.valido)
      agregar("clabe_invalida", `CLABE inválida: ${clabe.errores.join(", ")}`);
  }

  return motivos;
}

export function esExportable(e: EmpleadoConsolidado): boolean {
  return motivosNoExportable(e).length === 0;
}
