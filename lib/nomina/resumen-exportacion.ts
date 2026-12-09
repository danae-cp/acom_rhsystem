import {
  agruparPorPagadora,
  PAGADORA_SIN_ASIGNAR,
} from "./exportar-nomipaq";
import { motivosNoExportable } from "./layout-nomipaq";
import type { EmpleadoConsolidado } from "./tipos";

/**
 * Resumen de exportación por pagadora para la pantalla `/exportar`.
 *
 * No construye las filas del layout (eso lo hace la descarga); solo cuenta
 * exportables/no exportables y conserva el detalle de los motivos para que el
 * usuario sepa qué corregir antes de descargar.
 */

export interface NoExportableResumen {
  noEmpleado: string;
  nombre: string;
  motivos: string[];
}

export interface ResumenPagadora {
  pagadora: string;
  nombre: string;
  exportables: number;
  noExportables: number;
  detalleNoExportables: NoExportableResumen[];
}

export interface ResumenExportacion {
  pagadoras: ResumenPagadora[];
  totalExportables: number;
  totalNoExportables: number;
}

export function resumirExportacion(
  empleados: EmpleadoConsolidado[],
  nombresPorCodigo: Record<string, string> = {},
): ResumenExportacion {
  const pagadoras: ResumenPagadora[] = [...agruparPorPagadora(empleados).entries()].map(
    ([pagadora, lista]) => {
      let exportables = 0;
      const detalleNoExportables: NoExportableResumen[] = [];

      for (const empleado of lista) {
        const motivos = motivosNoExportable(empleado);
        if (motivos.length === 0) {
          exportables += 1;
          continue;
        }
        detalleNoExportables.push({
          noEmpleado:
            empleado.noEmpleadoOficial ?? empleado.noEmpleadoOriginal ?? "sin número",
          nombre:
            empleado.nombreCompleto ??
            [empleado.nombres, empleado.apellidoPaterno, empleado.apellidoMaterno]
              .filter(Boolean)
              .join(" "),
          motivos: motivos.map((motivo) => motivo.codigo),
        });
      }

      return {
        pagadora,
        nombre:
          nombresPorCodigo[pagadora] ??
          (pagadora === PAGADORA_SIN_ASIGNAR ? "Sin pagadora" : pagadora),
        exportables,
        noExportables: detalleNoExportables.length,
        detalleNoExportables,
      };
    },
  );

  return {
    pagadoras,
    totalExportables: pagadoras.reduce((total, p) => total + p.exportables, 0),
    totalNoExportables: pagadoras.reduce((total, p) => total + p.noExportables, 0),
  };
}
