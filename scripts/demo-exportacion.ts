/**
 * Demostración de la Fase 3: consolida dos empleados ficticios (uno "perfecto"
 * y uno con errores de CURP/RFC/CLABE), los agrupa por pagadora y genera la
 * Base Maestra `.xlsx`, el `.csv`/`.txt` Windows-1252 y el reporte de no
 * exportables. Vuelca en consola las primeras filas de cada archivo.
 *
 * Ejecutar con:  npm run demo:export
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  consolidarEmpleadoDesdeDatos,
  encabezadosLayout,
  exportarBaseMaestraPorPagadora,
  LAYOUT_NOMIPAQ,
  reporteNoExportablesCsv,
  separarEmpleados,
} from "../lib/nomina";
import { empleadoConErrores, empleadoPerfecto } from "../test/unit/nomina/factories";

const FECHA = "2026-12-07";
const SALIDA = join(process.cwd(), "tmp", "exportacion");
mkdirSync(SALIDA, { recursive: true });

const empleados = [
  ...consolidarEmpleadoDesdeDatos(empleadoPerfecto()),
  ...consolidarEmpleadoDesdeDatos(empleadoConErrores()),
];

const paquetes = exportarBaseMaestraPorPagadora(empleados, FECHA);
const todos = separarEmpleados(empleados);

function linea(titulo: string) {
  console.log("\n" + "=".repeat(78));
  console.log(titulo);
  console.log("=".repeat(78));
}

linea("ARCHIVOS GENERADOS");
const escritos: [string, number][] = [];
for (const paquete of paquetes) {
  if (paquete.exportables.length === 0) continue; // no se genera archivo vacío
  for (const ext of ["xlsx", "csv", "txt"] as const) {
    const nombre = `${paquete.nombreBase}.${ext}`;
    const contenido = paquete.archivos[ext];
    writeFileSync(join(SALIDA, nombre), contenido);
    escritos.push([nombre, Buffer.byteLength(contenido)]);
  }
}
const nombreReporte = `empleados_no_exportables_${FECHA}.csv`;
const reporteGlobal = reporteNoExportablesCsv(todos.noExportables);
writeFileSync(join(SALIDA, nombreReporte), reporteGlobal, "utf8");
escritos.push([nombreReporte, Buffer.byteLength(reporteGlobal, "utf8")]);

for (const [nombre, bytes] of escritos) {
  console.log(`  ${join(SALIDA, nombre)}  (${bytes} bytes)`);
}

for (const paquete of paquetes) {
  linea(
    `PAGADORA ${paquete.pagadora} — ${paquete.exportables.length} exportable(s), ` +
      `${paquete.noExportables.length} no exportable(s)`,
  );
  console.log(encabezadosLayout().join(" | "));
  paquete.exportables.forEach(({ fila }, idx) => {
    console.log("-".repeat(78));
    console.log(`FILA ${idx + 1}`);
    fila.forEach((valor, i) => {
      if (valor !== "") console.log(`  ${LAYOUT_NOMIPAQ[i].clave.padEnd(30)} = ${valor}`);
    });
  });
  if (paquete.noExportables.length > 0) {
    console.log("\nNo exportables:");
    console.log(paquete.reporteNoExportables);
  }
  if (paquete.exportables.length === 0) {
    console.log("\n(No se genera archivo Nomipaq: 0 empleados exportables.)");
  }
}

linea(`REPORTE GLOBAL DE NO EXPORTABLES — ${todos.noExportables.length} fila(s)`);
console.log(reporteGlobal);
