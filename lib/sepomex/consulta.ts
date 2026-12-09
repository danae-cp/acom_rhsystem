import { count, inArray } from "drizzle-orm";
import { db, schema } from "../db";

/** `true` si la tabla `codigos_postales` tiene registros (catálogo cargado). */
export async function catalogoSepomexCargado(): Promise<boolean> {
  const [fila] = await db.select({ valor: count() }).from(schema.codigosPostales);
  return (fila?.valor ?? 0) > 0;
}

/** Subconjunto de los CP recibidos que existen en SEPOMEX. */
export async function cpsExistentes(cps: string[]): Promise<Set<string>> {
  const unicos = [...new Set(cps)];
  if (unicos.length === 0) return new Set();

  const filas = await db
    .selectDistinct({ cp: schema.codigosPostales.cp })
    .from(schema.codigosPostales)
    .where(inArray(schema.codigosPostales.cp, unicos));

  return new Set(filas.map((f) => f.cp));
}
