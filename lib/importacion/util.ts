/**
 * Utilidades de texto compartidas por el motor de importación.
 */

/** Convierte cualquier valor a string (nunca lanza). */
export function aString(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v;
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "";
  return String(v);
}

/** Quita acentos y diacríticos (NFD + strip de marcas combinables). */
export function quitarAcentos(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/** Uppercase + sin acentos + colapsa espacios + trim. */
export function normalizarTexto(texto: string): string {
  return quitarAcentos(texto).toUpperCase().replace(/\s+/g, " ").trim();
}

/** Elimina comillas simples, dobles y backticks. */
export function quitarComillas(texto: string): string {
  return texto.replace(/['"`]/g, "");
}

/** Elimina sufijo decimal ".0" / ".00" (coerción numérica de Excel). */
export function quitarSufijoDecimalCero(texto: string): string {
  return texto.replace(/\.0+$/, "");
}

/**
 * Limpieza estándar para identificadores numéricos (NSS, CP, CLABE, CUENTA):
 * trim -> quitar comillas -> quitar espacios -> quitar sufijo ".0".
 * Todo se mantiene como string para no perder ceros a la izquierda.
 */
export function limpiarIdentificadorNumero(v: unknown): string {
  let s = aString(v).trim();
  s = quitarComillas(s);
  s = s.replace(/\s+/g, "");
  s = quitarSufijoDecimalCero(s);
  return s;
}

/** Distancia de Levenshtein (para el mapeo de columnas con confianza MEDIA). */
export function distanciaLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}
