import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import {
  datosBancarios,
  datosContacto,
  domicilios,
  identificaciones,
  movimientosImss,
  nominaRegistros,
  personas,
  relacionesLaborales,
} from "../db/schema";
import type { EstatusEmpleado } from "./estatus-empleado";

/**
 * Tipos de dominio para el motor de exportación a Nomipaq.
 * Se derivan del esquema Drizzle (Fase 1) para mantener consistencia.
 */

export type Persona = InferSelectModel<typeof personas>;
export type RelacionLaboral = InferSelectModel<typeof relacionesLaborales>;
export type Domicilio = InferSelectModel<typeof domicilios>;
export type DatosBancarios = InferSelectModel<typeof datosBancarios>;
export type DatosContacto = InferSelectModel<typeof datosContacto>;
export type Identificacion = InferSelectModel<typeof identificaciones>;
export type MovimientoIMSS = InferSelectModel<typeof movimientosImss>;
export type RegistroNomina = InferSelectModel<typeof nominaRegistros>;
export type RegistroNominaInsert = InferInsertModel<typeof nominaRegistros>;
export type { EstatusEmpleado };

/** Paquete de registros de una persona y todas sus entidades relacionadas. */
export interface EntradaEmpleado {
  persona: Persona;
  relacionesLaborales: RelacionLaboral[];
  domicilios: Domicilio[];
  datosBancarios: DatosBancarios | null;
  datosContacto: DatosContacto | null;
  identificaciones: Identificacion[];
  movimientosImss: MovimientoIMSS[];
  /** Mapa contextoId -> código de pagadora (ej. `anaya_intela`). */
  contextosPorId?: Record<string, string>;
  /** Mapa plazaId -> código de plaza (ej. `COLIMA`). */
  plazasPorId?: Record<string, string>;
  /** Mapa distritoId -> código de distrito (ej. `LOPEZ_MATEOS`). */
  distritosPorId?: Record<string, string>;
}

/** Empleado consolidado: una fila por relación laboral (Base Maestra). */
export interface EmpleadoConsolidado {
  personaId: string;
  relacionLaboralId: string;

  // Identidad
  curp: string | null;
  rfc: string | null;
  nss: string | null;
  apellidoPaterno: string | null;
  apellidoMaterno: string | null;
  nombres: string | null;
  nombreCompleto: string | null;
  fechaNacimiento: string | null; // ISO YYYY-MM-DD
  sexo: string | null;
  lugarNacimiento: string | null;

  // Relación laboral
  noEmpleadoOriginal: string | null;
  noEmpleadoOficial: string | null;
  sdiIdse: string | null; // NUMERIC(12,4) como string
  puesto: string | null;
  fechaAlta: string | null;
  fechaBaja: string | null;
  fechaReingreso: string | null;
  estatusOperativo: string;
  estatusEmpleado: EstatusEmpleado;

  // Captura IDSE por evento; el exportador repite FOLIO / FECHA MOVIMIENTO.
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

  pagadora: string | null; // código del contexto
  plaza: string | null;
  distrito: string | null;

  // Domicilio
  domicilio: string | null;
  colonia: string | null;
  cp: string | null;
  cpFiscal: string | null;
  ciudad: string | null;
  municipio: string | null;
  estado: string | null;
  estadoCivil: string | null;

  // Bancarios
  banco: string | null;
  clabe: string | null;
  cuenta: string | null;

  // Infonavit (no modelado en Fase 1; reservado)
  creditoInfonavit: string | null;
  vsmCuotaFija: string | null;

  // IMSS (append-only) para columnas de movimientos
  movimientosImss: MovimientoIMSS[];
}
