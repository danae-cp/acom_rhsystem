import { asc, eq, isNotNull, isNull } from "drizzle-orm";
import { db, schema } from "../db";
import type { FilaSaneada } from "../importacion/promotor";
import { alertaNoEmpleadoPlaza, cargarMapaEstados } from "./alertas";

/**
 * Consultas de la bandeja de revisión (`/revision`).
 *
 * Dos fuentes de trabajo:
 *  1. `registros_revision`: filas que la importación rechazó por ERROR.
 *  2. `relaciones_laborales` sin plaza: importadas correctamente pero sin
 *     ubicación, por lo que aún no tienen No. oficial.
 */

export interface RegistroRevision {
  id: string;
  lote: string;
  filaOrigen: number;
  pagadoraCodigo: string | null;
  datos: FilaSaneada;
  errores: string[];
}

export interface RelacionSinPlaza {
  relacionId: string;
  personaId: string;
  nombreCompleto: string | null;
  curp: string | null;
  noEmpleadoOficial: string | null;
  noEmpleadoOriginal: string | null;
  pagadora: string | null;
  estatus: string;
  fuente: string | null;
}

export interface AlertaNoEmpleado {
  relacionId: string;
  personaId: string;
  nombreCompleto: string | null;
  noEmpleadoOficial: string;
  plaza: string;
  alerta: string;
}

function parsearErrores(motivos: string): string[] {
  try {
    const valor: unknown = JSON.parse(motivos);
    return Array.isArray(valor) ? valor.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [motivos];
  }
}

export async function listarPendientesRevision(): Promise<RegistroRevision[]> {
  const filas = await db
    .select({
      id: schema.registrosRevision.id,
      lote: schema.registrosRevision.lote,
      filaOrigen: schema.registrosRevision.filaOrigen,
      pagadoraCodigo: schema.registrosRevision.pagadoraCodigo,
      datos: schema.registrosRevision.datos,
      motivos: schema.registrosRevision.motivos,
    })
    .from(schema.registrosRevision)
    .where(eq(schema.registrosRevision.resuelto, false))
    .orderBy(asc(schema.registrosRevision.lote), asc(schema.registrosRevision.filaOrigen));

  return filas.map((fila) => ({
    id: fila.id,
    lote: fila.lote,
    filaOrigen: fila.filaOrigen,
    pagadoraCodigo: fila.pagadoraCodigo,
    datos: fila.datos,
    errores: parsearErrores(fila.motivos),
  }));
}

export async function listarRelacionesSinPlaza(): Promise<RelacionSinPlaza[]> {
  return db
    .select({
      relacionId: schema.relacionesLaborales.id,
      personaId: schema.personas.id,
      nombreCompleto: schema.personas.nombreCompleto,
      curp: schema.personas.curp,
      noEmpleadoOficial: schema.relacionesLaborales.noEmpleadoOficial,
      noEmpleadoOriginal: schema.relacionesLaborales.noEmpleadoOriginal,
      pagadora: schema.contextos.codigo,
      estatus: schema.relacionesLaborales.estatusOperativo,
      fuente: schema.relacionesLaborales.fuente,
    })
    .from(schema.relacionesLaborales)
    .innerJoin(schema.personas, eq(schema.relacionesLaborales.personaId, schema.personas.id))
    .leftJoin(schema.contextos, eq(schema.relacionesLaborales.contextoId, schema.contextos.id))
    .where(isNull(schema.relacionesLaborales.plazaId))
    .orderBy(asc(schema.personas.nombreCompleto));
}

export async function listarAlertasNoEmpleado(): Promise<AlertaNoEmpleado[]> {
  const mapa = await cargarMapaEstados(db);
  const filas = await db
    .select({
      relacionId: schema.relacionesLaborales.id,
      personaId: schema.personas.id,
      nombreCompleto: schema.personas.nombreCompleto,
      noEmpleadoOficial: schema.relacionesLaborales.noEmpleadoOficial,
      plaza: schema.plazas.codigo,
    })
    .from(schema.relacionesLaborales)
    .innerJoin(schema.personas, eq(schema.relacionesLaborales.personaId, schema.personas.id))
    .innerJoin(schema.plazas, eq(schema.relacionesLaborales.plazaId, schema.plazas.id))
    .where(isNotNull(schema.relacionesLaborales.noEmpleadoOficial));

  const alertas: AlertaNoEmpleado[] = [];
  for (const fila of filas) {
    if (!fila.noEmpleadoOficial || !fila.plaza) continue;
    const alerta = alertaNoEmpleadoPlaza(fila.noEmpleadoOficial, fila.plaza, mapa);
    if (alerta) {
      alertas.push({
        relacionId: fila.relacionId,
        personaId: fila.personaId,
        nombreCompleto: fila.nombreCompleto,
        noEmpleadoOficial: fila.noEmpleadoOficial,
        plaza: fila.plaza,
        alerta,
      });
    }
  }
  return alertas;
}
