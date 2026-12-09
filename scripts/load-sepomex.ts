/**
 * Carga del catálogo SEPOMEX en `codigos_postales`.
 *
 * Uso:
 *   npm run sepomex:load                              (descarga desde Correos de México)
 *   npm run sepomex:load -- --archivo tmp/cpdescarga.txt   (usa un archivo local)
 *
 * Idempotente: reemplaza el catálogo completo dentro de UNA transacción.
 * Si cualquier lote falla, se revierte y el catálogo anterior queda intacto.
 */
import { readFileSync } from "node:fs";
import { count } from "drizzle-orm";
import iconv from "iconv-lite";
import { cerrarConexionTransaccional, db, dbTransaccional, schema } from "../lib/db";
import { parsearCatalogoSepomex } from "../lib/sepomex/parser";

const URL_OFICIAL = "https://www.correosdemexico.gob.mx/datosabiertos/cp/cpdescarga.txt";
const TAMANO_LOTE = 2000;
const MINIMO_ESPERADO = 100_000;

function argumento(nombre: string): string | undefined {
  const indice = process.argv.indexOf(nombre);
  return indice === -1 ? undefined : process.argv[indice + 1];
}

async function obtenerTexto(): Promise<string> {
  const local = argumento("--archivo");
  let bytes: Buffer;

  if (local) {
    console.log(`Leyendo archivo local: ${local}`);
    bytes = readFileSync(local);
  } else {
    console.log(`Descargando catálogo oficial: ${URL_OFICIAL}`);
    const respuesta = await fetch(URL_OFICIAL);
    if (!respuesta.ok) throw new Error(`Descarga fallida: HTTP ${respuesta.status}`);
    bytes = Buffer.from(await respuesta.arrayBuffer());
  }

  return iconv.decode(bytes, "latin1");
}

async function main(): Promise<void> {
  const inicio = Date.now();

  const registros = parsearCatalogoSepomex(await obtenerTexto());
  console.log(`Registros válidos parseados: ${registros.length.toLocaleString("es-MX")}`);

  if (registros.length < MINIMO_ESPERADO) {
    throw new Error(
      `Catálogo sospechosamente pequeño (${registros.length} registros). Abortado sin tocar la base de datos.`,
    );
  }

  const lotes = Math.ceil(registros.length / TAMANO_LOTE);
  await dbTransaccional.transaction(async (tx) => {
    await tx.delete(schema.codigosPostales);

    for (let i = 0; i < lotes; i++) {
      const lote = registros.slice(i * TAMANO_LOTE, (i + 1) * TAMANO_LOTE);
      await tx.insert(schema.codigosPostales).values(lote);
      process.stdout.write(`\rInsertando lote ${i + 1}/${lotes}`);
    }
    process.stdout.write("\n");
  });

  const [{ valor }] = await db.select({ valor: count() }).from(schema.codigosPostales);
  const segundos = ((Date.now() - inicio) / 1000).toFixed(1);
  console.log(`Listo: ${valor.toLocaleString("es-MX")} códigos postales en la base (${segundos} s).`);
}

main()
  .catch((error: unknown) => {
    console.error("Error al cargar SEPOMEX:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => cerrarConexionTransaccional());
