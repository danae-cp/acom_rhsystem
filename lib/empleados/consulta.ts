import { and, asc, count, desc, eq, ilike, inArray, or, type SQL } from "drizzle-orm";
import { db, schema } from "../db";
import { validarPersona, type Hallazgo } from "../revision/validar-persona";
import { alertaNoEmpleadoPlaza, cargarMapaEstados } from "../revision/alertas";
import { ESTATUS_EMPLEADO, type EstatusEmpleado } from "../nomina/estatus-empleado";
import { escaparLike, TAMANO_PAGINA, type FiltrosEmpleados } from "./paginacion";

export interface FilaEmpleado {
  relacionId: string;
  personaId: string;
  nombreCompleto: string | null;
  curp: string | null;
  rfc: string | null;
  nss: string | null;
  fechaNacimiento: string | null;
  noEmpleadoOficial: string | null;
  noEmpleadoOriginal: string | null;
  estatusEmpleado: EstatusEmpleado;
  /** Fecha ISO del último cambio de estatus (null si nunca se ha cambiado). */
  estatusDesde: string | null;
  pagadora: string | null;
  plaza: string | null;
  sdiIdse: string | null;
  hallazgos: Hallazgo[];
  /** WARNING de coherencia entre el estado del No. oficial y la plaza. */
  alertaNoEmpleado: string | null;
}

function condicionesDe(f: FiltrosEmpleados): SQL | undefined {
  const condiciones: (SQL | undefined)[] = [];

  if (f.q) {
    const patron = `%${escaparLike(f.q)}%`;
    condiciones.push(
      or(
        ilike(schema.personas.nombreCompleto, patron),
        ilike(schema.personas.curp, patron),
        ilike(schema.personas.rfc, patron),
        ilike(schema.personas.nss, patron),
        ilike(schema.relacionesLaborales.noEmpleadoOficial, patron),
        ilike(schema.relacionesLaborales.noEmpleadoOriginal, patron),
      ),
    );
  }
  if (f.plaza) condiciones.push(eq(schema.plazas.codigo, f.plaza));
  if (f.estatus) {
    condiciones.push(eq(schema.relacionesLaborales.estatusEmpleado, f.estatus));
  }

  return and(...condiciones);
}

/** Lista paginada de relaciones laborales (una fila por relación). */
export async function listarEmpleados(
  f: FiltrosEmpleados,
): Promise<{ filas: FilaEmpleado[]; total: number }> {
  const where = condicionesDe(f);
  const offset = (f.pagina - 1) * TAMANO_PAGINA;

  const [filas, [conteo], mapaEstados] = await Promise.all([
    db
      .select({
        relacionId: schema.relacionesLaborales.id,
        personaId: schema.personas.id,
        nombreCompleto: schema.personas.nombreCompleto,
        curp: schema.personas.curp,
        rfc: schema.personas.rfc,
        nss: schema.personas.nss,
        fechaNacimiento: schema.personas.fechaNacimiento,
        noEmpleadoOficial: schema.relacionesLaborales.noEmpleadoOficial,
        noEmpleadoOriginal: schema.relacionesLaborales.noEmpleadoOriginal,
        estatusEmpleado: schema.relacionesLaborales.estatusEmpleado,
        pagadora: schema.contextos.codigo,
        plaza: schema.plazas.codigo,
        sdiIdse: schema.relacionesLaborales.sdiIdse,
      })
      .from(schema.relacionesLaborales)
      .innerJoin(schema.personas, eq(schema.relacionesLaborales.personaId, schema.personas.id))
      .leftJoin(schema.contextos, eq(schema.relacionesLaborales.contextoId, schema.contextos.id))
      .leftJoin(schema.plazas, eq(schema.relacionesLaborales.plazaId, schema.plazas.id))
      .where(where)
      .orderBy(asc(schema.personas.nombreCompleto), asc(schema.relacionesLaborales.noEmpleadoOficial))
      .limit(TAMANO_PAGINA)
      .offset(offset),
    db
      .select({ valor: count() })
      .from(schema.relacionesLaborales)
      .innerJoin(schema.personas, eq(schema.relacionesLaborales.personaId, schema.personas.id))
      .leftJoin(schema.plazas, eq(schema.relacionesLaborales.plazaId, schema.plazas.id))
      .where(where),
    cargarMapaEstados(db),
  ]);

  const ultimosCambios = filas.length
    ? await db
        .selectDistinctOn([schema.historialEstatusEmpleado.relacionLaboralId], {
          relacionLaboralId: schema.historialEstatusEmpleado.relacionLaboralId,
          fechaCambio: schema.historialEstatusEmpleado.fechaCambio,
        })
        .from(schema.historialEstatusEmpleado)
        .where(
          inArray(
            schema.historialEstatusEmpleado.relacionLaboralId,
            filas.map((fila) => fila.relacionId),
          ),
        )
        .orderBy(
          asc(schema.historialEstatusEmpleado.relacionLaboralId),
          desc(schema.historialEstatusEmpleado.fechaCambio),
        )
    : [];

  const desdePorRelacion = new Map(
    ultimosCambios.map((cambio) => [
      cambio.relacionLaboralId,
      cambio.fechaCambio.toISOString(),
    ]),
  );

  return {
    filas: filas.map((fila) => ({
      ...fila,
      estatusDesde: desdePorRelacion.get(fila.relacionId) ?? null,
      hallazgos: validarPersona(fila),
      alertaNoEmpleado: alertaNoEmpleadoPlaza(
        fila.noEmpleadoOficial,
        fila.plaza,
        mapaEstados,
      ),
    })),
    total: conteo?.valor ?? 0,
  };
}

export async function obtenerOpcionesFiltro(): Promise<{
  plazas: { codigo: string; nombre: string }[];
  estatus: EstatusEmpleado[];
}> {
  const plazas = await db
    .select({ codigo: schema.plazas.codigo, nombre: schema.plazas.nombre })
    .from(schema.plazas)
    .orderBy(asc(schema.plazas.nombre));
  return { plazas, estatus: [...ESTATUS_EMPLEADO] };
}
