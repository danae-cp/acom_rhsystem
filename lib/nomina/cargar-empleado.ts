import { eq, inArray } from "drizzle-orm";
import { db, schema } from "../db";
import type { Ejecutor } from "../db/ejecutor";
import { consolidarEmpleadoDesdeDatos } from "./consolidar-empleado";
import type { EmpleadoConsolidado, EntradaEmpleado } from "./tipos";

/**
 * Capa de carga (producción): consulta todas las tablas relacionadas de una
 * persona y las consolida en una fila por relación laboral.
 *
 * `ejecutor` permite reutilizar la misma función dentro de una transacción
 * (tests de integración) o con el cliente HTTP por defecto (aplicación).
 */

export async function cargarEntradaEmpleado(
  personaId: string,
  ejecutor: Ejecutor = db,
): Promise<EntradaEmpleado | null> {
  const [persona] = await ejecutor
    .select()
    .from(schema.personas)
    .where(eq(schema.personas.id, personaId))
    .limit(1);
  if (!persona) return null;

  const [relacionesLaborales, domicilios, banco, contacto, identificaciones, movimientosImss] =
    await Promise.all([
      ejecutor
        .select()
        .from(schema.relacionesLaborales)
        .where(eq(schema.relacionesLaborales.personaId, personaId)),
      ejecutor.select().from(schema.domicilios).where(eq(schema.domicilios.personaId, personaId)),
      ejecutor
        .select()
        .from(schema.datosBancarios)
        .where(eq(schema.datosBancarios.personaId, personaId))
        .limit(1),
      ejecutor
        .select()
        .from(schema.datosContacto)
        .where(eq(schema.datosContacto.personaId, personaId))
        .limit(1),
      ejecutor
        .select()
        .from(schema.identificaciones)
        .where(eq(schema.identificaciones.personaId, personaId)),
      ejecutor
        .select()
        .from(schema.movimientosImss)
        .where(eq(schema.movimientosImss.personaId, personaId)),
    ]);

  const contextoIds = [
    ...new Set(relacionesLaborales.map((r) => r.contextoId).filter((id): id is string => Boolean(id))),
  ];
  const plazaIds = [
    ...new Set(relacionesLaborales.map((r) => r.plazaId).filter((id): id is string => Boolean(id))),
  ];
  const distritoIds = [
    ...new Set(relacionesLaborales.map((r) => r.distritoId).filter((id): id is string => Boolean(id))),
  ];

  const [contextos, plazas, distritos] = await Promise.all([
    contextoIds.length
      ? ejecutor
          .select({ id: schema.contextos.id, codigo: schema.contextos.codigo })
          .from(schema.contextos)
          .where(inArray(schema.contextos.id, contextoIds))
      : Promise.resolve([]),
    plazaIds.length
      ? ejecutor
          .select({ id: schema.plazas.id, codigo: schema.plazas.codigo })
          .from(schema.plazas)
          .where(inArray(schema.plazas.id, plazaIds))
      : Promise.resolve([]),
    distritoIds.length
      ? ejecutor
          .select({ id: schema.distritos.id, codigo: schema.distritos.codigo })
          .from(schema.distritos)
          .where(inArray(schema.distritos.id, distritoIds))
      : Promise.resolve([]),
  ]);

  return {
    persona,
    relacionesLaborales,
    domicilios,
    datosBancarios: banco[0] ?? null,
    datosContacto: contacto[0] ?? null,
    identificaciones,
    movimientosImss,
    contextosPorId: Object.fromEntries(contextos.map((c) => [c.id, c.codigo])),
    plazasPorId: Object.fromEntries(plazas.map((p) => [p.id, p.codigo])),
    distritosPorId: Object.fromEntries(distritos.map((d) => [d.id, d.codigo])),
  };
}

export async function consolidarEmpleado(
  personaId: string,
  ejecutor: Ejecutor = db,
): Promise<EmpleadoConsolidado[]> {
  const entrada = await cargarEntradaEmpleado(personaId, ejecutor);
  return entrada ? consolidarEmpleadoDesdeDatos(entrada) : [];
}
