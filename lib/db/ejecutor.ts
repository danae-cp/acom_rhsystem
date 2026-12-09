import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type * as schema from "./schema";

/**
 * Ejecutor mínimo compartido por `db` (HTTP) y `tx` (transacción WebSocket).
 *
 * El HKT se abre a `PgQueryResultHKT` porque el driver HTTP
 * (`NeonHttpQueryResult`) y el WebSocket (`QueryResult`) devuelven estructuras
 * distintas, pero la API de query builders (`select`/`insert`/`update`) es la
 * misma. Así ambas implementaciones son asignables sin duplicar código.
 */
export type Ejecutor = PgDatabase<PgQueryResultHKT, typeof schema>;
