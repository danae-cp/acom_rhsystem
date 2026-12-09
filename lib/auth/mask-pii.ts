import type { RolUsuario } from "./permisos";

/**
 * Enmascaramiento de PII para el rol LECTURA (ADR-005).
 *
 * `ADMIN`, `CAPTURISTA` y `AUDITOR` ven el dato completo. `LECTURA` ve solo los
 * últimos cuatro caracteres: `CURP → ****1234`, `CLABE → ****5678`.
 *
 * La función es pura y compartida entre servidor y cliente.
 */
export function maskPII(valor: string | null | undefined, rol: RolUsuario): string | null {
  if (valor === null || valor === undefined) return null;

  const texto = valor.trim();
  if (texto === "") return "";

  if (rol !== "LECTURA") return texto;

  const compacto = texto.replace(/\s+/g, "");
  if (compacto.length <= 4) return "****";

  return `****${compacto.slice(-4)}`;
}
