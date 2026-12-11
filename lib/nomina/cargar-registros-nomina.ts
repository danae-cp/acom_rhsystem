import { asc, eq } from "drizzle-orm";
import { db, schema } from "../db";
import type { FilaExportacionNomina } from "./exportar-registros-nomina";

/** Carga el desglose completo con la identidad necesaria para el XLSX. */
export async function cargarRegistrosNomina(): Promise<
  FilaExportacionNomina[]
> {
  return db
    .select({
      registro: schema.nominaRegistros,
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
