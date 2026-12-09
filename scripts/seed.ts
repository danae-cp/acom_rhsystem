import "../lib/env";

import { eq } from "drizzle-orm";
import { db, schema } from "../lib/db";

/**
 * Seeds iniciales de catálogos.
 * Fuente de verdad: docs/context/catalogos-seed.sql (los datos se reflejan 1:1).
 *
 * Idempotente: usa `onConflictDoNothing` sobre la llave natural de cada tabla,
 * por lo que puede re-ejecutarse sin duplicar registros.
 */

async function seed(): Promise<void> {
  // 1. Contextos / pagadoras
  await db
    .insert(schema.contextos)
    .values([
      { codigo: "MEGON", nombre: "Megon", razonSocial: "Megon SA de CV", rfcPagadora: null, activo: true },
      { codigo: "INTELA_ANAYA", nombre: "Pagadora Intela (razón social Anaya)", razonSocial: "Intela SA de CV", rfcPagadora: null, activo: true },
      { codigo: "EMPLEADOS_CON_PAGADORA", nombre: "Empleados con pagadora", razonSocial: null, rfcPagadora: null, activo: true },
      { codigo: "OTROS", nombre: "Otros registros", razonSocial: null, rfcPagadora: null, activo: true },
      { codigo: "CONTROL", nombre: "Registro control", razonSocial: null, rfcPagadora: null, activo: true },
      { codigo: "NOMINAS", nombre: "Nóminas", razonSocial: null, rfcPagadora: null, activo: true },
    ])
    .onConflictDoNothing({ target: schema.contextos.codigo });

  // 2. Plazas
  await db
    .insert(schema.plazas)
    .values([
      { codigo: "COLIMA", nombre: "Colima" },
      { codigo: "LEON", nombre: "León" },
      { codigo: "GDL", nombre: "Guadalajara" },
      { codigo: "TEPIC", nombre: "Tepic" },
      { codigo: "VER", nombre: "Veracruz" },
    ])
    .onConflictDoNothing({ target: schema.plazas.codigo });

  // 3. Distritos (resuelve plaza_id de GDL)
  const gdl = await db
    .select({ id: schema.plazas.id })
    .from(schema.plazas)
    .where(eq(schema.plazas.codigo, "GDL"))
    .limit(1);

  if (gdl[0]) {
    const gdlId = gdl[0].id;
    await db
      .insert(schema.distritos)
      .values([
        { codigo: "LOPEZ_MATEOS", nombre: "López Mateos", plazaId: gdlId },
        { codigo: "ESTADIO", nombre: "Estadio", plazaId: gdlId },
        { codigo: "BARRANCA", nombre: "Barranca", plazaId: gdlId },
        { codigo: "PRIMAVERA", nombre: "Primavera", plazaId: gdlId },
      ])
      .onConflictDoNothing({
        target: [schema.distritos.codigo, schema.distritos.plazaId],
      });
  }

  // 4. Catálogo de estados (abreviatura operativa -> código numérico 1..32)
  const estados: Array<[string, number, string]> = [
    ["AGS", 1, "Aguascalientes"],
    ["BC", 2, "Baja California"],
    ["BCS", 3, "Baja California Sur"],
    ["CAMP", 4, "Campeche"],
    ["CHIS", 5, "Chiapas"],
    ["CHIH", 6, "Chihuahua"],
    ["CDMX", 7, "Ciudad de México"],
    ["COAH", 8, "Coahuila"],
    ["COL", 9, "Colima"],
    ["DGO", 10, "Durango"],
    ["MEX", 11, "Estado de México"],
    ["GTO", 12, "Guanajuato"],
    ["GRO", 13, "Guerrero"],
    ["HGO", 14, "Hidalgo"],
    ["JAL", 15, "Jalisco"],
    ["MICH", 16, "Michoacán"],
    ["MOR", 17, "Morelos"],
    ["NAY", 18, "Nayarit"],
    ["NL", 19, "Nuevo León"],
    ["OAX", 20, "Oaxaca"],
    ["PUE", 21, "Puebla"],
    ["QRO", 22, "Querétaro"],
    ["QROO", 23, "Quintana Roo"],
    ["SLP", 24, "San Luis Potosí"],
    ["SIN", 25, "Sinaloa"],
    ["SON", 26, "Sonora"],
    ["TAB", 27, "Tabasco"],
    ["TAMS", 28, "Tamaulipas"],
    ["TLAX", 29, "Tlaxcala"],
    ["VER", 30, "Veracruz"],
    ["YUC", 31, "Yucatán"],
    ["ZAC", 32, "Zacatecas"],
  ];

  for (const [codigoOperativo, codigoNumerico, estado] of estados) {
    await db
      .insert(schema.catalogoCodigosEstado)
      .values({ codigoOperativo, codigoNumerico, estado })
      .onConflictDoNothing({ target: schema.catalogoCodigosEstado.codigoOperativo });
  }

  // 5. Mapeo de abreviaturas observadas en plantilla -> estado oficial
  const mapeo: Array<[string, number, string]> = [
    ["COL", 9, "Colima (plaza COLIMA)"],
    ["LEO", 12, "León (plaza LEON, Guanajuato)"],
    ["GDL", 15, "Guadalajara (plaza GDL, Jalisco)"],
    ["TEP", 18, "Tepic (plaza TEPIC, Nayarit)"],
    ["VER", 30, "Veracruz (plaza VER)"],
  ];

  for (const [abreviaturaFuente, estadoCodigoNumerico, descripcion] of mapeo) {
    await db
      .insert(schema.mapeoAbreviaturaFuente)
      .values({ abreviaturaFuente, estadoCodigoNumerico, descripcion })
      .onConflictDoNothing({ target: schema.mapeoAbreviaturaFuente.abreviaturaFuente });
  }

  // 6. Estatus operativos
  const estatus: Array<[string, string]> = [
    ["ACTIVO", "Activo con código asignado"],
    ["ESPERA_AUDITORIA", "Pendiente de auditoría"],
    ["ESPERA_BAJA", "Baja en proceso"],
    ["INCAPACITADO", "Incapacidad temporal"],
    ["INDETERMINADO", "Contrato indeterminado"],
    ["DETERMINADO", "Contrato determinado"],
    ["DE_TERCERO_ESPERA_CURSO", "Tercero pendiente de curso"],
    ["BAJA_PENDIENTE", "Baja solicitada no efectiva"],
    ["PROVISIONAL", "Persona sin validar (solo personas)"],
    ["BAJA", "Baja efectiva (fecha de baja registrada)"],
  ];

  for (const [codigo, descripcion] of estatus) {
    await db
      .insert(schema.catalogoEstatusOperativo)
      .values({ codigo, descripcion })
      .onConflictDoNothing({ target: schema.catalogoEstatusOperativo.codigo });
  }

  console.log("✓ Seeds aplicados correctamente.");
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("✗ Error aplicando seeds:", err);
    process.exit(1);
  });
