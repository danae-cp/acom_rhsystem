import { asc, count, eq, sum } from "drizzle-orm";
import { db, schema } from "../db";
import { validarPersona } from "../revision/validar-persona";
import { construirSeriesNomina, type PuntoSerieNomina } from "./series-nomina";

export interface Distribucion {
  etiqueta: string;
  valor: number;
}

export interface Estadisticas {
  personas: number;
  relaciones: number;
  activos: number;
  incapacitados: number;
  conErrores: number;
  sinCurp: number;
  nssDuplicados: number;
  porPagadora: Distribucion[];
  porEstatus: Distribucion[];
  nomina: PuntoSerieNomina[];
}

/**
 * Métricas del Dashboard. Las personas se validan en memoria con las mismas
 * reglas de la bandeja de revisión; el volumen actual (cientos) lo permite.
 */
export async function obtenerEstadisticas(): Promise<Estadisticas> {
  const [
    personas,
    [relaciones],
    [activos],
    [incapacitados],
    porPagadoraRows,
    porEstatusRows,
    nominaRows,
  ] = await Promise.all([
    db
      .select({
        curp: schema.personas.curp,
        rfc: schema.personas.rfc,
        nss: schema.personas.nss,
        fechaNacimiento: schema.personas.fechaNacimiento,
      })
      .from(schema.personas),
    db.select({ valor: count() }).from(schema.relacionesLaborales),
    db
      .select({ valor: count() })
      .from(schema.relacionesLaborales)
      .where(eq(schema.relacionesLaborales.estatusEmpleado, "ACTIVO")),
    db
      .select({ valor: count() })
      .from(schema.relacionesLaborales)
      .where(eq(schema.relacionesLaborales.estatusEmpleado, "INCAPACIDAD")),
    db
      .select({ etiqueta: schema.contextos.codigo, valor: count() })
      .from(schema.relacionesLaborales)
      .leftJoin(
        schema.contextos,
        eq(schema.relacionesLaborales.contextoId, schema.contextos.id),
      )
      .groupBy(schema.contextos.codigo),
    db
      .select({
        etiqueta: schema.relacionesLaborales.estatusOperativo,
        valor: count(),
      })
      .from(schema.relacionesLaborales)
      .groupBy(schema.relacionesLaborales.estatusOperativo),
    db
      .select({
        periodoDe: schema.nominaRegistros.periodoDe,
        periodoA: schema.nominaRegistros.periodoA,
        percepciones: sum(schema.nominaRegistros.totalPercepcion),
        deducciones: sum(schema.nominaRegistros.totalDeduccion),
        total: sum(schema.nominaRegistros.total),
      })
      .from(schema.nominaRegistros)
      .groupBy(
        schema.nominaRegistros.periodoDe,
        schema.nominaRegistros.periodoA,
      )
      .orderBy(
        asc(schema.nominaRegistros.periodoDe),
        asc(schema.nominaRegistros.periodoA),
      ),
  ]);

  let conErrores = 0;
  let sinCurp = 0;
  const conteoNss = new Map<string, number>();

  for (const persona of personas) {
    if (!persona.curp) sinCurp++;
    if (validarPersona(persona).some((h) => h.nivel === "ERROR")) conErrores++;
    if (persona.nss)
      conteoNss.set(persona.nss, (conteoNss.get(persona.nss) ?? 0) + 1);
  }

  const ordenar = (lista: Distribucion[]) =>
    lista.sort((a, b) => b.valor - a.valor);

  return {
    personas: personas.length,
    relaciones: relaciones?.valor ?? 0,
    activos: activos?.valor ?? 0,
    incapacitados: incapacitados?.valor ?? 0,
    conErrores,
    sinCurp,
    nssDuplicados: [...conteoNss.values()].filter((n) => n > 1).length,
    porPagadora: ordenar(
      porPagadoraRows.map((r) => ({
        etiqueta: r.etiqueta ?? "SIN_PAGADORA",
        valor: r.valor,
      })),
    ),
    porEstatus: ordenar(
      porEstatusRows.map((r) => ({ etiqueta: r.etiqueta, valor: r.valor })),
    ),
    nomina: construirSeriesNomina(nominaRows),
  };
}
