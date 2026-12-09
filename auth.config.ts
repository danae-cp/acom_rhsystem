import type { NextAuthConfig } from "next-auth";
import { NextResponse } from "next/server";
import { normalizarRol, puedeAcceder } from "@/lib/auth/permisos";

/**
 * Configuración compatible con Edge (middleware).
 *
 * NO importar aquí la base de datos, `node:crypto` ni nada que dependa de Node:
 * el middleware valida únicamente el JWT y aplica las reglas de ruta. Las
 * verificaciones contra la tabla `usuarios` se hacen en el servidor (layout,
 * páginas y Server Actions).
 */
export const authConfig = {
  trustHost: true,
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
    maxAge: 8 * 60 * 60, // 8 horas
  },
  // El middleware no necesita providers; `auth.ts` inyecta Credentials.
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      const estaAutenticado = Boolean(auth?.user);

      if (pathname === "/login") {
        if (estaAutenticado) {
          return NextResponse.redirect(new URL("/", request.nextUrl));
        }
        return true;
      }

      if (!estaAutenticado) return false;

      const rol = normalizarRol(auth?.user?.rol);
      if (!puedeAcceder(rol, pathname)) {
        return NextResponse.redirect(new URL("/sin-acceso", request.nextUrl));
      }

      return true;
    },
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.rol = user.rol;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.id ?? token.sub ?? "");
        session.user.rol = normalizarRol(token.rol);
        if (token.name) session.user.name = token.name;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
