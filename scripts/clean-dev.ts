import "../lib/env";

import { sql } from "drizzle-orm";
import { cerrarConexionTransaccional, db } from "../lib/db";

/**
 * Limpieza de datos de desarrollo: deja los catálogos (pagadoras, plazas,
 * distritos, SEPOMEX, estatus) y borra personas, relaciones laborales,
 * domicilios, bancos, contacto y la bandeja de revisión.
 *
 * Uso:
 *   npm run db:clean-dev            # borra y muestra el resumen
 *   npm run db:clean-dev -- --dry-run
 *
 * Nunca debe ejecutarse contra producción (se bloquea con NODE_ENV=production).
 */

const TABLAS = [
  "registros_revision",
  "movimientos_vacaciones",
  "movimientos_imss",
  "datos_contacto",
  "datos_bancarios",
  "domicilios",
  "identificaciones",
  "relaciones_laborales",
  "personas",
];

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("db:clean-dev está bloqueado cuando NODE_ENV=production.");
  }

  const dryRun = process.argv.includes("--dry-run");

  if (dryRun) {
    console.log("Modo --dry-run: se borrarían estas tablas (los catálogos se conservan):");
    for (const tabla of TABLAS) console.log(`  - ${tabla}`);
    return;
  }

  console.log("Borrando datos de desarrollo…");
  console.log(
    "  Se conservan: contextos, plazas, distritos, codigos_postales, catálogos, usuarios y sesiones_auditoria.",
  );

  await db.execute(sql.raw(`TRUNCATE TABLE ${TABLAS.map((t) => `"${t}"`).join(", ")} CASCADE`));

  for (const tabla of TABLAS) {
    const resultado = await db.execute(sql.raw(`SELECT count(*)::int AS n FROM "${tabla}"`));
    const fila = resultado.rows[0] as { n: number } | undefined;
    console.log(`  ${tabla}: ${fila?.n ?? 0}`);
  }

  console.log("Listo. La Base Maestra quedó vacía; vuelve a importar tu archivo.");
}

main()
  .then(async () => {
    await cerrarConexionTransaccional();
    process.exit(0);
  })
  .catch(async (error) => {
    console.error(error instanceof Error ? error.message : error);
    await cerrarConexionTransaccional().catch(() => undefined);
    process.exit(1);
  });
