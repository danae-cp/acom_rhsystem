import "../env";

import { neon, Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { drizzle as drizzleTransaccional } from "drizzle-orm/neon-serverless";
import ws from "ws";
import * as schema from "./schema";

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL no está definida. Copia `.env.example` a `.env.local` y configura la conexión.",
  );
}

// ADR-001: driver HTTP/WebSocket (`@neondatabase/serverless`), sin pool TCP
// persistente. Cada función Vercel abre su propia conexión efímera (max: 1).
// `statement_timeout = 15s` se configura a nivel de conexión en Neon.
const sql = neon(process.env.DATABASE_URL);

/** Cliente HTTP: ideal para lecturas y escrituras simples (sin transacción). */
export const db = drizzle(sql, { schema });

// ---------------------------------------------------------------------------
// Cliente transaccional (WebSocket)
// ---------------------------------------------------------------------------
// El driver `neon-http` NO soporta `db.transaction` (cada query es un request
// HTTP independiente). Para operaciones atómicas (promoción de empleados) se
// usa el driver WebSocket, que mantiene una sesión y permite BEGIN/COMMIT.
neonConfig.webSocketConstructor = ws as unknown as typeof WebSocket;

export const poolTransaccional = new Pool({ connectionString: process.env.DATABASE_URL });

/** Cliente con soporte de transacciones (`dbTransaccional.transaction`). */
export const dbTransaccional = drizzleTransaccional(poolTransaccional, { schema });

/** Cierra el pool WebSocket (tests y scripts CLI). */
export async function cerrarConexionTransaccional(): Promise<void> {
  await poolTransaccional.end();
}

export { schema };
export type Database = typeof db;
export type DatabaseTransaccional = typeof dbTransaccional;
