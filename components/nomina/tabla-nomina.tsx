import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import type { FilaNominaDetalle } from "@/lib/nomina/cargar-registros-nomina";
import {
  ETIQUETA_ESTATUS_EMPLEADO,
  type EstatusEmpleado,
} from "@/lib/nomina/estatus-empleado";

const varianteEstatus: Record<EstatusEmpleado, BadgeProps["variant"]> = {
  ACTIVO: "success",
  INACTIVO: "neutral",
  INCAPACIDAD: "warning",
  VACACIONES: "info",
};

const moneda = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function numero(valor: string): number {
  const resultado = Number(valor);
  return Number.isFinite(resultado) ? resultado : 0;
}

function importe(valor: string): string {
  return moneda.format(numero(valor));
}

const celdaImporte = "border-r border-zinc-800 px-4 py-3 text-right tabular-nums last:border-r-0";

/** Detalle suizo de una fila por trabajador y periodo, sin agregación oculta. */
export function TablaNomina({ filas }: { filas: FilaNominaDetalle[] }) {
  const totales = filas.reduce(
    (suma, fila) => ({
      salarioBase: suma.salarioBase + numero(fila.registro.salarioReal),
      percepciones: suma.percepciones + numero(fila.registro.totalPercepcion),
      deducciones: suma.deducciones + numero(fila.registro.totalDeduccion),
      neto: suma.neto + numero(fila.registro.total),
    }),
    { salarioBase: 0, percepciones: 0, deducciones: 0, neto: 0 },
  );

  if (filas.length === 0) {
    return (
      <div className="border border-dashed border-zinc-800 px-6 py-12 text-center">
        <p className="text-sm font-medium text-white">No hay registros de nómina</p>
        <p className="mt-2 text-sm text-zinc-400">
          Importa la hoja DESGLOSE para ver el detalle individual por trabajador.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto border border-zinc-800 bg-zinc-950">
      <table className="w-full min-w-[1150px] border-collapse text-sm">
        <caption className="sr-only">
          Detalle individual de nómina por trabajador y periodo
        </caption>
        <thead>
          <tr className="border-b border-zinc-700 bg-zinc-900">
            <th className="border-r border-zinc-800 px-4 py-3 text-left text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-400">
              Empleado
            </th>
            <th className="border-r border-zinc-800 px-4 py-3 text-left text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-400">
              Puesto
            </th>
            <th className="border-r border-zinc-800 px-4 py-3 text-left text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-400">
              Estatus
            </th>
            <th className="border-r border-zinc-800 px-4 py-3 text-left text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-400">
              Periodo
            </th>
            <th className="border-r border-zinc-800 px-4 py-3 text-right text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-400">
              Sueldo base
            </th>
            <th className="border-r border-zinc-800 px-4 py-3 text-right text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-400">
              Percepciones
            </th>
            <th className="border-r border-zinc-800 px-4 py-3 text-right text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-400">
              Deducciones
            </th>
            <th className="px-4 py-3 text-right text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-400">
              Sueldo neto
            </th>
          </tr>
        </thead>
        <tbody>
          {filas.map((fila) => (
            <tr
              key={fila.registro.id}
              className="border-b border-zinc-800 transition-colors last:border-b-0 hover:bg-zinc-900/70"
            >
              <td className="border-r border-zinc-800 px-4 py-3">
                <Link
                  href={`/empleados/${fila.personaId}`}
                  className="group inline-flex items-center gap-1.5 font-medium text-white underline-offset-4 hover:text-sky-300 hover:underline"
                >
                  {fila.nombreCompleto ?? "Persona sin nombre"}
                  <ArrowUpRight className="h-3.5 w-3.5 text-zinc-600 transition-colors group-hover:text-sky-300" />
                </Link>
                <span className="mt-1 block font-mono text-[11px] text-zinc-500">
                  {fila.noEmpleadoOficial ?? fila.plaza ?? "Sin relación visible"}
                </span>
              </td>
              <td className="border-r border-zinc-800 px-4 py-3 text-xs text-zinc-300">
                {fila.puesto ?? <span className="text-zinc-600">—</span>}
              </td>
              <td className="border-r border-zinc-800 px-4 py-3">
                <Badge
                  variant={varianteEstatus[fila.estatusEmpleado]}
                  title={
                    fila.estatusEmpleado === "ACTIVO"
                      ? undefined
                      : "No cuenta como activo"
                  }
                >
                  {ETIQUETA_ESTATUS_EMPLEADO[fila.estatusEmpleado]}
                </Badge>
              </td>
              <td className="border-r border-zinc-800 px-4 py-3 font-mono text-[11px] text-zinc-400">
                {fila.registro.periodoDe}
                <span className="mx-1 text-zinc-700">→</span>
                {fila.registro.periodoA}
              </td>
              <td className={celdaImporte}>{importe(fila.registro.salarioReal)}</td>
              <td className={`${celdaImporte} text-emerald-300`}>
                {importe(fila.registro.totalPercepcion)}
              </td>
              <td className={`${celdaImporte} text-amber-300`}>
                {importe(fila.registro.totalDeduccion)}
              </td>
              <td className={`${celdaImporte} font-semibold text-sky-300`}>
                {importe(fila.registro.total)}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-zinc-600 bg-zinc-900 font-semibold text-white">
            <td colSpan={4} className="border-r border-zinc-700 px-4 py-4 text-xs uppercase tracking-[0.14em]">
              Total · {filas.length} registros
            </td>
            <td className={`${celdaImporte} border-zinc-700 py-4`}>
              {moneda.format(totales.salarioBase)}
            </td>
            <td className={`${celdaImporte} border-zinc-700 py-4 text-emerald-300`}>
              {moneda.format(totales.percepciones)}
            </td>
            <td className={`${celdaImporte} border-zinc-700 py-4 text-amber-300`}>
              {moneda.format(totales.deducciones)}
            </td>
            <td className={`${celdaImporte} py-4 text-sky-300`}>
              {moneda.format(totales.neto)}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
