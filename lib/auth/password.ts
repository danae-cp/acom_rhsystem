import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
  type ScryptOptions,
} from "node:crypto";

/**
 * Hash de contraseñas con scrypt (Node nativo, sin dependencias externas).
 *
 * Formato almacenado:
 *   scrypt$<N>$<r>$<p>$<salt base64url>$<hash base64url>
 *
 * Se usa scrypt en lugar de bcrypt/argon2 para no agregar binarios nativos al
 * despliegue serverless.
 */

function scrypt(
  password: string,
  salt: Buffer,
  keylen: number,
  options: ScryptOptions,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, keylen, options, (error, derivada) => {
      if (error) reject(error);
      else resolve(derivada as Buffer);
    });
  });
}

const PARAMETROS = {
  N: 16_384,
  r: 8,
  p: 1,
  keylen: 64,
  maxmem: 64 * 1024 * 1024,
} as const;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = (await scrypt(password.normalize("NFKC"), salt, PARAMETROS.keylen, {
    N: PARAMETROS.N,
    r: PARAMETROS.r,
    p: PARAMETROS.p,
    maxmem: PARAMETROS.maxmem,
  })) as Buffer;

  return [
    "scrypt",
    PARAMETROS.N,
    PARAMETROS.r,
    PARAMETROS.p,
    salt.toString("base64url"),
    hash.toString("base64url"),
  ].join("$");
}

export async function verificarPassword(password: string, almacenado: string): Promise<boolean> {
  const partes = almacenado.split("$");
  if (partes.length !== 6 || partes[0] !== "scrypt") return false;

  const N = Number(partes[1]);
  const r = Number(partes[2]);
  const p = Number(partes[3]);
  if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p)) return false;

  let salt: Buffer;
  let esperado: Buffer;
  try {
    salt = Buffer.from(partes[4], "base64url");
    esperado = Buffer.from(partes[5], "base64url");
  } catch {
    return false;
  }
  if (salt.length === 0 || esperado.length === 0) return false;

  const calculado = (await scrypt(password.normalize("NFKC"), salt, esperado.length, {
    N,
    r,
    p,
    maxmem: PARAMETROS.maxmem,
  })) as Buffer;

  return calculado.length === esperado.length && timingSafeEqual(calculado, esperado);
}

/**
 * Consume tiempo de CPU similar a una verificación real. Se usa cuando el
 * correo no existe para no filtrar qué cuentas están dadas de alta.
 */
export async function consumirTiempoVerificacion(password: string): Promise<void> {
  await hashPassword(password);
}

/**
 * Reglas mínimas de contraseña compartidas por el CLI de bootstrap y la UI de
 * administración. Devuelve el mensaje de error o `null` si es válida.
 */
export function validarFortalezaPassword(password: string): string | null {
  if (password.length < 10) return "La contraseña debe tener al menos 10 caracteres.";
  if (!/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(password)) {
    return "La contraseña debe incluir al menos una letra.";
  }
  if (!/\d/.test(password)) return "La contraseña debe incluir al menos un número.";
  return null;
}
