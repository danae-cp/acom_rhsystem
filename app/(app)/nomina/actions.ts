"use server";

import { eq, inArray, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { registrarEventoAuditoria } from "@/lib/auth/auditoria";
import { ROLES_IMPORTACION } from "@/lib/auth/permisos";
import { usuarioConRol } from "@/lib/auth/sesion";
import { db, dbTransaccional, schema } from "@/lib/db";
import { leerXlsxCrudo, type HojaCruda } from "@/lib/importacion/parser-xlsx";
import {
  deduplicarPorPeriodo,
  parsearHojaNomina,
  type FilaNominaImportada,
} from "@/lib/nomina/importacion-nomina";

/**
 * Importación del desglose de nómina a `nomina_registros`.
 *
 * El archivo no trae `relacion_laboral_id`: cada fila se resuelve por RFC, NSS
 * o nombre normalizado. Si la persona tiene varias relaciones, se prefiere la
 * de la misma plaza; si sigue habiendo empate, la relación activa más reciente.
 *
 * Control de acceso: solo ADMIN y CAPTURISTA.
 */

const TAMANO_MAXIMO_BYTES = 10 * 1024 * 1024;
const TAMANO_LOTE_INSERCION = 200;

/**
 * Campos que se reemplazan cuando ya existe el mismo periodo de nómina.
 * `excluded` es la fila entrante de PostgreSQL: permite hacer UPSERT por lotes
 * sin confundir los importes de empleados distintos. Las llaves del periodo y
 * el id nunca se modifican.
 */
const ACTUALIZACION_UPSERT_NOMINA = {
  periodicidadPago: sql`excluded."periodicidad_pago"`,
  diasPagados: sql`excluded."dias_pagados"`,
  nDf: sql`excluded."n_df"`,
  nDt: sql`excluded."n_dt"`,
  nFaltas: sql`excluded."n_faltas"`,
  salarioReal: sql`excluded."salario_real"`,
  descansoTrabajado: sql`excluded."descanso_trabajado"`,
  diaFestivo: sql`excluded."dia_festivo"`,
  rally: sql`excluded."rally"`,
  ventas: sql`excluded."ventas"`,
  bonoTpQiora: sql`excluded."bono_tp_qiora"`,
  referido: sql`excluded."referido"`,
  totalPercepcion: sql`excluded."total_percepcion"`,
  sd: sql`excluded."sd"`,
  faltas: sql`excluded."faltas"`,
  medioDia: sql`excluded."medio_dia"`,
  incapacidadEnfermedad: sql`excluded."incapacidad_enfermedad"`,
  incapacidadAccidente: sql`excluded."incapacidad_accidente"`,
  infonavit: sql`excluded."infonavit"`,
  ajusteInfonavit: sql`excluded."ajuste_infonavit"`,
  fonacot: sql`excluded."fonacot"`,
  prontoPago: sql`excluded."pronto_pago"`,
  herramienta: sql`excluded."herramienta"`,
  vehiculo: sql`excluded."vehiculo"`,
  almacen: sql`excluded."almacen"`,
  prestamos: sql`excluded."prestamos"`,
  totalDeduccion: sql`excluded."total_deduccion"`,
  total: sql`excluded."total"`,
};

export interface OmitidoNomina {
  fila: number;
  nombre: string | null;
  motivo: string;
}

export type RespuestaImportacionNomina =
  | {
      ok: true;
      nombreArchivo: string;
      hoja: string;
      total: number;
      importados: number;
      duplicados: number;
      omitidos: OmitidoNomina[];
    }
  | { ok: false; error: string };

interface RelacionCandidata {
  id: string;
  personaId: string;
  plazaCodigo: string | null;
  fechaAlta: string | null;
  fechaBaja: string | null;
}

type LecturaNomina =
  | { ok: true; nombre: string; hojas: HojaCruda[] }
  | { ok: false; error: string };

async function leerArchivo(formData: FormData): Promise<LecturaNomina> {
  const archivo = formData.get("archivo");
  if (!(archivo instanceof File) || archivo.size === 0) {
    return { ok: false, error: "Selecciona un archivo .xlsx de nómina." };
  }
  if (!archivo.name.toLowerCase().endsWith(".xlsx")) {
    return { ok: false, error: "Formato no soportado: usa un archivo .xlsx." };
  }
  if (archivo.size > TAMANO_MAXIMO_BYTES) {
    return { ok: false, error: "El archivo supera el límite de 10 MB." };
  }

  try {
    const hojas = leerXlsxCrudo(Buffer.from(await archivo.arrayBuffer()));
    return { ok: true, nombre: archivo.name, hojas };
  } catch {
    return {
      ok: false,
      error: "No se pudo leer el archivo. Verifica que no esté dañado.",
    };
  }
}

function elegirRelacion(
  candidatas: RelacionCandidata[],
  plaza: string | null,
): RelacionCandidata | null {
  if (candidatas.length === 0) return null;
  if (candidatas.length === 1) return candidatas[0];

  if (plaza) {
    const mismaPlaza = candidatas.find(
      (relacion) => relacion.plazaCodigo === plaza,
    );
    if (mismaPlaza) return mismaPlaza;
  }

  const activas = candidatas.filter((relacion) => !relacion.fechaBaja);
  const universo = activas.length > 0 ? activas : candidatas;
  return [...universo].sort((a, b) =>
    (b.fechaAlta ?? "").localeCompare(a.fechaAlta ?? ""),
  )[0];
}

export async function importarNomina(
  formData: FormData,
): Promise<RespuestaImportacionNomina> {
  const usuario = await usuarioConRol(ROLES_IMPORTACION);
  if (!usuario) {
    return {
      ok: false,
      error: "No autorizado. Se requiere rol ADMIN o CAPTURISTA.",
    };
  }

  const lectura = await leerArchivo(formData);
  if (!lectura.ok) return lectura;

  const solicitada = String(formData.get("hoja") ?? "").trim();
  const hoja = solicitada
    ? lectura.hojas.find((h) => h.nombre === solicitada)
    : (lectura.hojas.find((h) => h.nombre.toUpperCase() === "DESGLOSE") ??
      lectura.hojas[0]);

  if (!hoja) return { ok: false, error: "El archivo no contiene hojas." };

  const parseo = parsearHojaNomina(hoja.encabezados, hoja.filas);
  if (parseo.columnasFaltantes.length > 0) {
    return {
      ok: false,
      error: `Faltan columnas en la hoja "${hoja.nombre}": ${parseo.columnasFaltantes.join(", ")}.`,
    };
  }
  if (parseo.filas.length === 0) {
    return {
      ok: false,
      error: `La hoja "${hoja.nombre}" no contiene filas válidas de nómina.`,
    };
  }

  const rfcs = new Set<string>();
  const nsss = new Set<string>();
  const nombres = new Set<string>();
  for (const fila of parseo.filas) {
    if (fila.identidad.rfc) rfcs.add(fila.identidad.rfc);
    if (fila.identidad.nss) nsss.add(fila.identidad.nss);
    if (fila.identidad.nombreNormalizado)
      nombres.add(fila.identidad.nombreNormalizado);
  }

  const condicionesPersona = [];
  if (rfcs.size > 0)
    condicionesPersona.push(inArray(schema.personas.rfc, [...rfcs]));
  if (nsss.size > 0)
    condicionesPersona.push(inArray(schema.personas.nss, [...nsss]));
  if (nombres.size > 0) {
    condicionesPersona.push(
      inArray(schema.personas.nombreNormalizado, [...nombres]),
    );
  }

  const personas =
    condicionesPersona.length > 0
      ? await db
          .select({
            id: schema.personas.id,
            rfc: schema.personas.rfc,
            nss: schema.personas.nss,
            nombreNormalizado: schema.personas.nombreNormalizado,
          })
          .from(schema.personas)
          .where(or(...condicionesPersona))
      : [];

  const personaPorRfc = new Map<string, string>();
  const personaPorNss = new Map<string, string>();
  const personaPorNombre = new Map<string, string>();
  for (const persona of personas) {
    if (persona.rfc && !personaPorRfc.has(persona.rfc))
      personaPorRfc.set(persona.rfc, persona.id);
    if (persona.nss && !personaPorNss.has(persona.nss))
      personaPorNss.set(persona.nss, persona.id);
    if (
      persona.nombreNormalizado &&
      !personaPorNombre.has(persona.nombreNormalizado)
    ) {
      personaPorNombre.set(persona.nombreNormalizado, persona.id);
    }
  }

  const personaIds = personas.map((persona) => persona.id);
  const relaciones =
    personaIds.length > 0
      ? await db
          .select({
            id: schema.relacionesLaborales.id,
            personaId: schema.relacionesLaborales.personaId,
            plazaCodigo: schema.plazas.codigo,
            fechaAlta: schema.relacionesLaborales.fechaAlta,
            fechaBaja: schema.relacionesLaborales.fechaBaja,
          })
          .from(schema.relacionesLaborales)
          .leftJoin(
            schema.plazas,
            eq(schema.relacionesLaborales.plazaId, schema.plazas.id),
          )
          .where(inArray(schema.relacionesLaborales.personaId, personaIds))
      : [];

  const relacionesPorPersona = new Map<string, RelacionCandidata[]>();
  for (const relacion of relaciones) {
    const lista = relacionesPorPersona.get(relacion.personaId) ?? [];
    lista.push(relacion);
    relacionesPorPersona.set(relacion.personaId, lista);
  }

  const resolverPersona = (fila: FilaNominaImportada): string | null => {
    if (fila.identidad.rfc) {
      const porRfc = personaPorRfc.get(fila.identidad.rfc);
      if (porRfc) return porRfc;
    }
    if (fila.identidad.nss) {
      const porNss = personaPorNss.get(fila.identidad.nss);
      if (porNss) return porNss;
    }
    if (fila.identidad.nombreNormalizado) {
      return personaPorNombre.get(fila.identidad.nombreNormalizado) ?? null;
    }
    return null;
  };

  const omitidos: OmitidoNomina[] = parseo.errores.map((error) => ({
    fila: error.fila,
    nombre: null,
    motivo: error.motivo,
  }));
  const registros: Array<typeof schema.nominaRegistros.$inferInsert> = [];

  for (const fila of parseo.filas) {
    const personaId = resolverPersona(fila);
    if (!personaId) {
      omitidos.push({
        fila: fila.fila,
        nombre: fila.identidad.nombreCompleto,
        motivo: "No se encontró una persona con ese RFC, NSS o nombre.",
      });
      continue;
    }

    const relacion = elegirRelacion(
      relacionesPorPersona.get(personaId) ?? [],
      fila.identidad.plaza,
    );
    if (!relacion) {
      omitidos.push({
        fila: fila.fila,
        nombre: fila.identidad.nombreCompleto,
        motivo: "La persona no tiene relación laboral registrada.",
      });
      continue;
    }

    registros.push({
      relacionLaboralId: relacion.id,
      ...fila.datos,
    });
  }

  const registrosUnicos = deduplicarPorPeriodo(registros);
  const duplicados = registros.length - registrosUnicos.length;

  if (registrosUnicos.length > 0) {
    await dbTransaccional.transaction(async (tx) => {
      for (
        let inicio = 0;
        inicio < registrosUnicos.length;
        inicio += TAMANO_LOTE_INSERCION
      ) {
        await tx
          .insert(schema.nominaRegistros)
          .values(registrosUnicos.slice(inicio, inicio + TAMANO_LOTE_INSERCION))
          .onConflictDoUpdate({
            target: [
              schema.nominaRegistros.relacionLaboralId,
              schema.nominaRegistros.periodoDe,
              schema.nominaRegistros.periodoA,
            ],
            set: ACTUALIZACION_UPSERT_NOMINA,
          });
      }
    });
  }

  await registrarEventoAuditoria({
    evento: "IMPORTACION_NOMINA",
    email: usuario.email,
    usuarioId: usuario.id,
    detalle: `archivo=${lectura.nombre}; hoja=${hoja.nombre}; total=${parseo.filas.length}; upserts=${registrosUnicos.length}; duplicados=${duplicados}; omitidos=${omitidos.length}`,
  });

  revalidatePath("/", "layout");

  return {
    ok: true,
    nombreArchivo: lectura.nombre,
    hoja: hoja.nombre,
    total: parseo.filas.length,
    importados: registrosUnicos.length,
    duplicados,
    omitidos,
  };
}
