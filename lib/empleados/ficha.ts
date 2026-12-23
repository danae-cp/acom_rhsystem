import { asc, desc, eq } from "drizzle-orm";
import { db, schema } from "../db";
import type { EstatusEmpleado } from "../nomina/estatus-empleado";
import type { RegistroNomina } from "../nomina/tipos";

/**
 * Consulta de la ficha 360 de una persona: identidad, relaciones laborales,
 * datos bancarios, contacto y domicilios. El enmascaramiento de PII se aplica
 * en la capa de presentación según el rol (ADR-005).
 */

export interface Ficha360Persona {
  id: string;
  curp: string | null;
  rfc: string | null;
  nss: string | null;
  nombreCompleto: string | null;
  apellidoPaterno: string | null;
  apellidoMaterno: string | null;
  nombres: string | null;
  fechaNacimiento: string | null;
  sexo: string | null;
  lugarNacimiento: string | null;
  estadoIdentidad: string;
}

export interface Ficha360Relacion {
  id: string;
  noEmpleadoOficial: string | null;
  noEmpleadoOriginal: string | null;
  estatus: string;
  estatusEmpleado: EstatusEmpleado;
  pagadora: string | null;
  plaza: string | null;
  distrito: string | null;
  puesto: string | null;
  sdi: string | null;
  sdiIdse: string | null;
  fechaAlta: string | null;
  fechaBaja: string | null;
  fechaReingreso: string | null;
  fuente: string | null;
}

export interface Ficha360Banco {
  banco: string | null;
  clabe: string | null;
  cuenta: string | null;
}

export interface Ficha360Contacto {
  telefonoPrincipal: string | null;
  telefonoSecundario: string | null;
  email: string | null;
  emailSecundario: string | null;
}

export interface Ficha360Domicilio {
  tipo: string;
  calle: string | null;
  numeroExterior: string | null;
  numeroInterior: string | null;
  colonia: string | null;
  codigoPostal: string | null;
  ciudad: string | null;
  municipio: string | null;
  estado: string | null;
}

export interface Ficha360CambioEstatus {
  id: string;
  relacionLaboralId: string;
  estatusAnterior: EstatusEmpleado | null;
  estatusNuevo: EstatusEmpleado;
  /** Fecha del cambio en ISO 8601 (UTC). */
  fechaCambio: string;
  usuarioEmail: string | null;
  motivo: string | null;
}

export interface Ficha360 {
  persona: Ficha360Persona;
  relaciones: Ficha360Relacion[];
  banco: Ficha360Banco | null;
  contacto: Ficha360Contacto | null;
  domicilios: Ficha360Domicilio[];
  nomina: RegistroNomina[];
  historialEstatus: Ficha360CambioEstatus[];
}

export async function obtenerFicha360(
  personaId: string,
): Promise<Ficha360 | null> {
  const [persona] = await db
    .select({
      id: schema.personas.id,
      curp: schema.personas.curp,
      rfc: schema.personas.rfc,
      nss: schema.personas.nss,
      nombreCompleto: schema.personas.nombreCompleto,
      apellidoPaterno: schema.personas.apellidoPaterno,
      apellidoMaterno: schema.personas.apellidoMaterno,
      nombres: schema.personas.nombres,
      fechaNacimiento: schema.personas.fechaNacimiento,
      sexo: schema.personas.sexo,
      lugarNacimiento: schema.personas.lugarNacimiento,
      estadoIdentidad: schema.personas.estadoIdentidad,
    })
    .from(schema.personas)
    .where(eq(schema.personas.id, personaId))
    .limit(1);

  if (!persona) return null;

  const [
    relaciones,
    bancos,
    contactos,
    domicilios,
    nominaRows,
    historialEstatusRows,
  ] = await Promise.all([
      db
        .select({
          id: schema.relacionesLaborales.id,
          noEmpleadoOficial: schema.relacionesLaborales.noEmpleadoOficial,
          noEmpleadoOriginal: schema.relacionesLaborales.noEmpleadoOriginal,
          estatus: schema.relacionesLaborales.estatusOperativo,
          estatusEmpleado: schema.relacionesLaborales.estatusEmpleado,
          pagadora: schema.contextos.codigo,
          plaza: schema.plazas.codigo,
          distrito: schema.distritos.nombre,
          puesto: schema.relacionesLaborales.puesto,
          sdi: schema.relacionesLaborales.sdi,
          sdiIdse: schema.relacionesLaborales.sdiIdse,
          fechaAlta: schema.relacionesLaborales.fechaAlta,
          fechaBaja: schema.relacionesLaborales.fechaBaja,
          fechaReingreso: schema.relacionesLaborales.fechaReingreso,
          fuente: schema.relacionesLaborales.fuente,
        })
        .from(schema.relacionesLaborales)
        .leftJoin(
          schema.contextos,
          eq(schema.relacionesLaborales.contextoId, schema.contextos.id),
        )
        .leftJoin(
          schema.plazas,
          eq(schema.relacionesLaborales.plazaId, schema.plazas.id),
        )
        .leftJoin(
          schema.distritos,
          eq(schema.relacionesLaborales.distritoId, schema.distritos.id),
        )
        .where(eq(schema.relacionesLaborales.personaId, personaId))
        .orderBy(asc(schema.relacionesLaborales.createdAt)),
      db
        .select({
          banco: schema.datosBancarios.banco,
          clabe: schema.datosBancarios.clabe,
          cuenta: schema.datosBancarios.cuenta,
        })
        .from(schema.datosBancarios)
        .where(eq(schema.datosBancarios.personaId, personaId))
        .limit(1),
      db
        .select({
          telefonoPrincipal: schema.datosContacto.telefonoPrincipal,
          telefonoSecundario: schema.datosContacto.telefonoSecundario,
          email: schema.datosContacto.email,
          emailSecundario: schema.datosContacto.emailSecundario,
        })
        .from(schema.datosContacto)
        .where(eq(schema.datosContacto.personaId, personaId))
        .limit(1),
      db
        .select({
          tipo: schema.domicilios.tipo,
          calle: schema.domicilios.calle,
          numeroExterior: schema.domicilios.numeroExterior,
          numeroInterior: schema.domicilios.numeroInterior,
          colonia: schema.domicilios.colonia,
          codigoPostal: schema.domicilios.codigoPostal,
          ciudad: schema.domicilios.ciudad,
          municipio: schema.domicilios.municipio,
          estado: schema.domicilios.estado,
        })
        .from(schema.domicilios)
        .where(eq(schema.domicilios.personaId, personaId))
        .orderBy(asc(schema.domicilios.tipo)),
      db
        .select({ registro: schema.nominaRegistros })
        .from(schema.nominaRegistros)
        .innerJoin(
          schema.relacionesLaborales,
          eq(
            schema.nominaRegistros.relacionLaboralId,
            schema.relacionesLaborales.id,
          ),
        )
        .where(eq(schema.relacionesLaborales.personaId, personaId))
        .orderBy(
          desc(schema.nominaRegistros.periodoDe),
          desc(schema.nominaRegistros.periodoA),
        ),
      db
        .select({
          id: schema.historialEstatusEmpleado.id,
          relacionLaboralId: schema.historialEstatusEmpleado.relacionLaboralId,
          estatusAnterior: schema.historialEstatusEmpleado.estatusAnterior,
          estatusNuevo: schema.historialEstatusEmpleado.estatusNuevo,
          fechaCambio: schema.historialEstatusEmpleado.fechaCambio,
          usuarioEmail: schema.historialEstatusEmpleado.usuarioEmail,
          motivo: schema.historialEstatusEmpleado.motivo,
        })
        .from(schema.historialEstatusEmpleado)
        .innerJoin(
          schema.relacionesLaborales,
          eq(
            schema.historialEstatusEmpleado.relacionLaboralId,
            schema.relacionesLaborales.id,
          ),
        )
        .where(eq(schema.relacionesLaborales.personaId, personaId))
        .orderBy(desc(schema.historialEstatusEmpleado.fechaCambio)),
    ]);

  return {
    persona,
    relaciones,
    banco: bancos[0] ?? null,
    contacto: contactos[0] ?? null,
    domicilios,
    nomina: nominaRows.map((fila) => fila.registro),
    historialEstatus: historialEstatusRows.map((fila) => ({
      ...fila,
      fechaCambio: fila.fechaCambio.toISOString(),
    })),
  };
}
