/**
 * Parser del Catálogo Nacional de Códigos Postales (SEPOMEX / Correos de México).
 *
 * Formato oficial `CPdescarga.txt`:
 *  - Codificación Latin-1 (ISO-8859-1).
 *  - Línea 1: aviso legal. La cabecera empieza con `d_codigo|`.
 *  - Campos separados por `|`; se resuelven por nombre de columna, no por posición.
 */

export interface RegistroSepomex {
  cp: string;
  estado: string;
  municipio: string;
  asentamiento: string;
}

export function parsearCatalogoSepomex(texto: string): RegistroSepomex[] {
  const lineas = texto.split(/\r?\n/);
  const indiceCabecera = lineas.findIndex((linea) => linea.startsWith("d_codigo|"));
  if (indiceCabecera === -1) {
    throw new Error("Cabecera `d_codigo|` no encontrada: el archivo no parece ser el catálogo SEPOMEX.");
  }

  const cabecera = lineas[indiceCabecera].split("|");
  const columna = (nombre: string): number => {
    const indice = cabecera.indexOf(nombre);
    if (indice === -1) throw new Error(`Columna SEPOMEX ausente: ${nombre}`);
    return indice;
  };
  const iCp = columna("d_codigo");
  const iAsentamiento = columna("d_asenta");
  const iMunicipio = columna("D_mnpio");
  const iEstado = columna("d_estado");

  const registros: RegistroSepomex[] = [];
  for (let i = indiceCabecera + 1; i < lineas.length; i++) {
    const linea = lineas[i];
    if (linea.trim() === "") continue;

    const campos = linea.split("|");
    const cp = (campos[iCp] ?? "").trim();
    const estado = (campos[iEstado] ?? "").trim();
    const municipio = (campos[iMunicipio] ?? "").trim();
    const asentamiento = (campos[iAsentamiento] ?? "").trim();

    if (!/^\d{5}$/.test(cp) || !estado || !municipio || !asentamiento) continue;
    registros.push({ cp, estado, municipio, asentamiento });
  }

  return registros;
}
