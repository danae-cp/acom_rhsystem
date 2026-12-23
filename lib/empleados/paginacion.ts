import { ESTATUS_EMPLEADO, type EstatusEmpleado } from "../nomina/estatus-empleado";

/**
 * Parámetros de la pantalla /empleados: lectura segura de la URL, escape de
 * patrones LIKE y construcción de query strings. Sin dependencias de BD para
 * poder probarlo de forma unitaria.
 */

export const TAMANO_PAGINA = 25;
export const LONGITUD_MAX_BUSQUEDA = 80;
const PATRON_PLAZA = /^[A-Z0-9_]{1,30}$/;

export interface FiltrosEmpleados {
  q: string;
  plaza: string;
  estatus: EstatusEmpleado | "";
  pagina: number;
}

type ParamsUrl = Record<string, string | string[] | undefined>;

function primero(valor: string | string[] | undefined): string | undefined {
  return Array.isArray(valor) ? valor[0] : valor;
}

export function leerFiltros(params: ParamsUrl): FiltrosEmpleados {
  const q = (primero(params.q) ?? "").trim().slice(0, LONGITUD_MAX_BUSQUEDA);
  const plazaRaw = (primero(params.plaza) ?? "").trim();
  const estatusRaw = (primero(params.estatus) ?? "").trim();
  const paginaRaw = Number.parseInt(primero(params.pagina) ?? "1", 10);

  return {
    q,
    plaza: PATRON_PLAZA.test(plazaRaw) ? plazaRaw : "",
    estatus: (ESTATUS_EMPLEADO as readonly string[]).includes(estatusRaw)
      ? (estatusRaw as EstatusEmpleado)
      : "",
    pagina: Number.isFinite(paginaRaw) && paginaRaw >= 1 ? paginaRaw : 1,
  };
}

/** Escapa `%`, `_` y `\` para usarlos dentro de un patrón ILIKE. */
export function escaparLike(texto: string): string {
  return texto.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/** Query string con solo los parámetros no predeterminados. */
export function construirQuery(filtros: Partial<FiltrosEmpleados>): string {
  const sp = new URLSearchParams();
  if (filtros.q) sp.set("q", filtros.q);
  if (filtros.plaza) sp.set("plaza", filtros.plaza);
  if (filtros.estatus) sp.set("estatus", filtros.estatus);
  if (filtros.pagina && filtros.pagina > 1) sp.set("pagina", String(filtros.pagina));
  const texto = sp.toString();
  return texto ? `?${texto}` : "";
}

export function totalPaginas(total: number, tamano: number = TAMANO_PAGINA): number {
  return Math.max(1, Math.ceil(total / tamano));
}
