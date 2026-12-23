import Link from "next/link";
import { CeldaSdi } from "@/components/empleados/celda-sdi";
import { SelectorPlaza } from "@/components/empleados/selector-plaza";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { HallazgosBadges } from "@/components/validacion/hallazgos-badges";
import { maskPII } from "@/lib/auth/mask-pii";
import { puedeEditar, type RolUsuario } from "@/lib/auth/permisos";
import type { FilaEmpleado } from "@/lib/empleados/consulta";
import {
  ETIQUETA_ESTATUS_EMPLEADO,
  type EstatusEmpleado,
} from "@/lib/nomina/estatus-empleado";
import { formatearFechaCorta } from "@/lib/nomina/historial-estatus";

interface OpcionPlaza {
  codigo: string;
  nombre: string;
}

function varianteEstatus(estatus: EstatusEmpleado): BadgeProps["variant"] {
  switch (estatus) {
    case "ACTIVO":
      return "success";
    case "INCAPACIDAD":
      return "warning";
    case "VACACIONES":
      return "info";
    default:
      return "neutral";
  }
}

function Celda({ valor, mono = false }: { valor: string | null; mono?: boolean }) {
  if (!valor) return <span className="text-zinc-600">—</span>;
  return <span className={mono ? "font-mono text-xs" : undefined}>{valor}</span>;
}

export function TablaEmpleados({
  filas,
  plazas,
  rol,
}: {
  filas: FilaEmpleado[];
  plazas: OpcionPlaza[];
  rol: RolUsuario;
}) {
  const editable = puedeEditar(rol);

  return (
    <Table>
      <TableHeader>
        <tr>
          <TableHead>No. empleado</TableHead>
          <TableHead>Nombre</TableHead>
          <TableHead>CURP</TableHead>
          <TableHead>RFC</TableHead>
          <TableHead>NSS</TableHead>
          <TableHead>Pagadora</TableHead>
          <TableHead>Plaza</TableHead>
          <TableHead>Estatus</TableHead>
          <TableHead className="text-right">SDI IDSE</TableHead>
          <TableHead>Validación</TableHead>
        </tr>
      </TableHeader>
      <TableBody>
        {filas.map((fila) => (
          <TableRow key={fila.relacionId}>
            <TableCell>
              <div className="flex flex-col">
                <Celda valor={fila.noEmpleadoOficial} mono />
                <span className="font-mono text-[11px] text-zinc-500">
                  {fila.noEmpleadoOriginal ?? ""}
                </span>
                {fila.alertaNoEmpleado && (
                  <span
                    className="mt-0.5 text-[11px] font-medium text-amber-300"
                    title={fila.alertaNoEmpleado}
                  >
                    ⚠ Plaza ≠ estado
                  </span>
                )}
              </div>
            </TableCell>
            <TableCell className="min-w-[190px] font-medium text-white">
              <Link
                href={`/empleados/${fila.personaId}`}
                className="underline-offset-4 hover:text-sky-300 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                <Celda valor={fila.nombreCompleto} />
              </Link>
            </TableCell>
            <TableCell>
              <Celda valor={maskPII(fila.curp, rol)} mono />
            </TableCell>
            <TableCell>
              <Celda valor={maskPII(fila.rfc, rol)} mono />
            </TableCell>
            <TableCell>
              <Celda valor={maskPII(fila.nss, rol)} mono />
            </TableCell>
            <TableCell>
              <Celda valor={fila.pagadora} mono />
            </TableCell>
            <TableCell>
              {editable ? (
                <SelectorPlaza relacionId={fila.relacionId} valor={fila.plaza} plazas={plazas} />
              ) : (
                <Celda valor={fila.plaza} mono />
              )}
            </TableCell>
            <TableCell>
              <div className="flex flex-col gap-1">
                <Badge variant={varianteEstatus(fila.estatusEmpleado)}>
                  {ETIQUETA_ESTATUS_EMPLEADO[fila.estatusEmpleado]}
                </Badge>
                {fila.estatusDesde && (
                  <span className="font-mono text-[11px] text-zinc-500">
                    Desde {formatearFechaCorta(fila.estatusDesde)}
                  </span>
                )}
              </div>
            </TableCell>
            <TableCell className="text-right">
              {editable ? (
                <CeldaSdi relacionId={fila.relacionId} valor={fila.sdiIdse} />
              ) : (
                <span className="font-mono text-xs tabular-nums text-zinc-300">
                  {fila.sdiIdse ?? <span className="text-zinc-600">—</span>}
                </span>
              )}
            </TableCell>
            <TableCell>
              <div className="flex flex-col gap-1">
                <HallazgosBadges hallazgos={fila.hallazgos} />
                {fila.alertaNoEmpleado && (
                  <Badge variant="warning" title={fila.alertaNoEmpleado}>
                    WARNING · No. empleado
                  </Badge>
                )}
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
