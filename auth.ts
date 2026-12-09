import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { and, count, eq, gte } from "drizzle-orm";
import { authConfig } from "./auth.config";
import { registrarEventoAuditoria } from "./lib/auth/auditoria";
import {
  consumirTiempoVerificacion,
  verificarPassword,
} from "./lib/auth/password";
import { normalizarRol } from "./lib/auth/permisos";
import { db, schema } from "./lib/db";

/**
 * Auth.js v5 con Credentials (correo + contraseña) y sesión JWT.
 *
 * El rol se guarda en el token para el middleware y se revalida contra la tabla
 * `usuarios` en el servidor (`lib/auth/sesion.ts`), de modo que desactivar una
 * cuenta o cambiar su rol surte efecto en la siguiente petición.
 */

const VENTANA_INTENTOS_MS = 15 * 60 * 1000;
const MAX_INTENTOS_FALLIDOS = 8;

function ipDe(request: Request): string | null {
  const reenviada = request.headers.get("x-forwarded-for");
  if (reenviada) return reenviada.split(",")[0]?.trim() || null;
  return request.headers.get("x-real-ip");
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
  providers: [
    Credentials({
      name: "Correo y contraseña",
      credentials: {
        email: { label: "Correo", type: "email" },
        password: { label: "Contraseña", type: "password" },
      },
      async authorize(credentials, request) {
        const email = String(credentials?.email ?? "")
          .trim()
          .toLowerCase();
        const password = String(credentials?.password ?? "");

        if (!email || !password) return null;

        const ip = ipDe(request);
        const desde = new Date(Date.now() - VENTANA_INTENTOS_MS);

        // Rate limiting best-effort respaldado por la bitácora: si hay demasiados
        // fallos recientes para el mismo correo/IP, se bloquea el intento.
        const [intentos] = await db
          .select({ total: count() })
          .from(schema.sesionesAuditoria)
          .where(
            and(
              eq(schema.sesionesAuditoria.email, email),
              eq(schema.sesionesAuditoria.evento, "LOGIN_FALLIDO"),
              gte(schema.sesionesAuditoria.createdAt, desde),
              ip ? eq(schema.sesionesAuditoria.ip, ip) : undefined,
            ),
          );

        if ((intentos?.total ?? 0) >= MAX_INTENTOS_FALLIDOS) {
          await registrarEventoAuditoria({
            evento: "LOGIN_BLOQUEADO",
            email,
            exito: false,
            request,
            detalle: "Demasiados intentos fallidos en los últimos 15 minutos.",
          });
          return null;
        }

        const [usuario] = await db
          .select()
          .from(schema.usuarios)
          .where(eq(schema.usuarios.email, email))
          .limit(1);

        if (!usuario || !usuario.activo) {
          // Consume tiempo similar para no revelar si el correo existe.
          await consumirTiempoVerificacion(password);
          await registrarEventoAuditoria({
            evento: "LOGIN_FALLIDO",
            email,
            usuarioId: usuario?.id ?? null,
            exito: false,
            request,
            detalle: usuario ? "Cuenta inactiva." : "Correo no registrado.",
          });
          return null;
        }

        const passwordCorrecto = await verificarPassword(password, usuario.passwordHash);
        if (!passwordCorrecto) {
          await registrarEventoAuditoria({
            evento: "LOGIN_FALLIDO",
            email,
            usuarioId: usuario.id,
            exito: false,
            request,
            detalle: "Contraseña incorrecta.",
          });
          return null;
        }

        await db
          .update(schema.usuarios)
          .set({ ultimoAcceso: new Date(), updatedAt: new Date() })
          .where(eq(schema.usuarios.id, usuario.id));

        await registrarEventoAuditoria({
          evento: "LOGIN",
          email,
          usuarioId: usuario.id,
          request,
        });

        return {
          id: usuario.id,
          email: usuario.email,
          name: usuario.nombre,
          rol: normalizarRol(usuario.rol),
        };
      },
    }),
  ],
  events: {
    async signOut(message) {
      if (!("token" in message) || !message.token) return;
      await registrarEventoAuditoria({
        evento: "LOGOUT",
        email: String(message.token.email ?? ""),
        usuarioId: typeof message.token.id === "string" ? message.token.id : null,
      });
    },
  },
});
