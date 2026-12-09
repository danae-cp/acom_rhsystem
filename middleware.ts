import NextAuth from "next-auth";
import { authConfig } from "./auth.config";

/**
 * Middleware de protección global (Fase 5).
 *
 * Solo valida el JWT y aplica las reglas de ruta de `lib/auth/permisos.ts`.
 * No consulta la base de datos (ADR-005).
 */
export const { auth: middleware } = NextAuth(authConfig);

export default middleware;

export const config = {
  // Excluye el endpoint de Auth.js y los recursos estáticos.
  matcher: [
    "/((?!api/auth|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
