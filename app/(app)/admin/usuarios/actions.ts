"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { registrarEventoAuditoria } from "@/lib/auth/auditoria";
import { hashPassword, validarFortalezaPassword } from "@/lib/auth/password";
import {
  esRolValido,
  ETIQUETA_ROL,
  ROLES_USUARIO,
  type RolUsuario,
} from "@/lib/auth/permisos";
import { usuarioConRol } from "@/lib/auth/sesion";
import { db, schema } from "@/lib/db";

/**
 * Gestión de usuarios (solo ADMIN). Cada acción revalida el rol contra la
 * base de datos, valida la entrada y deja rastro en `sesiones_auditoria`.
 */

export type RespuestaAdmin = { ok: true; mensaje: string } | { ok: false; error: string };

const esquemaCrear = z.object({
  nombre: z.string().trim().min(2, "El nombre es obligatorio."),
  email: z.string().trim().toLowerCase().email("El correo no tiene un formato válido."),
  password: z.string().min(1, "La contraseña es obligatoria."),
  rol: z.string().trim().toUpperCase(),
});

const esquemaRol = z.object({
  id: z.string().uuid("Usuario inválido."),
  rol: z.string().trim().toUpperCase(),
});

const esquemaPassword = z.object({
  id: z.string().uuid("Usuario inválido."),
  password: z.string().min(1, "La contraseña es obligatoria."),
});

async function exigirAdmin() {
  const admin = await usuarioConRol(["ADMIN"]);
  if (!admin) return null;
  return admin;
}

function normalizarRol(valor: string): RolUsuario | null {
  return esRolValido(valor) ? valor : null;
}

export async function crearUsuario(input: {
  nombre: string;
  email: string;
  password: string;
  rol: string;
}): Promise<RespuestaAdmin> {
  const admin = await exigirAdmin();
  if (!admin) return { ok: false, error: "No autorizado. Se requiere rol ADMIN." };

  const datos = esquemaCrear.safeParse(input);
  if (!datos.success) {
    return { ok: false, error: datos.error.issues[0]?.message ?? "Datos inválidos." };
  }

  const rol = normalizarRol(datos.data.rol);
  if (!rol) {
    return { ok: false, error: `Rol inválido. Usa: ${ROLES_USUARIO.join(", ")}.` };
  }

  const errorPassword = validarFortalezaPassword(datos.data.password);
  if (errorPassword) return { ok: false, error: errorPassword };

  const [existente] = await db
    .select({ id: schema.usuarios.id })
    .from(schema.usuarios)
    .where(eq(schema.usuarios.email, datos.data.email))
    .limit(1);

  if (existente) {
    return { ok: false, error: "Ya existe una cuenta con ese correo." };
  }

  const passwordHash = await hashPassword(datos.data.password);
  const [creado] = await db
    .insert(schema.usuarios)
    .values({
      email: datos.data.email,
      nombre: datos.data.nombre,
      rol,
      passwordHash,
    })
    .returning({ id: schema.usuarios.id });

  await registrarEventoAuditoria({
    evento: "ALTA_USUARIO",
    email: datos.data.email,
    usuarioId: creado.id,
    detalle: `por=${admin.email}; rol=${rol}`,
  });

  revalidatePath("/admin/usuarios");
  return {
    ok: true,
    mensaje: `Usuario ${datos.data.email} creado con rol ${ETIQUETA_ROL[rol]}.`,
  };
}

export async function actualizarRolUsuario(input: {
  id: string;
  rol: string;
}): Promise<RespuestaAdmin> {
  const admin = await exigirAdmin();
  if (!admin) return { ok: false, error: "No autorizado. Se requiere rol ADMIN." };

  const datos = esquemaRol.safeParse(input);
  if (!datos.success) {
    return { ok: false, error: datos.error.issues[0]?.message ?? "Datos inválidos." };
  }

  const rol = normalizarRol(datos.data.rol);
  if (!rol) {
    return { ok: false, error: `Rol inválido. Usa: ${ROLES_USUARIO.join(", ")}.` };
  }

  const [objetivo] = await db
    .select({
      id: schema.usuarios.id,
      email: schema.usuarios.email,
      rol: schema.usuarios.rol,
    })
    .from(schema.usuarios)
    .where(eq(schema.usuarios.id, datos.data.id))
    .limit(1);

  if (!objetivo) return { ok: false, error: "El usuario ya no existe." };

  if (objetivo.id === admin.id && rol !== "ADMIN") {
    return { ok: false, error: "No puedes quitarte el rol ADMIN a ti mismo." };
  }

  if (objetivo.rol === rol) {
    return { ok: true, mensaje: `El usuario ya tiene el rol ${ETIQUETA_ROL[rol]}.` };
  }

  await db
    .update(schema.usuarios)
    .set({ rol, updatedAt: new Date() })
    .where(eq(schema.usuarios.id, objetivo.id));

  await registrarEventoAuditoria({
    evento: "CAMBIO_ROL_USUARIO",
    email: objetivo.email,
    usuarioId: objetivo.id,
    detalle: `por=${admin.email}; de=${objetivo.rol}; a=${rol}`,
  });

  revalidatePath("/admin/usuarios");
  return {
    ok: true,
    mensaje: `Rol de ${objetivo.email} actualizado a ${ETIQUETA_ROL[rol]}.`,
  };
}

export async function resetearPasswordUsuario(input: {
  id: string;
  password: string;
}): Promise<RespuestaAdmin> {
  const admin = await exigirAdmin();
  if (!admin) return { ok: false, error: "No autorizado. Se requiere rol ADMIN." };

  const datos = esquemaPassword.safeParse(input);
  if (!datos.success) {
    return { ok: false, error: datos.error.issues[0]?.message ?? "Datos inválidos." };
  }

  const errorPassword = validarFortalezaPassword(datos.data.password);
  if (errorPassword) return { ok: false, error: errorPassword };

  const [objetivo] = await db
    .select({ id: schema.usuarios.id, email: schema.usuarios.email })
    .from(schema.usuarios)
    .where(eq(schema.usuarios.id, datos.data.id))
    .limit(1);

  if (!objetivo) return { ok: false, error: "El usuario ya no existe." };

  const passwordHash = await hashPassword(datos.data.password);
  await db
    .update(schema.usuarios)
    .set({ passwordHash, updatedAt: new Date() })
    .where(eq(schema.usuarios.id, objetivo.id));

  await registrarEventoAuditoria({
    evento: "RESET_PASSWORD",
    email: objetivo.email,
    usuarioId: objetivo.id,
    detalle: `por=${admin.email}`,
  });

  revalidatePath("/admin/usuarios");
  return { ok: true, mensaje: `Contraseña de ${objetivo.email} restablecida.` };
}
