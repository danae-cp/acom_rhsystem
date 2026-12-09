import { ABREVIATURA_POR_PLAZA } from "../importacion/plazas";
import type { Ejecutor } from "../db/ejecutor";
import * as schema from "../db/schema";
import {
  descomponerNoEmpleadoOficial,
  type PartesNoEmpleadoOficial,
} from "../nomina/no-empleado-oficial";

/**
 * Alertas de coherencia entre el No. empleado oficial y la plaza.
 *
 * El No. oficial codifica el estado (`<Línea><Estado 1..32>-<Consecutivo>`).
 * Si el estado del número no corresponde a la plaza de la relación, se muestra
 * un WARNING para que el usuario decida; nunca se corrige automáticamente.
 */

export interface MapaEstados {
  /** Código de plaza (COLIMA, GDL, ...) -> estado numérico oficial. */
  estadoPorPlaza: Map<string, number>;
  /** Código numérico de estado -> nombre oficial (Ciudad de México, ...). */
  nombrePorEstado: Map<number, string>;
}

export function partesDeNoEmpleado(valor: string | null): PartesNoEmpleadoOficial | null {
  return descomponerNoEmpleadoOficial(valor);
}

export function alertaNoEmpleadoPlaza(
  noEmpleadoOficial: string | null,
  plazaCodigo: string | null,
  mapa: MapaEstados,
): string | null {
  const partes = descomponerNoEmpleadoOficial(noEmpleadoOficial);
  if (!partes || !plazaCodigo) return null;

  const esperado = mapa.estadoPorPlaza.get(plazaCodigo);
  if (!esperado || partes.estado === esperado) return null;

  const nombre = mapa.nombrePorEstado.get(partes.estado) ?? "otro estado";
  const codigo = String(partes.estado).padStart(2, "0");
  return `El No. de Empleado dice ${nombre} (${codigo}) pero la plaza es ${plazaCodigo}. Revisar.`;
}

/** Carga abreviaturas y nombres de estado desde los catálogos de la BD. */
export async function cargarMapaEstados(ejecutor: Ejecutor): Promise<MapaEstados> {
  const [mapeos, estados] = await Promise.all([
    ejecutor
      .select({
        abreviatura: schema.mapeoAbreviaturaFuente.abreviaturaFuente,
        estado: schema.mapeoAbreviaturaFuente.estadoCodigoNumerico,
      })
      .from(schema.mapeoAbreviaturaFuente),
    ejecutor
      .select({
        numero: schema.catalogoCodigosEstado.codigoNumerico,
        nombre: schema.catalogoCodigosEstado.estado,
      })
      .from(schema.catalogoCodigosEstado),
  ]);

  const estadoPorAbreviatura = new Map<string, number>();
  for (const fila of mapeos) {
    if (fila.estado !== null) estadoPorAbreviatura.set(fila.abreviatura, fila.estado);
  }

  const estadoPorPlaza = new Map<string, number>();
  for (const [plaza, abreviatura] of Object.entries(ABREVIATURA_POR_PLAZA)) {
    const estado = estadoPorAbreviatura.get(abreviatura);
    if (estado !== undefined) estadoPorPlaza.set(plaza, estado);
  }

  return {
    estadoPorPlaza,
    nombrePorEstado: new Map(estados.map((fila) => [fila.numero, fila.nombre])),
  };
}
