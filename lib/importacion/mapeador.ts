import { SINONIMOS, type CampoCanonico } from "./diccionario-canonico";
import { aString, distanciaLevenshtein, quitarAcentos } from "./util";

/**
 * Mapeador de columnas (ADR-003): normaliza encabezados y busca sinónimos
 * para asignar cada columna a un campo canónico, con nivel de confianza.
 *
 * Confianza:
 *  - ALTA   : coincidencia exacta de sinónimo.
 *  - MEDIA  : coincidencia parcial (Levenshtein < 3) — requiere confirmación.
 *  - NINGUNA: sin coincidencia — el usuario elige.
 */

export type Confianza = "ALTA" | "MEDIA" | "NINGUNA";

export interface ColumnaMapeada {
  columna: number;
  encabezado: string;
  campoCanonico: CampoCanonico | null;
  confianza: Confianza;
}

export interface MapeoResultado {
  campo: CampoCanonico | null;
  confianza: Confianza;
}

/** Normaliza un encabezado: uppercase, sin acentos, espacios colapsados, trim. */
export function normalizarEncabezado(raw: unknown): string {
  return quitarAcentos(aString(raw)).toUpperCase().replace(/\s+/g, " ").trim();
}

/** Clave de comparación: normaliza y elimina todo lo que no sea A-Z0-9. */
export function claveNormalizada(encabezado: string): string {
  return normalizarEncabezado(encabezado).replace(/[^A-Z0-9]/g, "");
}

/** Mapea un único encabezado a su campo canónico. */
export function mapearEncabezado(raw: unknown): MapeoResultado {
  const encabezado = aString(raw);
  if (encabezado.trim() === "") return { campo: null, confianza: "NINGUNA" };

  const clave = claveNormalizada(encabezado);

  if (SINONIMOS[clave]) {
    return { campo: SINONIMOS[clave], confianza: "ALTA" };
  }

  // Coincidencia parcial por distancia de Levenshtein.
  // Solo para claves "largas" (>= 4): evita falsos positivos con códigos cortos
  // (ej. "N DF" -> "NDF" no debe confundirse con "NSS", ni "SD" con "SDI").
  if (clave.length >= 4) {
    let mejorClave: string | null = null;
    let mejorDistancia = Number.POSITIVE_INFINITY;
    for (const candidata of Object.keys(SINONIMOS)) {
      const d = distanciaLevenshtein(clave, candidata);
      if (d < mejorDistancia) {
        mejorDistancia = d;
        mejorClave = candidata;
      }
    }

    if (mejorClave !== null && mejorDistancia < 3) {
      return { campo: SINONIMOS[mejorClave], confianza: "MEDIA" };
    }
  }

  return { campo: null, confianza: "NINGUNA" };
}

/** Mapea un arreglo de encabezados (la fila de encabezado de una hoja). */
export function mapearColumnas(encabezados: unknown[]): ColumnaMapeada[] {
  return encabezados.map((encabezado, columna) => {
    const { campo, confianza } = mapearEncabezado(encabezado);
    return { columna, encabezado: aString(encabezado), campoCanonico: campo, confianza };
  });
}
