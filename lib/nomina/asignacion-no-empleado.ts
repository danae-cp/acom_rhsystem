import { eq, like } from "drizzle-orm";
import type { Ejecutor } from "../db/ejecutor";
import * as schema from "../db/schema";
import { ABREVIATURA_POR_PLAZA } from "../importacion/plazas";
import { generarNoEmpleadoOficial } from "./no-empleado-oficial";

/**
 * Asignación del No. empleado oficial `<Línea><Estado>-<Consecutivo 5>`.
 *
 * El consecutivo es el máximo existente para ese prefijo + 1, leído dentro de la
 * transacción que inserta la relación. La restricción UNIQUE de
 * `no_empleado_oficial` evita duplicados aunque dos importaciones coincidan.
 */

/** Línea por defecto cuando la asignación se hace fuera del wizard. */
export const LINEA_NO_EMPLEADO_POR_DEFECTO = 1;

export async function estadoNumericoDePlaza(ejecutor: Ejecutor, plazaCodigo: string): Promise<number> {
  const abreviatura = ABREVIATURA_POR_PLAZA[plazaCodigo];
  if (!abreviatura) {
    throw new Error(`La plaza ${plazaCodigo} no tiene estado asignado para generar el No. empleado.`);
  }

  const [fila] = await ejecutor
    .select({ estado: schema.mapeoAbreviaturaFuente.estadoCodigoNumerico })
    .from(schema.mapeoAbreviaturaFuente)
    .where(eq(schema.mapeoAbreviaturaFuente.abreviaturaFuente, abreviatura))
    .limit(1);

  if (!fila?.estado) {
    throw new Error(`Abreviatura ${abreviatura} sin estado numérico en el catálogo.`);
  }
  return fila.estado;
}

export async function siguienteNoEmpleadoOficial(
  ejecutor: Ejecutor,
  linea: number,
  plazaCodigo: string,
): Promise<string> {
  const estado = await estadoNumericoDePlaza(ejecutor, plazaCodigo);
  const prefijo = `${linea}${estado}-`;

  const existentes = await ejecutor
    .select({ oficial: schema.relacionesLaborales.noEmpleadoOficial })
    .from(schema.relacionesLaborales)
    .where(like(schema.relacionesLaborales.noEmpleadoOficial, `${prefijo}%`));

  const maximo = existentes.reduce(
    (mayor, fila) => Math.max(mayor, Number(fila.oficial?.slice(prefijo.length) ?? 0)),
    0,
  );

  return generarNoEmpleadoOficial(linea, estado, maximo + 1);
}
