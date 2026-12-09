import type { ResultadoSaneamiento } from "../tipos";
import { aString } from "../util";

/**
 * Parser de fechas tolerante.
 *
 * Formatos aceptados:
 *  - ISO      : `YYYY-MM-DD`
 *  - Europeo  : `DD/MM/YYYY`, `D/M/YYYY`, `DD-MM-YYYY`
 *  - Americano: `M/D/YYYY`, `M/D/YY` (cuando el 2º segmento > 12)
 *  - Año corto: `YY` -> 1900+YY si YY>=30, si no 2000+YY
 *
 * Se ignoran (no son error): `-`, `MEGON`, `N/A`, vacío, etc.
 * Se tolera el doble slash (`12//05/2029`).
 */

const PLACEHOLDERS = new Set([
  "",
  "-",
  "--",
  "N/A",
  "NA",
  "N.D.",
  "S/D",
  "SIN FECHA",
  "MEGON",
  "PENDIENTE",
]);

function pad(n: number, l: number): string {
  return String(n).padStart(l, "0");
}

function construirISO(year: number, month: number, day: number): string | null {
  if (year < 1900 || year > 2100) return null;
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > 31) return null;
  const dt = new Date(year, month - 1, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) return null;
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
}

function resolverAño(dosDigitos: number): number {
  return (dosDigitos >= 30 ? 1900 : 2000) + dosDigitos;
}

function parseConGuion(s: string): string | null {
  // YYYY-MM-DD
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (iso) return construirISO(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  // DD-MM-YYYY
  const eu = /^(\d{1,2})-(\d{1,2})-(\d{4})$/.exec(s);
  if (eu) return construirISO(Number(eu[3]), Number(eu[2]), Number(eu[1]));
  return null;
}

function parseConSlash(s: string): string | null {
  const partes = s.split("/");
  if (partes.length !== 3) return null;
  const [a, b, c] = partes;
  if (!/^\d+$/.test(a) || !/^\d+$/.test(b) || !/^\d+$/.test(c)) return null;

  const na = Number(a);
  const nb = Number(b);
  const año = c.length === 2 ? resolverAño(Number(c)) : Number(c);

  // Desambiguación: si un segmento excede 12 es el día.
  let día: number;
  let mes: number;
  if (na > 12) {
    día = na;
    mes = nb; // DD/MM
  } else if (nb > 12) {
    mes = na;
    día = nb; // MM/DD (americano)
  } else {
    día = na;
    mes = nb; // DD/MM (default)
  }

  return construirISO(año, mes, día);
}

export function parsearFecha(v: unknown): ResultadoSaneamiento<string> {
  const original = aString(v);
  let s = original.trim().replace(/\s+/g, " ");
  // Quitar la hora de Excel ("9/10/2023 12:00 AM" -> "9/10/2023"; "12:00 AM" solo -> vacío).
  s = s.replace(/(^|\s+)\d{1,2}:\d{2}(:\d{2})?\s*(AM|PM)?$/i, "").trim();
  // Tolerar doble slash: "12//05/2029" -> "12/05/2029"
  s = s.replace(/\/+/g, "/");

  if (PLACEHOLDERS.has(s.toUpperCase())) {
    return { valor: null, valido: true, errores: [], advertencias: ["fecha_vacia_o_no_aplica"] };
  }

  const iso = parseConGuion(s) ?? parseConSlash(s);
  if (iso === null) {
    return { valor: null, valido: false, errores: ["fecha_formato_invalido"], advertencias: [] };
  }

  return { valor: iso, valido: true, errores: [], advertencias: [] };
}
