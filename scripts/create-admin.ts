import "../lib/env";

import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { eq } from "drizzle-orm";
import { hashPassword, validarFortalezaPassword } from "../lib/auth/password";
import { esRolValido, ROLES_USUARIO, type RolUsuario } from "../lib/auth/permisos";
import { db, schema } from "../lib/db";

/**
 * Alta del primer usuario ADMIN (Fase 5, bootstrap).
 *
 * Uso interactivo (recomendado, la contraseña no se muestra ni queda en el
 * historial del shell):
 *
 *   npm run create-admin
 *
 * Uso con argumentos:
 *
 *   npm run create-admin -- --email admin@empresa.com --nombre "Admin" \
 *     --rol ADMIN --password "UnaClaveSegura123"
 *
 * Opciones:
 *   --email, --nombre, --password, --rol (ADMIN|CAPTURISTA|AUDITOR|LECTURA)
 *   --actualizar   Actualiza una cuenta existente (nombre, rol y contraseña).
 *
 * Si el rol no se indica, se crea ADMIN.
 */

function argumento(...nombres: string[]): string | undefined {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const actual = args[i];
    for (const nombre of nombres) {
      if (actual === `--${nombre}`) return args[i + 1];
      if (actual.startsWith(`--${nombre}=`)) return actual.slice(nombre.length + 3);
    }
  }
  return undefined;
}

function tieneBandera(nombre: string): boolean {
  return process.argv.slice(2).includes(`--${nombre}`);
}

/** Lectura de contraseña sin eco en terminales interactivas. */
async function preguntarOculto(pregunta: string): Promise<string> {
  if (!stdin.isTTY) {
    const rl = createInterface({ input: stdin, output: stdout });
    const respuesta = await rl.question(pregunta);
    rl.close();
    return respuesta;
  }

  stdout.write(pregunta);

  return new Promise((resolve, reject) => {
    let valor = "";
    const eraRaw = stdin.isRaw;

    const limpiar = () => {
      stdin.off("data", alRecibir);
      stdin.setRawMode(Boolean(eraRaw));
      stdin.pause();
    };

    const alRecibir = (entrada: string) => {
      for (const caracter of entrada) {
        if (caracter === "\r" || caracter === "\n") {
          limpiar();
          stdout.write("\n");
          resolve(valor);
          return;
        }
        if (caracter === "\u0003") {
          limpiar();
          stdout.write("\n");
          reject(new Error("Captura cancelada."));
          return;
        }
        if (caracter === "\u007f" || caracter === "\b") {
          valor = valor.slice(0, -1);
          continue;
        }
        valor += caracter;
      }
    };

    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    stdin.on("data", alRecibir);
  });
}

async function main() {
  if (tieneBandera("help") || tieneBandera("ayuda")) {
    console.log(`Uso:
  npm run create-admin
  npm run create-admin -- --email admin@empresa.com --nombre "Admin" --password "ClaveSegura123" --rol ADMIN

Roles: ${ROLES_USUARIO.join(", ")}.
--actualizar actualiza una cuenta existente.`);
    return;
  }

  const emailArg = argumento("email", "correo");
  const nombreArg = argumento("nombre");
  const passwordArg = argumento("password", "contrasena", "contraseña");
  const rolArg = argumento("rol");
  const actualizar = tieneBandera("actualizar");

  const rolTexto = (rolArg ?? "ADMIN").trim().toUpperCase();
  if (!esRolValido(rolTexto)) {
    throw new Error(`Rol inválido "${rolTexto}". Usa: ${ROLES_USUARIO.join(", ")}.`);
  }
  const rol: RolUsuario = rolTexto;

  const rl = createInterface({ input: stdin, output: stdout });
  let email = emailArg;
  let nombre = nombreArg;

  if (!email) email = await rl.question("Correo del usuario: ");
  if (!nombre) nombre = await rl.question("Nombre completo: ");
  rl.close();

  email = email.trim().toLowerCase();
  nombre = nombre.trim();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("El correo no tiene un formato válido.");
  }
  if (nombre.length < 2) {
    throw new Error("El nombre es obligatorio.");
  }

  let password = passwordArg;
  if (!password) {
    password = await preguntarOculto("Contraseña: ");
    const repetida = await preguntarOculto("Repite la contraseña: ");
    if (password !== repetida) throw new Error("Las contraseñas no coinciden.");
  }

  const errorPassword = validarFortalezaPassword(password);
  if (errorPassword) throw new Error(errorPassword);

  const [existente] = await db
    .select({ id: schema.usuarios.id, email: schema.usuarios.email })
    .from(schema.usuarios)
    .where(eq(schema.usuarios.email, email))
    .limit(1);

  if (existente && !actualizar) {
    throw new Error(
      `Ya existe una cuenta con ${email}. Usa --actualizar para cambiar su contraseña, nombre o rol.`,
    );
  }

  const passwordHash = await hashPassword(password);
  let usuarioId: string;

  if (existente) {
    await db
      .update(schema.usuarios)
      .set({ nombre, rol, passwordHash, activo: true, updatedAt: new Date() })
      .where(eq(schema.usuarios.id, existente.id));
    usuarioId = existente.id;
    console.log(`Cuenta actualizada: ${email} · ${rol}`);
  } else {
    const [creado] = await db
      .insert(schema.usuarios)
      .values({ email, nombre, rol, passwordHash })
      .returning({ id: schema.usuarios.id });
    usuarioId = creado.id;
    console.log(`Cuenta creada: ${email} · ${rol}`);
  }

  await db.insert(schema.sesionesAuditoria).values({
    usuarioId,
    email,
    evento: "ALTA_USUARIO",
    exito: true,
    ip: "cli",
    userAgent: "scripts/create-admin.ts",
    detalle: existente ? "Actualización desde CLI." : "Alta inicial desde CLI.",
  });

  console.log("");
  console.log("Siguiente paso:");
  console.log("  1. Inicia el servidor: npm run dev");
  console.log("  2. Abre http://localhost:3000/login");
  console.log(`  3. Entra con ${email} y la contraseña capturada.`);
  console.log("");
  console.log("La contraseña se guardó con hash scrypt; no se puede recuperar en texto plano.");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("");
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
