import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Evita que Next infiera una raíz de workspace equivocada (hay un
  // package-lock.json en el directorio de usuario).
  outputFileTracingRoot: path.resolve(process.cwd()),
  // `ws` y el driver de Neon deben ejecutarse desde node_modules: si Next los
  // empaqueta, la copia interna de `ws` falla al enviar tramas WebSocket.
  serverExternalPackages: ["ws", "@neondatabase/serverless"],
  experimental: {
    // Archivos XLSX de hasta 10 MB (el límite por defecto de Server Actions es 1 MB).
    serverActions: { bodySizeLimit: "10mb" },
  },
  // ADR-001: el driver de BD (@neondatabase/serverless) exige Node runtime.
  // Las rutas que tocan base de datos declaran `export const runtime = "nodejs"`
  // de forma explícita (nunca Edge).
};

export default nextConfig;
