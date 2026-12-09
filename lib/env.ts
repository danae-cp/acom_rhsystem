import { config } from "dotenv";

// Carga de variables de entorno para scripts y herramientas CLI (seed, drizzle-kit).
// En Vercel / Next.js, `process.env` ya viene poblado; `dotenv` NO sobreescribe
// valores existentes, por lo que este archivo es seguro en producción.
//
// Orden de prioridad: `.env.local` (local, gitignored) > `.env`.
config({ path: ".env.local" });
config({ path: ".env" });
