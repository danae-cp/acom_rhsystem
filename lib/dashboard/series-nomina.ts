export interface FilaSerieNomina {
  periodoDe: string;
  periodoA: string;
  percepciones: string | number | null;
  deducciones: string | number | null;
  total: string | number | null;
}

export interface PuntoSerieNomina {
  clave: string;
  periodoDe: string;
  periodoA: string;
  etiqueta: string;
  percepciones: number;
  deducciones: number;
  total: number;
}

const MESES = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];

function numero(valor: string | number | null): number {
  const resultado = Number(valor ?? 0);
  return Number.isFinite(resultado) ? resultado : 0;
}

function fechaUtc(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

/** Etiqueta corta y sin ambigüedad de zona horaria, p. ej. 16–30 nov 2026. */
export function etiquetaPeriodo(periodoDe: string, periodoA: string): string {
  const desde = fechaUtc(periodoDe);
  const hasta = fechaUtc(periodoA);
  if (Number.isNaN(desde.getTime()) || Number.isNaN(hasta.getTime())) {
    return `${periodoDe} — ${periodoA}`;
  }

  const mesDesde = MESES[desde.getUTCMonth()];
  const mesHasta = MESES[hasta.getUTCMonth()];
  const anio = hasta.getUTCFullYear();
  if (desde.getUTCFullYear() === anio && mesDesde === mesHasta) {
    return `${desde.getUTCDate()}–${hasta.getUTCDate()} ${mesHasta} ${anio}`;
  }
  return `${desde.getUTCDate()} ${mesDesde} ${desde.getUTCFullYear()} – ${hasta.getUTCDate()} ${mesHasta} ${anio}`;
}

/**
 * Convierte la agregación SQL en series listas para graficar. Si hay filas
 * repetidas las suma y conserva únicamente los ocho periodos más recientes.
 */
export function construirSeriesNomina(
  filas: FilaSerieNomina[],
): PuntoSerieNomina[] {
  const porPeriodo = new Map<string, PuntoSerieNomina>();

  for (const fila of filas) {
    const clave = `${fila.periodoDe}|${fila.periodoA}`;
    const actual = porPeriodo.get(clave) ?? {
      clave,
      periodoDe: fila.periodoDe,
      periodoA: fila.periodoA,
      etiqueta: etiquetaPeriodo(fila.periodoDe, fila.periodoA),
      percepciones: 0,
      deducciones: 0,
      total: 0,
    };
    actual.percepciones += numero(fila.percepciones);
    actual.deducciones += numero(fila.deducciones);
    actual.total += numero(fila.total);
    porPeriodo.set(clave, actual);
  }

  return [...porPeriodo.values()]
    .sort((a, b) => a.clave.localeCompare(b.clave))
    .slice(-8);
}
