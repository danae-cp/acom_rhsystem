import { normalizarTexto } from "./util";

/**
 * Plazas reconocidas en los archivos fuente. La clave es el texto normalizado
 * (sin acentos, mayúsculas) de la columna PLAZA, CIUDAD o del nombre de la hoja.
 */
const PLAZA_POR_TEXTO: Record<string, string> = {
  COLIMA: "COLIMA",
  LEON: "LEON",
  GDL: "GDL",
  GUADALAJARA: "GDL",
  TEPIC: "TEPIC",
  VER: "VER",
  VERACRUZ: "VER",
};

/** Abreviatura de la fuente (tabla `mapeo_abreviatura_fuente`) por plaza. */
export const ABREVIATURA_POR_PLAZA: Record<string, string> = {
  COLIMA: "COL",
  LEON: "LEO",
  GDL: "GDL",
  TEPIC: "TEP",
  VER: "VER",
};

export function plazaDesdeTexto(texto: string | null | undefined): string | null {
  if (!texto) return null;
  const clave = normalizarTexto(texto).replace(/\s+/g, "_");
  return PLAZA_POR_TEXTO[clave] ?? null;
}
