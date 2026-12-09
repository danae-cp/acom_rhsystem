import { cache } from "react";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db, schema } from "@/lib/db";
import { normalizarRol, type RolUsuario } from "./permisos";

/**
 * Usuario autenticado revalidado contra la tabla `usuarios`.
 *
 * El JWT puede contener un rol obsoleto; esta consulta garantiza que una cuenta
 * desactivada o con rol cambiado pierda el acceso en la siguiente petición.
 * `cache` evita repetir la consulta entre layout y página en el mismo render.
 */

export interface UsuarioActual {
  id: string;
  email: string;
  nombre: string;
  rol: RolUsuario;
}

export const obtenerUsuarioActual = cache(async (): Promise<UsuarioActual | null> => {
  const sesion = await auth();
  const id = sesion?.user?.id;
  if (!id) return null;

  const [usuario] = await db
    .select({
      id: schema.usuarios.id,
      email: schema.usuarios.email,
      nombre: schema.usuarios.nombre,
      rol: schema.usuarios.rol,
      activo: schema.usuarios.activo,
    })
    .from(schema.usuarios)
    .where(eq(schema.usuarios.id, id))
    .limit(1);

  if (!usuario?.activo) return null;

  return {
    id: usuario.id,
    email: usuario.email,
    nombre: usuario.nombre,
    rol: normalizarRol(usuario.rol),
  };
});

/** Exige sesión; redirige a /login si no hay usuario activo. */
export async function requerirUsuario(): Promise<UsuarioActual> {
  const usuario = await obtenerUsuarioActual();
  if (!usuario) redirect("/login");
  return usuario;
}

/** Exige sesión y uno de los roles indicados; si no, redirige a /sin-acceso. */
export async function requerirRol(...roles: RolUsuario[]): Promise<UsuarioActual> {
  const usuario = await requerirUsuario();
  if (!roles.includes(usuario.rol)) redirect("/sin-acceso");
  return usuario;
}

/**
 * Versión para Server Actions: no redirige, devuelve null si el usuario no
 * existe, está inactivo o no tiene el rol requerido.
 */
export async function usuarioConRol(
  roles: readonly RolUsuario[],
): Promise<UsuarioActual | null> {
  const usuario = await obtenerUsuarioActual();
  if (!usuario || !roles.includes(usuario.rol)) return null;
  return usuario;
}
