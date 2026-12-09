import { sanitizarCURP, sanitizarNSS, sanitizarRFC } from "../importacion/saneamiento";

/**
 * Validación de registros de persona para la bandeja de revisión y para los
 * badges de la UI. Reutiliza los saneadores de Fase 2 (fuente única de reglas).
 *
 *  - ERROR   : dato presente pero inválido (bloquea exportación).
 *  - WARNING : dato ausente que conviene completar (no bloquea).
 */

export type NivelHallazgo = "ERROR" | "WARNING";

export interface Hallazgo {
  nivel: NivelHallazgo;
  campo: "identidad" | "curp" | "rfc" | "nss";
  codigo: string;
}

export interface PersonaValidable {
  curp: string | null;
  rfc: string | null;
  nss: string | null;
  fechaNacimiento: string | null;
}

export function validarPersona(persona: PersonaValidable): Hallazgo[] {
  const hallazgos: Hallazgo[] = [];
  const agregar = (nivel: NivelHallazgo, campo: Hallazgo["campo"], codigo: string) =>
    hallazgos.push({ nivel, campo, codigo });

  if (!persona.curp) {
    const llaveAlterna = Boolean(persona.rfc && persona.fechaNacimiento);
    if (llaveAlterna) agregar("WARNING", "curp", "curp_vacia");
    else agregar("ERROR", "identidad", "sin_llave");
  } else {
    for (const codigo of sanitizarCURP(persona.curp).errores) agregar("ERROR", "curp", codigo);
  }

  if (!persona.rfc) {
    agregar("WARNING", "rfc", "rfc_vacio");
  } else {
    for (const codigo of sanitizarRFC(persona.rfc).errores) agregar("ERROR", "rfc", codigo);
  }

  if (!persona.nss) {
    agregar("WARNING", "nss", "nss_vacio");
  } else {
    for (const codigo of sanitizarNSS(persona.nss).errores) agregar("ERROR", "nss", codigo);
  }

  return hallazgos;
}
