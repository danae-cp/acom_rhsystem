import { asc, eq } from "drizzle-orm";
import { db, schema } from "../db";
import type { EstatusEmpleado } from "./estatus-empleado";
import type { FilaExportacionNomina } from "./exportar-registros-nomina";

export interface FilaNominaDetalle extends FilaExportacionNomina {
  personaId: string;
  puesto: string | null;
  noEmpleadoOficial: string | null;
  estatusEmpleado: EstatusEmpleado;
}

/** Carga una fila por nómina, con identidad y relación laboral; no agrega montos. */
export async function cargarRegistrosNomina(): Promise<FilaNominaDetalle[]> {
  return db
    .select({
      registro: schema.nominaRegistros,
      personaId: schema.personas.id,
      puesto: schema.relacionesLaborales.puesto,
      noEmpleadoOficial: schema.relacionesLaborales.noEmpleadoOficial,
      estatusEmpleado: schema.relacionesLaborales.estatusEmpleado,
      plaza: schema.plazas.codigo,
      nombreCompleto: schema.personas.nombreCompleto,
      rfc: schema.personas.rfc,
      nss: schema.personas.nss,
    })
    .from(schema.nominaRegistros)
    .innerJoin(
      schema.relacionesLaborales,
      eq(
        schema.nominaRegistros.relacionLaboralId,
        schema.relacionesLaborales.id,
      ),
    )
    .innerJoin(
      schema.personas,
      eq(schema.relacionesLaborales.personaId, schema.personas.id),
    )
    .leftJoin(
      schema.plazas,
      eq(schema.relacionesLaborales.plazaId, schema.plazas.id),
    )
    .orderBy(
      asc(schema.nominaRegistros.periodoDe),
      asc(schema.nominaRegistros.periodoA),
      asc(schema.personas.nombreCompleto),
    );
}
