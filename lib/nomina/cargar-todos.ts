import { asc } from "drizzle-orm";
import { db, schema } from "../db";
import { consolidarEmpleadoDesdeDatos } from "./consolidar-empleado";
import type { EmpleadoConsolidado, EntradaEmpleado } from "./tipos";

/**
 * Carga masiva para la exportación.
 *
 * A diferencia de `cargarEntradaEmpleado` (una persona a la vez), aquí se
 * consultan todas las tablas relacionadas en bloque y se agrupan en memoria.
 * Así la pantalla de exportación resuelve ~100 empleados con 9 consultas en
 * lugar de cientos, lo que importa con la latencia de Neon.
 */

function agruparPorPersona<T extends { personaId: string }>(filas: T[]): Map<string, T[]> {
  const mapa = new Map<string, T[]>();
  for (const fila of filas) {
    const lista = mapa.get(fila.personaId);
    if (lista) lista.push(fila);
    else mapa.set(fila.personaId, [fila]);
  }
  return mapa;
}

export async function cargarTodosLosEmpleados(): Promise<EmpleadoConsolidado[]> {
  const [
    personas,
    relaciones,
    domicilios,
    bancos,
    contactos,
    movimientos,
    contextos,
    plazas,
    distritos,
  ] = await Promise.all([
    db.select().from(schema.personas).orderBy(asc(schema.personas.nombreCompleto)),
    db.select().from(schema.relacionesLaborales),
    db.select().from(schema.domicilios),
    db.select().from(schema.datosBancarios),
    db.select().from(schema.datosContacto),
    db.select().from(schema.movimientosImss),
    db
      .select({ id: schema.contextos.id, codigo: schema.contextos.codigo })
      .from(schema.contextos),
    db.select({ id: schema.plazas.id, codigo: schema.plazas.codigo }).from(schema.plazas),
    db.select({ id: schema.distritos.id, codigo: schema.distritos.codigo }).from(schema.distritos),
  ]);

  const relacionesPorPersona = agruparPorPersona(relaciones);
  const domiciliosPorPersona = agruparPorPersona(domicilios);
  const movimientosPorPersona = agruparPorPersona(movimientos);
  const bancoPorPersona = new Map(bancos.map((banco) => [banco.personaId, banco]));
  const contactoPorPersona = new Map(contactos.map((contacto) => [contacto.personaId, contacto]));

  const contextosPorId = Object.fromEntries(contextos.map((c) => [c.id, c.codigo]));
  const plazasPorId = Object.fromEntries(plazas.map((p) => [p.id, p.codigo]));
  const distritosPorId = Object.fromEntries(distritos.map((d) => [d.id, d.codigo]));

  const consolidados: EmpleadoConsolidado[] = [];

  for (const persona of personas) {
    const entrada: EntradaEmpleado = {
      persona,
      relacionesLaborales: relacionesPorPersona.get(persona.id) ?? [],
      domicilios: domiciliosPorPersona.get(persona.id) ?? [],
      datosBancarios: bancoPorPersona.get(persona.id) ?? null,
      datosContacto: contactoPorPersona.get(persona.id) ?? null,
      identificaciones: [],
      movimientosImss: movimientosPorPersona.get(persona.id) ?? [],
      contextosPorId,
      plazasPorId,
      distritosPorId,
    };

    consolidados.push(...consolidarEmpleadoDesdeDatos(entrada));
  }

  return consolidados;
}
