/**
 * Resultado estándar de las funciones de saneamiento.
 *
 * Semántica:
 *  - `valor`: valor limpio; `null` si el campo está vacío o no es procesable.
 *  - `valido`: `true` si pasa la validación estricta (no bloquea exportación).
 *  - `errores`: códigos de ERROR (bloquean la promoción a Nomipaq).
 *  - `advertencias`: códigos de WARNING (requieren revisión, no bloquean).
 */
export interface ResultadoSaneamiento<T = string> {
  valor: T | null;
  valido: boolean;
  errores: string[];
  advertencias: string[];
}
