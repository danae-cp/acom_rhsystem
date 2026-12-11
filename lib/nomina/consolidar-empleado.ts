import type { Domicilio, EmpleadoConsolidado, EntradaEmpleado } from "./tipos";

/**
 * Consolida las entidades de una persona (persona, relaciones laborales,
 * domicilios, datos bancarios, contacto, identificaciones, movimientos IMSS)
 * en una fila plana por cada relación laboral.
 */

function domicilioATexto(d: Domicilio | undefined): string | null {
  if (!d) return null;
  const partes = [
    d.calle,
    d.numeroExterior ? `# ${d.numeroExterior}` : null,
    d.numeroInterior ? `INT ${d.numeroInterior}` : null,
  ].filter(Boolean);
  return partes.length ? partes.join(" ") : null;
}

function elegirDomicilio(
  domicilios: Domicilio[],
  tipo: string,
): Domicilio | undefined {
  return (
    domicilios.find((d) => d.tipo === tipo) ??
    (tipo === "PARTICULAR" ? domicilios[0] : undefined)
  );
}

/** Consolida una entrada en una lista (una fila por relación laboral). */
export function consolidarEmpleadoDesdeDatos(
  entrada: EntradaEmpleado,
): EmpleadoConsolidado[] {
  const { persona, relacionesLaborales, domicilios, datosBancarios } = entrada;

  const dir = elegirDomicilio(domicilios, "PARTICULAR");
  const fiscal = elegirDomicilio(domicilios, "FISCAL");

  return relacionesLaborales.map((rel) => ({
    personaId: persona.id,
    relacionLaboralId: rel.id,

    curp: persona.curp,
    rfc: persona.rfc,
    nss: persona.nss,
    apellidoPaterno: persona.apellidoPaterno,
    apellidoMaterno: persona.apellidoMaterno,
    nombres: persona.nombres,
    nombreCompleto:
      persona.nombreCompleto ??
      ([persona.nombres, persona.apellidoPaterno, persona.apellidoMaterno]
        .filter(Boolean)
        .join(" ") ||
        null),
    fechaNacimiento: persona.fechaNacimiento,
    sexo: persona.sexo,
    lugarNacimiento: persona.lugarNacimiento,

    noEmpleadoOriginal: rel.noEmpleadoOriginal,
    noEmpleadoOficial: rel.noEmpleadoOficial,
    sdiIdse: rel.sdiIdse,
    puesto: rel.puesto,
    fechaAlta: rel.fechaAlta,
    fechaBaja: rel.fechaBaja,
    fechaReingreso: rel.fechaReingreso,
    estatusOperativo: rel.estatusOperativo,
    estatusEmpleado: rel.estatusEmpleado,
    folioAlta: rel.folioAlta,
    fechaMovimientoAlta: rel.fechaMovimientoAlta,
    fechaModificacionSalario: rel.fechaModificacionSalario,
    nuevoSdi: rel.nuevoSdi,
    folioModificacion: rel.folioModificacion,
    fechaMovimientoModificacion: rel.fechaMovimientoModificacion,
    folioBaja: rel.folioBaja,
    fechaMovimientoBaja: rel.fechaMovimientoBaja,
    sdiActual: rel.sdiActual,
    folioReingreso: rel.folioReingreso,
    fechaMovimientoReingreso: rel.fechaMovimientoReingreso,
    pagadora: rel.contextoId
      ? (entrada.contextosPorId?.[rel.contextoId] ?? null)
      : null,
    plaza: rel.plazaId ? (entrada.plazasPorId?.[rel.plazaId] ?? null) : null,
    distrito: rel.distritoId
      ? (entrada.distritosPorId?.[rel.distritoId] ?? null)
      : null,

    domicilio: domicilioATexto(dir),
    colonia: dir?.colonia ?? null,
    cp: dir?.codigoPostal ?? null,
    cpFiscal: fiscal?.codigoPostal ?? dir?.codigoPostal ?? null,
    ciudad: dir?.ciudad ?? null,
    municipio: dir?.municipio ?? null,
    estado: dir?.estado ?? null,
    estadoCivil: null,

    banco: datosBancarios?.banco ?? null,
    clabe: datosBancarios?.clabe ?? null,
    cuenta: datosBancarios?.cuenta ?? null,

    creditoInfonavit: null,
    vsmCuotaFija: null,

    movimientosImss: entrada.movimientosImss.filter(
      (m) => m.relacionLaboralId === rel.id || m.relacionLaboralId === null,
    ),
  }));
}
