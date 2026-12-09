import type { FilaSaneada } from "../importacion/promotor";
import {
  parsearFecha,
  sanitizarCURP,
  sanitizarNSS,
  sanitizarRFC,
} from "../importacion/saneamiento";

/**
 * Revalida una fila rechazada después de que el usuario corrige CURP, RFC, NSS,
 * fecha de nacimiento o plaza en `/revision`.
 *
 * No vuelve a leer el archivo: reutiliza los mismos saneadores de la Fase 2
 * sobre los valores capturados y recalcula únicamente los errores derivados de
 * identidad/nombre, conservando los errores de otros campos.
 */

export interface CorreccionesRevision {
  curp?: string | null;
  rfc?: string | null;
  nss?: string | null;
  fechaNacimiento?: string | null;
  plazaCodigo?: string | null;
}

const PREFIJOS_IDENTIDAD = ["curp:", "rfc:", "nss:", "identidad:", "nombre:"];

function esVacio(valor: string | null | undefined): boolean {
  return valor === null || valor === undefined || valor.trim() === "";
}

export function aplicarCorreccionesRevision(
  fila: FilaSaneada,
  correcciones: CorreccionesRevision,
): FilaSaneada {
  const nueva: FilaSaneada = {
    ...fila,
    advertencias: [...fila.advertencias],
    errores: fila.errores.filter(
      (error) => !PREFIJOS_IDENTIDAD.some((prefijo) => error.startsWith(prefijo)),
    ),
  };

  // --- CURP ---------------------------------------------------------------
  if (correcciones.curp !== undefined) {
    if (esVacio(correcciones.curp)) {
      nueva.curp = null;
    } else {
      const r = sanitizarCURP(correcciones.curp);
      nueva.curp = r.valor;
      for (const error of r.errores) nueva.errores.push(`curp:${error}`);
      for (const aviso of r.advertencias) nueva.advertencias.push(`curp:${aviso}`);
    }
  }

  // --- RFC ----------------------------------------------------------------
  if (correcciones.rfc !== undefined) {
    if (esVacio(correcciones.rfc)) {
      nueva.rfc = null;
    } else {
      const r = sanitizarRFC(correcciones.rfc);
      nueva.rfc = r.valor;
      for (const error of r.errores) nueva.errores.push(`rfc:${error}`);
      for (const aviso of r.advertencias) nueva.advertencias.push(`rfc:${aviso}`);
    }
  }

  // --- NSS ----------------------------------------------------------------
  if (correcciones.nss !== undefined) {
    if (esVacio(correcciones.nss)) {
      nueva.nss = null;
    } else {
      const r = sanitizarNSS(correcciones.nss);
      nueva.nss = r.valor;
      for (const error of r.errores) nueva.errores.push(`nss:${error}`);
      for (const aviso of r.advertencias) nueva.advertencias.push(`nss:${aviso}`);
    }
  }

  // --- Fecha de nacimiento ------------------------------------------------
  if (correcciones.fechaNacimiento !== undefined) {
    if (esVacio(correcciones.fechaNacimiento)) {
      nueva.fechaNacimiento = null;
    } else {
      const r = parsearFecha(correcciones.fechaNacimiento);
      if (r.valido) nueva.fechaNacimiento = r.valor;
      else nueva.errores.push(`fecha_nacimiento:${r.errores.join(",")}`);
    }
  }

  // --- Plaza ---------------------------------------------------------------
  if (correcciones.plazaCodigo !== undefined) {
    nueva.plazaCodigo = esVacio(correcciones.plazaCodigo)
      ? null
      : correcciones.plazaCodigo!.trim().toUpperCase();
  }

  // --- Identidad (misma regla que la importación) --------------------------
  if (!nueva.curp && !(nueva.rfc && nueva.fechaNacimiento)) {
    nueva.errores.push("identidad:sin_llave (se requiere CURP o RFC + fecha de nacimiento)");
  } else if (!nueva.curp) {
    nueva.advertencias.push("curp:curp_vacia (se usa RFC + fecha de nacimiento)");
  }

  if (!nueva.rfc) nueva.advertencias.push("rfc:rfc_vacia");
  if (!nueva.nss) nueva.advertencias.push("nss:nss_vacia");

  // --- Nombre --------------------------------------------------------------
  if (!nueva.nombreCompleto && !nueva.apellidoPaterno && !nueva.nombres) {
    nueva.errores.push("nombre:sin_nombre");
  }

  return nueva;
}
